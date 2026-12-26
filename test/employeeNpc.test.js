import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { spawn } from '../src/area.js'
import { ChunkManager } from '../src/chunks.js'
import { CollisionWorld } from '../src/collision.js'
import { Combat, NPC_STATE } from '../src/combat.js'
import { COMBAT, EMPLOYEE } from '../src/config.js'
import { BODY, Player } from '../src/player.js'
import { createEmployeeNPC, employeeHome } from '../src/employeeNpc.js'
import { ScooterTrip } from '../src/scooterNpc.js'
import { station } from '../src/station.js'
import { layout } from '../src/shopLayout.js'

function setup() {
  const scene=new Scene(),world=new CollisionWorld()
  const context=new Proxy({},{
    get:(_,key)=>key==='createLinearGradient'?()=>({addColorStop(){}}):()=>{}
  })
  globalThis.document={createElement:()=>({getContext:()=>context})}
  try { station(scene,world) }
  finally { delete globalThis.document }
  const employee=createEmployeeNPC(scene,world,{random:()=>.5})
  const chunks=new ChunkManager(scene,world)
  chunks.plan(spawn)
  return {world,scene,employee,chunks}
}

test('Am ersten Mittelregal halten beide Figuren Abstand, seitlich bleibt der Weg frei',()=>{
  const {world,employee,chunks}=setup()
  const {health}=employee, {pose}=health
  Object.assign(pose,{x:-2.08,z:-4.03})
  const player=new Player()
  player.reset({x:0,z:pose.z,yaw:Math.PI/2})
  function walk(right,forward,steps) {
    for(let i=0;i<steps;i++) {
      player.update(.06,{axes:()=>({right,forward,running:true})},0,world,employee)
      assert.ok(Math.hypot(player.position.x-pose.x,player.position.z-pose.z)>=BODY+EMPLOYEE.radius-1e-6)
    }
  }
  walk(-1,0,15)
  assert.ok(Math.abs(player.position.x-pose.x-BODY-EMPLOYEE.radius)<1e-5)
  const combat=new Combat(world,[()=>health])
  combat.update(COMBAT.impact,player,true,false)
  assert.equal(health.hp,80)
  walk(0,1,4)
  assert.ok(player.position.z<pose.z-1)
  health.hp=0
  assert.equal(employee.blocksPlayer({...pose,y:0}),false)
  chunks.dispose()
})

for(const hz of [30,60,120]) {
  test(hz+' Hz · Nach Gegenwehr geht der Mitarbeiter von der Kasse bis auf den Vorplatz',()=>{
    const {world,employee,chunks}=setup()
    const {health:n}=employee,p=n.pose,dt=1/hz
    const player=new Player(),combat=new Combat(world,[()=>n])
    player.reset({x:p.x,z:p.z+.94,yaw:0})
    let outside=false
    for(let i=0;i<50*hz;i++) {
      if(i===2*hz) player.position.set(3.8,0,7)
      combat.update(dt,player,!i,false)
      employee.update(dt,player.position,player.position,()=>true,null,chunks)
      if(i===2*hz) {
        assert.equal(n.hp,80)
        assert.ok(player.hp<=80)
        assert.equal(n.state,NPC_STATE.CALMING)
      }
      if(n.state===NPC_STATE.NORMAL && p.z>2) { outside=true; break }
    }
    assert.ok(outside)
    assert.equal(combat.melee.active.size,0)
    assert.equal(n.counter,null)
    assert.ok(!n.trail.length)
    chunks.dispose()
  })

  test(hz+' Hz · Fahrer bricht die Verfolgung ab und geht durch die echte Tür weiter',()=>{
    const {world,chunks}=setup()
    const dt=1/hz,trip=new ScooterTrip(world,{random:()=>.5})
    const combat=new Combat(world,[()=>trip.target]),player=new Player()
    const {rider:p,health:n}=trip
    const bike=trip.bike.position.clone()
    trip.walkTo('WALK_TO_SHOP',trip.trip.shopWalk)
    Object.assign(p,{x:.15,z:3.65,yaw:0})
    trip.nextPoint=2
    player.reset({x:p.x,z:p.z-.93,yaw:Math.PI})
    let entry=false
    for(let i=0;i<18*hz;i++) {
      if(i===2*hz) player.position.set(2,0,26)
      combat.update(dt,player,!i,false)
      trip.update(dt,player.position,null,player.position,()=>true,null,chunks)
      if(i===2*hz) {
        assert.equal(n.hp,80)
        assert.ok(player.hp<=80)
        assert.equal(n.state,NPC_STATE.CALMING)
        assert.equal(trip.nextPoint,2)
      }
      if(p.z<0) entry=true
      if(trip.state==='INSIDE_SHOP') break
    }
    assert.ok(entry)
    assert.equal(trip.state,'INSIDE_SHOP')
    assert.equal(n.state,NPC_STATE.NORMAL)
    assert.equal(trip.target,n)
    assert.ok(trip.bike.position.equals(bike))
    chunks.dispose()
  })
}

