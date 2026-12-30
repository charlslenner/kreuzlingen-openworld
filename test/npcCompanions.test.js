import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene } from 'three'
import { Car } from '../src/car.js'
import { ChunkManager } from '../src/chunks.js'
import { CollisionWorld } from '../src/collision.js'
import { createEmployeeNPC } from '../src/employeeNpc.js'
import { footpaths } from '../src/footpaths.js'
import { InteractionNpc } from '../src/interactionNpc.js'
import { Interactions } from '../src/interactions.js'
import { advanceWalk, beginWalk, endWalk } from '../src/npcCompanions.js'
import { destinations } from '../src/npcNavigation.js'
import { gap } from '../src/npcRoutine.js'
import { Pedestrians } from '../src/pedestrians.js'
import { Player } from '../src/player.js'
import { station } from '../src/station.js'
import { terrain } from '../src/terrain.js'

const fixed=()=>.5
function setup(t,node=40,dir=-1,index=1,hz=30,goal=undefined,first=4) {
  const scene=new Scene(),world=new CollisionWorld(),chunks=new ChunkManager(scene,world)
  let employee
  if(goal==='tamoil') {
    const context=new Proxy({},{get:()=>()=>context})
    globalThis.document={createElement:()=>({getContext:()=>context})}
    try {station(scene,world)} finally {delete globalThis.document}
    employee=createEmployeeNPC(scene,world)
  }
  const people=new Pedestrians(null,world,[]),player=new Player()
  const pair=people.people.slice(first,first+2),[a,b]=pair
  people.people=pair
  const route=footpaths[index],q=route[node],to=route[node+dir],yaw=Math.atan2(to.x-q.x,to.z-q.z)
  const focus=destinations(route).find(d=>d.id===goal)?.path.at(-1)??q
  player.reset({x:focus.x+7,y:focus.y,z:focus.z+9,yaw:0})
  chunks.plan(player.position)
  for(const [i,c] of pair.entries()) {
    const offset=i?-.34:.34
    Object.assign(c,{route,node,direction:dir,wait:0})
    Object.assign(c.pose,{x:q.x+Math.cos(yaw)*offset,z:q.z-Math.sin(yaw)*offset,y:q.y,yaw})
  }
  const s={world,player,subject:player,people,employee,fleet:[],buses:[]}
  const sys=s.interactions=new Interactions(s,chunks)
  const rest=s.rest=new InteractionNpc(s)
  if(employee) employee.rest=rest
  const dt=1/hz,w=beginWalk(s,a.health,b.health,fixed,goal)
  assert.ok(w)
  t.after(()=>{endWalk(w);rest.reset();sys.reset();people.dispose();chunks.dispose()})
  function step(visible=true) {
    const x=a.pose.x,z=a.pose.z
    sys.tick(dt)
    rest.update(dt)
    employee?.update(dt,player.position,player.position,()=>true,null,chunks)
    people.update(dt,s,()=>true,chunks)
    const status=advanceWalk(w,dt,visible)
    assert.ok(Math.hypot(a.pose.x-x,a.pose.z-z)<dt*4.6+.001,'Unstetiger Schritt')
    assert.ok(gap(a.pose,b.pose)>=.49,'Personen überlappen')
    return status
  }
  function until(state,seconds) {
    for(let i=0;i<seconds*hz;i++) {
      const status=step()
      if(status===state) return
      if(status==='lost' || status==='done') break
    }
    assert.fail('Erwartet '+state+' bei '+w.goal+', Stand '+w.status+' · '+w.reason)
  }
  return {s,step,until,rest,a,b,pair,w,sys,chunks}
}

for(const hz of [30,60,120]) test(hz+' Hz · Zwei bekannte Personen gehen, sitzen versetzt und finden auf den eigenen Weg zurück',t=>{
  const {s,a,b,w,until,rest,step,sys}=setup(t,40,-1,1,hz)
  assert.equal(w.destination.place,'weiher')
  assert.equal(beginWalk(s,a.health,b.health,fixed),null)
  const initial=a.pose.phase
  for(let i=0;i<4*hz;i++) step()
  assert.notEqual(a.pose.phase,initial)
  assert.notEqual(a.pose.stride,b.pose.stride)
  assert.ok(w.distance>.72 && w.distance<.96)
  until('approach',18)
  assert.equal(sys.users.size,0)
  until('sit',6)
  assert.ok(Math.abs(rest.time-22.2)<.4)
  assert.equal(sys.users.size,2)
  assert.notEqual(sys.users.get(a.pose).slot,sys.users.get(b.pose).slot)
  assert.notEqual(a.pose.interaction.age,b.pose.interaction.age)
  const age=w.age
  assert.equal(advanceWalk(w,0,true),'sit')
  assert.equal(w.age,age)
  until('approach',18)
  assert.ok(a.pose.interaction.stopping && !b.pose.interaction.stopping)
  until('walk',9)
  assert.equal(sys.users.size,0)
  assert.equal(rest.stats.completed,2)
  assert.ok(!a.health.routine.plan && !b.health.routine.plan)
  assert.ok(a.health.routine.history[0].success && b.health.routine.history[0].success)
})

