import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene } from 'three'
import { spawn,kreisel } from '../src/area.js'
import { Car } from '../src/car.js'
import { CollisionWorld } from '../src/collision.js'
import { ChunkManager } from '../src/chunks.js'
import { createEmployeeNPC } from '../src/employeeNpc.js'
import { createFleet } from '../src/fleet.js'
import { InteractionNpc } from '../src/interactionNpc.js'
import { Interactions } from '../src/interactions.js'
import { createNPC } from '../src/npc.js'
import { destinations } from '../src/npcNavigation.js'
import { chooseDestination,createRoutine,gap,periodAt,record,updateNeeds } from '../src/npcRoutine.js'
import { DAY,profiles } from '../src/npcRoutineConfig.js'
import { Pedestrians } from '../src/pedestrians.js'
import { Player } from '../src/player.js'
import { ScooterTrip } from '../src/scooterNpc.js'
import { station } from '../src/station.js'

function setup(t,hz=30) {
  const world=new CollisionWorld(),scene=new Scene(),chunks=new ChunkManager(scene,world)
  const ctx=new Proxy({},{get:()=>()=>ctx})
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  let lady
  try { station(scene,world);lady=createNPC(scene,world) } finally {delete globalThis.document}
  const car=new Car(),player=new Player(),employee=createEmployeeNPC(scene,world)
  const scooterNPC=new ScooterTrip(world),fleet=createFleet()
  car.syncFootprint(world)
  player.reset(spawn)
  chunks.plan(player.position)
  const people=new Pedestrians(null,world,fleet,[()=>employee.health,()=>lady.health])
  const s={world,player,car,subject:player,people,employee,lady,scooterNPC,fleet,buses:[]}
  const sys=s.interactions=new Interactions(s,chunks)
  const rest=employee.rest=s.rest=new InteractionNpc(s)
  const guest=people.people[0],h=guest.health
  const dt=1/hz
  function step() {
    sys.tick(dt)
    rest.update(dt)
    employee.update(dt,player.position,player.position,()=>true,null,chunks)
    people.update(dt,s,()=>true,chunks)
  }
  t.after(()=>{rest.reset();sys.reset();people.dispose();chunks.dispose()})
  return {rest,step,guest,h,r:h.routine,people,world,player,chunks,sys}
}

test('Alle 35 Personen besitzen einen getrennten Tagesplan mit wiederholbarer Folge',t=>{
  const {rest,people}=setup(t)
  const all=[...rest.states.values()]
  assert.equal(all.length,35)
  assert.equal(new Set(all.map(r=>r.id)).size,35)
  assert.equal(new Set(all.map(r=>r.needs)).size,35)
  assert.equal(new Set(all.map(r=>r.pace)).size,35)
  assert.equal(new Set(all.slice(0,20).map(r=>r.main)).size,Object.keys(profiles).length)
  for(const r of all) {
    const again=createRoutine(r.health,0,DAY.seed,r.citizen)
    assert.deepEqual(r.needs,again.needs)
    assert.equal(r.random(),again.random())
    assert.equal(r.health.routine,r)
  }
  const [a,b]=people.people.map(c=>c.health.routine)
  const initial=chooseDestination(rest,a)
  assert.equal(initial.kind,'shop')
  for(let i=0;i<100;i++) b.random()
  rest.reset()
  assert.equal(chooseDestination(rest,a.health.routine),initial)
  assert.equal(a.health.routine.pace,a.pace)
})

test('Bedürfnisse verändern nur die Zielwahl und überschreiben weder HP noch Persönlichkeit',t=>{
  const {r,h,rest}=setup(t)
  const {personality,hp}=h
  const before={...r.needs}
  h.pose.gait=1
  updateNeeds(r,35,35)
  assert.ok(r.needs.rest>before.rest && r.needs.thirst>before.thirst)
  h.pose.interaction={progress:1}
  updateNeeds(r,22,57)
  h.pose.interaction=null
  assert.ok(r.needs.rest<before.rest)
  const target=chooseDestination(rest,r)
  record(r,target,rest.time,true)
  assert.equal(r.needs.shop,0)
  assert.notEqual(chooseDestination(rest,r),target)
  assert.equal(r.favourite,target.id)
  for(let i=0;i<50;i++) record(r,target,60+i,true)
  assert.equal(r.history.length,DAY.history)
  assert.equal(h.hp,hp)
  assert.equal(h.personality,personality)
})

test('Fünf Tagesabschnitte, Pause und Neustart ohne Echtzeituhr',t=>{
  const {rest,r}=setup(t)
  const seen=new Set()
  for(let s=0;s<DAY.seconds;s++) seen.add(periodAt(s).name)
  assert.deepEqual([...seen],DAY.periods.map(p=>p.name))
  for(const hz of [30,60,120]) {
    rest.reset()
    for(let i=0;i<10*hz;i++) rest.update(1/hz)
    const before={...r.health.routine.needs}
    rest.update(0)
    assert.deepEqual(r.health.routine.needs,before)
    assert.ok(Math.abs(rest.time-10)<1e-9)
    rest.update(DAY.seconds-10)
    assert.equal(rest.period,DAY.periods[0])
  }
  rest.reset()
  assert.equal(rest.time,0)
})

