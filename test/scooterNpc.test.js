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
import { Session } from '../src/session.js'
import { VEHICLE_STATE } from '../src/scooter.js'
import { Combat, NPC_STATE } from '../src/combat.js'
import { Player } from '../src/player.js'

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

test('Motorrad fährt rechts und hat auf dem gesamten Hin- und Rückweg Platz',()=>{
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
    assert.ok(Math.hypot(here.x-x,here.z-z)<=SCOOTER.topSpeed*.04+.005,
      JSON.stringify({state,i,x,z,next:here.position,d:trip.distance}))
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

test('Motorrad bremst für Figur und fahrendes Auto und fährt bei freier Strecke weiter',()=>{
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

const until=(trip,state,tick,frames=10000)=>{
  for(let i=0;i<frames && trip.state!==state;i++) tick()
  assert.equal(trip.state,state)
}

test('Player takes the single scooter during the shop visit, parks it and the rider takes it back',()=>{
  const {world,chunks}=setup()
  const trip=new ScooterTrip(world,{random:()=>0})
  let drive={gas:false,brake:false,steer:0}
  const input={setMode(){},drive:()=>drive,axes:()=>({forward:0,right:0})}
  const follow={reset(){},switchMode(){},movementYaw:()=>0}
  const session=new Session(world,follow,input,trip.bike)
  const riderTick=()=>trip.update(.04,session.driving?null:session.player.position,session.car)
  chunks.plan(spawn)
  until(trip,'DRIVE_TO_TAMOIL',riderTick)
  session.player.reset({...trip.bike.point(-.8),yaw:0})
  assert.equal(session.scooterEntry(),null)
  session.player.reset(spawn)
  until(trip,'INSIDE_SHOP',riderTick)
  session.player.reset({...trip.bike.point(.95),yaw:0})
  assert.equal(session.entry(),trip.bike)
  assert.equal(session.interact(),true)
  assert.equal(trip.bike.state,VEHICLE_STATE.PLAYER_DRIVING)
  for(let i=0;i<24;i++) session.update(.04,chunks)
  assert.equal(session.player.ride.blend,1)
  const from=trip.bike.position.clone()
  drive={gas:true,brake:false,steer:0}
  for(let i=0;i<23;i++) session.update(.04,chunks)
  drive={gas:false,brake:true,steer:0}
  for(let i=0;i<22;i++) session.update(.04,chunks)
  assert.ok(trip.bike.position.distanceTo(from)>.8)
  const parked=trip.bike.position.clone()
  until(trip,'MISSING_SCOOTER',riderTick)
  assert.equal(trip.bike.state,VEHICLE_STATE.PLAYER_DRIVING)
  assert.equal(session.interact(),true)
  for(let i=0;i<24;i++) session.update(.04,chunks)
  assert.equal(trip.bike.state,VEHICLE_STATE.PARKED)
  assert.deepEqual(trip.bike.position,parked)
  assert.equal(session.entry(),trip.bike)
  session.player.reset(spawn)
  until(trip,'WALK_TO_FOUND_SCOOTER',riderTick)
  until(trip,'DRIVE_HOME',riderTick)
  assert.equal(trip.bike.state,VEHICLE_STATE.NPC_DRIVING)
  chunks.plan({x:-700,z:300})
  assert.equal(world.nearby(trip.bike).filter(o=>o.owner===trip).length,1)
  chunks.dispose()
})

test('Rider returns to Thai Express along the foot route when the scooter remains missing',()=>{
  const {world,chunks,car}=setup()
  const trip=new ScooterTrip(world,{random:()=>0})
  let ticks=0
  const tick=()=>{
    if(ticks++%50===0) chunks.plan(trip.rider)
    trip.update(.04,null,car)
  }
  until(trip,'INSIDE_SHOP',tick)
  trip.bike.setState(VEHICLE_STATE.PARKED,VEHICLE_STATE.PLAYER_DRIVING)
  const parked=trip.bike.position.clone()
  until(trip,'WALK_HOME_WITHOUT_SCOOTER',tick)
  until(trip,'AT_HOME',tick)
  assert.deepEqual([trip.rider.x,trip.rider.z],scooterTrip.homeWalk[0])
  assert.deepEqual(trip.bike.position,parked)
  assert.equal(trip.bike.state,VEHICLE_STATE.PLAYER_DRIVING)
  chunks.dispose()
})

test('An unconscious rider respawns without moving a scooter being used by the player',()=>{
  const {world,chunks,car}=setup()
  const trip=new ScooterTrip(world,{random:()=>0})
  chunks.plan(spawn)
  until(trip,'INSIDE_SHOP',()=>trip.update(.04,null,car))
  assert.ok(trip.target)
  const player=new Player()
  player.reset({x:trip.rider.x,z:trip.rider.z+1,yaw:0})
  const observer=player.position, combat=new Combat(world,[()=>trip.target])
  for(let i=0;i<5;i++) {
    combat.update(.2,player,true,false)
    combat.update(.41,player,false,false)
  }
  assert.equal(trip.health.state,NPC_STATE.UNCONSCIOUS)
  assert.ok(trip.bike.setState(VEHICLE_STATE.PARKED,VEHICLE_STATE.PLAYER_DRIVING))
  trip.bike.position.x+=20
  const moved=trip.bike.position.clone()
  for(let i=0;i<1830;i++) trip.update(.1,null,car,observer,()=>false)
  assert.equal(trip.state,'AT_HOME')
  assert.equal(trip.health.hp,100)
  assert.deepEqual(trip.bike.position,moved)
  assert.equal(trip.bike.state,VEHICLE_STATE.PLAYER_DRIVING)
  chunks.dispose()
})

test('Spielermotorrad überschreitet 90 km/h, neigt sich in Kurven und stoppt vor dünner Wand',()=>{
  const world=new CollisionWorld(),trip=new ScooterTrip(world),bike=trip.bike
  bike.setState(VEHICLE_STATE.PARKED,VEHICLE_STATE.PLAYER_DRIVING)
  bike.position.set(0,0,0)
  bike.yaw=0
  const ready={ready:()=>true}
  const gas={gas:true,brake:false,steer:0}
  for(let i=0;i<120;i++) bike.update(.05,gas,ready)
  assert.ok(bike.speed>90/3.6 && bike.speed<SCOOTER.playerTopSpeed)
  for(let i=0;i<11;i++) bike.update(.05,{...gas,steer:1},ready)
  assert.ok(bike.lean>.05 && bike.yaw<-.05)
  bike.yaw=0
  bike.steer=bike.steerAxis=bike.bikeTurn=0
  const wall=bike.z+2
  world.box(bike.x,wall,3,.02,2)
  for(let i=0;i<15;i++) bike.update(.06,gas,ready)
  assert.equal(bike.speed,0)
  assert.ok(bike.z+SCOOTER.halfLength<wall)
})
