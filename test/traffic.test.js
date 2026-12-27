import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene, Vector3 } from 'three'
import { country, kreisel } from '../src/area.js'
import { Car } from '../src/car.js'
import { createFleet } from '../src/fleet.js'
import { CollisionWorld } from '../src/collision.js'
import { createIndex } from '../src/spatial.js'
import { registerObstacles } from '../src/neighbourhood.js'
import { createScooterNPC } from '../src/scooterNpc.js'
import { PostBus } from '../src/postBus.js'
import { baerenBuses } from '../src/baerenBus.js'
import { Traffic } from '../src/traffic.js'
import { separation } from '../src/trafficRecovery.js'
import { TRAFFIC_AI } from '../src/config.js'
import { trafficRoutes,angleDelta } from '../src/trafficRoutes.js'
import { floorHeight } from '../src/roadSurface.js'
import { resolveTrafficContacts } from '../src/vehicleContacts.js'
import { tripCar } from '../src/rollover.js'

const dt=1/30
function setup(count=12,seed=1) {
  const world=new CollisionWorld(),fleet=createFleet().slice(0,count)
  world.dynamicVehicles=true
  const traffic=new Traffic(fleet,world,seed)
  const player={position:new Vector3(3,0,23)}
  return {world,traffic,fleet,player,subject:player,car:new Car(),buses:[]}
}

test('Verkehrsnetz – beide Spuren, alle Abzweigungen und Kreisel mit Lieferwagen und Reserve',()=>{
  const routes=trafficRoutes(),world=new CollisionWorld()
  const release=Array.from(createIndex().cells.values(),cell=>registerObstacles(cell,world))
  assert.equal(routes.size,18)
  const rings=new Set()
  let low=0
  for(const [id,road] of routes) {
    assert.ok(road.exits.length)
    for(const link of road.exits) {
      const {node,next}=link
      assert.equal(next.from,road.to)
      assert.equal(routes.get(next.id),next)
      assert.ok(Math.hypot(link.first.x-road.last.x,link.first.z-road.last.z)<.001)
      assert.ok(Math.hypot(link.last.x-next.first.x,link.last.z-next.first.z)<.001)
      assert.ok(Math.abs(angleDelta(road.last.yaw-link.first.yaw))<.01)
      if(node.radius) {
        rings.add(node.name)
        const p=link.at(link.length/2)
        const dx=p.x-node.x,dz=p.z-node.z
        assert.ok(dx*Math.cos(p.yaw)-dz*Math.sin(p.yaw)>0,id+' falsche Kreisrichtung')
        assert.equal(link.indicator,1)
      }
    }
    let y=0
    for(const lane of [road,...road.exits]) {
      for(let s=0;s<lane.length;s+=.2) {
        const {x,z,yaw}=lane.at(s)
        const h=floorHeight(x,z,y)
        assert.ok(Math.abs(h-y)<.15,id+' Höhenwechsel')
        y=h
        low=Math.min(y,low)
        assert.ok(world.clearBox(x,z,yaw,1.09,2.57,2.16,null,y),id+' Hindernis bei '+[x,z])
      }
    }
  }
  assert.equal(rings.size,7)
  assert.ok(low<-5.8)
  for(const dispose of release) dispose()
  assert.equal(world.cells.size,0)
})

function place(nav,road,distance) {
  nav.choose(trafficRoutes().get(road),distance)
  const p=nav.at(0)
  nav.car.position.set(p.x,0,p.z)
  nav.car.yaw=p.yaw
}
function obstacle(nav,car,d) {
  const p=nav.at(d)
  car.position.set(p.x,0,p.z)
  car.yaw=p.yaw
}

