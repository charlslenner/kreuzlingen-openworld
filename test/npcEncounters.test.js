import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene } from 'three'
import { CollisionWorld } from '../src/collision.js'
import { Combat } from '../src/combat.js'
import { createEmployeeNPC } from '../src/employeeNpc.js'
import { createFleet } from '../src/fleet.js'
import { Pedestrians } from '../src/pedestrians.js'
import { Session } from '../src/session.js'
import { Interactions } from '../src/interactions.js'
import { InteractionNpc } from '../src/interactionNpc.js'
import { createNPC } from '../src/npc.js'
import { ScooterTrip } from '../src/scooterNpc.js'
import { NpcEncounters } from '../src/npcEncounters.js'
import { observe } from '../src/npcPerception.js'
import { station } from '../src/station.js'
import { ChunkManager } from '../src/chunks.js'
import { worldY } from '../src/terrain.js'

function setup(t,hz=30) {
  const scene=new Scene(),world=new CollisionWorld()
  const ctx=new Proxy({},{get:()=>()=>ctx})
  let lady
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  try { lady=createNPC(scene,world) } finally {delete globalThis.document}
  const employee=createEmployeeNPC(scene,world),scooterNPC=new ScooterTrip(world),fleet=createFleet()
  const s=new Session(world,{reset(){}},{setMode(){}},scooterNPC.bike,[],employee)
  const people=new Pedestrians(null,world,fleet,[()=>lady.health,()=>employee.health,()=>scooterNPC.target])
  Object.assign(s,{lady,scooterNPC,people,fleet,vehicles:[s.car,s.bike,...s.garage,...s.kicks,...fleet]})
  s.interactions=new Interactions(s)
  s.rest=new InteractionNpc(s)
  const memories=s.memories=new NpcEncounters(s)
  const citizen=people.people[0],h=citizen.health,m=h.memory
  const player=s.player
  Object.assign(h.pose,{x:3.1,z:22,y:0,yaw:0})
  player.reset({x:3.1,z:24,yaw:0})
  const run=(seconds,move)=>{
    for(let i=0;i<Math.round(hz*seconds);i++) {
      move?.(i/hz)
      s.rest.update(1/hz)
      memories.update(1/hz)
    }
  }
  t.after(()=>people.dispose())
  return {s,h,m,citizen,memories,player,run,world,scene,ctx,events:kind=>m.events.filter(e=>e.kind===kind)}
}

test('35 getrennte Gedächtnisse, unveränderte Personen und getrennte Zielhistorie',t=>{
  const {s,h,m,memories,run}=setup(t)
  const people=memories.people
  assert.equal(new Set(people.map(h=>h.memory)).size,35)
  assert.deepEqual(people.map(h=>h.personality.index).sort((a,b)=>a-b),Array.from({length:35},(_,i)=>i))
  assert.deepEqual([s.lady,s.employee,s.scooterNPC].map(a=>a.health.personality.index),[30,31,32])
  const before=h.routine.history
  run(1)
  assert.equal(h.routine.history,before)
  assert.deepEqual(before,[])
  assert.ok(m.sight.recognized)
  assert.equal(s.scooterNPC.health.memory.events.length,0)
  h.reset()
  assert.equal(h.memory,m)
  assert.ok(m.events.length)
  s.reset()
  assert.equal(h.memory,m)
  assert.equal(m.relation.fame,0)
  assert.equal(m.sight.last,null)
  assert.equal(m.events.length,0)
})

for(const hz of [30,60,120]) {
  test(hz+' Hz · Sichtzeit, Trennung, keine Belohnung fürs Stehen, friedlicher Besuch und erneuter Blick',t=>{
    const {m,run,player,events}=setup(t,hz)
    run(.1)
    assert.equal(m.sight.recognized,false)
    run(20)
    assert.equal(events('encounter').length,1)
    assert.equal(m.relation.trust,0)
    assert.equal(m.reaction,null)
    player.position.z=60
    run(7)
    assert.equal(m.relation.trust,0)
    player.position.z=25
    run(.9)
    assert.ok(m.reaction)
    run(3,t=>player.position.x=3.1+t)
    player.position.z=60
    run(7)
    assert.equal(events('peace').length,1)
    assert.ok(m.relation.trust>0)
    assert.equal(m.stats.recognized,1)
    assert.equal(events('encounter').length,2)
  })

  test(hz+' Hz · Kontakt, Dauer und Richtung, erneutes Bedrängen und Erkennen',t=>{
    const {h,m,player,run,events}=setup(t,hz)
    player.position.z=22.68
    run(.8)
    player.moveIntent=true
    run(.15)
    player.moveIntent=false
    run(.8)
    assert.equal(events('pressure').length,0)
    player.yaw=Math.PI
    player.moveIntent=true
    run(2)
    assert.equal(events('pressure').length,0)
    player.yaw=0
    run(7)
    assert.equal(events('pressure').length,1)
    player.moveIntent=false
    run(.8)
    player.moveIntent=true
    run(1)
    assert.equal(events('pressure').length,2)
    assert.equal(events('pressure')[0].count,2)
    player.moveIntent=false
    player.position.z=54
    run(8)
    const before=m.relation.anger
    assert.ok(before>10)
    player.position.set(4,0,24)
    run(1)
    assert.ok(m.reaction.brace>.1 && m.reaction.look>0)
    assert.ok(m.relation.anger<=before)
    assert.equal(h.active,false)
  })

  test(hz+' Hz · Nur bestätigter Treffer, Opfer, Augenzeuge und blosser Höreindruck',t=>{
    const {s,h,m,player,run,world,events}=setup(t,hz)
    const [,a,b,c]=s.people.people
    Object.assign(a.pose,{x:5.4,z:22,y:0,yaw:-1.4})
    Object.assign(b.pose,{x:1,z:22,y:0,yaw:1.4})
    world.box(2,22.5,.16,3,3)
    Object.assign(c.pose,{x:3,z:25,y:0,yaw:0})
    const combat=new Combat(world,[()=>h])
    player.position.z=22.94
    player.yaw=Math.PI
    const punch=()=>{
      for(let i=0;i<hz;i++) {
        combat.update(1/hz,player,i===0,false)
        run(1/hz)
      }
    }
    punch()
    assert.equal(events('attack').length,0)
    player.yaw=0
    punch()
    assert.equal(h.hp,80)
    assert.equal(events('attack').length,1)
    assert.equal(events('attack')[0].person,'player')
    const observed=a.health.memory.events.filter(e=>e.kind==='attack')
    assert.equal(observed.length,1)
    assert.equal(observed[0].id,events('attack')[0].id)
    assert.equal(observed[0].direct,false)
    assert.ok(a.health.memory.relation.fear<m.relation.fear)
    for(const other of [b.health,c.health]) {
      assert.ok(other.memory.events.some(e=>e.kind==='noise'))
      assert.equal(other.memory.relation.danger,0)
      assert.equal(other.active,false)
    }
  })
}

