import { Euler, MathUtils, Quaternion, Vector3 } from 'three'
import { punchWeight } from './combat.js'
import { riderSeatZ, scooterGrip } from './scooterModel.js'
import { SCOOTER } from './config.js'

export function playerPose(root,model) {
  const bone=name=>model.getObjectByName(name)
  const chest=bone('Chest'),body=bone('Body')
  const limbs=[-1,1].map(side=>{
    const suffix=side<0?'L':'R'
    return {side, arm:bone('UpperArm'+suffix), elbow:bone('LowerArm'+suffix),
      hand:bone('Wrist'+suffix), thigh:bone('UpperLeg'+suffix), knee:bone('LowerLeg'+suffix)}
  })
  const changed=[chest,body,...limbs.flatMap(({arm,elbow,thigh,knee})=>[arm,elbow,thigh,knee])]
  const saved=changed.map(()=>new Quaternion())
  let posed=false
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

  return {
    restore() {
      if(!posed) return
      changed.forEach((joint,i)=>joint.quaternion.copy(saved[i]))
      posed=false
    },
    draw(punch,ride) {
      if(!punch && !ride) return
      changed.forEach((joint,i)=>saved[i].copy(joint.quaternion))
      posed=true
      if(ride) {
        const {blend,lift,side:mountSide,steer}=ride
        root.position.y+=.03*blend+.055*lift
        body.quaternion.premultiply(rotation.setFromEuler(euler.set(.65*blend,0,0)))
        for(const {side,arm,elbow,thigh,knee} of limbs) {
          const gripX=-side*scooterGrip.x, gripZ=scooterGrip.z-SCOOTER.wheelbase/2
          const c=Math.cos(steer),s=Math.sin(steer)
          target.set(-(gripX*c+gripZ*s),scooterGrip.y-.015,
            -(gripZ*c-gripX*s+SCOOTER.wheelbase/2-riderSeatZ))
          reach(arm,elbow,.182,.235,side,-1,.1,blend)
          const swing=side===mountSide ? 0 : lift
          target.set(side*(.16+.12*swing),.405+.44*swing,-.47)
          reach(thigh,knee,.433,.41,side*.25,0,-1,Math.max(blend,swing))
        }
      } else {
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
