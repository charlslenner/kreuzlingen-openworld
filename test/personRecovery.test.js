import test from 'node:test'
import assert from 'node:assert/strict'
import { CollisionWorld, rectangle } from '../src/collision.js'
import { CAR } from '../src/config.js'
import { NpcHealth, NPC_STATE } from '../src/combat.js'
import { PersonContacts } from '../src/personContacts.js'
import { Pedestrians } from '../src/pedestrians.js'

const viewer={x:2,y:0,z:5}
const visible=()=>true
function setup(z=0) {
  const pose={x:0,y:0,z:0,yaw:-Math.PI/2,gait:0,phase:0}
  const health=new NpcHealth(pose,{...pose}),world=new CollisionWorld()
  const car={position:{x:0,y:0,z},yaw:0}
  const grid=new PersonContacts()
  function trace(dt,onSound) {
    grid.index([health])
    grid.trace(car,CAR,dt,world,onSound)
  }
  return {health,pose,world,car,trace}
}

test('Die ruhende Stossstange sperrt den ersten echten Treffer beim Anfahren nicht',()=>{
  const {health,car,trace}=setup(CAR.halfLength+.24)
  let hits=0
  const sound=kind=>{if(kind==='impact') hits++}
  for(let i=0;i<4;i++) trace(.05,sound)
  assert.equal(health.hp,100)
  car.position.z-=.31
  trace(.05,sound)
  assert.equal(health.hp,60)
  car.position.z-=.31
  trace(.05,sound)
  assert.equal(hits,1)
  assert.equal(health.hp,60)
})

test('Unter einem gestoppten Auto zur Seite rutschen und erst auf freier Fläche aufstehen',()=>{
  const {health,pose,world,car,trace}=setup()
  world.add(rectangle(0,0,CAR.halfWidth*2,CAR.halfLength*2),CAR.height,0,car)
  assert.ok(health.vehicleHit(3.3,0,-1,0,car,car.position))
  for(let i=0;i<200 && health.impulse;i++) {
    const x=pose.x
    health.update(1/60,viewer,world,visible)
    trace(1/60)
    assert.ok(Math.abs(pose.x-x)<.08)
    if(health.impulse?.rising) assert.ok(world.clearBox(pose.x,pose.z,0,.25,.25,1.74))
  }
  assert.equal(health.impulse,null)
  assert.equal(health.fall,0)
  assert.equal(health.hp,80)
  assert.ok(Math.abs(pose.x)>CAR.halfWidth+.25)
})

test('Kurzes Stolpern gibt den Reaktionsplatz bei vorzeitiger Rückkehr sofort frei',()=>{
  for(const offRoute of [false,true]) {
    const {world,car,health:walker}=setup()
    const people=new Pedestrians(null,world,[])
    const driver=people.people[0]
    driver.route=null
    const health=offRoute?driver.health:walker
    if(offRoute) Object.assign(driver.pose,walker.pose)
    const session={player:{position:viewer},subject:{position:viewer},fleet:[],buses:[]}
    health.vehicleHit(.3,1,0,0,car,car.position)
    const tick=()=>offRoute?people.update(.02,session,visible):health.update(.02,viewer,world,visible)
    tick()
    const pool=health.reaction.pool
    assert.ok(pool.has(health))
    for(let i=0;i<45 && health.active;i++) tick()
    assert.equal(health.state,NPC_STATE.NORMAL)
    assert.equal(health.reaction,null)
    assert.equal(pool.has(health),false)
  }
})
