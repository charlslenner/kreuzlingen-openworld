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
  let mixer, actions, pose, gait=0, sprint=0, flight=0, clock=0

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
      actions=clips.map(clip=>mixer.clipAction(clip).play())
    },
    draw(player,dt,hidden) {
      if(!mixer) return drawFallback(player,dt,hidden)
      pose.restore()
      fallback.visible=false
      root.visible=!hidden
      if(hidden) return
      const ride=player.ride
      // Der niedrige Dachbogen des Coupés erfordert eine tiefere Sitzhaltung.
      root.scale.y=ride?.car?1-(ride.seatY<.46?.16:.046)*ride.blend:1
      if(ride) root.position.set(ride.x,ride.y,ride.z)
      else root.position.copy(player.position)
      root.position.y=worldY(ride??player.position)
      root.rotation.set(ride?.pitch??player.incline??0,ride?.yaw ?? player.yaw,-(ride?.lean ?? 0),'YXZ')
      if(player.crash) {
        const {side,fall,lift}=player.crash
        const angle=fall*1.46
        const offset=side*.83*Math.sin(angle)
        root.rotation.z=-angle*side
        root.position.x-=Math.cos(player.yaw)*offset
        root.position.z+=Math.sin(player.yaw)*offset
        root.position.y+=lift+.226*Math.sin(angle)
      }
      // Der linke Fuss setzt im Laufclip eine halbe Periode später auf.
      // Beim Beschleunigen bleibt der stützende Fuss deshalb derselbe.
      const {damp,smoothstep,clamp}=T.MathUtils
      clock+=dt
      gait=ride?0:damp(gait,smoothstep(player.speed,.05,1.7),20,dt)
      sprint=damp(sprint,smoothstep(player.speed,MOVEMENT.walk,MOVEMENT.run),13,dt)
      flight=ride?0:damp(flight,player.grounded?0:1,24,dt)
      const phase=player.phase/(2*Math.PI)
      const [idle,walk,run,jump]=actions
      idle.time=clock%idle.getClip().duration
      walk.time=((phase+.065)%1)*walk.getClip().duration
      run.time=((phase+.5)%1)*run.getClip().duration
      const arc=clamp(.5-player.velocity.y/(2*MOVEMENT.jumpSpeed),0,1)
      jump.time=(player.grounded?.96:.16+.78*arc)*jump.getClip().duration
      idle.setEffectiveWeight((1-gait)*(1-flight))
      walk.setEffectiveWeight(gait*(1-sprint)*(1-flight))
      run.setEffectiveWeight(gait*sprint*(1-flight))
      jump.setEffectiveWeight(flight)
      mixer.update(0)
      pose.draw(player.punch,ride,player,clock,gait,sprint,flight)
    }
  }
}
