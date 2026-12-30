import { Euler, MathUtils, Quaternion, Vector3 } from 'three'
import { attacks, closes, crouch, fist, opens, punchWeight, stagger } from './strike.js'
import { legExtension,legHip,legLift,legLoad,legPoint } from './legStrike.js'
import { COMBAT, MOVEMENT, E_SCOOTER } from './config.js'
import { motorcyclePose } from './motorcyclePose.js'
import { occupantMotion,wheelPoint } from './cabin.js'
import { interactionPose,playerRestRig } from './interactionPose.js'
import { gestureTorso,palmRotation,playerGesture,turnPalm } from './npcGesturePose.js'

export function playerPose(root,model) {
  const bone=name=>model.getObjectByName(name)
  const chest=bone('Chest'),body=bone('Body'),neck=bone('Neck'),hips=bone('Hips'),head=bone('Head')
  const limbs=[-1,1].map(side=>{
    const suffix=side<0?'L':'R'
    const hand=bone('Wrist'+suffix)
    const knuckle=hand.worldToLocal(bone('Middle2'+suffix).getWorldPosition(new Vector3()))
    return {side, shoulder:bone('Shoulder'+suffix), arm:bone('UpperArm'+suffix), elbow:bone('LowerArm'+suffix), hand, knuckle,
      foot:bone('Foot'+suffix), footHome:new Vector3(),
      thigh:bone('UpperLeg'+suffix), knee:bone('LowerLeg'+suffix),
      digits:['Index','Middle','Ring','Pinky'].flatMap(f=>[2,3,4].map(i=>bone(f+i+suffix))),
      thumb:bone('Thumb2'+suffix)}
  })
  const changed=[chest,body,neck,hips,...limbs.flatMap(({shoulder,arm,elbow,thigh,knee,foot,hand})=>
    [shoulder,arm,elbow,thigh,knee,foot,hand])]
  for(const {digits,thumb} of limbs) changed.push(...digits,thumb)
  const saved=changed.map(()=>new Quaternion())
  let posed=false
  const start=new Vector3(),axis=new Vector3(),pole=new Vector3(),end=new Vector3(),
    bend=new Vector3(),target=new Vector3(),current=new Vector3(),direction=new Vector3()
  const parent=new Quaternion(), rotation=new Quaternion(), euler=new Euler()
  const up=new Vector3(0,1,0),bodyHome=new Vector3()

  function aim(joint,destination,weight) {
    joint.getWorldPosition(current)
    joint.parent.getWorldQuaternion(parent).invert()
    direction.copy(destination).sub(current).normalize().applyQuaternion(parent)
    current.copy(up).applyQuaternion(joint.quaternion)
    rotation.setFromUnitVectors(current,direction).multiply(joint.quaternion)
    joint.quaternion.slerp(rotation,weight)
  }

  function reach(first,second,firstLength,secondLength,bendX,bendY,bendZ,weight,level=false) {
    first.getWorldPosition(start)
    root.localToWorld(end.copy(target))
    axis.subVectors(end,start)
    const distance=MathUtils.clamp(axis.length(),Math.abs(firstLength-secondLength)+.015,
      firstLength+secondLength-.002)
    axis.normalize()
    const along=(firstLength**2+distance**2-secondLength**2)/(2*distance)
    const radius=Math.sqrt(Math.max(0,firstLength**2-along**2))
    if(level && Math.abs(axis.y)<.999) {
      // Am Geländer schneidet die waagrechte Auflage den Kreis aller
      // möglichen Ellbogenpositionen. Den äusseren Schnittpunkt wählen.
      pole.copy(up).addScaledVector(axis,-axis.y).normalize()
      const k=MathUtils.clamp((end.y-start.y-axis.y*along+.009)/Math.max(.001,radius*pole.y),-1,1)
      direction.crossVectors(axis,pole)
      pole.multiplyScalar(k).addScaledVector(direction,Math.sign(bendX)*Math.sqrt(1-k*k))
    } else {
      pole.set(bendX,bendY,bendZ).transformDirection(root.matrixWorld)
      pole.addScaledVector(axis,-pole.dot(axis)).normalize()
    }
    bend.copy(start).addScaledVector(axis,along).addScaledVector(pole,radius)
    aim(first,bend,weight)
    aim(second,end,weight)
  }

  const rider=motorcyclePose(root,model,target,reach)
  function tilt(joint,x,y,z) {
    joint.quaternion.premultiply(rotation.setFromEuler(euler.set(x,y,z,'YXZ')))
  }
  function orient(joint,x,y,weight) {
    joint.parent.getWorldQuaternion(parent).invert()
    rotation.setFromEuler(euler.set(x,y,0,'YXZ')).premultiply(root.quaternion).premultiply(parent)
    joint.quaternion.slerp(rotation,weight)
  }

  // Das GLB führt die Schuhe unabhängig vom Bein. Beim Vorschub bleibt
  // der rechte Fuss auf dem Ballen stehen, bis der linke wieder trägt.
  // Mit dem tatsächlich zurückgelegten Weg klappt das auch bei Abbruch.
  function supportFoot(punch,player,thigh,stance,held,catchUp,yaw,pivot) {
    const delta=held*(punch.startGuard**2-stance**2)
    const travel=punch.travel*held
    const s=Math.sin(player.yaw),c=Math.cos(player.yaw)
    target.x+=.067*delta-travel*(c*punch.dx-s*punch.dz)
    target.z+=.213*delta-travel*(s*punch.dx+c*punch.dz)
    target.y+=.055*(Math.sin(catchUp*Math.PI)*stance+Math.sin(punch.startGuard*Math.PI)*held*(1-stance))
    // Ab etwa 81 cm Abstand zwischen Hüfte und Knöchel die Ferse
    // anheben. Dabei die Schuhspitze um den Bodenkontakt drehen.
    root.worldToLocal(thigh.getWorldPosition(current))
    current.y-=.097
    current.z+=.015
    const roll=MathUtils.clamp((target.distanceTo(current)-.81)*4,0,.72)*stance
    const toe=.22*Math.cos(roll)-.024*Math.sin(roll)
    target.x+=.22*Math.sin(yaw)-toe*Math.sin(pivot)
    target.z+=toe*Math.cos(pivot)-.22*Math.cos(yaw)
    target.y+=.22*Math.sin(roll)+.024*(Math.cos(roll)-1)
    return roll
  }

  // Beide Oberschenkel sind direkt am Becken befestigt. Die Verlagerung
  // des Beckens trägt das Gewicht über das andere, ausgestellte Bein.
  function loadLeg(punch,yaw,weight) {
    const {id,side,reach}=punch
    const thigh=limbs[side>0?1:0].thigh
    legHip(target,id,side,reach).applyAxisAngle(up,yaw)
    body.parent.worldToLocal(root.localToWorld(target))
    body.parent.worldToLocal(thigh.getWorldPosition(current))
    body.position.addScaledVector(target.sub(current),weight)
  }

  function strikeLeg(limb,punch,yaw,weight) {
    const {thigh,knee,foot}=limb
    const {age,id,side}=punch,lift=legLift(age,id)
    legPoint(target,age,id,side,punch.reach)
    let pitch,bendOut
    if(id===6) {
      // Unterschenkel unter dem Knie einfalten.
      pitch=.72*lift
      bendOut=.25*(1-weight)
      direction.set(0,-1,.82-.24*lift).normalize()
      target.addScaledVector(direction,.41)
    } else {
      const push=legExtension(age,id)
      pitch=.42*lift-1.58*push
      bendOut=.18
      // Vom Ballen (.168/.007) zur Fusswurzel (.015/–.097)
      // zurückrechnen und das Knie oberhalb dieser Linie führen.
      target.y+=.153*Math.sin(pitch)+.104*Math.cos(pitch)
      target.z+=.153*Math.cos(pitch)-.104*Math.sin(pitch)
    }
    target.applyAxisAngle(up,yaw)
    knee.localToWorld(current.set(0,.41,0))
    target.lerp(root.worldToLocal(current),1-weight)
    const s=Math.sin(yaw),c=Math.cos(yaw)
    reach(thigh,knee,.433,.41,side*bendOut*c-s,.77*lift,-c-side*bendOut*s,1)
    orient(foot,Math.PI/2+pitch,Math.PI+yaw,weight)
    // Der Schuh ist separat geriggt. Die Fusswurzel folgt dem wirklichen
    // Ende des Schienbeins auch beim Einklappen und beim Wiederaufsetzen.
    knee.localToWorld(target.set(0,.41,0))
    foot.localToWorld(current.set(0,.015,-.097))
    foot.parent.worldToLocal(target)
    foot.parent.worldToLocal(current)
    foot.position.add(target.sub(current))
  }

  const inertia={},palm=new Vector3(),wrist=new Vector3(),gripAxis=new Vector3()
  // Die Handfläche sitzt 12,6 cm vor dem Handgelenk. Beim Ziehen zuerst
  // das Gelenk anvisieren und dann die Finger entlang der Zugrichtung drehen.
  function hold(limb,weight,brace) {
    const {arm,elbow,hand,digits,thumb,side}=limb
    root.localToWorld(palm.copy(target))
    gripAxis.subVectors(palm,arm.getWorldPosition(wrist)).normalize()
    wrist.copy(palm).addScaledVector(gripAxis,-.126)
    root.worldToLocal(target.copy(wrist))
    reach(arm,elbow,.182,.235,side*(.43+.6*brace),-1,.22,weight)
    aim(hand,palm,weight)
    for(const joint of digits) joint.rotateX(-.84*weight)
    thumb.rotateX(-.4*weight)
  }

  function kickPose({blend,steer,speed,accel,lean,lift,pushPhase}) {
    const {clamp,smoothstep}=MathUtils
    const {handleHeight,tyreRadius,wheelbase,grip,rake,deck}=E_SCOOTER
    const support=1-smoothstep(speed,.08,1.34)
    const push=smoothstep(-speed,.04,.69)
    const brace=clamp(-accel*.011,-.028,.054)
    const bend=(.162+brace)*blend
    body.position.z-=.098*blend
    body.position.y+=(deck-.055-.143*support-.44*brace)*blend+.028*lift
    tilt(hips,bend,.07*blend-.21*steer*blend,0)
    tilt(chest,0,-.07*blend+.49*steer*blend,0)
    tilt(neck,-bend,.37*steer*blend,-.56*lean)
    for(const limb of limbs) {
      const {side,thigh,knee,foot}=limb
      const back=side>0
      // Beim Halt stützt der rechte Fuss, beim Rückwärtsschieben setzt er nach.
      const weight=back?support:0
      const step=weight*push
      const x=back?.056+.132*weight:-.054
      const y=deck*(1-weight)+.121+step*.068*Math.max(0,Math.sin(pushPhase))
      const z=back?.173-.098*weight+.165*step*Math.cos(pushPhase):.021
      target.set(x,y+.082*lift,z)
      reach(thigh,knee,.433,.41,side*(.22+.34*support),0,-1,blend)
      orient(foot,Math.PI/2,Math.PI+(back?.12:-.18),blend)
      knee.localToWorld(current.set(0,.41,0))
      foot.localToWorld(target.set(0,.015,-.097))
      foot.parent.worldToLocal(target)
      foot.parent.worldToLocal(current)
      foot.position.addScaledVector(current.sub(target),blend)

      // In der Figurenachse liegt die Front bei -Z. Der Lenker dreht um
      // dieselbe nach hinten geneigte Achse wie die Gabel im Rollermodell.
      const offset=side*grip*Math.sin(steer)/Math.hypot(1,rake)
      target.set(side*grip*Math.cos(steer),handleHeight+rake*offset,
        -wheelbase/2+rake*(handleHeight-tyreRadius)-offset)
      const gripWeight=smoothstep(blend,0,.72)
      root.localToWorld(palm.copy(target))
      target.y+=.074
      target.z+=.102
      reach(limb.arm,limb.elbow,.182,.235,side*.76,-1,.66,gripWeight)
      aim(limb.hand,palm,gripWeight)
      for(const joint of limb.digits) joint.rotateX(-.85*gripWeight)
      limb.thumb.rotateX(-.41*gripWeight)
    }
  }

  // Brustschwimmen mit angehobenem Kopf. Zwischen den Zügen im Stand
  // wechselseitig Wasser treten. Der tatsächliche Kopf des geladenen
  // Skeletts bestimmt den Auftrieb auch über dem schrägen Beckenboden.
  function swimPose(player) {
    const {swimPace:pace,swimPhase:t,immersion:water}=player
    const stroke=(1-Math.cos(t))*.5,sweep=Math.max(0,Math.sin(t))
    const pitch=.22+pace*(1.03-.20*stroke)
    tilt(hips,pitch,0,0)
    tilt(chest,-.16*pace,0,0)
    tilt(neck,-pitch+.22*pace,0,0)
    root.worldToLocal(head.getWorldPosition(current))
    body.position.y+=water+.085+.032*stroke-.011*Math.sin(t)-current.y
    body.position.z-=.25*pace
    for(const {side,arm,elbow,hand,thigh,knee,foot} of limbs) {
      root.worldToLocal(arm.getWorldPosition(current))
      const open=.15+.37*sweep
      target.set(side*MathUtils.lerp(.43+.095*Math.sin(t),open,pace),
        water-.055-.116*stroke,current.z-MathUtils.lerp(.18,.385-.45*stroke,pace))
      reach(arm,elbow,.182,.235,.94*side,-.62,.27,1)
      hand.getWorldPosition(target)
      direction.set(side*(.48*sweep-.55*stroke),-.07-.36*sweep,-1)
      aim(hand,target.add(direction.transformDirection(root.matrixWorld)),1)

      // Die Fersen zuerst anziehen, dann beide Füsse nach aussen führen
      // und beim Gleiten wieder schliessen. Die Schuhe sind eigene Knochen.
      const kick=(1-Math.cos(t-.65))*.5,spread=Math.max(0,-Math.sin(t))
      const pedal=Math.sin(t*2)*side
      root.worldToLocal(thigh.getWorldPosition(current))
      // Im flacheren Wasser die Knie stärker anziehen, damit die Füsse
      // beim Wassertreten über den Stufen und dem Beckenboden bleiben.
      target.set(side*MathUtils.lerp(.22+.06*pedal,.11+.31*spread,pace),
        Math.max(.26-.06*pedal,current.y-MathUtils.lerp(.69+.09*pedal,.11+.08*kick,pace)),
        current.z+MathUtils.lerp(.12+.14*pedal,.815-.42*kick*kick,pace))
      reach(thigh,knee,.433,.41,side*(.39+.55*kick),-pace,-1+pace,1)
      orient(foot,Math.PI/2+1.09+pace*(1.45-.59*kick),Math.PI+side*.46*spread,1)
      knee.localToWorld(current.set(0,.41,0))
      foot.localToWorld(target.set(0,.015,-.097))
      foot.parent.worldToLocal(target)
      foot.parent.worldToLocal(current)
      foot.position.add(current.sub(target))
    }
    if(!player.swimming && player.swimBlend<1) {
      const walk=1-player.swimBlend
      body.position.lerp(bodyHome,walk)
      for(const limb of limbs) limb.foot.position.lerp(limb.footHome,walk)
      changed.forEach((joint,i)=>joint.quaternion.slerp(saved[i],walk))
    }
  }

  // Knüppel, Kollektivhebel und Pedale aus der Blender-Studie. Beim
  // Öffnen strecken sich die Arme zu den beiden Schlaufen am Tragegurt.
  function airPose(player,clock) {
    const open=player.parachute?.open??0
    const pilot=player.ride?.helicopter
    const bend=pilot?.106:-.11*open
    if(pilot) body.position.set(0,.932,-.083)
    tilt(hips,bend,0,0)
    tilt(neck,-bend,.02*Math.sin(clock),pilot?.32*pilot.roll:0)
    for(const limb of limbs) {
      const {side,thigh,knee,foot}=limb
      if(pilot) {
        target.set(side<0?-.245:0,side<0?.986:1.082,-.288)
        hold(limb,1,0)
        target.set(.025+side*.085,.877,-.54)
      } else {
        target.set(side*(.658-.318*open),1.47+.239*open,-.154)
        hold(limb,1,0)
        const swing=.069*side*Math.sin(clock*3.3)
        target.set(side*(.28-.124*open),.225+swing,.41-.669*open)
      }
      reach(thigh,knee,.433,.41,side*(pilot?.06:.18),pilot?.82:0,-1,1)
      orient(foot,Math.PI/2+(pilot?-.21:.35),Math.PI,1)
      knee.localToWorld(current.set(0,.41,0))
      foot.localToWorld(target.set(0,.015,-.097))
      foot.parent.worldToLocal(current)
      foot.parent.worldToLocal(target)
      foot.position.add(current.sub(target))
    }
  }

  function restPose(pose) {
    const {blend,arm:arms,pitch,recline,roll,twist,nod,gaze}=pose
    // Die Wurzel des GLB sitzt 72 mm vor der Modellmitte. Nur das Becken
    // über die Fläche schieben, die Fussknochen hängen separat am Root.
    body.position.lerp(target.set(-pose.x,pose.y,-.072),blend)
    tilt(body,-recline,0,0)
    tilt(hips,pitch+recline,.61*twist,roll)
    tilt(chest,0,.39*twist,0)
    tilt(neck,nod,gaze,-.5*roll)
    for(let i=0;i<2;i++) {
      const {side,thigh,knee,foot,shoulder,arm,elbow,hand,digits}=limbs[i]
      const leg=pose.legs[i],wrist=pose.arms[i]
      target.set(leg.x,leg.y,-leg.z)
      reach(thigh,knee,.433,.41,(.045+.23*leg.cross)*side,.45,-1,blend)
      orient(foot,Math.PI/2+leg.pitch,Math.PI-leg.out,blend)
      knee.localToWorld(current.set(0,.41,0))
      foot.localToWorld(target.set(0,.015,-.097))
      foot.parent.worldToLocal(current)
      foot.parent.worldToLocal(target)
      foot.position.addScaledVector(current.sub(target),blend)
      if(pose.fold || pose.lap) {
        root.worldToLocal(shoulder.getWorldPosition(target))
        target.x+=side*.06
        target.z-=pose.fold?.062:.022
        target.y-=.005
        aim(shoulder,root.localToWorld(target),pose.fold || pose.lap)
      }
      target.set(wrist.x,wrist.y,-wrist.z)
      reach(arm,elbow,.182,.235,side*(.49+recline+.74*pose.fold),-1+.67*recline,
        .18-1.3*pose.fold,arms,pose.rail)
      orient(hand,-Math.PI/2-wrist.pitch,wrist.yaw,arms)
      for(const joint of digits) joint.rotateX(-.052*arms-.26*pose.fold)
    }
  }

  // Die Spielfigur blickt nach −Z. Die Winkel von Brust und Hals liegen
  // bereits im Modellraum, die Arm-IK erwartet Ziele im Raum des Root.
  function greet(player) {
    if(!player.socialPose) return
    const motion=playerGesture(player,root,head.getWorldPosition(current).y+.069)
    if(!motion) return
    gestureTorso(motion,chest.rotation,neck.rotation)
    for(const {side,arm,elbow,hand,shoulder,digits} of limbs) {
      const goal=side>0?motion.right:motion.left
      const w=goal.weight
      if(!w) continue
      tilt(shoulder,0,side*.22*w,-side*(.119*w+motion.raise*6))
      root.worldToLocal(arm.getWorldPosition(current))
      target.copy(goal.palm).multiplyScalar(.84).addScaledVector(goal.fingers,-.113)
      target.set(-target.x,target.y,-target.z).applyAxisAngle(up,motion.turn).add(current)
      reach(arm,elbow,.182,.235,side*.62,-1,.27,w)
      hand.parent.getWorldQuaternion(parent).invert().multiply(root.quaternion)
      parent.multiply(rotation.setFromAxisAngle(up,motion.turn))
      palmRotation(rotation,goal,-side,true).premultiply(parent)
      turnPalm(hand,rotation,w,true)
      for(const digit of digits) digit.rotateX(.099*w)
    }
  }

  function drivingPose(ride,clock) {
    const {smoothstep,lerp}=MathUtils
    const {vehicle:car,side:door,seatY,blend:b,settle,handle,inside,active,duck,weight,cross}=ride
    const low=!car.spec.kind
    const seated=active?smoothstep(settle,.67,1):1
    const reachDoor=inside?handle:0
    const drive=seated*(1-reachDoor)
    const transit=Math.sin(cross*Math.PI)
    const {pitchBody,rollBody,look,brace}=occupantMotion(inertia,car,clock)
    const high=smoothstep(seatY,.55,.81)
    const seat=seatY-.077
    const crouch=weight*(.163-.088*high)
    body.position.y=lerp(body.position.y,seat,settle)-crouch-(.143-.09*high)*duck
    body.position.z+=b*.033
    const back=low?-.22:-.17
    const bend=(.76-.43*high)*weight+.62*duck+(back-pitchBody*(low?.48:1))*drive
    const sway=rollBody*drive+.48*door*reachDoor-.22*transit
    tilt(hips,bend,.22*door*duck+.12*look*drive,sway)
    tilt(chest,.13*duck+.051*brace*drive,-.3*door*reachDoor+.11*look*drive,.14*sway)
    tilt(neck,-.85*bend-.21*pitchBody*drive,.78*look*drive-.58*door*reachDoor,-.55*sway)
    if(active) {
      // Bei der B-Säule zuerst den Kopf einziehen. Die Dachkante ist
      // schmaler als die Karosserie. Beim Cabrio begrenzt der Scheibenrahmen die Höhe.
      neck.localToWorld(current.set(0,.341,0))
      const c=Math.cos(car.yaw),s=Math.sin(car.yaw)
      const dx=current.x-car.position.x,dz=current.z-car.position.z
      const across=dx*c-dz*s,along=dx*s+dz*c
      const roof=car.contact+car.spec.height-.062+across*Math.sin(car.bank)-along*Math.sin(car.pitch)
      const edge=car.spec.halfWidth-(low?.225:.19)
      const under=1-smoothstep(Math.abs(across),edge,edge+.31)
      body.position.y-=Math.max(0,current.y-roof)*under
    }
    for(const limb of limbs) {
      const {side,thigh,knee,foot}=limb
      const outer=side===door
      const plant=ride.feet[side<0?0:1]
      const step=active?plant.step:1
      const lift=Math.sin(Math.PI*step)
      const ground=(seatY>.63?.401:low?.292:.318)
      target.set(side*.124+.085*transit,ground+(.22+side*.09)*transit,low?-.807:-.73+.076*high)
      if(step<1) {
        root.worldToLocal(current.copy(plant.anchor))
        target.lerpVectors(current,target,step)
        target.y+=.225*lift
        target.x+=door*.084*lift
      }
      reach(thigh,knee,.433,.41,side*(.15+.29*lift),step,-1,1)
      knee.localToWorld(current.set(0,.41,0))
      foot.parent.worldToLocal(current)
      current.y-=.093
      foot.position.copy(current)
      orient(foot,Math.PI/2+.15*step,Math.PI-side*.08+
        (ride.stanceYaw-ride.yaw)*(1-step),1)

      const grip=outer?handle:0
      const wheel=(outer?smoothstep(settle,.864,1):smoothstep(b,.32,.87))*(1-smoothstep(cross,0,.44))
      if(grip) {
        root.worldToLocal(target.copy(ride.grip))
        if(inside && wheel) {
          wheelPoint(current,car,side)
          current.y+=seatY
          target.lerp(current,1-grip)
        }
        hold(limb,inside?Math.max(grip,wheel):grip,0)
      } else if(wheel) {
        wheelPoint(target,car,side)
        target.y+=seatY
        hold(limb,wheel,brace)
      } else if(duck || cross) {
        target.set(side*.21,body.position.y+.29,-.33)
        hold(limb,Math.max(duck*.82,cross),0)
      }
    }
  }
  return {
    restore() {
      rider.restore()
      if(!posed) return
      body.position.copy(bodyHome)
      for(const limb of limbs) limb.foot.position.copy(limb.footHome)
      changed.forEach((joint,i)=>joint.quaternion.copy(saved[i]))
      posed=false
    },
    draw(punch,ride,player,clock,gait,sprint,flight=0,align=0) {
      bodyHome.copy(body.position)
      for(const limb of limbs) limb.footHome.copy(limb.foot.position)
      changed.forEach((joint,i)=>saved[i].copy(joint.quaternion))
      posed=true
      if(ride?.helicopter || player.parachute) return airPose(player,clock)
      if(ride) {
        if(ride.electric) kickPose(ride)
        else if(ride.car) drivingPose(ride,clock)
        else rider.draw(ride)
        return
      }
      if(player.swimming || player.swimBlend && !punch) return swimPose(player)
      const rest=!player.down && !punch && interactionPose(playerRestRig,player.interaction)
      if(rest) {
        restPose(rest)
        return greet(player)
      }
      if(player.crash) {
        const {side,fall,elapsed}=player.crash
        const brace=Math.sin(fall*Math.PI)
        const rise=elapsed>.95?brace:0
        tilt(hips,-.37*rise-.12*fall,.19*fall*side,.09*side*fall)
        tilt(chest,-.27*rise,-.24*fall*side,-.17*side*fall)
        tilt(neck,.25*fall,.18*side*fall,.22*side*brace)
        for(const limb of limbs) {
          const down=limb.side===side
          const fold=(down?.39:.17)*fall+.51*rise
          tilt(limb.thigh,-fold,0,0)
          tilt(limb.knee,fold*1.4,0,0)
          target.set(limb.side*(.19+.11*brace),1.07+.23*fall-.35*rise,-.32-.12*brace)
          reach(limb.arm,limb.elbow,.182,.235,limb.side*.36,-1,.24,Math.min(1,fall*4))
        }
        return
      }
      if(player.righting) {
        // Mit beiden Händen an die Verkleidung greifen. Die Beine strecken
        // sich mit der Maschine, die Füsse bleiben dabei am Boden.
        const {smoothstep}=MathUtils
        const t=player.righting
        const grip=smoothstep(t,0,.25)*(1-smoothstep(t,.84,1))
        const squat=grip*(1-smoothstep(t,.25,.87))
        body.position.y-=.29*squat+.07*grip
        tilt(hips,.67*squat+.44*grip,0,0)
        tilt(chest,.14*grip,0,0)
        tilt(neck,-.36*squat,0,0)
        for(const {side,arm,elbow,hand,digits,thigh,knee} of limbs) {
          target.set(.135*side,.098,-.026)
          reach(thigh,knee,.433,.41,side*.33,0,-1,grip)
          target.set(.232*side,1.034-.48*squat,-.648+.095*squat)
          reach(arm,elbow,.182,.235,side*.51,-1,.23,grip)
          orient(hand,-1.95,0,grip)
          for(const joint of digits) joint.rotateX(-.74*grip)
        }
        return
      }
      const {smoothstep,lerp}=MathUtils
      const hurt=stagger(player)
      if(player.down) {
        // Unter den Schultern zusammensinken. Beide Schuhe bleiben an
        // Ort und Stelle, auch direkt vor einer Wand oder einem Fahrzeug.
        const fold=crouch(player)
        body.position.y-=.48*fold
        tilt(hips,.68*fold,0,0)
        tilt(chest,.35*fold-.28*hurt,.16*player.hitSide*hurt,0)
        tilt(neck,.41*fold-.2*hurt,0,0)
        for(const {side,thigh,knee,arm,elbow} of limbs) {
          target.set(.143*side,.096,-.04)
          reach(thigh,knee,.433,.41,side*.45,0,-1,fold)
          target.set(.19*side,.51,-.38)
          reach(arm,elbow,.182,.235,side*.78,-1,.36,fold)
        }
        return
      }
      const breath=Math.sin(clock*2.25)*(1-gait)
      const sway=Math.sin(clock*1.21)*(1-gait)
      const load=Math.sin(Math.PI*player.landing)*player.landing*(player.landForce||1)
      const twist=Math.sin(player.phase)*gait
      const stop=Math.sin(Math.PI*player.stopStep)
      const lean=player.turnLean*.19+.115*player.shoulder
      const pitch=.13*sprint*gait-.096*player.brace+.225*load+.105*player.pivot
      const guard=Math.max(player.guard||0,punch?smoothstep(punch.age,0,.105):0)
      const age=punch?.age??0,side=punch?.side??-1,id=punch?.id??0
      const move=attacks[id],strike=punchWeight(age,id)
      const loaded=move.leg && player.grounded?legLoad(age,id):0
      const wind=smoothstep(age,0,move.peak*.46)*(1-smoothstep(age,move.peak*.46,move.peak))
      const drive=smoothstep(age,.045,move.peak)*(1-smoothstep(age,move.peak+.06,.51))
      const follow=smoothstep(age,move.peak+.01,move.peak+.095)*(1-smoothstep(age,move.peak+.095,.48))
      // Auch bei spätem Kontakt aus der aktuellen Schulterdrehung
      // abfangen. Die Faust gibt etwas mehr nach als die Schulter,
      // damit die Arm-IK den Ellbogen beugt und nicht durchstreckt.
      const since=age-(punch?.hitAge??move.peak)
      const caught=punch?.hit?smoothstep(since,.009,.04):0
      const kick=.7*follow*caught,miss=follow*(1-caught)
      const turn=side*(move.leg?move.turn*loaded:move.turn*strike-(move.hook?.37:.23)*wind+.25*miss-.18*kick)
      const aim=(punch?.aim??0)*align
      const advancing=punch?.travel>0 || punch?.step>0
      const plantFoot=advancing?smoothstep(age,COMBAT.stepStart,punch.stepEnd):0
      const catchUp=advancing?smoothstep(age,move.peak+.065,move.peak+.275):0
      const length=punch?.reach??move.reach
      const extension=Math.max(0,length-move.reach)
      // Bei kurzer Distanz Platz zum Anwinkeln des Ellbogens lassen.
      const room=smoothstep(length,.45,.65)
      const give=punch?.hitAge==null?0:lerp(.009,.034,room)*caught*(1-smoothstep(since,.05,.13))
      const shift=drive*lerp(-.10*sprint*gait,move.step*(1-.31*sprint*gait),room)
      // Nur das Becken verlagern. Die beiden Fussknochen sind am Root
      // befestigt und bleiben vom Vorschub des Oberkörpers unabhängig.
      body.position.z+=shift+.025*guard+.024*miss-.038*kick
      body.position.x+=guard*(.019*sway+.031*side*wind)-.024*twist
      body.position.y-=.115*load+.046*player.pivot+.042*stop+.088*player.takeoff
        +.036*wind+(.056+.008*sway)*guard+.026*drive
      if(aim) body.position.applyAxisAngle(up,aim)
      tilt(body,0,.065*twist+aim+.14*side*loaded,-lean)
      if(loaded) loadLeg(punch,aim,loaded)
      tilt(hips,pitch+.018*breath+(.024+1.74*extension)*drive-(id===7?.23:.09)*loaded,
        turn*.43+.1*player.turnLean,.035*sway+.038*side*wind)
      tilt(chest,.012*breath-.168*strike+.12*kick,-.124*twist+turn*.74+.23*player.shoulder*(1-drive),
        .024*sway-side*.083*strike+.44*player.contact)
      const glance=(1-guard)*(player.glance+.155*Math.sin(clock*.87)*smoothstep(Math.sin(clock*.64),.49,.93)*(1-gait))
      tilt(neck,-.7*pitch-.018*breath+.23*strike,
        .049*twist+.31*player.turnLean-turn*.72+glance,.45*lean+side*.04*strike)
      if(hurt) {
        tilt(chest,-.23*hurt,.16*player.hitSide*hurt,.11*player.hitSide*hurt)
        tilt(neck,-.17*hurt,-.28*player.hitSide*hurt,0)
      }
      for(const limb of limbs) {
        const {side:s,thigh,knee,foot,arm,elbow,hand}=limb
        if(!player.grounded && flight>.001) {
          const spring=player.takeoff,run=player.jumpRun||0
          tilt(thigh,s*(.31*run-.16)*flight-.18*spring,0,0)
          tilt(knee,.28*spring+.13*(1-run)*flight,0,0)
          knee.localToWorld(target.set(0,.41,0))
          foot.parent.worldToLocal(target)
          target.y-=.09
          foot.position.lerp(target,smoothstep(flight,0,.77))
          tilt(arm,(-.21+s*run*.42)*flight-.36*spring,0,.16*s*flight)
        } else if(player.grounded) {
          // Fersenaufsatz je Halbperiode. Während der Stützphase gleicht
          // die Sohle den zurückgelegten Weg aus. Beim Abrollen übernimmt
          // der Originalclip, beim Bremsen setzt der freie Fuss nach.
          const phase=(player.phase/(2*Math.PI)+(s>0?.5:0))%1
          const duration=lerp(MOVEMENT.plantWalk,MOVEMENT.plantRun,sprint)
          const plant=gait*(1-smoothstep(phase,duration-.045,duration+.035))*
            (1-player.pivot)*(1-player.stopStep)
          const stance=guard*(1-gait)
          const step=s>0?stance:0
          const land=Math.max(stance,plant,stop,load,player.pivot,s===side?loaded:0)
          if(land>.001) {
            root.worldToLocal(foot.getWorldPosition(target))
            const stride=lerp(MOVEMENT.walkStride,MOVEMENT.runStride,sprint)
            target.x=lerp(target.x,.107*s,plant)
            target.y=lerp(target.y,.023,plant)
            target.z=lerp(target.z,(phase-duration*.5)*stride-.074,plant)
            target.x=lerp(target.x,s*(.121+.067*step),stance)
            target.y=lerp(target.y,.027,stance)+(advancing?0:.055*Math.sin(step*Math.PI))
            target.z=lerp(target.z,-.062+.213*step,stance)
            let roll=0,turnFoot=step*(.28+.19*drive)
            if(move.leg && s!==side) {
              // Erst nach der Landung aus dem Stand in die Deckung treten.
              const rear=s>0?lerp(punch.startGuard??1,1,
                smoothstep(age,move.peak+move.settle-.13,move.peak+move.settle)):0
              const lock=1-gait
              target.x=lerp(target.x,s*(.121+.067*rear*rear),lock)
              target.y=lerp(target.y,.027+.055*Math.sin(Math.PI*rear),lock)
              target.z=lerp(target.z,-.062+.213*rear*rear,lock)
              turnFoot=(.28*rear+.16*s*loaded)*lock
            } else if(advancing && stance>0) {
              if(s<0) {
                const lift=Math.min(1,punch.travel*50)
                target.y+=.046*stance*lift*Math.sin(Math.PI*plantFoot)
              } else {
                const held=(1-catchUp)*(1-gait)*(1-player.pivot)*(1-player.stopStep)
                const yaw=.28*lerp(stance,punch.startGuard,held)
                turnFoot=yaw+.19*drive*stance
                roll=supportFoot(punch,player,thigh,stance,held,catchUp,yaw,turnFoot)
              }
            }
            if(s===player.stopSide) {
              target.y+=.075*stop
              target.z-=.105*stop
            }
            root.localToWorld(target)
            foot.position.copy(foot.parent.worldToLocal(target))
            root.worldToLocal(foot.getWorldPosition(target))
            const ankle=.097*Math.sin(roll)+.015*Math.cos(roll)
            target.y+=.097*Math.cos(roll)-.015*Math.sin(roll)
            target.x+=ankle*Math.sin(turnFoot)
            target.z-=ankle*Math.cos(turnFoot)
            const plantWeight=advancing || move.leg?Math.max(1-gait,land*2):land*2
            reach(thigh,knee,.433,.41,s*.25,0,-1,Math.min(1,plantWeight))
            if(turnFoot) foot.rotateZ(turnFoot)
            if(roll) foot.rotateX(roll)
            if(loaded && s===side) strikeLeg(limb,punch,aim,loaded)
          }
          tilt(arm,.18*player.brace+.14*stop,.14*player.shoulder,s*player.pivot*.22)
        }
        if(!guard) continue
        for(const digit of limb.digits) digit.rotateX(-1.08*guard)
        limb.thumb.rotateX(-.59*guard)
        // Ziel und Beugerichtung an beiden Enden mit der Deckung
        // abgleichen. Im ganzen Kontaktfenster gilt die volle Faustbahn.
        const active=s===side && !!punch && !move.leg
        const arc=active?smoothstep(age,0,move.peak*.46)*(1-smoothstep(age,move.peak+.09,move.peak+move.settle)):0
        const pitch=-.59-.98*strike*arc,yaw=move.hook?side*.54*strike*arc:0
        target.set(s*.196,1.335+.074*strike+.018*sway,-.243)
        if(loaded) {
          target.x+=s*loaded*.077
          target.y-=loaded*(s===side?.205:.045)
          target.z+=loaded*(s===side?.15:-.088)
        }
        if(arc) {
          fist(current,age,id,punch.hit,punch.reach)
          current.z+=give
          // fist() liefert den Knöchel. Die Arm-IK braucht das Handgelenk
          // hinter diesem Punkt in der jeweiligen Drehung der Faust.
          direction.copy(limb.knuckle).applyEuler(euler.set(pitch,yaw,0,'YXZ'))
          end.set(0,0,-.139-.074*wind)
          target.lerp(current.sub(end.lerp(direction,smoothstep(strike,.35,.82))),arc)
        }
        // Beim Zurückziehen ist die Schulter noch weit vorn. Liegt das
        // Handgelenk zu nahe daran, kippt die Beugerichtung der IK um.
        const gap=active?Math.max(opens(id)-age,age-closes(id)):0
        if(gap>0 && (arc || drive)) {
          const tuck=Math.max(arc,smoothstep(drive,0,.21))*smoothstep(gap,0,.045)
          root.worldToLocal(arm.getWorldPosition(current))
          if(aim) current.applyAxisAngle(up,-aim)
          target.z=lerp(target.z,Math.min(target.z,current.z-.13),tuck)
        }
        if(aim) target.applyAxisAngle(up,aim)
        reach(arm,elbow,.182,.235,s*lerp(.47,1,arc),lerp(-1,move.hook?-.18:-.73,arc),lerp(.05,.17,arc),guard)
        orient(hand,pitch,yaw+aim,guard)
      }
      greet(player)
    }
  }
}
