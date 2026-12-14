import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { Combat, NpcHealth, NPC_STATE } from '../src/combat.js'
import { CollisionWorld } from '../src/collision.js'
import { createNPC, seat } from '../src/npc.js'
import { Player } from '../src/player.js'

test('A punch connects once, alternates sides, and requires facing and a clear line',()=>{
  const world=new CollisionWorld(), player=new Player()
  player.reset({x:0,z:0,yaw:0})
  const front={x:0,z:-1,yaw:0,phase:0,gait:0}, back={...front,z:1}
  const target=new NpcHealth(front,front), behind=new NpcHealth(back,back)
  const combat=new Combat(world,[()=>target,()=>behind])
  const swing=driving=>{
    combat.update(.04,player,true,driving)
    const side=player.punch?.side
    for(let i=0;i<14;i++) combat.update(.04,player,false,driving)
    return side
  }
  const wall=world.box(0,-.5,2,.02,2)
  const first=swing(false)
  assert.equal(target.hp,100)
  wall()
  assert.equal(swing(false),-first)
  assert.equal(target.hp,80)
  assert.equal(behind.hp,100)
  const vehicle=world.box(0,-.5,2,.5,1.38)
  swing(false)
  assert.equal(target.hp,80)
  vehicle()
  swing(true)
  assert.equal(target.hp,80)
})

test('The lady stands, flees and respawns at the same rollator',()=>{
  const world=new CollisionWorld(),scene=new Scene(), player=new Player()
  globalThis.document={createElement:()=>({getContext:()=>({fillRect(){},fillText(){}})})}
  const lady=createNPC(scene,world)
  delete globalThis.document
  const rollator=scene.children[1], origin=rollator.position.clone()
  player.reset({x:seat.x,z:seat.z+1.13,yaw:0})
  const combat=new Combat(world,[()=>lady.health])
  combat.update(.2,player,true,false)
  assert.equal(lady.health.hp,80)
  for(let i=0;i<36;i++) lady.update(.04,player.position,()=>true)
  assert.equal(lady.health.state,NPC_STATE.FLEEING)
  assert.equal(lady.health.stand,1)
  assert.ok(Math.hypot(lady.health.pose.x-seat.x,lady.health.pose.z-seat.z)>.7)
  assert.deepEqual(rollator.position,origin)
  for(let i=0;i<4;i++) lady.health.hit(player.position)
  for(let i=0;i<1810;i++) lady.update(.1,player.position,()=>false)
  assert.equal(lady.health.fall,1)
  assert.equal(lady.health.state,NPC_STATE.RESPAWNING)
  player.position.z+=10
  lady.update(.1,player.position,()=>false)
  assert.equal(lady.health.hp,100)
  assert.equal(lady.health.stand,0)
  assert.deepEqual([lady.health.pose.x,lady.health.pose.z],[seat.x,seat.z])
  assert.deepEqual(rollator.position,origin)
})
