import test from 'node:test'
import assert from 'node:assert/strict'
import { Car } from '../src/car.js'
import { CAR, FLEET_SPECS } from '../src/config.js'
import { CollisionWorld } from '../src/collision.js'
import { Scooter } from '../src/scooter.js'
import { PostBus } from '../src/postBus.js'
import { resolveTrafficContacts,updateCoasting } from '../src/vehicleContacts.js'

function at(x,z,speed=0,yaw=0,spec) {
  const car=new Car(spec)
  car.position.set(x,0,z)
  car.speed=speed
  car.yaw=yaw
  return car
}

test('Aufprall frontal und von hinten, Massen, Energieverlust und Nachlauf',()=>{
  const world=new CollisionWorld()
  world.dynamicVehicles=true
  const a=at(0,0,21),b=at(0,-4.3,19,Math.PI)
  assert.equal(resolveTrafficContacts([a,b],world),1)
  assert.ok(a.speed<0 && b.speed<0)
  assert.ok(a.position.z-b.position.z>4.5 && Math.abs(a.spin)<.0001 && Math.abs(b.spin)<.0001)
  assert.ok(a.impact>30 && b.impact>30)

  function shunt(spec) {
    const x=at(0,0,21),y=at(0,-spec.halfLength-2,0,0,spec)
    y.ai=true
    const energy=x.speed**2*x.spec.mass
    assert.equal(resolveTrafficContacts([x,y],world),1)
    assert.ok(x.speed<y.speed && y.collisionTime>0)
    assert.ok(x.speed**2*x.spec.mass+y.speed**2*spec.mass<energy*.8)
    const z=y.position.z,speed=y.speed
    for(let i=0;i<24;i++) updateCoasting(y,1/60,world)
    assert.ok(!y.collisionTime && y.position.z<z-2 && y.speed<speed)
    return speed
  }
  const city=shunt(FLEET_SPECS[0])
  for(const spec of FLEET_SPECS.filter(s=>s.kind==='van'||s.model))
    assert.ok(city>shunt(spec),spec.label)
})

test('Seitentreffer mit Hebel, Streifen und übereinanderliegende Strassen',()=>{
  const world=new CollisionWorld()
  const a=at(-3,1.2,14,-Math.PI/2),b=at(0,0,3)
  assert.equal(resolveTrafficContacts([a,b],world),1)
  assert.ok(b.velocity.x>1 && Math.abs(b.spin)>.15 && Math.abs(b.spin)<=1.25)
  assert.ok(a.velocity.x<14 && b.position.x>0)
  // Parallel wären 25 cm frei. Beim Einlenken streift die vordere Ecke.
  const c=at(-2*CAR.halfWidth-.25,0,15,-.16),d=at(0,0,11)
  d.position.y=4
  assert.equal(resolveTrafficContacts([c,d],world),0)
  d.position.y=0
  assert.equal(resolveTrafficContacts([c,d],world),1)
  assert.ok(c.speed>12 && d.speed>10)
})

test('Das Postauto bleibt auf der Route, das Motorrad wird begrenzt abgelenkt',()=>{
  const world=new CollisionWorld()
  const bus=new PostBus(world),pos=bus.position.clone()
  const c=at(pos.x-Math.sin(bus.yaw)*8,pos.z-Math.cos(bus.yaw)*8,21,bus.yaw+Math.PI)
  assert.equal(resolveTrafficContacts([c,bus],world),1)
  assert.deepEqual(pos,bus.position)
  assert.ok(c.speed<12)

  const bike=new Scooter(world,{x:0,z:0,yaw:0},{})
  bike.setState('PARKED','PLAYER_DRIVING')
  const a=at(-2.6,0,25,-Math.PI/2)
  assert.equal(resolveTrafficContacts([a,bike],world),1)
  assert.ok(bike.velocity.x>0 && bike.velocity.x<=3.8)
  assert.ok(bike.position.x>0)
  for(let i=0;i<60;i++) bike.update(1/60,{})
  assert.ok(Math.abs(bike.lean)<.01 && bike.velocity.length()<.1)
})

test('Drei Fahrzeuge vor Mauer und veränderlicher Umriss ohne zusätzliche Registrierungen',()=>{
  const world=new CollisionWorld()
  world.dynamicVehicles=true
  // Beim Auffahren 29 und 26 cm Überdeckung, 4 cm vor der Mauer frei.
  const length=2*CAR.halfLength,middle=-length+.29,front=middle-length+.26
  const wall=front-CAR.halfLength-.04
  const cars=[at(0,0,19),at(0,middle),at(0,front)]
  world.box(0,wall-.05,12,.1,4)
  for(const c of cars) c.syncFootprint(world)
  assert.ok(world.clearBox(0,middle,0,1,2,1,null,0,true))
  assert.ok(!world.clearBox(0,middle,0,1,2,1))
  for(let i=0;i<90;i++) {
    resolveTrafficContacts(cars,world)
    for(const c of cars) {
      updateCoasting(c,1/60,world)
      c.syncFootprint(world)
      assert.equal(world.nearby(c.position).filter(item=>item.owner===c).length,1)
      assert.ok(c.position.z>=wall+c.spec.halfLength-.001)
      assert.ok(Number.isFinite(c.yaw) && Number.isFinite(c.speed))
    }
  }
  assert.ok(cars[0].position.z-cars[1].position.z>length-.02)
  assert.ok(cars[1].position.z-cars[2].position.z>length-.02)
  for(const c of cars) c.removeFootprint()
  assert.ok(!world.nearby(cars[1].position).some(item=>item.owner))
})

test('Eine schnelle Eckberührung zwischen zwei getrennten Endlagen überträgt einen Impuls',()=>{
  const world=new CollisionWorld()
  // Anfangs 9 cm seitlicher Abstand, hinten noch 45 cm auf gleicher Höhe.
  const a=at(-2*CAR.halfWidth-.09,-2*CAR.halfLength+.45,27),b=at(0,0,0)
  a.lateral=9
  assert.equal(resolveTrafficContacts([a,b],world),0)
  a.update(.06,{},world)
  assert.ok(a.position.z< -2*CAR.halfLength)
  assert.equal(resolveTrafficContacts([a,b],world),1)
  assert.ok(b.velocity.x>0 && a.speed>20)
  assert.equal(resolveTrafficContacts([a,b],world),0)
})

test('Parkiertes Motorrad bleibt für Fusswege fest und kann vom Sportwagen verschoben werden',()=>{
  const world=new CollisionWorld()
  world.dynamicVehicles=true
  const bike=new Scooter(world,{x:0,z:0,yaw:Math.PI},{})
  const car=at(0,3.42,9)
  assert.ok(!world.clearBox(0,0,0,.2,.2,1))
  car.update(1/30,{},world)
  assert.equal(resolveTrafficContacts([bike,car],world),1)
  assert.ok(bike.position.z<0 && bike.velocity.z<0 && bike.state==='PARKED')
})
