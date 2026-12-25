import test from 'node:test'
import assert from 'node:assert/strict'
import { CollisionWorld } from '../src/collision.js'
import { Scooter } from '../src/scooter.js'
import { CAR, SCOOTER, STATION } from '../src/config.js'
import { terrain } from '../src/terrain.js'
import { Car } from '../src/car.js'
import { Scene } from 'three'
import { station } from '../src/station.js'
import { kerbProfile } from '../src/kerbProfile.js'
import { ChunkManager } from '../src/chunks.js'
import { updateCoasting } from '../src/vehicleContacts.js'
import { roads, bahnhof, loewen, untersee, kreisel } from '../src/area.js'
import { konstanzerAxis } from '../src/konstanzerStreet.js'

function riding(world,x=0,z=0,yaw=0) {
  const bike=new Scooter(world,{x,z,yaw},{})
  bike.setState('PARKED','PLAYER_DRIVING')
  return bike
}

function push(bike,s,steer=0,hz=60) {
  for(let i=0;i<Math.round(s*hz);i++) bike.update(1/hz,{brake:true,steer})
}

test('Direkt nach Kontakt zwischen Wand und Seitenhindernissen zurückschieben',()=>{
  for(const hz of [30,60,120]) {
    const world=new CollisionWorld()
    world.box(0,5,6,.02,2)
    world.box(.51,2,.05,7,2)
    world.box(-.51,2,.05,7,2)
    const bike=riding(world)
    bike.speed=21
    for(let i=0;i<hz*.5;i++) bike.update(1/hz,{gas:true})
    const blocked=bike.z
    assert.ok(blocked>3 && blocked<5-SCOOTER.halfLength && bike.speed===0)
    push(bike,.1,0,hz)
    assert.ok(bike.z<blocked)
    push(bike,1.4,0,hz)
    assert.equal(bike.speed,-5/3.6)
    assert.ok(bike.z<blocked-1.5 && bike.pushPhase>0)
  }
})

test('Vom Bremsen über den Stillstand zum Rangieren am Hang',()=>{
  const world=new CollisionWorld()
  const bike=riding(world,130,38)
  bike.speed=4
  push(bike,.52)
  assert.equal(bike.speed,0)
  const start=terrain(bike.x,bike.z)
  push(bike,1.3,.5)
  assert.ok(bike.speed<0 && bike.yaw>.2 && !bike.lean)
  assert.notEqual(terrain(bike.x,bike.z),start)
  for(let i=0;i<90;i++) bike.update(1/60,{})
  assert.equal(bike.speed,0)
})

test('Streifen, schräge Wand und Frontalaufprall bei 30, 60 und 120 Hz',()=>{
  for(const angle of [.12,.35,.65,.8,Math.PI/2]) {
    let reference
    for(const hz of [30,60,120]) {
      const car=new Car(),world=new CollisionWorld()
      world.box(0,0,.025,90,3)
      car.position.set(-1.25-CAR.halfLength*Math.sin(angle),0,0)
      car.yaw=-angle
      car.speed=17
      let peak=0
      for(let step=0;step<hz;step++) {
        car.update(1/hz,{},world)
        peak=Math.max(peak,car.impact)
        assert.ok(car.velocity.length()<17.01)
        assert.ok(world.clearBox(car.position.x,car.position.z,car.yaw,CAR.halfWidth,CAR.halfLength,CAR.height))
      }
      assert.ok(peak>1 && Math.abs(car.yaw+angle)<.5)
      if(angle<1) assert.ok(car.position.z< -4 && car.speed>0)
      else {
        assert.equal(car.speed,0)
        assert.ok(car.position.x< -CAR.halfLength-.08)
        for(let i=0;i<hz/2;i++) car.update(1/hz,{brake:true},world)
        assert.ok(car.speed<0)
      }
      if(reference) assert.ok(car.position.distanceTo(reference)<.1)
      reference=car.position
    }
  }
})

test('Motorrad kommt von der echten Zapfsäule und aus einer leicht überlappenden Ecke frei',()=>{
  const world=new CollisionWorld(),ctx=new Proxy({},{get:()=>()=>ctx})
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  try { station(new Scene(),world) }
  finally { delete globalThis.document }
  const bike=riding(world,STATION.pumps[1],16,Math.PI)
  bike.speed=12
  for(let i=0;i<60;i++) bike.update(1/60,{gas:true})
  assert.ok(bike.z>STATION.row+1 && bike.z<13 && bike.speed===0)
  const z=bike.z
  push(bike,1)
  assert.ok(bike.z>z+.8)

  const corner=new CollisionWorld()
  corner.box(0,1.1,5,.2,2)
  corner.box(-.51,0,.2,5,2)
  const wedged=riding(corner)
  push(wedged,1)
  assert.ok(wedged.z<-.9 && wedged.x>0)
  assert.ok(corner.clearBox(wedged.x,wedged.z,wedged.yaw,SCOOTER.halfWidth,SCOOTER.halfLength,SCOOTER.riderHeight))
})

