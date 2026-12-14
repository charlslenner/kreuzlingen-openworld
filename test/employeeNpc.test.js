import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { spawn } from '../src/area.js'
import { ChunkManager } from '../src/chunks.js'
import { CollisionWorld } from '../src/collision.js'
import { Combat, NPC_STATE } from '../src/combat.js'
import { COMBAT } from '../src/config.js'
import { createEmployeeNPC, employeeHome } from '../src/employeeNpc.js'
import { ScooterTrip } from '../src/scooterNpc.js'
import { station } from '../src/station.js'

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

test('The employee visits the shop, checkout and forecourt without obstructing the door or Vespa trip',()=>{
  const {world,employee,chunks}=setup()
  const rider=new ScooterTrip(world,{random:()=>.5,pedestrianBlocked:employee.occupies})
  const {pose}=employee.health
  const observer={x:0,y:0,z:0}, seen=new Set(), riderStates=new Set()
  for(let i=0;i<6500;i++) {
    const before={...pose}
    rider.update(.04,null,null,observer,()=>false,(x,z)=>employee.occupies(x,z,.29),chunks)
    employee.update(.04,observer,observer,()=>false,
      (x,z)=>Math.hypot(x-rider.rider.x,z-rider.rider.z)<.65,chunks)
    assert.ok(world.clearBox(pose.x,pose.z,0,.249,.249,1.74),JSON.stringify(pose))
    assert.ok(Math.hypot(pose.x-rider.rider.x,pose.z-rider.rider.z)>=.5)
    assert.ok(Math.hypot(pose.x-before.x,pose.z-before.z)<.045)
    if(Math.abs(pose.z)<.2) assert.ok(pose.x<-.75)
    if(pose.z>2 && pose.x<-3) seen.add('forecourt')
    if(pose.x<-1.7 && pose.z> -1.3 && pose.z<-.9) seen.add('entrance')
    if(pose.x<-2 && pose.z<-2.8) seen.add('shop')
    if(pose.x>2.4 && pose.z<-2.8) seen.add('checkout')
    riderStates.add(rider.state)
  }
  assert.equal(seen.size,4)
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
  const player={position:{x:employeeHome.x-1,y:0,z:employeeHome.z},yaw:-Math.PI/2}
  const punch=()=>{
    combat.update(COMBAT.impact,player,true,false)
    combat.update(COMBAT.cooldown,player,false,false)
  }
  punch()
  assert.equal(health.hp,80)
  assert.equal(health.state,NPC_STATE.HIT_REACTION)
  for(let i=0;i<25;i++) employee.update(.04,player.position,player.position,()=>false,null,chunks)
  assert.equal(health.state,NPC_STATE.FLEEING)
  assert.ok(Math.hypot(health.pose.x-employeeHome.x,health.pose.z-employeeHome.z)>.4)
  assert.ok(world.clearBox(health.pose.x,health.pose.z,0,.249,.249,1.74))
  player.position.x=health.pose.x-.7
  player.position.z=health.pose.z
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
