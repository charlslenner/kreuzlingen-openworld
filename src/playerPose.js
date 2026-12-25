import { Euler, MathUtils, Quaternion, Vector3 } from 'three'
import { punchWeight } from './combat.js'
import { motorcyclePose } from './motorcyclePose.js'

export function playerPose(root,model) {
  const bone=name=>model.getObjectByName(name)
  const chest=bone('Chest'),body=bone('Body'),neck=bone('Neck'),hips=bone('Hips')
  const limbs=[-1,1].map(side=>{
    const suffix=side<0?'L':'R'
    return {side, arm:bone('UpperArm'+suffix), elbow:bone('LowerArm'+suffix), hand:bone('Wrist'+suffix),
      foot:bone('Foot'+suffix), footHome:new Vector3(),
      thigh:bone('UpperLeg'+suffix), knee:bone('LowerLeg'+suffix)}
  })
  const changed=[chest,body,neck,hips,...limbs.flatMap(({arm,elbow,thigh,knee,foot,hand})=>[arm,elbow,thigh,knee,foot,hand])]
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
        const {age,side}=punch
        const strike=punchWeight(age)
        const wind=MathUtils.smoothstep(age,0,.095)*(1-MathUtils.smoothstep(age,.095,.18))
        chest.quaternion.premultiply(rotation.setFromEuler(euler.set(-.075*strike,
          -side*(.45*strike-.27*wind),-side*.075*strike)))
        root.position.x+=Math.cos(root.rotation.y)*side*.035*strike
        root.position.z-=Math.sin(root.rotation.y)*side*.035*strike
        const limb=limbs[side<0?0:1]
        target.set(side*MathUtils.lerp(.23,.115,strike),1.32+.075*strike,-.25-.25*strike)
        reach(limb.arm,limb.elbow,.182,.235,side,-1,.1,Math.max(wind,strike))
      }
    }
  }
}
