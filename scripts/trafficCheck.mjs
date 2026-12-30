// Langer Integrationstest mit Karte und deterministischen Startwerten.
// node --expose-gc scripts/trafficCheck.mjs [Sekunden] [Startwerte ...]
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { country,kreisel } from '../src/area.js'
import { baerenBuses } from '../src/baerenBus.js'
import { createEmployeeNPC } from '../src/employeeNpc.js'
import { createNPC } from '../src/npc.js'
import { createScooterNPC } from '../src/scooterNpc.js'
import { createIndex } from '../src/spatial.js'
import { registerObstacles } from '../src/neighbourhood.js'
import { station } from '../src/station.js'
import { PostBus } from '../src/postBus.js'
import { CollisionWorld } from '../src/collision.js'
import { Session } from '../src/session.js'
import { createFleet } from '../src/fleet.js'
import { Traffic } from '../src/traffic.js'
import { Pedestrians } from '../src/pedestrians.js'
import { Interactions } from '../src/interactions.js'
import { InteractionNpc } from '../src/interactionNpc.js'
import { stepTraffic } from '../src/city.js'
import { randomSequence } from '../src/geometry.js'
import { monitor } from './routineMonitor.mjs'
import { NpcEncounters } from '../src/npcEncounters.js'
import { memoryMonitor } from './memoryMonitor.mjs'
import { NpcSocial } from '../src/npcSocial.js'
import { socialMonitor } from './socialMonitor.mjs'

