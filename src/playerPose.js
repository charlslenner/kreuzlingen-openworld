import { Euler, MathUtils, Quaternion, Vector3 } from 'three'
import { fist, punches, punchWeight } from './strike.js'
import { MOVEMENT } from './config.js'
import { motorcyclePose } from './motorcyclePose.js'
import { occupantMotion,wheelPoint } from './cabin.js'

export function playerPose(root,model) {
  const bone=name=>model.getObjectByName(name)
  const chest=bone('Chest'),body=bone('Body'),neck=bone('Neck'),hips=bone('Hips')
  const limbs=[-1,1].map(side=>{
    const suffix=side<0?'L':'R'
    const hand=bone('Wrist'+suffix)
    const knuckle=hand.worldToLocal(bone('Middle2'+suffix).getWorldPosition(new Vector3()))
    return {side, arm:bone('UpperArm'+suffix), elbow:bone('LowerArm'+suffix), hand, knuckle,
      foot:bone('Foot'+suffix), footHome:new Vector3(),
      thigh:bone('UpperLeg'+suffix), knee:bone('LowerLeg'+suffix),
      digits:['Index','Middle','Ring','Pinky'].flatMap(f=>[2,3,4].map(i=>bone(f+i+suffix))),
      thumb:bone('Thumb2'+suffix)}
  })
  const changed=[chest,body,neck,hips,...limbs.flatMap(({arm,elbow,thigh,knee,foot,hand})=>[arm,elbow,thigh,knee,foot,hand])]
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

  function reach(first,second,firstLength,secondLength,bendX,bendY,bendZ,weight) {
    first.getWorldPosition(start)
    root.localToWorld(end.copy(target))
    axis.subVectors(end,start)
    const distance=MathUtils.clamp(axis.length(),Math.abs(firstLength-secondLength)+.015,
      firstLength+secondLength-.002)
    axis.normalize()
    pole.set(bendX,bendY,bendZ).transformDirection(root.matrixWorld)
    pole.addScaledVector(axis,-pole.dot(axis)).normalize()
    const along=(firstLength**2+distance**2-secondLength**2)/(2*distance)
    bend.copy(start).addScaledVector(axis,along)
      .addScaledVector(pole,Math.sqrt(Math.max(0,firstLength**2-along**2)))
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
    const seat=seatY-(low?.137:.077)
    const crouch=weight*(.163-.088*high)
    body.position.y=lerp(body.position.y,seat,settle)-crouch-(.143-.09*high)*duck
    body.position.z+=b*(low?.19:.033)
    const back=low?-.68:-.17
    const bend=(.76-.43*high)*weight+.62*duck+(back-pitchBody*(low?.48:1))*drive
    const sway=rollBody*drive+.48*door*reachDoor-.22*transit
    tilt(hips,bend,.22*door*duck+.12*look*drive,sway)
    tilt(chest,.13*duck+.051*brace*drive,-.3*door*reachDoor+.11*look*drive,.14*sway)
    tilt(neck,-.85*bend-.21*pitchBody*drive,.78*look*drive-.58*door*reachDoor,-.55*sway)
    if(active) {
      // Bei der B-Säule zuerst den Kopf einziehen. Die Dachkante ist
      // schmaler als die Karosserie, der Coupé-Rahmen liegt besonders tief.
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
      if(ride) {
        if(ride.car) drivingPose(ride,clock)
        else rider.draw(ride)
        return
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
      const breath=Math.sin(clock*2.25)*(1-gait)
      const sway=Math.sin(clock*1.21)*(1-gait)
      const load=Math.sin(Math.PI*player.landing)*player.landing*(player.landForce||1)
      const twist=Math.sin(player.phase)*gait
      const stop=Math.sin(Math.PI*player.stopStep)
      const lean=player.turnLean*.19+.115*player.shoulder
      const pitch=.13*sprint*gait-.096*player.brace+.225*load+.105*player.pivot
      const guard=Math.max(player.guard||0,punch?smoothstep(punch.age,0,.105):0)
      const age=punch?.age??0,side=punch?.side??-1,id=punch?.id??0
      const move=punches[id],strike=punchWeight(age,id)
      const wind=smoothstep(age,0,move.peak*.46)*(1-smoothstep(age,move.peak*.46,move.peak))
      const drive=smoothstep(age,.045,move.peak)*(1-smoothstep(age,move.peak+.06,.51))
      const follow=smoothstep(age,move.peak+.01,move.peak+.095)*(1-smoothstep(age,move.peak+.095,.48))
      const kick=punch?.hit?follow:0,miss=punch?.hit?0:follow
      const turn=side*(move.turn*strike-(move.hook?.37:.23)*wind+.25*miss-.18*kick)
      const aim=(punch?.aim??0)*align
      const length=punch?.reach??move.reach
      const extension=Math.max(0,length-move.reach)
      // Bei kurzer Distanz Platz zum Anwinkeln des Ellbogens lassen.
      const shift=drive*lerp(-.10*sprint*gait,move.step*(1-.31*sprint*gait),smoothstep(length,.45,.65))
      // Nur das Becken verlagern. Die beiden Fussknochen sind am Root
      // befestigt und bleiben vom Vorschub des Oberkörpers unabhängig.
      body.position.z+=shift+.025*guard+.024*miss-.038*kick
      body.position.x+=guard*(.019*sway+.031*side*wind)-.024*twist
      body.position.y-=.115*load+.046*player.pivot+.042*stop+.088*player.takeoff
        +.036*wind+(.056+.008*sway)*guard+.026*drive
      if(aim) body.position.applyAxisAngle(up,aim)
      tilt(body,0,.065*twist+aim,-lean)
      tilt(hips,pitch+.018*breath+(.024+1.74*extension)*drive,turn*.43+.1*player.turnLean,.035*sway+.038*side*wind)
      tilt(chest,.012*breath-.168*strike+.12*kick,-.124*twist+turn*.74+.23*player.shoulder*(1-drive),
        .024*sway-side*.083*strike+.44*player.contact)
      const glance=(1-guard)*(player.glance+.155*Math.sin(clock*.87)*smoothstep(Math.sin(clock*.64),.49,.93)*(1-gait))
      tilt(neck,-.7*pitch-.018*breath+.23*strike,
        .049*twist+.31*player.turnLean-turn*.72+glance,.45*lean+side*.04*strike)
      for(const limb of limbs) {
        const {side:s,thigh,knee,foot,arm,elbow,hand}=limb
        const active=s===side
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
          const land=Math.max(stance,plant,stop,load,player.pivot)
          if(land>.001) {
            root.worldToLocal(foot.getWorldPosition(target))
            const stride=lerp(MOVEMENT.walkStride,MOVEMENT.runStride,sprint)
            target.x=lerp(target.x,.107*s,plant)
            target.y=lerp(target.y,.023,plant)
            target.z=lerp(target.z,(phase-duration*.5)*stride-.074,plant)
            target.x=lerp(target.x,s*(.121+.067*step),stance)
            target.y=lerp(target.y,.023,stance)+.055*Math.sin(step*Math.PI)
            target.z=lerp(target.z,-.062+.213*step,stance)
            if(s===player.stopSide) {
              target.y+=.075*stop
              target.z-=.105*stop
            }
            root.localToWorld(target)
            foot.position.copy(foot.parent.worldToLocal(target))
            root.worldToLocal(foot.getWorldPosition(target))
            target.y+=.097
            target.z-=.015
            reach(thigh,knee,.433,.41,s*.25,0,-1,Math.min(1,land*2))
            if(step) foot.rotateZ(.28*step+.19*drive)
          }
          tilt(arm,.18*player.brace+.14*stop,.14*player.shoulder,s*player.pivot*.22)
        }
        if(!guard) continue
        for(const digit of limb.digits) digit.rotateX(-1.08*guard)
        limb.thumb.rotateX(-.59*guard)
        if(active && punch) {
          fist(target,age,id,punch.hit,punch.reach)
          // fist() liefert den Knöchel. Die Arm-IK braucht das Handgelenk
          // hinter diesem Punkt in der jeweiligen Drehung der Faust.
          const pitch=-.59-.98*strike,yaw=move.hook?side*.54*strike:0
          direction.copy(limb.knuckle).applyEuler(euler.set(pitch,yaw,0,'YXZ'))
          end.set(0,0,-.139-.074*wind)
          target.sub(end.lerp(direction,smoothstep(strike,.35,.82)))
          if(aim) target.applyAxisAngle(up,aim)
          reach(arm,elbow,.182,.235,side,move.hook?-.18:-.73,.17,guard)
          orient(hand,pitch,yaw+aim,guard)
        } else {
          target.set(s*.196,1.335+.074*strike+.018*sway,-.243)
          if(aim) target.applyAxisAngle(up,aim)
          reach(arm,elbow,.182,.235,s*.47,-1,.05,guard)
          orient(hand,-.59,aim,guard)
        }
      }
    }
  }
}
