import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Scene, Vector3 } from 'three'
import { CAR, WORLD } from '../src/config.js'
import { centre, spawn } from '../src/area.js'
import { CollisionWorld } from '../src/collision.js'
import { FollowCamera } from '../src/camera.js'
import { ChunkManager } from '../src/chunks.js'
import { Session } from '../src/session.js'
import { Car } from '../src/car.js'
import { drivingAxes } from '../src/input.js'

const gas={gas:true,brake:false,steer:0,handbrake:false}
const brake={gas:false,brake:true,steer:0}
const coast={gas:false,brake:false,steer:0,handbrake:false}
function run(car,world,controls,seconds) {
  for(let i=0;i<Math.round(seconds*60);i++) car.update(1/60,controls,world)
}

function setup() {
  const world=new CollisionWorld()
  const follow=new FollowCamera(new PerspectiveCamera(),world)
  const input={
    setMode(driving) { this.driving=driving; this.jump=false; this.controls=coast },
    axes:()=>({forward:0,right:0}),
    drive(){return this.controls}
  }
  const game=new Session(world,follow,input)
  return {game,world,car:game.car,player:game.player,input,follow}
}
function enter(game) {
  const [x,z]=game.car.point(-1.9,0)
  game.player.position.set(x,0,z)
  assert.ok(game.interact())
  assert.ok(game.driving)
  finishDoor(game)
}

function finishDoor(game) {
  assert.ok(game.transition)
  assert.equal(game.interact(),false)
  for(let n=0;n<150 && game.transition;n++) game.update(1/60)
  assert.equal(game.transition,null)
}

test('Rückwärtsblick folgt dem Rollen, wartet nach manuellem Schwenken und bleibt im Stand',()=>{
  const {game,car,follow}=setup()
  enter(game)
  function look(speed,n=90) {
    car.speed=speed
    for(let i=0;i<n;i++) follow.update(1/60,car,false,true)
  }
  look(4)
  const forward=follow.pitch
  look(0)
  assert.ok(Math.cos(follow.yaw-car.yaw)>.99)
  look(-4)
  assert.ok(Math.cos(follow.yaw-car.yaw)<-.99 && follow.pitch>forward)
  follow.beginLook()
  follow.drag(190,30)
  look(-3)
  const manual=follow.yaw
  follow.endLook()
  look(-2,30)
  look(0)
  assert.ok(Math.abs(follow.yaw-manual)<.001)
  look(2)
  assert.ok(Math.cos(follow.yaw-car.yaw)>.99)
  assert.ok(Math.abs(forward-follow.pitch)<.001)
})

test('Simultaneous steering and pedals combine keyboard and touch independently',()=>{
  const keys=new Set(['KeyA']), touches=new Set(['gas'])
  assert.deepEqual(drivingAxes(keys,touches),{...gas,steer:-1})
  keys.add('KeyD')
  assert.deepEqual(drivingAxes(keys,touches),gas)
  touches.clear()
  keys.clear()
  assert.deepEqual(drivingAxes(keys,touches),coast)
})

test('Enter only close to the parked car and with a clear path',()=>{
  const {game,world,car,player}=setup()
  assert.equal(game.interact(),false)
  const [x,z]=car.point(-2,0)
  player.position.set(x,0,z)
  const release=world.box(...car.point(-1.55,0),.2,.45,3)
  assert.equal(game.canEnter(),false)
  release()
  assert.ok(game.canEnter())
  player.grounded=false
  assert.equal(game.canEnter(),false)
})

test('Re-entry, mode changes, safe stops and reset restore the right state',()=>{
  const {game,world,car,player,input,follow}=setup()
  const count=world.cells.size
  input.jump=true
  enter(game)
  assert.equal(input.jump,false)
  assert.ok(input.driving)
  assert.equal(game.subject,car)
  run(car,world,gas,1)
  assert.equal(game.interact(),false)
  const parked=car.position.clone()
  car.stop()
  for(let i=0;i<12;i++) {
    input.controls=gas
    assert.ok(game.interact())
    finishDoor(game)
    assert.equal(input.driving,false)
    assert.equal(input.controls,coast)
    assert.equal(game.subject,player)
    assert.ok(car.position.equals(parked))
    assert.ok(game.interact())
    finishDoor(game)
    const parkedOwners=new Set([...world.cells.values()].flat().map(o=>o.owner))
    assert.equal(parkedOwners.size,7)
    assert.ok(parkedOwners.has(game.helicopter))
    assert.ok(game.kicks.every(kick=>parkedOwners.has(kick)))
  }
  game.reset()
  assert.equal(game.driving,false)
  assert.deepEqual(player.position.toArray(),[spawn.x,0,spawn.z])
  assert.deepEqual(car.position.toArray(),[CAR.parking.x,0,CAR.parking.z])
  assert.equal(car.yaw,CAR.parking.yaw)
  assert.equal(follow.yaw,spawn.yaw)
  assert.equal(car.speed,0)
  assert.equal(game.canEnter(),false)
  assert.equal(world.cells.size,count)
})

