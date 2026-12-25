import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { Scene,Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { characterModel } from '../src/characterModel.js'
import { CollisionWorld } from '../src/collision.js'
import { COMBAT } from '../src/config.js'
import { Player } from '../src/player.js'
import { closes,opens,punches,punchReach } from '../src/strike.js'

test('Beim Nachsetzen bleibt der Ballen stehen, dann setzt der Vorderfuss auf und der hintere folgt',async()=>{
  globalThis.self=globalThis
  globalThis.createImageBitmap=async()=>({width:1,height:1})
  try {
    const bytes=await readFile(new URL('../src/models/spielfigur.glb',import.meta.url))
    const glb=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
      .parseAsync(Uint8Array.from(bytes).buffer,'')
    const model=characterModel(new Scene()),p=new Player()
    model.install(glb)
    const point=(name,y=0,z=0)=>glb.scene.getObjectByName(name).localToWorld(new Vector3(0,y,z))
    const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
    const input={axes:()=>({forward:0,right:0})}
    for(const hz of [30,60,120]) for(const startGuard of [0,1]) {
      for(const [id,step,yaw,aim,blocked] of [
        [0,.06,-1.4,.25,false],[1,COMBAT.step,.4,-.32,false],
        [5,COMBAT.longStep,2.7,.34,false],[5,COMBAT.longStep,0,0,true]
      ]) {
        const world=new CollisionWorld(),dt=1/hz
        if(blocked) world.box(0,-.405,.88,.015,.62)
        p.reset({x:0,z:0,yaw})
        p.guard=startGuard
        model.draw(p,dt,false)
        const toe=point('FootR',.22,.024),front=point('FootL')
        const dx=-Math.sin(yaw+aim),dz=-Math.cos(yaw+aim)
        const npc={hp:100,pose:{x:dx*1.25,y:0,z:dz*1.25}}
        const strike=p.punch={age:0,id,side:id%2?1:-1,reach:punchReach(id,1.25),
          startGuard,aim,step,travel:0,stepEnd:opens(id),dx,dz,initialDistance:1.25,target:()=>npc}
        let lifted=0,follow=0
        for(let i=1;i<=hz*.6;i++) {
          p.update(dt,input,yaw,world)
          const t=strike.age=i*dt
          p.guard=Math.min(1,startGuard+10*t)
          model.draw(p,dt,false)
          const left=point('FootL'),rightToe=point('FootR',.22,.024)
          // Die Knochen sind im GLB getrennt. Die errechnete Fusswurzel
          // muss trotzdem am unveränderten Ende des Schienbeins liegen.
          for(const side of ['L','R']) {
            const ankle=point('LowerLeg'+side,.41),shoe=point('Foot'+side,.015,-.097)
            assert.ok(ankle.distanceTo(shoe)<.008)
            assert.ok(Math.abs(point('UpperLeg'+side).distanceTo(point('LowerLeg'+side))-.433)<.001)
          }
          if(t<opens(id)) lifted=Math.max(lifted,left.y-p.worldY)
          else {
            assert.ok(Math.abs(left.y-p.worldY-.027)<.005)
            assert.ok(Math.abs(flat(left,front)-strike.travel)<.003)
          }
          if(t<=closes(id)) {
            assert.ok(flat(rightToe,toe)<.004)
            assert.ok(Math.abs(rightToe.y-p.worldY)<.009)
          } else follow=Math.max(follow,rightToe.y-p.worldY)
        }
        assert.ok(lifted>.05 && follow>.043)
        assert.ok(blocked ? strike.travel>.05 && strike.travel<.1 : Math.abs(strike.travel-step)<.001)
        const rear=point('FootR')
        p.punch=null
        model.draw(p,dt,false)
        assert.ok(point('FootR').distanceTo(rear)<.004)
      }
    }
  } finally {
    delete globalThis.self
    delete globalThis.createImageBitmap
  }
})
