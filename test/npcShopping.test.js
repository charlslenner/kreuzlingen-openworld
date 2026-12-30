import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene } from 'three'
import { spawn } from '../src/area.js'
import { CollisionWorld } from '../src/collision.js'
import { createEmployeeNPC } from '../src/employeeNpc.js'
import { randomSequence } from '../src/geometry.js'
import { InteractionNpc } from '../src/interactionNpc.js'
import { Interactions } from '../src/interactions.js'
import { shopGate } from '../src/npcShopping.js'
import { Pedestrians } from '../src/pedestrians.js'
import { Player } from '../src/player.js'
import { ScooterTrip } from '../src/scooterNpc.js'
import { VEHICLE_STATE } from '../src/scooter.js'
import { station } from '../src/station.js'

function shopScene(t,hz=30) {
  const world=new CollisionWorld(),scene=new Scene(),dt=1/hz
  const context=new Proxy({},{get:()=>()=>context})
  globalThis.document={createElement:()=>({getContext:()=>context})}
  try {station(scene,world)} finally {delete globalThis.document}
  const employee=createEmployeeNPC(scene,world)
  const trip=new ScooterTrip(world,{pedestrianBlocked:employee.occupies})
  const people=new Pedestrians(null,world,[],[()=>employee.health,()=>trip.target])
  const player=new Player()
  player.reset(spawn)
  const s={world,people,player,subject:player,employee,scooterNPC:trip,buses:[],fleet:[]}
  const sys=s.interactions=new Interactions(s)
  const rest=s.rest=employee.rest=trip.rest=new InteractionNpc(s)
  const shop=rest.shop
  people.refresh()
  const guests=people.people.slice(0,2).map(c=>c.health)
  function tick(staff=true,rider=false) {
    sys.tick(dt)
    rest.update(dt)
    if(rider) trip.update(dt,player.position,null)
    if(staff) employee.update(dt,spawn,player.position,()=>true,(x,z)=>Math.hypot(x-trip.rider.x,z-trip.rider.z)<.65)
    people.refresh()
  }
  t.after(()=>{rest.reset();sys.reset();people.dispose()})
  return {guests,tick,dt,trip,sys,rest,shop,employee,world}
}

test('Kasse benutzt die Attractors, eine aufgerückte Person wartet auf die tatsächliche Ankunft',t=>{
  const {shop,sys,guests,trip,rest}=shopScene(t)
  const [a,b,c]=[...guests,trip.health].map(h=>h.pose)
  const {queue}=shop,count=sys.objects.size
  for(const p of [a,b,c]) {
    assert.ok(queue.join(p))
    assert.equal(queue.join(p),false)
    assert.ok(queue.arrive(p))
  }
  assert.equal(queue.join({}),false)
  assert.equal(queue.length,3)
  assert.equal(sys.users.get(b).occupied,true)
  queue.leave(a)
  assert.equal(queue.advance(b).index,1)
  sys.tick(.45)
  assert.equal(queue.advance(b).index,0)
  assert.equal(sys.users.get(b).occupied,false)
  assert.equal(queue.arrive(b),true)
  assert.equal(queue.advance(c).index,2)
  assert.equal(queue.join(a),false)
  sys.tick(.45)
  assert.equal(queue.advance(c).index,1)
  rest.reset()
  assert.equal(sys.claims.size,0)
  assert.equal(sys.objects.size,count)
})

for(const hz of [30,60,120]) test(hz+' Hz · zwei Einkäufe, Rückruf des Mitarbeiters und Entsorgung an der mittleren Säule',t=>{
  const {shop,dt,sys,guests,tick,employee,world}=shopScene(t,hz)
  const random=randomSequence(9),served=[],steps=new Set(),crossings=[0,0]
  let peak=0
  for(let frame=0;frame<80*hz;frame++) {
    tick()
    steps.add(shop.duty.stage)
    for(const [i,h] of guests.entries()) {
      const p=h.pose,arrival=(5+2*i)*hz
      if(frame<arrival) continue
      if(frame===arrival) {
        Object.assign(p,shopGate)
        assert.ok(shop.start(h,random,'drink'))
      }
      if(!shop.visits.has(h)) {
        p.z+=dt
        continue
      }
      const {x,z}=p
      shop.advance(h,dt)
      assert.ok(Math.hypot(p.x-x,p.z-z)<=1.6*dt)
      assert.ok(world.clearBox(p.x,p.z,0,.249,.249,1.74,null,p.y))
      if((z<0)!==(p.z<0)) {crossings[i]++;assert.ok(Math.abs(p.x)<1)}
      if(p.activity) steps.add(p.activity)
      if(p.activity==='pay' && !served.includes(i)) {
        assert.equal(shop.queue.index(p),0)
        assert.equal(sys.users.get(p).occupied,true)
        assert.ok(employee.health.pose.x< -7.55)
        served.push(i)
      }
      if(p.activity==='drink') assert.ok(p.prop)
    }
    peak=Math.max(peak,shop.queue.length)
    const [a,b]=guests.map(h=>h.pose)
    assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>.54)
  }
  for(const step of ['Rundgang','Zur Kasse','Bedienen','take','drink','discard']) assert.ok(steps.has(step),step)
  assert.equal(peak,2)
  assert.deepEqual(served,[0,1])
  assert.deepEqual(crossings,[2,2])
  assert.equal(shop.stats.completed,2)
  assert.equal(shop.stats.drinks,2)
  assert.equal(shop.stats.discarded,2)
  assert.equal(shop.queue.length,0)
  for(const h of guests) {
    assert.ok(!sys.users.has(h.pose) && !h.pose.prop)
    assert.ok(h.routine.needs.thirst<.2)
  }
})