test('Begegnung hinter einer Wand und auf einem anderen Stockwerk, Pause friert letzte Position ein',t=>{
  const {world,h,player,m,memories,run}=setup(t)
  run(1)
  const last={...m.sight.last},time=m.now
  player.position.x+=.4
  memories.update(0)
  assert.equal(m.now,time)
  assert.deepEqual(m.sight.last,last)
  const remove=world.box(3.1,23,4,.2,2)
  run(1)
  assert.equal(m.sight.visible,false)
  assert.deepEqual(m.sight.last,last)
  remove()
  player.position.y=3
  assert.equal(observe(h,player.position,world),null)
  player.position.y=0
  world.playerVehicle={position:{x:3.1,z:23,y:0},spec:{halfWidth:1,halfLength:.5,height:2},yaw:0}
  assert.equal(observe(h,player.position,world),null)
})

test('Tamoil-Scheibe erlaubt Sicht, bleibt für Treffer fest. Plakat und geschlossene Wand verdecken',t=>{
  const {scene,ctx,h,world}=setup(t)
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  try { station(scene,world) } finally {delete globalThis.document}
  function through(x) {
    Object.assign(h.pose,{x,z:-.6,yaw:0})
    return observe(h,{x,z:1.6},world)
  }
  assert.ok(through(0))
  assert.ok(through(1.8))
  assert.ok(world.sight({x:1.8,z:-.6,y:worldY(h.pose)+1.4},{x:0,y:0,z:1},2)<1)
  assert.equal(through(-1.85),null)
  assert.equal(through(6.7),null)
})

test('Überraschung von hinten, Bewusstlosigkeit und tatsächlicher Respawn ohne Amnesie',t=>{
  const {h,m,run,events,world,player}=setup(t)
  h.hp=20
  player.position.z=21
  assert.ok(h.hit(player.position))
  assert.equal(events('attack')[0].person,null)
  assert.ok(events('attack')[0].knockout)
  player.position.z=24
  run(3)
  assert.equal(m.events.length,1)
  assert.equal(m.relation.fame,0)
  h.update(183,player.position,world,()=>false)
  h.update(.1,player.position,world,()=>false)
  assert.equal(h.hp,100)
  assert.equal(h.memory,m)
  assert.equal(events('attack').length,1)
})

test('Freigabe erst nach tatsächlichem Durchgang. Langes Blockieren und gemeinsames Sitzen getrennt',t=>{
  const {h,m,citizen,run,player,events}=setup(t)
  player.position.z=22.7
  run(.8)
  citizen.blocked=.3
  run(.5)
  citizen.blocked=0
  player.position.x=4.4
  run(.3)
  assert.equal(events('space').length,0)
  h.pose.z=22.68
  run(.3)
  assert.equal(events('space').length,1)
  player.position.set(3.1,0,23.4)
  citizen.blocked=2
  run(4)
  assert.equal(events('block').length,1)
  citizen.blocked=0
  player.position.z=54
  run(35)
  player.position.set(4,0,23)
  player.interaction={mode:'sit',phase:'SEATED',progress:1}
  h.pose.interaction={mode:'sit',phase:'SEATED',slot:{y:.48},progress:1}
  run(13)
  assert.equal(events('neighbour').length,1)
  assert.ok(m.relation.trust>0)
  h.pose.interaction=null
})

test('Räumliches Kontaktraster liefert persönliche Bekanntschaft erst nach wiederholter Sicht',t=>{
  const {s,h,m,run}=setup(t)
  const peer=s.people.people[3].health
  Object.assign(peer.pose,{x:3.1,z:24,y:0,yaw:Math.PI})
  s.people.contacts.index([h,peer])
  run(.2)
  assert.equal(m.contact(3),null)
  run(5)
  assert.equal(m.contact(3).count,1)
  assert.equal(peer.memory.contact(0).count,1)
})

test('Geladene Abschnitte und Detailstufen wechseln bei erhaltener Identität',t=>{
  const {s,scene,h,m,player,run,world}=setup(t)
  const chunks=new ChunkManager(scene,world)
  t.after(()=>chunks.dispose())
  const id=h.personality.index
  chunks.plan(player.position)
  run(1)
  const event=m.events[0]
  for(const x of [49,165,540,700,3.1]) {
    player.position.x=x
    chunks.plan(player.position)
    run(2)
  }
  assert.equal(s.people.people[0].health.memory,m)
  assert.equal(h.personality.index,id)
  assert.ok(m.events.includes(event))
  assert.ok(m.stats.recognized>0)
})
