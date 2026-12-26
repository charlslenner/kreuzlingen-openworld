import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { Car } from '../src/car.js'
import { CollisionWorld } from '../src/collision.js'
import { ChunkManager } from '../src/chunks.js'
import { createIndex } from '../src/spatial.js'
import { createHalden } from '../src/halden.js'
import { HALDEN, haldenLocal, haldenWorld } from '../src/haldenSite.js'
import { rampHeight } from '../src/haldenLevels.js'
import { terrain, worldY } from '../src/terrain.js'

const index=createIndex()
for(const hz of [30,60,120]) test('Haldenstrasse 7 · mit dem Auto durch das Tor und um die Kurve bei '+hz+' Hz',t=>{
  const scene=new Scene(),world=new CollisionWorld(),car=new Car()
  const chunks=new ChunkManager(scene,world,{index})
  const house=createHalden(scene,world,()=>({ready:Promise.resolve(),update(){},dispose(){}}))
  t.after(()=>{house.dispose();chunks.dispose()})
  const session={subject:car,vehicles:[car],input:{},driving:true}
  const dt=1/hz,p=car.position
  const [x,z]=haldenWorld(-9.5,-11.75)
  p.set(x,0,z)
  car.yaw=HALDEN.yaw-Math.PI/2
  chunks.plan(p)
  house.update(0,session)
  const [u,v]=haldenWorld(17.72,-11.75)
  const free=()=>world.clearBox(u,v,HALDEN.yaw, .1,car.spec.halfWidth,car.spec.height,
    car.owner,HALDEN.y-3.43-terrain(u,v))
  assert.ok(!free())

  function tick(controls) {
    chunks.plan(p,car.velocity)
    house.update(dt,session)
    car.update(dt,controls,world,chunks)
    const [a,b]=haldenLocal(p.x,p.z)
    const h=worldY(p)-HALDEN.y
    if(a> -7) assert.ok(Math.abs(h-rampHeight(a))<.1,'Bodenkontakt bei '+[a,b,h])
    assert.ok(!car.impact,'Aufprall bei '+[a,b,h])
    if(Math.abs(a-17.72)<car.spec.halfLength) assert.ok(free())
    return [a,b]
  }
  let a=-9.5,b=-11.75
  for(let i=0;i<hz*24 && b< -1;i++) {
    const steer=a<19.3?0:Math.min(1,Math.max(-1,(car.yaw-HALDEN.yaw+Math.PI)*2))
    ;[a,b]=tick({gas:car.speed<2.35,steer})
  }
  assert.ok(b>=-1,'Fahrt endete bei '+[a,b,car.yaw-HALDEN.yaw])
  for(let i=0;i<hz*5;i++) tick({handbrake:true})
  assert.equal(car.speed,0)
  assert.equal(free(),false)
  assert.match(house.location,/UG/)
})