test('Weiherstrasse · Nur der Pendler beendet die gemeinsame Pause beim Eintreffen des Busses',t=>{
  const {a,b,pair,until,step}=setup(t)
  until('sit',25)
  const bus={position:{x:a.pose.x,z:a.pose.z-5}}
  for(const c of pair) {
    assert.ok(c.pose.interaction.slot.busStop)
    Object.assign(c.health.routine,{bus,busIn:10})
  }
  b.health.routine.code='PN'
  for(let i=0;i<120;i++) {
    step()
    if(b.pose.interaction.stopping) break
  }
  assert.ok(b.pose.interaction.stopping)
  assert.equal(a.pose.interaction.phase,'SEATED')
  assert.ok(!a.pose.interaction.stopping)
})

test('Eine Engstelle trennt die Spuren vorübergehend und beide finden wieder zusammen',t=>{
  const {s,step,w}=setup(t,22,-1,1,30,false)
  s.world.box(-27,29.04,.45,.45,1.8)
  let single=false,wide=false
  for(let i=0;i<30*14;i++) {
    step()
    if(w.single && w.distance>1) single=true
    if(single && !w.single && w.distance<.91) wide=true
  }
  assert.ok(single && wide)
})

test('Die Begleitung funktioniert auch für andere Profile und respektiert die eigene Richtung',t=>{
  const {s,a,b,w,step}=setup(t,35,-1,1,30,false,8)
  for(let i=0;i<90;i++) step()
  assert.ok(w.distance>.67 && w.distance<1.15)
  endWalk(w)
  b.direction*=-1
  assert.equal(beginWalk(s,a.health,b.health,fixed),null)
  b.direction*=-1
  b.route=footpaths[0]
  assert.equal(beginWalk(s,a.health,b.health,fixed),null)
})

test('Seed 7 · Zwei entgegenkommende Personen bleiben nach dem Ausweichen nicht an ihrem passierten Wegpunkt hängen',t=>{
  const world=new CollisionWorld(),player=new Player(),people=new Pedestrians(null,world,[],[],7)
  const a=people.people[5],b=people.people[9]
  people.people=[a,b]
  const s={world,player,subject:player,people,fleet:[],buses:[]}
  s.interactions=new Interactions(s)
  s.rest=new InteractionNpc(s,7)
  t.after(()=>people.dispose())
  // Fernsimulation am Bärenplatz, Konstanzerstrasse bei 278.33 s.
  player.position.set(0,0,-810)
  Object.assign(a,{node:47,direction:1,wait:0})
  Object.assign(b,{node:2,direction:-1,wait:0})
  Object.assign(a.pose,{x:55.2119818,z:40.9371077,yaw:15.228})
  Object.assign(b.pose,{x:54.7617850,z:40.7081563,yaw:-1.099})
  for(let i=0;i<60;i++) {
    s.rest.update(1/30)
    people.update(1/30,s)
    assert.ok(gap(a.pose,b.pose)>=.5)
  }
  assert.ok(a.node>=48 && b.node<=1)
  assert.ok(a.pose.x>56 && b.pose.x<54)
})

test('Zwei Kunden benutzen getrennte Besuche und die bestehende Kassenschlange',t=>{
  const {rest,step,w,sys}=setup(t,23,-1,1,30,'tamoil')
  let visits=0,queued=false
  for(let i=0;i<30*135;i++) {
    const state=step()
    visits=Math.max(visits,rest.shop.visits.size)
    queued ||= rest.shop.queue.length>0
    if(state==='lost' || state==='done') endWalk(w)
    if(rest.stats.completed+rest.stats.aborted>=2) break
  }
  assert.equal(visits,2)
  assert.ok(queued && rest.shop.stats.served>0)
  assert.equal(rest.shop.visits.size+sys.users.size,0)
  assert.equal(rest.stats.completed,2)
})