test('Exit chooses passenger side if driver side is blocked, or stays in the car',()=>{
  const {game,world,car}=setup()
  enter(game)
  car.yaw=0
  const {x,z}=car.position
  world.box(x-1.7,z,.35,6,2)
  const wall=world.box(x+1.7,z,.35,6,2)
  assert.equal(game.interact(),false)
  assert.ok(game.driving)
  wall()
  assert.ok(game.interact())
  finishDoor(game)
  assert.ok(game.player.position.x>x+CAR.halfWidth)
  assert.ok(game.canEnter())
})

test('Parked car stays solid across chunk unload and reload',()=>{
  const {game,world,car}=setup()
  const chunks=new ChunkManager(new Scene(),world)
  chunks.plan(spawn)
  const parked=car.position.clone()
  chunks.plan({x:800,z:0})
  chunks.plan(spawn)
  assert.ok(car.position.equals(parked))
  const [x,z]=car.point(-CAR.halfWidth-.1,0)
  const pos=new Vector3(x,0,z)
  world.resolve(pos,0,new Vector3())
  assert.ok(pos.distanceTo(parked)>CAR.halfWidth+.3)
  chunks.dispose()
  enter(game)
})

test('Acceleration continues beyond 100 km/h, coasting comes to rest, brake then reverse',()=>{
  const car=new Car(), world=new CollisionWorld()
  run(car,world,gas,5)
  const peak=car.speed
  assert.ok(peak>100/3.6 && peak<CAR.topSpeed)
  run(car,world,coast,1)
  assert.ok(car.speed>20 && car.speed<peak)
  run(car,world,brake,1)
  assert.ok(car.speed>0 && car.speed<peak-12)
  run(car,world,brake,2)
  assert.ok(car.speed<0 && car.speed>=-CAR.reverseSpeed)
  run(car,world,coast,5)
  assert.equal(car.speed,0)
})

test('Steering loses lock at speed and reverses yaw while backing up',()=>{
  function turn(speed) {
    const car=new Car()
    car.yaw=0
    car.speed=speed
    run(car,new CollisionWorld(),{...coast,steer:1},.25)
    return car
  }
  const slow=turn(4), fast=turn(26), reverse=turn(-4)
  assert.ok(Math.abs(slow.steer)>Math.abs(fast.steer))
  assert.ok(slow.yaw<0 && reverse.yaw>0)
  assert.ok(slow.roll<0 && reverse.roll>0)
})

test('A car at nominal speed cannot tunnel through a thin obstacle at either front corner',()=>{
  for(const side of [-1,1]) {
    const car=new Car(), world=new CollisionWorld()
    car.position.set(0,0,0)
    car.yaw=0
    car.speed=CAR.topSpeed
    world.box(side*CAR.halfWidth,-4,.025,.012,3)
    car.update(.3,gas,world)
    assert.equal(car.speed,0)
    assert.ok(car.position.z>=-4+CAR.halfLength && car.position.z<-.5)
    run(car,world,brake,.5)
    assert.ok(car.speed<0)
  }
})

test('Oriented vehicle fits under the canopy but cannot intersect a wall',()=>{
  const world=new CollisionWorld()
  world.box(0,0,8,8,5,4.18)
  world.box(1.6,0,.1,8,2)
  const free=yaw=>world.clearBox(0,0,yaw,CAR.halfWidth,CAR.halfLength,CAR.height)
  assert.ok(free(0))
  assert.equal(free(Math.PI/2),false)
  assert.equal(free(Math.PI/4),false)
})

test('Every car corner remains inside the 1 km circle',()=>{
  const world=new CollisionWorld(),car=new Car()
  car.position.set(centre[0],0,centre[1]-WORLD.radius+6)
  car.yaw=.4
  car.speed=CAR.topSpeed
  car.update(.5,gas,world)
  assert.equal(car.speed,0)
  for(const [x,z] of car.footprint()) assert.ok(Math.hypot(x-centre[0],z-centre[1])<=WORLD.radius)
})

test('At top speed collision coverage extends forward and a missing chunk stops the car',()=>{
  const world=new CollisionWorld(),chunks=new ChunkManager(new Scene(),world)
  const car=new Car()
  car.position.set(0,0,0)
  car.yaw=0
  car.speed=CAR.topSpeed
  assert.equal(chunks.ready(0,0),false)
  car.update(.06,gas,world,chunks)
  assert.equal(car.position.z,0)
  const ahead=WORLD.view+WORLD.preload+48
  for(let i=0;i<80;i++) {
    const z=40-i*1.66
    chunks.plan({x:0,z},{x:0,z:-CAR.topSpeed})
    assert.ok(chunks.ready(0,z-2))
    assert.ok(chunks.ready(0,z-ahead))
  }
  chunks.dispose()
})
