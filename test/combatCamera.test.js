import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Scene, Vector3 } from 'three'
import { FollowCamera } from '../src/camera.js'
import { CollisionWorld } from '../src/collision.js'
import { station } from '../src/station.js'
import { Player } from '../src/player.js'
import { CAMERA } from '../src/config.js'
import { worldY } from '../src/terrain.js'

function scene() {
  const world=new CollisionWorld(),canvas=new Proxy({},{get:()=>()=>canvas})
  globalThis.document={createElement:()=>({getContext:()=>canvas})}
  try { station(new Scene(),world) } finally { delete globalThis.document }
  return world
}

test('Am Fenster und zwischen Regalen findet die Kamera auf beiden Formaten eine freie Seite',()=>{
  const world=scene(),player=new Player()
  for(const aspect of [852/393,393/852,16/9]) for(const steps of [[1/30],[1/60],[1/120],[.012,.055,.019,.009]]) {
    // Querung, Fensterregal, freies Glas hinter der Kasse und Aussenseite.
    for(const [x,z,yaw,inside] of [[-3.14,-2.8,Math.PI,true],[-3.14,-1.15,0,true],
      [-8.1,-1.302,Math.PI,true],[1.94,.6,Math.PI,false]]) {
      const camera=new PerspectiveCamera(58,aspect,.1,500),follow=new FollowCamera(camera,world)
      player.reset({x,z,yaw})
      follow.reset(player)
      const q={x,z:z-.95*Math.cos(yaw)}
      for(const p of [player.position,q]) assert.ok(world.clearBox(p.x,p.z,0,.25,.25,1.74))
      let side=0
      for(let i=0,t=0;t<.8;i++) {
        const dt=steps[i%steps.length],before=follow.swivel
        const hidden=follow.update(dt,player,inside,false,null,{hp:100,pose:q})
        assert.ok(Math.abs(follow.swivel-before)<=dt*9+1e-6)
        assert.ok(world.sight(follow.focus,follow.direction,follow.distance)>=follow.distance-.001)
        t+=dt
        if(t<.18) continue
        assert.ok(!hidden,[x,z,t,aspect].join())
        camera.updateMatrixWorld()
        for(const p of [player.position,q]) {
          const screen=new Vector3(p.x,worldY(p)+1.22,p.z).project(camera)
          assert.ok(Math.abs(screen.x)<.82 && Math.abs(screen.y)<1 && screen.z<1,[x,z,t,aspect,screen.x].join())
        }
        if(!side) side=Math.sign(follow.swivel)
        assert.equal(Math.sign(follow.swivel),side)
      }
    }
  }
})

test('Freies Schwenken übernimmt den sichtbaren Winkel, Kampfende und Einsteigen lösen die Hilfe',()=>{
  const w=new CollisionWorld(),p=new Player(),f=new FollowCamera(new PerspectiveCamera(),w)
  p.reset({x:0,z:0,yaw:0})
  f.reset(p)
  const target={hp:100,pose:{x:0,z:-.95}}
  const frame=()=>f.update(1/60,p,false,false,null,target)
  for(let i=0;i<30;i++) frame()
  const view=f.swivel+f.yaw
  assert.ok(Math.abs(view)>.3)
  f.beginLook()
  f.drag(48,0)
  for(let i=0;i<30;i++) frame()
  assert.ok(Math.abs(f.yaw-(view-48*CAMERA.drag))<1e-6)
  assert.equal(f.swivel,0)
  f.endLook()
  target.hp=0
  for(let i=0;i<160;i++) frame()
  assert.equal(f.fight,0)
  assert.ok(Math.abs(f.distance-CAMERA.walk)<.001)
  assert.ok(Math.abs(f.focus.y-p.worldY-1.62)<.001)
  target.hp=100
  frame()
  f.switchMode(true)
  assert.equal(f.fight,0)
  assert.equal(f.swivel,0)
})
