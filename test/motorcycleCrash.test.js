import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera } from 'three'
import { CollisionWorld } from '../src/collision.js'
import { Scooter } from '../src/scooter.js'
import { Car } from '../src/car.js'
import { Session } from '../src/session.js'
import { FollowCamera } from '../src/camera.js'
import { resolveTrafficContacts,updateCoasting } from '../src/vehicleContacts.js'
import { startBikeCrash } from '../src/motorcycleCrash.js'

function riding(speed=21,hz=60) {
  const world=new CollisionWorld()
  const bike=new Scooter(world,{x:0,z:0,yaw:0})
  const follow=new FollowCamera(new PerspectiveCamera(),world)
  const input={setMode(){},drive:()=>({}),axes:()=>({forward:0,right:0})}
  const session=new Session(world,follow,input,bike)
  bike.setState('PARKED','PLAYER_DRIVING')
  session.vehicle=bike
  bike.speed=speed
  world.box(0,4,10,.04,2)
  const tick=()=>{
    session.update(1/hz)
    if(bike.state==='PARKED') {
      updateCoasting(bike,1/hz,world)
      bike.syncFootprint()
    }
  }
  return {session,world,bike,tick,player:session.player}
}

test('Beim seitlichen Rutschen, Drehen und Zurückprallen erst im Stillstand absteigen',()=>{
  for(const property of ['lateral','spin','rebound']) {
    const {session,bike,tick}=riding(0)
    bike[property]=property==='lateral'?3:.6
    assert.equal(session.exitPoint(),null)
    assert.equal(session.interact(),false)
    assert.ok(bike[property]>.5)
    for(let i=0;i<120;i++) tick()
    assert.ok(session.interact())
  }
})

test('Schwerer Motorradaufprall, Sturz, Rutschen, Aufrichten und Weiterfahren mit derselben Maschine',()=>{
  for(const hz of [30,60,120]) {
    const {world,bike,session,tick,player}=riding(21,hz)
    for(let i=0;i<hz && !player.crash;i++) tick()
    assert.ok(player.crash && !player.ride && !session.driving)
    assert.equal(bike.state,'PARKED')
    assert.equal(session.interact(),false)
    const damage=bike.damage,start=bike.position.clone()
    let lift=0
    for(let i=0;i<2*hz;i++) {
      tick()
      if(player.crash) {
        lift=Math.max(lift,player.crash.lift)
        assert.ok(player.crash.fall>=0 && player.crash.fall<=1 && player.crash.lift>=0)
      }
    }
    assert.ok(!player.crash && player.grounded && lift>.1 && lift<.4)
    assert.ok(bike.position.distanceTo(start)>.025 && bike.position.distanceTo(start)<.6)
    assert.equal(bike.fall,1)
    assert.ok(world.clearBox(player.position.x,player.position.z,0,.31,.31,1.82))
    assert.equal(world.nearby(bike).filter(o=>o.owner===bike).length,1)
    assert.equal(session.entry(),bike)
    assert.ok(session.interact())
    let raising=false
    for(let i=0;i<hz*3 && session.transition;i++) {
      tick()
      if(bike.fall>0 && bike.fall<1) raising=true
    }
    assert.ok(raising && !session.transition && player.ride?.blend===1)
    assert.equal(bike.fall,0)
    assert.equal(bike.damage,damage)
    assert.equal(bike.state,'PLAYER_DRIVING')
    assert.equal(world.nearby(bike).filter(o=>o.owner===bike).length,0)
    session.input.drive=()=>({brake:true})
    for(let i=0;i<hz;i++) tick()
    assert.ok(bike.speed<0 && bike.z<start.z-.5)
  }
})

test('Aufprall auf die Autoseite löst den Fahrer nur zur freien Seite',()=>{
  const {session,bike,world,player,tick}=riding(23)
  world.dynamicVehicles=true
  world.box(-1.75,0,.25,2,2)
  const car=new Car()
  // Das Vorderrad überschneidet die quer stehende Autoseite um 5 cm.
  car.position.set(0,0,bike.spec.halfLength+car.spec.halfWidth-.05)
  car.yaw=-Math.PI/2
  assert.ok(resolveTrafficContacts([car,bike],world)>0)
  car.syncFootprint(world)
  assert.ok(bike.impact>20)
  tick()
  assert.ok(player.crash && !session.driving)
  assert.equal(player.crash.side,-1)
  session.reset()
  assert.ok(!bike.fall && !bike.crashing && !player.crash && !bike.damage)
  assert.equal(bike.state,'PARKED')
  assert.ok(bike.setState('PARKED','NPC_DRIVING'))
  assert.equal(startBikeCrash(session),false)
})

test('Beim Aufrichten zeigt der Blick zum Motorrad. Wird der Platz belegt, bleibt die Maschine liegen.',()=>{
  const {session,bike,player,tick,world}=riding()
  for(let i=0;i<150;i++) tick()
  assert.equal(bike.fall,1)
  assert.ok(session.interact())
  for(let i=0;i<80 && player.righting<.49;i++) tick()
  const dx=bike.x-player.position.x,dz=bike.z-player.position.z
  assert.ok(-Math.sin(player.yaw)*dx-Math.cos(player.yaw)*dz>.98*Math.hypot(dx,dz))
  assert.ok(bike.fall>0 && bike.fall<1)
  world.box(bike.x,bike.z,.2,.2,2)
  tick()
  assert.equal(bike.state,'PARKED')
  assert.equal(bike.fall,1)
  assert.ok(!session.transition && !session.driving && !player.ride && !player.righting)
  assert.equal(session.scooterEntry(),null)
})

test('Enger seitlicher Fahrzeugkontakt hält die Person auf der Maschine',()=>{
  const {session,bike,world,player,tick}=riding(0)
  const car=new Car()
  car.position.set(-2.6,0,0)
  car.speed=23
  car.yaw=-Math.PI/2
  assert.ok(resolveTrafficContacts([car,bike],world)>0)
  car.syncFootprint(world)
  assert.ok(bike.impact>20)
  tick()
  assert.ok(!player.crash && session.scootering)
})

test('Kein Abwurf beim Rangieren, bei fehlender Abdeckung oder versperrter Landefläche',()=>{
  for(const mode of ['slow','blocked','coverage']) {
    const {session,bike,world,player}=riding(mode==='slow'?4:21)
    if(mode==='blocked') for(const sign of [-1,1]) world.box(sign*1.5,2,.2,9,2)
    for(let i=0;i<100;i++) session.update(1/60,mode==='coverage'?{ready:()=>false}:null)
    assert.equal(bike.state,'PLAYER_DRIVING')
    assert.ok(!player.crash && session.scootering && !bike.fall)
    if(mode==='coverage') assert.equal(bike.damage,null)
  }
})
