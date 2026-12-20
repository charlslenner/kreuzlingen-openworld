import * as T from 'three'
import { worldY } from './terrain.js'
import { MOVEMENT } from './config.js'
import { createAvatar } from './avatar.js'
import { playerPose } from './playerPose.js'

export function characterModel(scene) {
  const fallback=new T.Group()
  scene.add(fallback)
  const drawFallback=createAvatar(fallback)
  const root=new T.Group()
  scene.add(root)
  let mixer, actions, active, pose

  return {
    install({scene:model,animations}) {
      const clips=['Idle','Walk','Run','Jump'].map(name=>T.AnimationClip.findByName(animations,name))
      if(clips.some(clip=>!clip)) throw new Error('Bewegungsanimation fehlt')
      model.rotation.y=Math.PI
      model.traverse(node=>{
        if(!node.isSkinnedMesh) return
        node.receiveShadow=true
        // The mesh can leave its bind-pose bounds during a jump.
        node.frustumCulled=false
      })
      root.add(model)
      root.visible=false
      mixer=new T.AnimationMixer(model)
      pose=playerPose(root,model)
      actions=clips.map(clip=>mixer.clipAction(clip))
      actions[3].setLoop(T.LoopOnce,1)
      actions[3].clampWhenFinished=true
    },
    draw(player,dt,hidden) {
      if(!mixer) return drawFallback(player,dt,hidden)
      pose.restore()
      fallback.visible=false
      root.visible=!hidden
      if(hidden) return
      const ride=player.ride
      if(ride) root.position.set(ride.x,ride.y,ride.z)
      else root.position.copy(player.position)
      root.position.y=worldY(ride??player.position)
      root.rotation.set(ride?.pitch??player.incline??0,ride?.yaw ?? player.yaw,-(ride?.lean ?? 0),'YXZ')
      const next=actions[ride ? 0 : !player.grounded ? 3 : player.speed<.15 ? 0 :
        player.speed>MOVEMENT.walk*1.35 ? 2 : 1]
      if(next!==active) {
        active?.fadeOut(.13)
        next.reset().setEffectiveWeight(1).fadeIn(.13).play()
        active=next
      }
      if(next===actions[1]) next.setEffectiveTimeScale(T.MathUtils.clamp(player.speed/MOVEMENT.walk,.3,1.35))
      if(next===actions[2]) next.setEffectiveTimeScale(T.MathUtils.clamp(player.speed/MOVEMENT.run,.65,1.12))
      mixer.update(dt)
      pose.draw(player.punch,ride)
    }
  }
}
