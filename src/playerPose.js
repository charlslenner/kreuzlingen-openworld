import { Euler, MathUtils, Quaternion, Vector3 } from 'three'
import { punchWeight } from './combat.js'
import { motorcyclePose } from './motorcyclePose.js'

export function playerPose(root,model) {
  const bone=name=>model.getObjectByName(name)
  const chest=bone('Chest'),body=bone('Body'),neck=bone('Neck'),hips=bone('Hips')
  const limbs=[-1,1].map(side=>{
    const suffix=side<0?'L':'R'
    return {side, arm:bone('UpperArm'+suffix), elbow:bone('LowerArm'+suffix),
      foot:bone('Foot'+suffix), footHome:new Vector3(),
      thigh:bone('UpperLeg'+suffix), knee:bone('LowerLeg'+suffix)}
  })
  const changed=[chest,body,neck,hips,...limbs.flatMap(({arm,elbow,thigh,knee})=>[arm,elbow,thigh,knee])]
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
        rider.draw(ride)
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