// Ein Verkehrsauto bei 36 km/h auf der Konstanzerstrasse. Der zweite
// Wagen bewegt sich unabhängig von der KI in den lokalen Spurachsen.
function encounter(hz,scenario) {
  const s=setup(1),{car,traffic}=s,nav=traffic.drivers[0],ai=nav.car
  s.subject=s.vehicle=car
  ai.speed=10
  nav.velocity()
  nav.pace=ai.speed/nav.at(0).limit
  const start=nav.distance
  let minimum=Infinity,gap=Infinity,peakBrake=0,offset=0,steer=0,firstBrake
  for(let i=0;i<4.5*hz;i++) {
    const t=i/hz
    const [along,side,forward,lateral]=scenario(t)
    const p=nav.road.at(start+along),c=Math.cos(p.yaw),sin=Math.sin(p.yaw)
    car.position.set(p.x+side*c,ai.position.y,p.z-side*sin)
    car.speed=Math.hypot(forward,lateral)
    car.yaw=p.yaw-Math.atan2(lateral,forward)
    car.velocity.set(lateral*c-forward*sin,0,-lateral*sin-forward*c)
    const before=ai.speed
    traffic.update(1/hz,s)
    if(ai.braking) firstBrake??=t
    peakBrake=Math.max(peakBrake,(before-ai.speed)*hz)
    minimum=Math.min(minimum,ai.speed)
    const base=nav.road.at(nav.distance)
    offset=Math.max(offset,Math.hypot(ai.position.x-base.x,ai.position.z-base.z))
    steer=Math.max(steer,Math.abs(ai.steer))
    const other=nav.nearby[0]
    if(other) gap=Math.min(gap,separation({x:ai.position.x,z:ai.position.z,yaw:ai.yaw},ai.spec,other))
  }
  assert.ok(peakBrake<=TRAFFIC_AI.emergencyBrake+.001)
  assert.ok(gap>.23)
  assert.equal(nav.relocations,0)
  return {firstBrake,minimum,gap,offset,steer,nav}
}

test('Querverkehr und Einscheren – früh dosiert bremsen, freie Zeitlücken nutzen',()=>{
  for(const hz of [30,60,120]) {
    const crossing=encounter(hz,t=>[15,10*t-15,0,10])
    assert.ok(crossing.firstBrake<.1 && crossing.minimum>1 && crossing.minimum<6)
    assert.ok(crossing.gap>.55 && crossing.nav.car.speed>8)
    const clear=encounter(hz,t=>[15,10*t-4,0,10])
    assert.equal(clear.firstBrake,undefined)
    const merge=encounter(hz,t=>[12+5*t,Math.min(0,2*t-3),5,t<1.5?2:0])
    assert.ok(merge.firstBrake<.1 && merge.minimum>2 && merge.gap>3)
    assert.ok(Math.abs(merge.nav.car.speed-5)<.25)
  }
})

test('Versatz am parkierten Wagen nur bei freiem Weg und mit Rückkehr in die Spur',()=>{
  for(const hz of [30,60,120]) for(const side of [-1,1]) {
    const {nav,offset,steer,gap}=encounter(hz,()=>[21,side*1.83,0,0])
    assert.ok(offset>.28 && offset<=TRAFFIC_AI.maxOffset)
    assert.ok(steer>.02 && gap>.28)
    assert.ok(!nav.offset)
    assert.ok(Math.hypot(nav.car.position.x-nav.at(0).x,nav.car.position.z-nav.at(0).z)<.01)
  }
  const s=setup(1),nav=s.traffic.drivers[0],p=nav.at(21)
  s.subject=s.vehicle=s.car
  s.car.position.set(p.x+1.83*Math.cos(p.yaw),0,p.z-1.83*Math.sin(p.yaw))
  s.car.yaw=p.yaw
  const wall=nav.at(13)
  s.world.box(wall.x-1.2*Math.cos(wall.yaw),wall.z+1.2*Math.sin(wall.yaw),.25,.25,3)
  for(let i=0;i<120;i++) {
    s.traffic.update(dt,s)
    assert.ok(!nav.offset)
  }
  assert.equal(nav.car.speed,0)
})

test('Temperament bestimmt Abstand, Geduld beim Hupen und Anfahrpause',()=>{
  const s=setup(4),{drivers}=s.traffic
  const impatient=drivers[1],cautious=drivers[3]
  for(const key of ['gap','patience','restart','hornPause'])
    assert.ok(impatient.style[key]<cautious.style[key],key)
  for(const nav of [impatient,cautious]) {
    nav.halt()
    nav.delay=0
    obstacle(nav,s.car,5)
    for(let i=0;i<5*30;i++) {
      s.traffic.update(dt,s)
      if(nav.car.horn) {
        assert.ok(Math.abs(nav.style.patience-i*dt)<.05)
        break
      }
    }
    assert.ok(nav.car.horn>0)
    obstacle(nav,s.car,65)
    for(let i=0;i<30;i++) {
      s.traffic.update(dt,s)
      if(nav.car.speed>0) {
        assert.ok(i*dt>=nav.style.restart && i*dt<nav.style.restart+.35)
        break
      }
    }
    assert.ok(nav.car.speed>0)
  }
})