for(const hz of [30,60,120]) test(hz+' Hz · Selbst gewählter Einkauf vom Trottoir bis zum ursprünglichen Fussweg',t=>{
  const {rest,step,r,h,guest,sys}=setup(t,hz),p=h.pose
  const original=guest.route,stages=new Set()
  let entered=false,left=false,drank=false,branch
  for(let i=0;i<145*hz && !r.history.length;i++) {
    const x=p.x,z=p.z
    step()
    assert.ok(Math.hypot(p.x-x,p.z-z)<.16)
    if(r.trip) {
      branch??=guest.node
      assert.equal(guest.node,branch)
    }
    if(p.z<0 && z>=0) { assert.ok(Math.abs(p.x)<1.2);entered=true }
    if(p.z>=0 && z<0) { assert.ok(Math.abs(p.x)<1.2);left=true }
    if(p.activity==='drink') drank=true
    if(r.trip?.stage==='shop') stages.add(rest.shop.visits.get(h)?.stage)
  }
  assert.ok(entered && left && drank,JSON.stringify([...stages]))
  assert.ok(stages.has('Anstehen') && stages.has('Entsorgen'))
  assert.equal(r.history[0].success,true)
  assert.equal(r.history[0].kind,'shop')
  assert.equal(guest.route,original)
  assert.ok(gap(p,original[branch])<.06)
  assert.ok(!sys.users.has(p) && !p.prop)
  for(let i=0;i<hz*6;i++) step()
  assert.notEqual(guest.node,branch)
})

test('Vorübergehende Pause und Hupe lassen das Ziel bestehen, Spielreset löst alle Bindungen',t=>{
  const {r,rest,people,h,step,sys}=setup(t)
  r.plan=chooseDestination(rest,r)
  const goal=r.plan
  r.pause={elapsed:0,duration:2}
  for(let i=0;i<30;i++) step()
  assert.equal(r.plan,goal)
  assert.ok(r.pause)
  for(let i=0;i<30*75 && !h.pose.prop;i++) step()
  const visit=rest.shop.visits.get(h)
  assert.ok(visit && h.pose.prop)
  people.alert('horn',{x:h.pose.x+.3,z:h.pose.z+.32,y:0},1)
  for(let i=0;i<13;i++) step()
  assert.equal(h.notice.kind,'horn')
  assert.equal(r.plan,goal)
  assert.equal(rest.shop.visits.get(h),visit)
  rest.reset()
  sys.reset()
  assert.equal(rest.shop.visits.size+sys.claims.size,0)
  assert.equal(h.pose.prop,null)
  assert.equal(h.routine.plan,null)
  assert.equal(h.routine.history.length,0)
  assert.ok(gap(h.pose,h.home)<.001)
})

test('Kampf unterbricht den Einkauf, nach dem Rückweg wird neu geplant. Bewusstlosigkeit löscht das Ziel',t=>{
  const {r,rest,h,step,sys}=setup(t)
  for(let i=0;i<30*65 && !h.pose.prop;i++) step()
  assert.ok(h.pose.prop)
  const from={x:h.pose.x+.3,z:h.pose.z-.25},goal=r.plan
  h.hit(from)
  step()
  assert.equal(h.hp,80)
  assert.ok(r.interrupted && !h.pose.prop && !sys.users.has(h.pose))
  for(let i=0;i<30*45 && h.active;i++) step()
  step()
  assert.equal(h.active,false)
  assert.equal(r.interrupted,null)
  assert.equal(r.plan,goal)
  assert.ok(rest.shop.visits.has(h))
  h.hp=20
  h.hit(from)
  step()
  assert.equal(h.hp,0)
  assert.ok(!r.plan && !h.pose.prop && !sys.users.has(h.pose) && !rest.shop.visits.has(h))
})

test('Kollisionsdaten gehen beim Ortswechsel verloren, Aufgabe und Person bleiben erhalten',t=>{
  const {r,h,step,player,chunks,rest}=setup(t)
  for(let i=0;i<30*35;i++) step()
  const plan=r.plan,visit=rest.shop.visits.get(h)
  assert.ok(visit)
  const [x,z]=kreisel.platform.point(64,-1.4)
  player.position.set(x,.16,z)
  chunks.plan(player.position)
  assert.equal(chunks.ready(0,0),false)
  for(let i=0;i<30*4;i++) step()
  player.reset(spawn)
  chunks.plan(player.position)
  assert.equal(h.routine,r)
  assert.equal(r.plan,plan)
  assert.equal(rest.shop.visits.get(h),visit)
  for(let i=0;i<30*100 && !r.history.length;i++) step()
  assert.equal(r.history[0].success,true)
})

test('Ein versperrter Abzweig wird vor dem Verlassen des sicheren Trottoirs verworfen',t=>{
  const {rest,r,guest,world,sys}=setup(t)
  const goal=destinations(guest.route).find(d=>d.kind==='shop')
  r.plan=goal
  guest.node=goal.node
  Object.assign(guest.pose,guest.route[goal.node])
  const a=goal.path[1]
  world.box(a.x,a.z,1.1,1.1,2.2)
  rest.walker(guest,1/60,true)
  assert.equal(rest.stats.failed,1)
  assert.equal(r.history[0].success,false)
  assert.ok(!r.plan && !sys.users.has(guest.pose))
  assert.equal(gap(guest.pose,guest.route[goal.node]),0)
})