test('Zwei Kunden passieren einander zwischen Kaffeemaschine und Kühlgang',t=>{
  const {shop,guests:[a,b],dt,tick}=shopScene(t)
  Object.assign(a.pose,{x:-.79,z:-5.57,yaw:0})
  Object.assign(b.pose,{x:-.76,z:-4.96,yaw:Math.PI})
  const left={x:-5.34,z:-4.16},right={x:.79,z:-5.71}
  const out={},into={}
  let reached=false
  for(let i=0;i<290 && !reached;i++) {
    tick(false)
    const first=shop.aisles.walk(a,out,left,dt,1.33)
    const second=shop.aisles.walk(b,into,right,dt,1.48)
    assert.ok(Math.hypot(a.pose.x-b.pose.x,a.pose.z-b.pose.z)>.54)
    reached=first && second
  }
  assert.ok(reached)
})

for(const hz of [30,60,120]) test(hz+' Hz · Rückruf aus dem Kühlgang bei entgegenkommendem Motorradfahrer',t=>{
  const {shop,employee,trip,tick,world}=shopScene(t,hz)
  const p=employee.health.pose,q=trip.rider
  // Wie bei einer Rückkehr nach dem Abschnittswechsel ruht der Dienst
  // zunächst. Der Fahrer läuft weiterhin bis zum Ende seines Shopwegs.
  Object.assign(p,{x:-.44471,z:-5.31947,yaw:5.019})
  Object.assign(q,{x:0,z:-4.64,yaw:Math.PI})
  trip.walkTo('WALK_TO_SHOP',[[0,q.z],[0,-5.6]])
  for(let i=0;i<hz;i++) tick(false,true)
  let atCounter=false,entered=false
  for(let i=0;i<15*hz;i++) {
    const {x,z}=p
    tick(true,true)
    assert.ok(Math.hypot(p.x-x,p.z-z)<=1.34/hz)
    assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>.57)
    assert.ok(world.clearBox(p.x,p.z,0,.245,.245,1.74))
    atCounter ||= shop.duty.stage==='Bedienen' && p.x< -7.55
    entered ||= trip.state==='INSIDE_SHOP'
  }
  assert.ok(atCounter && entered)
})

test('Geschlossene Tür und fehlende Bedienung lösen einen geordneten Rückweg aus',t=>{
  const {shop,dt,guests:[h],tick,world,sys}=shopScene(t)
  Object.assign(h.pose,shopGate)
  const reopen=world.box(0,0,2.6,.2,2.6)
  shop.start(h,()=>.72,'drink')
  for(let frame=0;frame<30*10;frame++) {
    tick(false)
    shop.advance(h,dt)
    assert.ok(h.pose.z>0)
  }
  assert.equal(shop.stats.aborted,1)
  reopen()
  shop.start(h,()=>.72,'drink')
  let waiting=false
  for(let frame=0;frame<30*70;frame++) {
    tick(false)
    shop.advance(h,dt)
    if(sys.users.get(h.pose)?.occupied) waiting=true
  }
  assert.ok(waiting)
  assert.equal(shop.stats.aborted,2)
  assert.equal(shop.stats.served,0)
  assert.ok(!h.pose.prop && !shop.visits.size && !sys.users.size)
  assert.ok(Math.hypot(h.pose.x,h.pose.z-shopGate.z)<.02)
})

test('Hupe unterbricht kurz, direkter Treffer löst Anstehen und Getränk sofort',t=>{
  const {shop,dt,guests:[h],tick,sys}=shopScene(t)
  Object.assign(h.pose,shopGate)
  shop.start(h,()=>.72,'drink')
  const v=shop.visits.get(h)
  h.notice={kind:'horn',age:0,pause:.25}
  shop.advance(h,dt)
  assert.equal(v.age,0)
  h.notice=null
  for(let i=0;i<30*40 && !shop.queue.length;i++) {
    tick()
    shop.advance(h,dt)
  }
  assert.equal(shop.queue.length,1)
  assert.ok(h.pose.prop)
  h.hit({x:-4,z:-4})
  assert.equal(h.hp,80)
  assert.equal(shop.queue.length,0)
  assert.ok(!h.pose.prop && !shop.visits.size && !sys.users.has(h.pose))
})