test('Defekt und Dachlage unterbrechen Rangieren und Parkieren ohne Versetzung',()=>{
  for(const rolled of [false,true]) {
    const s=setup(1),nav=s.traffic.drivers[0],car=nav.car
    nav.recover(.05)
    car.speed=7
    nav.velocity()
    if(rolled) assert.ok(tripCar(car,20))
    else car.disabled=true
    const start=car.position.clone()
    nav.visit={phase:'in'}
    nav.attempts=6
    s.player.position.set(500,0,0)
    s.traffic.parking=()=>assert.fail('Parkfahrt trotz Unfall')
    for(let i=0;i<240;i++) {
      const previous=car.position.clone()
      s.traffic.update(dt,s,[],null,()=>false)
      assert.ok(car.position.distanceTo(previous)<.25)
      if(rolled && i===6) assert.notEqual(s.traffic.pool[0].w,car.spec.halfWidth)
    }
    if(rolled) assert.ok(car.rollover.settled)
    assert.equal(car.state,'PARKED')
    assert.equal(car.speed,0)
    assert.equal(nav.visit,null)
    assert.equal(nav.relocations,0)
    assert.equal(nav.travelled,0)
    assert.ok(car.position.distanceTo(start)>1)
    const stop=car.position.clone()
    for(let i=0;i<120;i++) s.traffic.update(dt,s,[],null,()=>false)
    assert.deepEqual(car.position,stop)
  }
})

test('Fussgängerquerung – Bremsen, Warten und Weiterfahrt bei freier Spur',()=>{
  const s=setup(1),nav=s.traffic.drivers[0]
  place(nav,'KR',190)
  const p=nav.at(17)
  const person={x:p.x,z:p.z,y:0}
  for(let i=0;i<150;i++) s.traffic.update(dt,s,[person])
  assert.equal(nav.car.speed,0)
  assert.ok(nav.car.braking)
  assert.ok(nav.car.position.x<p.x-2)
  for(let i=0;i<120;i++) s.traffic.update(dt,s)
  assert.ok(nav.car.position.x>p.x+3)
  assert.equal(nav.relocations,0)
})

test('Postauto wartet vor der Querung und kann an einer seitlich wartenden Person vorbeifahren',()=>{
  const s=setup(1)
  const bus=new PostBus(s.world,{length:80,second:40,pose:z=>({x:100,z,yaw:0})},0)
  bus.speed=0
  const crossing={x:102.5,z:7.2,vx:-1.64}
  const waiting={x:101.51,z:0}
  s.people={obstacles:[crossing,waiting]}
  while(crossing.x>98.34) {
    bus.update(dt,s)
    crossing.x+=crossing.vx*dt
    assert.equal(bus.distance,0)
  }
  for(let i=0;i<120;i++) {
    crossing.x+=crossing.vx*dt
    bus.update(dt,s)
  }
  assert.ok(bus.distance>9)
  bus.remove()
})

test('Motorrad hält am Heck des Postautos genug Abstand für dessen Abfahrt',()=>{
  const s=setup(0),rider=createScooterNPC(new Scene(),s.world)
  s.bike=rider.bike
  const bus=new PostBus(s.world,undefined,0)
  s.buses=[bus]
  bus.speed=0
  rider.update(dt,s,()=>false)
  // An der Weiherstrasse liegt die Motorradspur rund 85 cm neben
  // der Busachse. Die Front des Motorrads darf den Puffer nicht belegen.
  const trip=s.bike.owner
  assert.ok(!trip.clearRide({x:32.35,z:33.21,yaw:-Math.PI/2},null,null))
  assert.ok(trip.clearRide({x:33.25,z:33.21,yaw:-Math.PI/2},null,null))
  bus.remove()
  s.bike.removeFootprint()
})

