import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene, Vector3 } from 'three'
import { loewen, mamma, roads, untersee } from '../src/area.js'
import { ChunkManager } from '../src/chunks.js'
import { CollisionWorld } from '../src/collision.js'
import { createIndex } from '../src/spatial.js'
import { terrain } from '../src/terrain.js'
import { kerbProfile } from '../src/kerbProfile.js'
import { Player } from '../src/player.js'
import { Car } from '../src/car.js'

const {at,segments,ring,arms,plaza,fust,tell}=mamma
const index=createIndex()

test('Bachstrasse schliesst am unveränderten Plaza-Südarm an',()=>{
  assert.equal(segments.size,41)
  for(const road of segments) {
    assert.ok(roads.includes(road))
    assert.ok(!loewen.segments.has(road)&&!untersee.segments.has(road))
  }
  assert.deepEqual(at(0),ring)
  assert.equal(plaza,loewen.exits[1])
  assert.deepEqual(mamma.nodes.at(-1),plaza.point(plaza.length,0))
  assert.ok(terrain(...ring)>terrain(...mamma.nodes.at(-1))+5)
})

test('Fussgängerstreifen, drei Kreiselarme und Einmündungen sind durchgängig',()=>{
  const world=new CollisionWorld(),chunks=new ChunkManager(new Scene(),world,{index})
  function check(point,s,d,w,l) {
    const [x,z]=point(s,d),[u,v]=point(s+.01,d)
    chunks.plan({x,z})
    assert.ok(world.clearBox(x,z,Math.atan2(u-x,v-z),w,l,1.82),'Blockiert bei '+[x,z])
  }
  for(const [point,s] of [[at,18.3],[at,159],[fust.point,10.1],[plaza.point,19.9],
    [arms[0].point,18.3],[arms[1].point,18.3]]) {
    for(let d=-5.2;d<=5.2;d+=.2) check(point,s,d,.33,.33)
  }
  for(const e of [...arms,plaza,tell,fust]) {
    const single=e===arms[2]||e===tell
    for(let s=e===fust||e===tell?5:11;s<e.length;s+=.25) {
      for(const d of single?[0]:[-2.21,2.21]) check(e.point,s,d,1.06,2.32)
    }
  }
  chunks.plan({x:ring[0],z:ring[1]})
  assert.ok(!world.clearBox(...ring,0,.45,.45,1.8))
  assert.ok(kerbProfile(world,...at(18.3,-5.1),.32)<.015)
  assert.ok(kerbProfile(world,...at(61,-4.43),.32)>.05)
  chunks.dispose()
  assert.equal(world.cells.size,0)
  assert.equal(world.kerbs.size,0)
})

// Mit der normalen Physik durch die Kurve und an den Schutzinseln vorbei.
// Die Fusswege umgehen auf beiden Seiten die Baumgruben und die Parkbucht.
test('Beide Fahrspuren und beide Trottoirs von Mamma Mia bis zum Plaza',()=>{
  const paths=[
    [[13,-2.44],[264,-2.44]],
    [[264,2.44],[13,2.44]],
    [[17,-7.48],[96,-7.48],[102,-10.4],[111,-9.45],[114,-6.85],[149,-6.85],[160,-6.21],[249,-6.21]],
    [[249,5.59],[227,5.59],[215,6.35],[208,8.39],[165,8.39],[159,7.15],
      [149,5.63],[133,5.63],[90,6.11],[70,6.36],[21,7.22]]
  ]
  const world=new CollisionWorld(),chunks=new ChunkManager(new Scene(),world,{index})
  for(const [k,knots] of paths.entries()) {
    const path=[]
    for(let j=1;j<knots.length;j++) {
      const [a,l]=knots[j-1],[b,r]=knots[j],count=Math.abs(b-a)*4
      for(let t=0;t<count;t++) {
        const [x,z]=at(a+(b-a)*t/count,l+(r-l)*t/count)
        path.push(new Vector3(x,0,z))
      }
    }
    const car=k<2,body=car?new Car():new Player()
    const {x,z}=path[0],yaw=Math.atan2(x-path[4].x,z-path[4].z)
    if(car) {
      body.position.set(x,0,z)
      body.yaw=yaw
    } else body.reset({x,z,yaw})
    const input={axes:()=>({forward:1,right:0})}
    let i=0
    for(let t=0;t<3400&&i<path.length-3;t++) {
      const p=body.position
      while(i+1<path.length&&p.distanceTo(path[i+1])<p.distanceTo(path[i])) i++
      const target=path[Math.min(path.length-1,i+(car?18:3))]
      const angle=Math.atan2(p.x-target.x,p.z-target.z)
      chunks.plan(p,body.velocity)
      if(car) {
        input.gas=body.speed<8.33
        input.steer=Math.max(-1,Math.min(1,Math.sin(body.yaw-angle)*3.4))
        body.update(1/30,input,world,chunks)
      } else body.update(1/30,input,angle,world)
      assert.ok(p.distanceTo(path[i])<(car?1.1:.5),'Spur '+k+' bei '+mamma.local([p.x,p.z]))
      assert.equal(p.y,0)
    }
    assert.ok(i>=path.length-3,'Stillstand auf Spur '+k+' bei '+i)
  }
  chunks.dispose()
  assert.equal(world.cells.size,0)
})
