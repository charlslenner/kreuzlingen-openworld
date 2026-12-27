import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene, Vector3 } from 'three'
import { Car } from '../src/car.js'
import { CollisionWorld } from '../src/collision.js'
import { FLEET_SPECS } from '../src/config.js'
import { Pedestrians } from '../src/pedestrians.js'
import { footpaths } from '../src/footpaths.js'
import { NPC_STATE } from '../src/combat.js'
import { tripCar } from '../src/rollover.js'

function setup(hz,count=0) {
  const world=new CollisionWorld(),scene=new Scene()
  const player={position:new Vector3(8,0,18)}
  const fleet=FLEET_SPECS.slice(0,count).map(spec=>new Car(spec))
  const session={player,subject:player,driving:false,fleet,buses:[],world}
  const people=session.people=new Pedestrians(scene,world,fleet)
  // Abseits der Versuchsstrecke bleiben die übrigen Personen erhalten.
  for(const person of people.people) {
    Object.assign(person.pose,{x:100+person.id,z:9,y:0,yaw:0})
    person.wait=60
  }
  const walker=people.people[0],p=walker.pose
  Object.assign(p,{x:0,y:0,z:8,yaw:-Math.PI/2})
  Object.assign(walker,{route:[{x:0,z:8,y:0},{x:0,z:22,y:0}],node:0,direction:1})
  const tick=(seconds,each=()=>{})=>{
    for(let i=0;i<Math.round(seconds*hz);i++) {
      people.update(1/hz,session)
      each()
    }
  }
  return {people,session,walker,p,world,tick,scene}
}

for(const hz of [30,60,120]) {
  test(hz+' Hz · Quer rutschenden Wagen erkennen, seitlich abspringen und nachschauen',()=>{
    const {people,session,walker,p,tick}=setup(hz)
    const car=session.car=new Car()
    car.position.set(-19,0,8)
    car.yaw=0
    car.velocity.set(20,0,0)
    const next=()=>{car.position.x+=20/hz}
    tick(.05,next)
    assert.equal(p.z,8)
    assert.equal(walker.glance?.car,car)
    let high=0,gap=0
    tick(1,()=>{
      next()
      high=Math.max(high,p.evadeLift)
      gap=Math.max(gap,Math.abs(p.z-8))
    })
    assert.ok(high>.07 && high<.09)
    assert.ok(gap>car.spec.halfLength+.32)
    assert.equal(walker.health.hp,100)
    assert.ok(walker.glance && Math.abs(p.look)>.3)
    tick(2,next)
    assert.equal(walker.glance,null)
    assert.equal(walker.evasion,null)
    assert.equal(p.evadeLift,0)
    assert.equal(walker.health.encounter,null)
    people.dispose()
  })

  test(hz+' Hz · Angefangene Querung bei Gefahr beschleunigen und Richtung beibehalten',()=>{
    const {people,session,walker,p,tick}=setup(hz)
    const car=session.car=new Car()
    car.position.set(-10,0,9)
    car.yaw=-Math.PI/2
    car.speed=12
    walker.crossing=true
    walker.wait=0
    p.yaw=0
    let speed=0
    tick(.35,()=>{
      assert.ok(walker.crossing && p.vz>0 && !walker.evasion)
      speed=Math.max(speed,p.vz)
    })
    assert.ok(speed>2.5)
    people.dispose()
  })

  test(hz+' Hz · Festsitzender Lenker wartet auf Stillstand und freie Tür, steigt aus und schaut zurück',()=>{
    const {people,session,p,world,tick}=setup(hz,1)
    p.x=16
    const [car]=session.fleet,driver=car.driver
    const stop=footpaths[0].find(q=>q.busStop)
    car.position.set(stop.x,0,stop.z+3)
    car.yaw=0
    car.disabled=car.ai=true
    car.state='PARKED'
    car.speed=1
    tick(1.7)
    assert.equal(car.driver,driver)
    car.stop()
    car.syncFootprint(world)
    const wall=side=>world.box(car.position.x+side*1.53,car.position.z,.35,3.5,3)
    const left=wall(-1),right=wall(1)
    tick(2)
    assert.equal(car.driver,driver)
    assert.equal(people.targets[driver.id](),null)
    left()
    tick(.62)
    assert.ok(driver.exit?.wreck)
    car.speed=.6
    tick(.1)
    assert.equal(driver.exit,null)
    assert.equal(car.doorAngle,0)
    car.stop()
    tick(1.7)
    assert.equal(car.ai,false)
    assert.equal(car.driver,null)
    assert.equal(driver.car,null)
    assert.equal(people.targets[driver.id](),driver.health)
    assert.equal(driver.health.state,NPC_STATE.FLEEING)
    const x=driver.pose.x
    tick(1.5)
    assert.ok(driver.departure?.wreck && driver.pose.x<x-.5)
    assert.equal(driver.health.encounter,null)
    tick(3.2)
    assert.ok(driver.route && !driver.departure)
    assert.ok(people.walkers.includes(driver.pose))
    assert.equal(driver.board(car),false)
    right()
    people.reset()
    assert.equal(driver.car,null)
    people.dispose()
  })
}