test('Arbeitspause an der Shopwand gibt den Zugang auch bei vorzeitigem Abbruch frei',t=>{
  const {shop,employee,sys,tick}=shopScene(t)
  const h=employee.health,p=h.pose,count=sys.objects.size
  Object.assign(p,{x:2.58,z:.76,y:0,yaw:0})
  assert.ok(shop.lean(h))
  for(let i=0;i<120 && p.interaction?.phase!=='LEANING';i++) tick()
  assert.equal(p.interaction.phase,'LEANING')
  assert.equal(sys.users.get(p).occupied,true)
  h.cancelRest()
  assert.equal(sys.users.size,0)
  assert.equal(sys.objects.size,count)
})

test('Bei besetzter Shopwand geht der Fahrer direkt zum Motorrad weiter',t=>{
  const {shop,employee,sys,trip,dt}=shopScene(t)
  const h=employee.health,rider=trip.health
  Object.assign(h.pose,{x:2.58,z:.76,y:0,yaw:0})
  assert.ok(shop.lean(h))
  shop.session.bike=trip.bike
  assert.equal(trip.bike.state,VEHICLE_STATE.PARKED)
  Object.assign(rider.pose,shopGate)
  assert.ok(shop.start(rider,()=>0,'browse',18))
  shop.outward(rider,shop.visits.get(rider))
  assert.equal(shop.advance(rider,dt),false)
  assert.equal(shop.stats.completed,1)
  assert.equal(shop.stats.failed,0)
  assert.equal(sys.users.get(h.pose).slot.objectId,'tamoil-pause')
})

test('Nach Reset auf dem Vorplatz führt der Rundgang durch die Tür zurück an die Kasse und wieder in den Laden',t=>{
  const {shop,employee,sys,rest,tick,world}=shopScene(t)
  const p=employee.health.pose
  for(let i=0;i<60*30 && p.z<2.15;i++) tick()
  assert.ok(p.z>2)
  const before={...p}
  rest.reset()
  sys.reset()
  assert.equal(p.x,before.x)
  assert.equal(p.z,before.z)
  let entry=false,cashier=false,working=false
  for(let i=0;i<60*30 && !working;i++) {
    const {x,z}=p
    tick()
    assert.ok(Math.hypot(x-p.x,z-p.z)<.055)
    assert.ok(world.clearBox(p.x,p.z,0,.245,.245,1.74))
    if(z>0 && p.z<=0) {entry=true;assert.ok(Math.abs(p.x)<1)}
    if(entry && p.x< -7.55 && p.z> -2) cashier=true
    if(cashier && shop.duty.stage==='Kühlwand' && p.activity==='arrange') working=true
  }
  assert.ok(working)
})

test('Motorradfahrer orientiert sich nach dem Reset im Laden und erreicht den Parkplatz zu Fuss',t=>{
  const {shop,rest,sys,tick,trip}=shopScene(t)
  for(let i=0;i<30*110 && trip.state!=='INSIDE_SHOP';i++) tick(true,true)
  assert.ok(shop.visits.has(trip.health))
  const {rider,bike}=trip,x=rider.x,z=rider.z
  rest.reset()
  sys.reset()
  tick(true,true)
  assert.equal(shop.visits.get(trip.health)?.variant,'browse')
  assert.ok(Math.hypot(rider.x-x,rider.z-z)<.065)
  for(let i=0;i<30*80 && trip.state!=='MOUNT_HOMEWARD';i++) tick(true,true)
  assert.equal(trip.state,'MOUNT_HOMEWARD')
  assert.equal(trip.bike,bike)
  assert.ok(!shop.visits.size && !rider.prop)
})

test('Motorradfahrer kauft ein und sucht nach der Übernahme seine Maschine am alten Platz',t=>{
  const {shop,tick,trip}=shopScene(t)
  const {bike,rider}=trip
  let taken=false,seconds=0
  for(let i=0;i<30*165 && trip.state!=='MISSING_SCOOTER';i++) {
    tick(true,true)
    if(trip.state==='INSIDE_SHOP') {
      seconds++
      if(!taken) {
        assert.ok(bike.setState(VEHICLE_STATE.PARKED,VEHICLE_STATE.PLAYER_DRIVING))
        bike.x+=20
        taken=true
      }
    }
  }
  assert.ok(taken && seconds>=15*30 && seconds<=30*30+1)
  assert.equal(trip.state,'MISSING_SCOOTER')
  assert.equal(bike.state,VEHICLE_STATE.PLAYER_DRIVING)
  assert.equal(shop.stats.served,1)
  assert.equal(shop.stats.discarded,1)
  assert.ok(!rider.prop && !shop.queue.length)
})
