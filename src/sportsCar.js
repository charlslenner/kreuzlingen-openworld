import * as T from 'three'
import { wheelHeight } from './roadSurface.js'
import { CAR } from './config.js'
import { createCarModel } from './carModel.js'
import { canvasTexture } from './geometry.js'

export function sportsCar(scene) {
  const fallback=new T.Group()
  scene.add(fallback)
  const drawFallback=createCarModel(fallback)
  const root=new T.Group()
  scene.add(root)
  let wheels

  return {
    install({scene:model}) {
      const corners=['FrontLeft','FrontRight','RearLeft','RearRight'].map(name=>{
        const pivot=model.getObjectByName(name)
        const hub=pivot?.getObjectByName(name+'_Roll')
        if(!hub) throw new Error('Fahrzeugrad fehlt: '+name)
        return {pivot,hub,front:name.startsWith('Front')}
      })
      // A small, static sky map for the car's materials. The world lighting stays local to the scene.
      const reflection=canvasTexture(128,64,ctx=>{
        const sky=ctx.createLinearGradient(0,0,0,64)
        for(const [at,color] of [[0,'#6c91b8'],[.36,'#a8bfd5'],[.49,'#e4e6dc'],[.53,'#6f7164'],[1,'#343636']])
          sky.addColorStop(at,color)
        ctx.fillStyle=sky
        ctx.fillRect(0,0,128,64)
        const sun=ctx.createRadialGradient(34,17,0,34,17,18)
        sun.addColorStop(0,'#fff6df')
        sun.addColorStop(1,'#fff6df00')
        ctx.fillStyle=sun
        ctx.fillRect(16,0,36,35)
      })
      reflection.mapping=T.EquirectangularReflectionMapping
      model.traverse(node=>{
        if(!node.isMesh) return
        node.receiveShadow=true
        for(const material of [node.material].flat()) {
          material.envMap=reflection
          material.envMapIntensity=.8
        }
      })
      // Reuse the ground contact shadow for both models.
      const shade=fallback.getObjectByName('Fahrzeug-Kontaktschatten')
      root.add(model,shade)
      root.visible=false
      wheels=corners
    },
    draw(car,visible) {
      if(!wheels) return drawFallback(car,visible)
      fallback.visible=false
      root.visible=visible
      if(!visible) return
      root.position.copy(car.position)
      root.position.y=car.contact
      root.rotation.set(car.pitch,car.yaw,car.bank,'YXZ')
      for(const {pivot,hub,front} of wheels) {
        pivot.position.y=wheelHeight(car,pivot.position,CAR.tyreRadius)
        if(front) pivot.rotation.y=car.steer
        hub.rotation.x=car.roll
      }
    }
  }
}