test('Nach seitlichem Impuls erst stabilisieren, zurücksetzen und an der Blockade vorbeifahren',()=>{
  const s=setup(1),nav=s.traffic.drivers[0]
  place(nav,'KR',270)
  obstacle(nav,s.car,5.4)
  Object.assign(nav.car,{speed:1,lateral:6.5,spin:.88,collisionTime:.4})
  const states=new Set()
  for(let i=0;i<600;i++) {
    const p=nav.car.position.clone()
    s.traffic.update(dt,s)
    states.add(nav.car.state)
    assert.equal(resolveTrafficContacts([s.car,nav.car],s.world),0)
    assert.ok(p.distanceTo(nav.car.position)<.5)
  }
  for(const state of ['COLLISION_RECOVERY','REVERSING','MANOEUVRING','NORMAL_DRIVING']) assert.ok(states.has(state),state)
  assert.ok(nav.car.position.x>s.car.position.x+12)
  assert.equal(nav.relocations,0)
})

test('Drei Wagen hinter einem übernommenen, parkierten Fahrzeug rangieren nacheinander',()=>{
  const s=setup(4),{drivers}=s.traffic
  for(let i=0;i<3;i++) place(drivers[i],'KR',270-i*12)
  const parked=s.fleet[3]
  parked.stop()
  parked.ai=false
  parked.state='ABANDONED'
  obstacle(drivers[0],parked,16)
  const where=parked.position.clone()
  let horn=false
  for(let i=0;i<2100;i++) {
    s.traffic.update(dt,s)
    assert.equal(resolveTrafficContacts(s.fleet,s.world),0)
    assert.ok(s.fleet.filter(car=>car.state==='REVERSING').length<=1)
    horn||=s.fleet.some(car=>car.horn>0)
  }
  assert.ok(horn)
  assert.equal(parked.state,'ABANDONED')
  assert.deepEqual(parked.position,where)
  for(const nav of drivers.slice(0,3)) {
    assert.equal(nav.relocations,0)
    assert.ok(nav.travelled>65)
  }
})

test('Mehrere Verkehrsläufe mit Postauto, Perronbussen, Motorrad und wechselnden Zielen',()=>{
  for(const seed of [1,912]) {
    const s=setup(12,seed)
    const rider=createScooterNPC(new Scene(),s.world)
    s.bike=rider.bike
    s.buses=[new PostBus(s.world),...baerenBuses(s.world,kreisel)]
    const vehicles=[s.car,s.bike,...s.fleet,...s.buses],identities=new Set(s.fleet)
    const moved=[0,0,0],sections=new Set(),states=new Set()
    let shop=false
    for(let i=0;i<7200;i++) {
      rider.update(dt,s,()=>false)
      for(let j=0;j<3;j++) moved[j]+=s.buses[j].update(dt,s)||0
      s.traffic.update(dt,s)
      assert.equal(resolveTrafficContacts(vehicles,s.world),0)
      if(s.bike.owner.state==='INSIDE_SHOP') shop=true
      for(const nav of s.traffic.drivers) {
        const car=nav.car,{x,y,z}=car.position
        car.syncFootprint(s.world)
        sections.add(nav.road.id)
        states.add(car.state)
        assert.ok(Number.isFinite(x+y+z+car.speed+car.yaw+car.steer+car.contact))
        assert.ok(country.fits(x,z,car.yaw,car.spec.halfWidth,car.spec.halfLength))
        assert.ok(Math.abs(car.speed)<=car.spec.topSpeed)
      }
    }
    assert.equal(identities.size,12)
    assert.ok(shop)
    assert.ok(sections.size>=15)
    assert.ok(states.has('YIELDING'))
    assert.ok(moved.every(distance=>distance>550))
    for(const nav of s.traffic.drivers) {
      assert.ok(identities.has(nav.car))
      assert.equal(nav.relocations,0)
      assert.ok(nav.travelled>650)
      nav.car.removeFootprint()
    }
    for(const bus of s.buses) bus.remove()
    s.bike.removeFootprint()
    assert.equal(s.world.cells.size,0)
  }
})