test('Rundgang des Mitarbeiters hält Tür und Motorradroute frei',()=>{
  const {world,employee,chunks}=setup()
  const rider=new ScooterTrip(world,{random:()=>.5,pedestrianBlocked:employee.occupies})
  const {pose}=employee.health
  const observer={x:0,y:0,z:0}, seen=new Set(), riderStates=new Set()
  const {counter,tobacco}=layout
  let returns=0,away=false
  for(let i=0;i<6500;i++) {
    const before={...pose}
    rider.update(.04,null,null,observer,()=>false,(x,z)=>employee.occupies(x,z,.29),chunks)
    employee.update(.04,observer,observer,()=>false,
      (x,z)=>Math.hypot(x-rider.rider.x,z-rider.rider.z)<.65,chunks)
    assert.ok(world.clearBox(pose.x,pose.z,0,.249,.249,1.74),JSON.stringify(pose))
    assert.ok(Math.hypot(pose.x-rider.rider.x,pose.z-rider.rider.z)>=.5)
    assert.ok(Math.hypot(pose.x-before.x,pose.z-before.z)<.045)
    if(Math.abs(pose.z)<.2) assert.ok(pose.x<-.75)
    if(pose.z>2 && pose.x<-3) { seen.add('forecourt'); away=true }
    if(pose.x<-1.7 && pose.z> -1.35 && pose.z<-.9) seen.add('entrance')
    if(pose.x<-2 && pose.x>-3 && pose.z<-5) seen.add('shop')
    if(pose.x>tobacco.right+EMPLOYEE.radius && pose.x<counter.left-EMPLOYEE.radius &&
      Math.abs(pose.z-counter.z)<.05 && Math.sin(pose.yaw)>.99) {
      seen.add('checkout')
      if(away) { returns++; away=false }
    }
    if(rider.state==='INSIDE_SHOP' && !riderStates.has(rider.state)) {
      assert.ok(Math.hypot(rider.rider.x,rider.rider.z+5.6)<.05)
      assert.ok(rider.wait>=15 && rider.wait<=30)
      // Auch am engeren Abzweig zum Kühlgang kann man vor dem Fahrer
      // nach links, ohne den Wartepunkt oder die Nudelpackungen zu streifen.
      for(let x=0;x>=-5.25;x-=.125) {
        assert.ok(world.clearBox(x,-4.26,0,BODY,BODY,1.82))
        assert.ok(Math.hypot(x-rider.rider.x,-4.26-rider.rider.z)>BODY+.29)
      }
    }
    riderStates.add(rider.state)
  }
  assert.equal(seen.size,4)
  assert.ok(returns>=2)
  assert.ok(riderStates.has('INSIDE_SHOP') && riderStates.has('WALK_HOME'))
  chunks.dispose()
})

test('The employee stays a single actor across chunk changes and uses the shared combat lifecycle',()=>{
  const {world,scene,employee,chunks}=setup()
  const root=scene.getObjectByName('Tamoil-Mitarbeiter'),{health}=employee
  assert.deepEqual([root.position.x,root.position.z],[employeeHome.x,employeeHome.z])
  const remote={x:-700,z:300}
  for(let i=0;i<3;i++) {
    chunks.plan(remote)
    employee.update(.04,remote,null,()=>false,null,chunks)
    employee.draw(remote)
    assert.equal(root.visible,false)
    chunks.plan(spawn)
    employee.draw(spawn)
    assert.equal(root.visible,true)
    assert.deepEqual(scene.children.filter(o=>o.name===root.name),[root])
  }
  const combat=new Combat(world,[()=>health])
  const player=new Player()
  player.reset({x:employeeHome.x,y:0,z:employeeHome.z+1,yaw:0})
  assert.ok(world.clearBox(player.position.x,player.position.z,0,BODY,BODY,1.82))
  const punch=()=>{
    combat.update(COMBAT.impact,player,true,false)
    combat.update(COMBAT.cooldown,player,false,false)
  }
  punch()
  assert.equal(health.hp,80)
  assert.equal(health.state,NPC_STATE.HIT_REACTION)
  for(let i=0;i<36;i++) {
    combat.update(.04,player,false,false)
    employee.update(.04,player.position,player.position,()=>false,null,chunks)
  }
  assert.equal(player.hp,80)
  assert.equal(health.state,NPC_STATE.FIGHTING)
  assert.equal(health.counter.guard,1)
  assert.ok(world.clearBox(health.pose.x,health.pose.z,0,.249,.249,1.74))
  player.position.x=health.pose.x
  player.position.z=health.pose.z+.7
  for(let i=0;i<4;i++) punch()
  assert.equal(health.state,NPC_STATE.UNCONSCIOUS)
  for(let i=0;i<20;i++) employee.update(.04,spawn,null,()=>false,null,chunks)
  employee.draw(spawn)
  assert.ok(root.rotation.x< -1.5)
  employee.update(COMBAT.respawn-1,spawn,null,()=>false,null,chunks)
  assert.equal(health.state,NPC_STATE.UNCONSCIOUS)
  employee.update(1,spawn,null,()=>false,null,chunks)
  assert.equal(health.state,NPC_STATE.RESPAWNING)
  employee.update(.04,spawn,null,()=>false,null,chunks)
  assert.equal(health.state,NPC_STATE.NORMAL)
  assert.equal(health.hp,100)
  assert.deepEqual(health.pose,{...employeeHome,gait:0,phase:0})
  chunks.dispose()
})
