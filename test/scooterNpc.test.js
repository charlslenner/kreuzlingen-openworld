import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { roads, shop, spawn } from '../src/area.js'
import { Car } from '../src/car.js'
import { ChunkManager } from '../src/chunks.js'
import { CollisionWorld, contains } from '../src/collision.js'
import { CAR, SCOOTER } from '../src/config.js'
import { createNPC } from '../src/npc.js'
import { ScooterTrip, createScooterNPC } from '../src/scooterNpc.js'
import { scooterTrip } from '../src/scooterRoute.js'
import { station } from '../src/station.js'

function setup() {
  const scene=new Scene(), world=new CollisionWorld(), car=new Car()
  const context=new Proxy({},{
    get:(target,key)=>key==='createLinearGradient'?()=>({addColorStop(){}}):()=>{}
  })
  globalThis.document={createElement:()=>({getContext:()=>context})}
  try {
    station(scene,world)
    createNPC(scene,world)
  } finally { delete globalThis.document }
  world.add(car.footprint(),CAR.height,0,car)
  const chunks=new ChunkManager(scene,world)
  return {scene,world,car,chunks}
}

function roadDistance({x,z}) {
  let nearest=Infinity, side=0
  for(const {p,kind} of roads) {
    if(kind!=='secondary') continue
    for(let i=1;i<p.length;i++) {
      const [[ax,az],[bx,bz]]=[p[i-1],p[i]]
      const u=bx-ax,v=bz-az,length=Math.hypot(u,v)
      if(!length) continue
      const along=Math.max(0,Math.min(length,((x-ax)*u+(z-az)*v)/length))
      const distance=Math.hypot(x-ax-along*u/length,z-az-along*v/length)
      if(distance>=nearest) continue
      nearest=distance
      side=Math.sign(u)*((z-az)*u-(x-ax)*v)/length
    }
  }
  return {nearest,side}
}

test('Vespa uses separate right-hand lanes and its entire swept route clears the authored world',()=>{
  const {world,chunks}=setup()
  const pose={}
  for(const [route,sign] of [[scooterTrip.outbound,-1],[scooterTrip.inbound,1]]) {
    for(let distance=0;distance<=route.length;distance+=.10) {
      route.sample(distance,pose)
      if(distance<.1 || distance%10<.101) chunks.plan(pose)
      const {x,z,yaw}=pose
      assert.ok(world.clearBox(x,z,yaw,SCOOTER.halfWidth+.03,SCOOTER.halfLength+.03,1.8),
        `${x.toFixed(2)}, ${z.toFixed(2)}`)
      if(x<26 || x>323 || Math.round(distance*10)%17!==0) continue
      const {nearest,side}=roadDistance(pose)
      assert.ok(nearest>1.3 && nearest<2.9 && side*sign>1.3,
        `lane at ${x.toFixed(2)}, ${z.toFixed(2)}`)
    }
  }
  chunks.plan(spawn)
  for(let z=-2;z<=8;z+=.3) assert.ok(world.clearBox(0,z,0,.25,.25,1.78))
  chunks.dispose()
})

test('Rider finishes the round trip, waits indoors, and restarts after chunks have unloaded',()=>{
  const {world,chunks,car}=setup()
  const trip=new ScooterTrip(world,{random:()=>.5})
  const seen=[]
  const player={...spawn,y:0}
  let indoor=0, homeWait=0, firstVisit=true, thresholdCrossings=0, wasInside=false
  for(let i=0;i<15000;i++) {
    const state=trip.state
    const here=trip.bike
    if(i%120===0) {
      // Repeatedly switch between full route colliders and remote terrain.
      chunks.plan(i%240 ? here : {x:-700,z:300})
    }
    const x=here.x,z=here.z
    trip.update(.04,player,car)
    assert.ok(Math.hypot(here.x-x,here.z-z)<=SCOOTER.topSpeed*.04+.005, JSON.stringify({state,i,x,z,here,d:trip.distance}))
    if(seen.at(-1)!==state) seen.push(state)
    const inside=contains(shop.p,trip.rider.x,trip.rider.z)
    if(inside!==wasInside) thresholdCrossings++
    wasInside=inside
    if(state==='INSIDE_SHOP') {
      indoor+=.04
      assert.ok(inside)
      assert.equal(trip.rider.blend,0)
      assert.equal(trip.bike.x,x)
      assert.equal(trip.bike.z,z)
      firstVisit=false
      assert.ok(!world.clearBox(x,z,0,.1,.1,1))
      assert.ok(world.clearBox(x,z,0,.1,.1,1,trip))
    }
    if(!firstVisit && state==='AT_HOME') homeWait+=.04
    if(seen.filter(s=>s==='DRIVE_TO_TAMOIL').length===2) break
  }
  assert.deepEqual(seen,[
    'AT_HOME','WALK_TO_SCOOTER','MOUNT_SCOOTER','DRIVE_TO_TAMOIL',
    'PARK_AT_TAMOIL','DISMOUNT_SCOOTER','WALK_TO_SHOP','INSIDE_SHOP',
    'WALK_BACK_TO_SCOOTER','MOUNT_HOMEWARD','DRIVE_HOME','PARK_AT_HOME',
    'DISMOUNT_AT_HOME','WALK_HOME','AT_HOME','WALK_TO_SCOOTER','MOUNT_SCOOTER','DRIVE_TO_TAMOIL'
  ])
  assert.ok(Math.abs(indoor-22.5)<.06)
  assert.ok(Math.abs(homeWait-210)<.06)
  assert.equal(thresholdCrossings,2)
  assert.equal(world.nearby(trip.bike).filter(o=>o.owner===trip).length,1)
  chunks.dispose()
  assert.equal(world.nearby(trip.bike).filter(o=>o.owner===trip).length,1)
})

test('Vespa brakes for the player and a moving car, then continues when the route is clear',()=>{
  for(const obstruction of ['player','car']) {
    const world=new CollisionWorld()
    const trip=new ScooterTrip(world)
    trip.startRide(false)
    const route=scooterTrip.outbound, pose={}
    route.sample(100,pose)
    const player=obstruction==='player'?{x:pose.x,z:pose.z,y:0}:null
    const car=obstruction==='car'?new Car():null
    if(car) {
      car.position.set(pose.x,0,pose.z)
      car.yaw=pose.yaw
      car.speed=1
    }
    for(let i=0;i<550;i++) trip.update(.04,player,car)
    assert.ok(trip.distance>92 && trip.distance<100)
    const distance=trip.distance
    assert.equal(trip.speed,0)
    for(let i=0;i<50;i++) trip.update(.04,player,car)
    assert.equal(trip.distance,distance)
    for(let i=0;i<150;i++) trip.update(.04,null,null)
    assert.ok(trip.distance>108)
  }
})

test('The same two scene actors survive repeated remote chunk unloads',()=>{
  const {world,scene,chunks,car}=setup()
  const npc=createScooterNPC(scene,world)
  const player={position:{x:340,z:54,y:0}}, subject=player
  const session={player,subject,car,driving:false}
  const actors=scene.children.filter(o=>o.name.startsWith('Thai Express'))
  assert.equal(actors.length,2)
  for(let i=0;i<900;i++) {
    if(i%150===0) {
      player.position.x=i%300 ? -720 : 340
      chunks.plan(player.position)
    }
    npc.update(.04,session)
    npc.draw(player.position)
  }
  assert.deepEqual(scene.children.filter(o=>o.name.startsWith('Thai Express')),actors)
  chunks.dispose()
})