for(const long of [false,true]) test(long?'Dauerhaft blockierter Streifen beendet die Begleitung':'Die Begleitung wartet auf dem Trottoir bis nach der getrennten Querung',t=>{
  const {s,a,b,w,step}=setup(t,25,-1,1,30,false)
  const car=s.car=new Car()
  b.wait=4.8
  let wait=false,rejoined=false,lost=false
  for(let i=0;i<30*22;i++) {
    const time=i/30
    car.position.set(time<8?-12-2.6*(8-time):long?-12:-12+Math.max(0,time-10)*3,0,32.45)
    car.yaw=-Math.PI/2
    car.speed=time<8?2.6:time<10 || long?0:3
    car.velocity.set(car.speed,0,0)
    const status=step()
    if(status==='wait') {
      wait=true
      assert.ok(!a.crossing && a.pose.z<30.5 && gap(a.pose,a.route[24])>1.45)
    }
    if(time<10 || long) assert.ok(!b.crossing)
    if(status==='lost') {lost=true;break}
    if(wait && status==='walk' && b.pose.z<30.5 && w.distance<1) rejoined=true
  }
  assert.ok(wait)
  assert.equal(lost,long)
  assert.equal(rejoined,!long)
  endWalk(w)
  assert.ok(!a.companion && !b.companion)
})

test('Bei Sichtverlust wird die letzte Position nicht heimlich aktualisiert',t=>{
  const {a,b,w,step}=setup(t,40,-1,1,30,false)
  step()
  const distance=w.distance
  b.wait=10
  for(let i=0;i<30*3;i++) step(false)
  assert.equal(w.distance,distance)
  assert.ok(gap(a.pose,b.pose)>distance)
  assert.ok(!a.companion.look && !b.companion.look)
  assert.equal(advanceWalk(w,20,false),'lost')
})

test('Der Spieler kann den freien dritten Platz beim Bahnhof unabhängig benutzen',t=>{
  const {s,a,b,w,sys,until,step}=setup(t,36,1,5,30,'bahnhof-182')
  until('sit',25)
  const slot=sys.objects.get('bahnhof-182').slots.find(q=>sys.available(q))
  assert.ok(slot)
  const {x,y,z}=slot.access
  s.player.reset({x,z,y:y-terrain(x,z),yaw:slot.yaw})
  assert.ok(sys.start(s.player,slot))
  for(let i=0;i<90;i++) {step();sys.advance(s.player,1/30)}
  assert.equal(s.player.interaction.phase,'SEATED')
  assert.equal(sys.users.size,3)
  endWalk(w)
  for(let i=0;i<200;i++) {step();sys.advance(s.player,1/30)}
  assert.ok(!a.pose.interaction && !b.pose.interaction)
  assert.equal(sys.users.size,1)
  assert.ok(sys.users.has(s.player))
})

test('Ein belegter Nachbarplatz hinterlässt keine halbe Reservierung',t=>{
  const {s,w,sys,step}=setup(t,35,-1,1,30,'weiher')
  const slot=sys.objects.get('weiher').slots[0],{x,y,z}=slot.access
  s.player.reset({x,z,y:y-terrain(x,z),yaw:slot.yaw})
  assert.ok(sys.start(s.player,slot))
  for(let i=0;i<360;i++) {
    sys.advance(s.player,1/30)
    if(step()==='lost') break
  }
  assert.equal(w.reason,'Keine zwei erreichbaren Plätze')
  assert.equal(sys.users.size,1)
  assert.ok(sys.users.has(s.player))
})

test('Ortswechsel und Reset lösen Platzverträge und alle Bewegungsbindungen',t=>{
  const {s,a,b,w,sys,rest,chunks,step,until}=setup(t,8,1,8,30,'baeren-58')
  until('sit',12)
  s.player.position.set(0,0,20)
  chunks.plan(s.player.position)
  assert.equal(step(),'lost')
  endWalk(w)
  rest.reset()
  sys.reset()
  assert.equal(sys.users.size+sys.claims.size,0)
  assert.ok(!a.companion && !b.companion && !a.pose.interaction && !b.pose.interaction)
})

for(const [index,node,dir,goal,stage] of [
  [9,19,1,'cafe-533-1','sit'],[8,2,-1,'park-29-33.51','sit'],
  [8,2,-1,'park-mauer-1-36','observe'],[7,3,-1,'7-1-view','observe'],
  [9,29,1,'9-30-window','observe'],[8,4,-1,'8-3-stop','observe']
]) test('Gemeinsames Ziel · '+goal,t=>{
  const {w,sys,until}=setup(t,node,dir,index,30,goal)
  until(stage,65)
  if(stage==='sit') assert.equal(sys.users.size,2)
  else if(w.singleSeat) assert.equal(sys.users.size,1)
  else assert.ok(w.focus && Number.isFinite(w.focus.y))
})
