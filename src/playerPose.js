import { Euler, MathUtils, Quaternion, Vector3 } from 'three'
import { fist, punches, punchWeight } from './strike.js'
import { motorcyclePose } from './motorcyclePose.js'

export function playerPose(root,model) {
  const bone=name=>model.getObjectByName(name)
  const chest=bone('Chest'),body=bone('Body'),neck=bone('Neck'),hips=bone('Hips')
  const limbs=[-1,1].map(side=>{
    const suffix=side<0?'L':'R'
    return {side, arm:bone('UpperArm'+suffix), elbow:bone('LowerArm'+suffix), hand:bone('Wrist'+suffix),
      foot:bone('Foot'+suffix), footHome:new Vector3(),
      thigh:bone('UpperLeg'+suffix), knee:bone('LowerLeg'+suffix),
      digits:['Index','Middle','Ring','Pinky'].flatMap(f=>[2,3,4].map(i=>bone(f+i+suffix))),
      thumb:bone('Thumb2'+suffix)}
  })
  const changed=[chest,body,neck,hips,...limbs.flatMap(({arm,elbow,thigh,knee,foot,hand})=>[arm,elbow,thigh,knee,foot,hand])]
  for(const {digits,thumb} of limbs) changed.push(...digits,thumb)
  const saved=changed.map(()=>new Quaternion())
  let posed=false,bodyY=0
  const start=new Vector3(),axis=new Vector3(),pole=new Vector3(),end=new Vector3(),
    bend=new Vector3(),target=new Vector3(),current=new Vector3(),direction=new Vector3()
  const parent=new Quaternion(), rotation=new Quaternion(), euler=new Euler()
  const up=new Vector3(0,1,0)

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

  // Der innere Fuss geht vor der Hüfte in den Fussraum. Der äussere
  // bleibt bis zum Absetzen des Gewichts neben dem Schweller am Boden.
  function drivingPose({blend:b,side:door,seatY,handle,handleY,steer},clock) {
    const {smoothstep,lerp}=MathUtils
    const duck=Math.sin(b*Math.PI)
    body.position.y=lerp(body.position.y,seatY,smoothstep(b,0,.72))-.125*duck-.044*handle
    const low=seatY<.46
    tilt(hips,.64*duck+.34*handle+(low?.31:.12)*b,-.45*door*duck,.04*steer)
    tilt(chest,.18*duck,-.21*door*handle,0)
    tilt(neck,-.28*duck-.15*b,steer*.61*b+.025*Math.sin(clock*1.7),0)
    for(const {side,arm,elbow,hand,thigh,knee,foot} of limbs) {
      const inner=side!==door,step=inner?smoothstep(b,0,.61):smoothstep(b,.39,1)
      const lift=Math.sin(Math.PI*step),weight=Math.max(step,duck)
      target.set(side*.132+door*(inner?.12:.42)*lift,
        lerp(.094,Math.max(.295,seatY-.314),step)+.19*lift,
        -.047-.546*step-.12*lift)
      reach(thigh,knee,.433,.41,side*.24,1,-1,weight)
      knee.localToWorld(current.set(0,.41,0))
      foot.parent.worldToLocal(current)
      current.y-=.066
      foot.position.lerp(current,smoothstep(weight,0,.18))
      orient(foot,Math.PI/2+.25*step,Math.PI-side*.08,weight)

      const grip=inner?0:handle
      const wheel=smoothstep(b,inner?.18:.46,1)
      if(grip) {
        target.set(side*.174,handleY+.058,-.447)
        reach(arm,elbow,.182,.235,side,-1,.24,grip)
        orient(hand,-2.17,0,grip)
      } else {
        const a=steer*.83
        target.set(side*.147*Math.cos(a),seatY+.36+side*.147*Math.sin(a),low?-.236:-.297)
        reach(arm,elbow,.182,.235,side*.56,-1,.29,wheel)
        orient(hand,-1.68,0,wheel)
      }
    }
  }
  return {
    restore() {
      rider.restore()
      if(!posed) return
      body.position.y=bodyY
      for(const limb of limbs) limb.foot.position.copy(limb.footHome)
      changed.forEach((joint,i)=>joint.quaternion.copy(saved[i]))
      posed=false
    },
    draw(punch,ride,player,clock,gait,sprint,flight=0) {
      bodyY=body.position.y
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
      const breath=Math.sin(clock*2.25)*(1-gait)
      const shift=Math.sin(clock*1.21)*(1-gait)
      const load=Math.sin(Math.PI*player.landing)*player.landing
      const twist=Math.sin(player.phase)*gait
      const lean=player.turnLean*.15
      const pitch=.095*sprint*gait-.08*player.brace+.19*load
      // Die separaten Fussknochen des Sprungclips stehen in der Grundpose.
      // In der Luft an den Knöchel führen, beim Einfedern am Boden lassen.
      body.position.y-=.095*load
      tilt(body,0,.035*twist,-lean)
      for(const {side,thigh,knee,foot} of limbs) {
        if(!player.grounded && flight>.001) {
          knee.localToWorld(target.set(0,.41,0))
          foot.parent.worldToLocal(target)
          target.y-=.09
          foot.position.lerp(target,MathUtils.smoothstep(flight,0,.77))
        } else if(load>.001) {
          root.worldToLocal(foot.getWorldPosition(target))
          target.y+=.096
          reach(thigh,knee,.433,.41,side*.16,0,-1,Math.min(1,load*2))
        }
      }
      tilt(hips,pitch+.018*breath,0,.035*shift)
      tilt(chest,.012*breath,-.08*twist,.024*shift)
      tilt(neck,-.7*pitch-.018*breath,.038*twist+.08*player.turnLean,.45*lean)
      if(punch) {
        const {age,side,id=0}=punch,move=punches[id]
        const {smoothstep}=MathUtils
        const strike=punchWeight(age,id)
        const wind=smoothstep(age,0,move.peak*.46)*(1-smoothstep(age,move.peak*.46,move.peak))
        const guard=smoothstep(age,0,.115)*(1-smoothstep(age,.32,.595))
        const drive=smoothstep(age,.045,move.peak)*(1-smoothstep(age,move.peak+.06,.55))
        const shift=move.step*drive*(1-.52*gait)
        const turn=side*(move.turn*strike-.23*wind)
        body.position.y-=.043*wind+.023*guard
        tilt(hips,-.17*drive,turn*.43,.038*side*wind)
        tilt(chest,-.168*strike,turn*.74,-side*.083*strike)
        tilt(neck,.23*strike,-turn*.72,side*.04*strike)
        root.position.x-=Math.sin(root.rotation.y)*shift
        root.position.z-=Math.cos(root.rotation.y)*shift
        for(const limb of limbs) {
          const active=limb.side===side
          const grip=Math.max(guard,wind)
          for(const digit of limb.digits) digit.rotateX(-1.08*grip)
          limb.thumb.rotateX(-.59*grip)
          if(player.grounded && gait<.68) {
            const footStep=active?drive:smoothstep(age,.09,.26)*(1-smoothstep(age,.36,.56))
            const flex=.13*guard+.17*wind
            const lift=.038*Math.sin(footStep*Math.PI)
            tilt(limb.thigh,-flex+(active?.13:-.07)*footStep,0,0)
            tilt(limb.knee,flex*1.46,0,0)
            limb.foot.position.y+=lift
          }
          if(active) {
            fist(target,age,id)
            target.z+=.139+shift
            reach(limb.arm,limb.elbow,.182,.235,side,move.hook?-.18:-.73,.17,Math.max(guard,wind))
            orient(limb.hand,-1.57,move.hook?side*.54:0,guard)
          } else {
            target.set(-side*.197,1.336+.093*strike,-.254)
            reach(limb.arm,limb.elbow,.182,.235,-side*.47,-1,.05,guard)
            orient(limb.hand,-.59,0,guard)
          }
        }
      }
    }
  }
}