test('Verdeckte Fahrbahn, Fluchtseite mit Wand und Wagen über Kopfhöhe',()=>{
  for(const mode of ['verdeckt','Seitenwand','oben']) {
    const {people,session,walker,p,world,tick}=setup(60)
    const car=session.car=new Car()
    car.position.set(-10,0,8)
    car.yaw=-Math.PI/2
    car.speed=16
    if(mode==='verdeckt') world.box(-5,8,.2,7,3)
    if(mode==='Seitenwand') world.box(0,7.15,3,.2,3)
    if(mode==='oben') {
      assert.ok(tripCar(car,50))
      car.rollover.bottom=2.8
    }
    tick(.93,()=>{if(mode!=='verdeckt') car.position.x+=16/60})
    assert.equal(walker.health.hp,100)
    if(mode==='Seitenwand') assert.ok(p.z>9.15)
    else assert.equal(p.z,8)
    people.dispose()
  }
})

test('Bei belegtem Trottoir am sicheren Rand bleiben und nicht vor einen Bus ausweichen',()=>{
  const {people,session,walker,p,tick}=setup(30)
  const bus={position:new Vector3(-10,0,10),yaw:Math.PI/2,speed:5}
  session.buses.push(bus)
  Object.assign(p,{vz:1.08,vx:-.84})
  Object.assign(people.people[1].pose,{x:0,z:7.4})
  tick(.55,()=>{
    bus.position.x+=bus.speed/30
    assert.equal(p.z,8)
  })
  assert.equal(walker.glance?.car,bus)
  assert.equal(walker.health.hp,100)
  people.dispose()
})

test('Unfallzeugen halten je nach Persönlichkeit Abstand oder verfolgen den Wagen mit dem Blick',()=>{
  const {people,walker,tick}=setup(60)
  const second=people.people[1]
  Object.assign(second.pose,{x:0,y:0,z:10,yaw:0})
  const owner={position:new Vector3(8,0,10)}
  people.alert('impact',owner.position,13,owner)
  assert.ok(walker.health.notice.watch)
  assert.ok(second.health.notice.back)
  owner.position.z=12
  tick(.89)
  assert.equal(walker.health.notice.z,12)
  assert.ok(second.pose.x<-.6)
  tick(6)
  for(const person of [walker,second]) {
    assert.equal(person.health.notice,null)
    assert.equal(person.health.encounter,null)
    assert.equal(person.health.hp,100)
  }
  people.dispose()
})

test('Nach Übernahme fliehen ängstliche Lenker länger, selbstbewusste gestikulieren',()=>{
  const {people,session,tick}=setup(60,4)
  const drivers=[session.fleet[0].driver,session.fleet[3].driver]
  for(const [i,person] of drivers.entries()) {
    const x=-12+i*22
    person.car.position.set(x,0,8)
    assert.ok(person.leave({x:x+2.4,z:8,y:0,side:1}))
  }
  tick(1.5)
  assert.ok(drivers[0].pose.gesture>.85)
  assert.equal(drivers[1].health.state,NPC_STATE.FLEEING)
  assert.equal(drivers[1].pose.gesture,0)
  for(const d of drivers) assert.equal(d.health.encounter,null)
  people.dispose()
})

test('Ein zwischenzeitlich fahruntüchtiger Wagen bleibt nach dem Parkhalt leer',()=>{
  const {people,session,tick}=setup(60,1)
  const [car]=session.fleet,driver=car.driver
  car.position.set(-8,0,8)
  car.state='PARKED'
  const point={x:-6.6,z:8,y:0,side:1}
  assert.ok(driver.beginWalk(point,{x:-4,y:0,z:8}))
  tick(.7)
  car.disabled=true
  tick(.1)
  assert.equal(car.returningDriver,null)
  assert.equal(driver.walkBack,null)
  assert.equal(driver.board(car),false)
  assert.equal(car.driver,null)
  people.dispose()
})

test('Wartende sichern sich verschiedene Plätze und wenden sich dem Bus zu',()=>{
  const {people,session,tick}=setup(60)
  const route=footpaths[0],i=route.findIndex(q=>q.busStop),q=route[i]
  const group=people.people.slice(0,2)
  for(const [k,person] of group.entries()) {
    const direction=k?1:-1
    Object.assign(person,{route,node:i-direction,direction,wait:0})
    Object.assign(person.pose,{x:q.x-direction*1.57,z:q.z,y:0,yaw:direction*Math.PI/2})
  }
  const bus={position:new Vector3(q.x,0,q.z+4),yaw:Math.PI/2,speed:0}
  session.buses.push(bus)
  tick(3.4)
  for(const person of group) {
    assert.ok(person.wait>0 && person.stand && !person.crossing)
    assert.equal(person.bus,bus)
    assert.ok(Math.cos(person.pose.yaw)>.5)
  }
  assert.ok(Math.abs(group[0].pose.x-group[1].pose.x)>.7)
  tick(14.5)
  assert.ok(group.every(person=>!person.stand && !person.bus))
  people.dispose()
})

test('Dachlage sperrt den Ausstieg bis zum Stillstand, das Ersatzmodell bleibt beim Sitzwechsel endlich',()=>{
  const {people,session,scene,p,tick}=setup(60,1)
  p.x=9
  const [car]=session.fleet,driver=car.driver
  car.position.set(0,0,8)
  car.state='PARKED'
  car.ai=true
  assert.ok(tripCar(car,50))
  car.bank=Math.PI
  car.contact=car.spec.height
  tick(2)
  assert.equal(car.driver,driver)
  car.rollover.settled=true
  tick(2.4,()=>{
    people.draw(car.position)
    assert.ok(scene.children.every(mesh=>mesh.instanceMatrix.array.every(Number.isFinite)))
  })
  assert.equal(car.driver,null)
  assert.ok(people.walkers.includes(driver.pose))
  assert.equal(driver.health.hp,100)
  assert.equal(car.ai,false)
  people.dispose()
})