const mixed=process.argv.includes('--encounters')
const social=process.argv.includes('--social')
const detailed=mixed || social || process.argv.includes('--routines')
const [length,...values]=process.argv.slice(2).filter(x=>!['--routines','--encounters','--social'].includes(x))
const seconds=Number(length || (detailed?1800:600))
const seeds=values.length?values.map(Number):[7,923,2006]
const dt=1/30
const hidden=()=>false
const canvas=new Proxy({},{get:()=>()=>canvas})
for(const seed of seeds) {
  const scene=new Scene(),world=new CollisionWorld()
  world.dynamicVehicles=true
  globalThis.document={createElement:()=>({getContext:()=>canvas})}
  station(scene,world)
  const lady=createNPC(scene,world)
  delete globalThis.document
  // Three.js zieht je nach bereits aufgebauten Stationsmaterialien
  // unterschiedlich viele Zufallszahlen für Objekt-IDs. Die Wartezeiten
  // von Mitarbeiter und Motorradfahrer brauchen eine eigene Folge.
  const random=randomSequence(seed)
  const staff=createEmployeeNPC(scene,world,{random})
  const npc=createScooterNPC(scene,world,staff.occupies)
  npc.bike.owner.random=random
  const index=createIndex()
  for(const cell of index.cells.values()) registerObstacles(cell,world)
  const buses=[new PostBus(world),...baerenBuses(world,kreisel)]
  const s=new Session(world,{reset(){}},{setMode(){}},npc.bike,buses,staff)
  const fleet=createFleet(),traffic=new Traffic(fleet,world,seed)
  const people=new Pedestrians(null,world,fleet,[()=>lady.health,()=>npc.target,()=>staff.health],seed)
  const parked=[...s.kicks,...s.garage]
  const vehicles=[s.car,npc.bike,...fleet,...buses,...parked]
  const stands=parked.map(v=>v.position.clone())
  Object.assign(s,{fleet,traffic,people,vehicles,lady,scooterNPC:npc})
  // Oben sind bereits alle Kollisionen geladen. Die NPCs benutzen
  // dieselben Ortsdaten, Reservierungen und Entscheidungszeiten wie im Spiel.
  const interactions=s.interactions=new Interactions(s,{index,ready:()=>true})
  const rest=s.rest=staff.rest=npc.rest=new InteractionNpc(s,seed)
  s.memories=new NpcEncounters(s)
  if(social) s.social=new NpcSocial(s,seed)
  const meetings=social?socialMonitor(s):null
  const observations=memoryMonitor(s,mixed)
  let memoryMs=0
  const check=detailed?monitor(s):null
  const start=performance.now(),initial=[...fleet]
  const drivers=new Set(fleet.map(v=>v.driver)),actors=new Set(people.people)
  assert.equal(drivers.size,12)
  assert.equal(actors.size,32)
  assert.equal(stands.length,8)
  assert.equal(new Set(vehicles).size,25)
  for(const v of fleet) v.syncFootprint(world)
  let instant=0
  people.onSound=(event,p,speed)=>{
    if(event!=='impact') return
    contacts++
    console.log('Personenkontakt',{seed,instant,speed,x:p.x,z:p.z,id:people.people.find(a=>a.pose===p)?.id,
      nearby:vehicles.flatMap((v,i)=>Math.hypot(v.position.x-p.x,v.position.z-p.z)<8?[[i,v.position.x,v.position.z,v.speed]]:[])})
  }
  const busMetres=buses.map(()=>0),memory=[],worst=vehicles.map(()=>0),still=worst.slice()
  const p=s.player.position
  let impacts=0,contacts=0,shop=false,visits=0,rests=0,peakClaims=0
  const seated=new Set()
  for(let frame=0;frame<seconds/dt;frame++) {
    instant=frame*dt
    check?.move(frame)
    observations.move(frame)
    interactions.tick(dt)
    rest.update(dt)
    npc.update(dt,s,hidden)
    for(const [i,bus] of buses.entries()) busMetres[i]+=bus.update(dt,s)||0
    lady.update(dt,p,hidden,null,null,s)
    staff.update(dt,p,p,hidden,(x,z)=>npc.pedestrianAt(x,z))
    stepTraffic(dt,s,null,hidden)
    const before=performance.now()
    s.memories.update(dt)
    memoryMs+=performance.now()-before
    meetings?.update(dt,frame)
    observations.sample(frame)
    check?.sample(frame)
    peakClaims=Math.max(peakClaims,interactions.claims.size)
    for(const actor of seated) if(!actor.interaction) seated.delete(actor)
    for(const {actor,slot,occupied} of interactions.claims.values()) {
      if(slot.mode==='queue') {
        assert.equal(rest.shop.queue.index(actor),slot.index)
        assert.ok([...rest.shop.visits.keys()].some(h=>h.pose===actor))
        continue
      }
      assert.equal(actor.interaction.slot.id,slot.id)
      assert.ok(Number.isFinite(actor.x+actor.z+actor.yaw))
      if(occupied && !seated.has(actor)) {
        seated.add(actor)
        rests++
      }
    }
    if(npc.bike.z<10 && !shop) visits++
    shop=npc.bike.z<10
    for(let i=0;i<vehicles.length;i++) {
      const v=vehicles[i],q=v.position
      assert.ok(Number.isFinite(q.x+q.z+q.y+v.yaw+v.speed+v.velocity.length()) && Math.abs(v.speed)<31)
      still[i]=Math.abs(v.speed)<.08?still[i]+dt:0
      worst[i]=Math.max(worst[i],still[i])
      if(v.impact>0) impacts++
    }
    if(frame%6===0) {
      for(const [i,v] of parked.entries()) {
        assert.equal(v.state,'PARKED')
        assert.ok(v.position.distanceToSquared(stands[i])<1e-6)
      }
      for(const [i,v] of fleet.entries()) {
        const {x,y,z}=v.position,{halfWidth:w,halfLength:l,height:h}=v.spec
        assert.equal(v,initial[i])
        const person=v.driver??v.returningDriver
        assert.ok(drivers.has(person))
        if(v.ai) assert.equal(person.car,v)
        else assert.ok(!person.car && v.state==='PARKED' && person.walkBack?.car===v)
        assert.ok(country.fits(x,z,v.yaw,w,l))
        assert.ok(world.clearBox(x,z,v.yaw,w,l,h,v,y,true),'Hindernis '+[i,x,y,z,frame])
        assert.equal(world.nearby(v.position).filter(o=>o.owner===v).length,1)
      }
      assert.equal(new Set(fleet.map(v=>v.driver??v.returningDriver)).size,drivers.size)
      assert.equal(new Set(people.people).size,actors.size)
      for(const a of people.people) {
        assert.ok(actors.has(a))
        const {x,y,z,yaw}=a.pose
        assert.ok(Number.isFinite(x+y+z+yaw))
      }
    }
    if((frame+1)%1800===0 && globalThis.gc) {
      globalThis.gc()
      memory.push(Number((process.memoryUsage().heapUsed/1048576).toFixed(2)))
    }
  }
  const result={seed,seconds,steps:seconds/dt,impacts,contacts,visits,rests,peakClaims,
    routines:rest.stats,shop:rest.shop.stats,check:check?.result(),
    carMetres:traffic.drivers.map(d=>Math.round(d.travelled)),
    relocations:traffic.drivers.map(d=>d.relocations),
    busMetres:busMetres.map(Math.round),longestStop:worst.slice(2,2+fleet.length+buses.length).map(Math.round),heapMiB:memory,
    memories:observations.result(),memoryMs:Math.round(memoryMs),social:meetings?.result(),ms:Math.round(performance.now()-start)}
  console.log(JSON.stringify(result))
  assert.equal(result.memories.wrong,0)
  if(meetings) {
    const r=result.social
    assert.equal(r.orphans+r.conflicts,0)
    assert.equal(r.started+r.walks-r.continued,r.completed+r.interrupted+r.ongoing)
    if(seconds>=1800) assert.ok(r.started && r.answered && r.walks && r.met)
    s.social.reset()
    assert.equal(s.social.active.size,0)
    assert.ok(s.memories.people.every(h=>!h.social.meeting && !h.socialPose && !h.socialHold))
  }
  if(mixed && seconds>=1800) {
    const {counts,interrupted,resumed}=result.memories
    assert.ok(counts.peace && counts.pressure && counts.attack)
    assert.ok(interrupted && resumed && !result.memories.pending)
  }
  if(check && seconds>=1800) {
    assert.equal(result.check.orphaned+result.check.jumps,0)
    assert.deepEqual(result.check.stuck,[])
    assert.ok(rest.stats.shops && rest.stats.seats && rest.shop.stats.served)
  }
  for(let i=0;i<fleet.length;i++) if(worst[i+2]>30) console.log('Langer Halt',i,fleet[i].state,traffic.drivers[i].road.id,fleet[i].position.toArray())
  assert.equal(people.people.length,actors.size)
  assert.equal(fleet.length,initial.length)
  if(seconds>=300) {
    assert.ok(visits>0)
    assert.ok(worst.slice(2,2+fleet.length).every(t=>t<120))
    assert.ok(result.carMetres.every(d=>d>seconds))
    assert.ok(busMetres.every(d=>d>seconds))
  }
  rest.reset()
  assert.equal(interactions.claims.size,0)
  people.dispose()
}