test('Randsteine, Absenkungen, Einfahrten und Freigabe beim Ortswechsel',()=>{
  const world=new CollisionWorld(),chunks=new ChunkManager(new Scene(),world)
  const {zAt}=konstanzerAxis(roads)
  const rise=([x,z])=>{
    chunks.plan({x,z})
    return kerbProfile(world,x,z,CAR.tyreRadius)
  }
  assert.ok(rise([-81,zAt(-81)-4.3])>.06)
  assert.equal(rise([-28.5,zAt(-28.5)-4.3]),0)
  assert.equal(rise([-81,zAt(-81)-2.96]),0)
  assert.ok(rise(bahnhof.lane(51,-4.32))>.055)
  assert.ok(rise(bahnhof.lane(78,-4.32))<.012)
  assert.equal(rise(bahnhof.lane(132,-4.32)),0)
  assert.ok(rise(untersee.at(66,-4.395))>.06)
  assert.ok(rise(loewen.at(81,4.47))>.046)
  assert.ok(rise(kreisel.main.at(60,-5.5))>.06)
  assert.equal(kerbProfile(world,-81,zAt(-81)-4.3,.33),0)
  rise([-81,zAt(-81)-4.3])
  const loaded=world.kerbs.size
  rise(kreisel.main.at(60,-5.5))
  rise([-81,zAt(-81)-4.3])
  assert.equal(world.kerbs.size,loaded)
  chunks.dispose()
  assert.equal(world.kerbs.size,0)
})

test('Parkierte Fahrzeuge federn im Leerlauf fertig aus und bleiben danach in Ruhe',()=>{
  const world=new CollisionWorld()
  world.box(0,0,10,4,.17)
  for(const bike of [false,true]) {
    const vehicle=bike?riding(world,0,5,Math.PI):new Car()
    if(!bike) { vehicle.position.set(0,0,5);vehicle.yaw=0 }
    for(let n=0;n<40 && vehicle.position.z>2.36;n++) {
      vehicle.speed=12
      if(bike) vehicle.update(1/60,{})
      else vehicle.update(1/60,{},world)
      assert.equal(vehicle.impact,0)
    }
    vehicle.stop()
    const pos=vehicle.position.clone()
    const before=vehicle.contact
    assert.ok(vehicle.settling)
    for(let n=0;n<120;n++) updateCoasting(vehicle,1/60,world)
    assert.ok(!vehicle.settling && !vehicle.braking && !vehicle.airborne)
    assert.notEqual(vehicle.contact,before)
    assert.equal(updateCoasting(vehicle,1/60,world),false)
    assert.deepEqual(vehicle.position,pos)
    assert.equal(vehicle.contact,vehicle.spring.target)
  }
})

test('Vorderachse vor Hinterachse, Abheben und Landung, hohe Kanten blockieren',()=>{
  for(const bike of [false,true]) for(const [height,speed,pass] of
    [[.1,2,true],[.17,2,true],[.17,17,true],[.24,2,false],[.24,25,true],[.32,25,false]]) {
    const world=new CollisionWorld()
    world.box(0,1,12,3,height)
    const v=bike?riding(world,0,5,Math.PI):new Car()
    if(!bike) { v.position.set(0,0,5);v.yaw=0 }
    const tick=()=>bike?v.update(1/60,{}):v.update(1/60,{},world)
    let front=-1,rear=-1,peak=0,air=0,bump=0
    for(let n=0;n<400&&v.position.z> -5;n++) {
      v.speed=speed
      tick()
      if(v.impact) break
      const hub=i=>{
        const dz=(i?1:-1)*v.spec.wheelbase/2
        return v.contact-dz*Math.tan(v.pitch)+v.travel[i]-terrain(0,v.position.z+(bike?-dz:dz))
      }
      if(front===-1&&hub(bike?2:0)>.035) front=n
      if(rear===-1&&hub(bike?0:2)>.035) rear=n
      assert.ok(Math.abs(v.pitch)<.24)
      assert.ok(Math.abs(v.bank)<.08)
      peak=Math.max(peak,v.contact-terrain(v.position.x,v.position.z))
      bump=Math.max(bump,v.bump)
      if(v.airborne) air++
    }
    if(!pass) {
      assert.ok(v.impact>0 && v.position.z>2.5+v.spec.halfLength)
      continue
    }
    assert.ok(!v.impact && front>=0 && rear>front && peak>.06 && peak<.4 && bump>.5)
    if(height>.23) assert.ok(air>0 && air<16)
    v.speed=0
    for(let i=0;i<60;i++) tick()
    assert.ok(!v.airborne && Math.abs(v.contact-terrain(0,v.position.z))<.03)
  }
})

test('Schmale Gasse mit weniger als 7 cm Reserve lässt Rangieren zu',()=>{
  const world=new CollisionWorld()
  for(const s of [-1,1]) world.box(s*(SCOOTER.halfWidth+.115),0,.2,7,2)
  const bike=riding(world)
  push(bike,1.4)
  assert.ok(bike.z< -1.2 && Math.abs(bike.x)<.015)
})
