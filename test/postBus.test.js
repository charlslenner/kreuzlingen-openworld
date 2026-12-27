import test from 'node:test'
import assert from 'node:assert/strict'
import { places } from '../src/area.js'
import { CollisionWorld } from '../src/collision.js'
import { createIndex } from '../src/spatial.js'
import { registerObstacles } from '../src/neighbourhood.js'
import { PostBus, busPose } from '../src/postBus.js'

test('923 hält an beiden Schildern der Weiherstrasse und kehrt ohne Kollision zurück',()=>{
  const world=new CollisionWorld()
  for(const cell of createIndex().cells.values()) registerObstacles(cell,world)
  const bus=new PostBus(world)
  const signs=places.filter(p=>p.kind==='bus' && p.name==='Weiherstrasse')
  const visits=[]
  for(let i=0;i<4100;i++) {
    const waiting=bus.wait>0, previous=bus.distance
    bus.update(.05,{})
    const {x,z,yaw}=bus.pose
    assert.ok(world.clearBox(x,z,yaw,1.26,6,3.24,bus),[x,z])
    assert.equal(world.clearBox(x,z,yaw,.4,.4,1.7),false)
    if(waiting) assert.equal(bus.distance,previous)
    if(!waiting && bus.wait>0) {
      assert.equal(bus.speed,0)
      assert.equal(bus.wait,8)
      const sign=signs.find(({pt:[u,v]})=>Math.abs(x+4.96*Math.sin(yaw)-u)<1 && Math.abs(z-v)<4)
      assert.ok(sign)
      visits.push(sign.id)
    }
  }
  assert.deepEqual(visits,[3084235525,984750958,3084235525])
})

test('Eine über der Strasse schwebende Figur blockiert den Bus nicht',()=>{
  const bus=new PostBus(new CollisionWorld())
  const distance=bus.distance+39
  const position={...busPose(distance),y:19}
  const player={parachute:{open:1},position,yaw:position.yaw}
  // Vor dem Halt an der Weiherstrasse springt der Streckenzähler wieder auf null.
  const clear=new PostBus(new CollisionWorld())
  for(let i=0;i<120;i++) {
    bus.update(.06,{player})
    clear.update(.06,{})
    assert.equal(bus.distance,clear.distance)
  }
  assert.ok(bus.distance>distance+6)
})

for(const name of ['player','bike','car']) test('Bus hält an und fährt wieder los – '+name,()=>{
  const bus=new PostBus(new CollisionWorld())
  const position=busPose(bus.distance+39)
  const obstacle={[name]:{position,yaw:position.yaw}}
  for(let i=0;i<240;i++) bus.update(.06,obstacle)
  assert.equal(bus.speed,0)
  assert.equal(bus.wait,0)
  assert.ok(bus.pose.x-position.x>6)
  const before=bus.distance
  for(let i=0;i<40;i++) bus.update(.06,{})
  assert.ok(bus.distance>before)
})
