import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { bahnhof, kreisel, spawn } from '../src/area.js'
import { baerenRoute } from '../src/baerenBus.js'
import { Car } from '../src/car.js'
import { ChunkManager } from '../src/chunks.js'
import { CollisionWorld } from '../src/collision.js'
import { footpaths } from '../src/footpaths.js'
import { pumps } from '../src/forecourt.js'
import { Batch } from '../src/geometry.js'
import { InteractionNpc } from '../src/interactionNpc.js'
import { Interactions } from '../src/interactions.js'
import { busGap } from '../src/npcExcursion.js'
import { clearPath, destinations, probeStep, routeDistance } from '../src/npcNavigation.js'
import { Pedestrians } from '../src/pedestrians.js'
import { Player } from '../src/player.js'
import { PostBus } from '../src/postBus.js'
import { distance, shopGate } from '../src/shopAisles.js'
import { shopColliders } from '../src/shopLayout.js'

function setup(t) {
  const world=new CollisionWorld(),chunks=new ChunkManager(new Scene(),world)
  const car=new Car(),player=new Player(),people=new Pedestrians(null,world,[])
  const session={world,car,player,subject:player,people,fleet:[],buses:[]}
  const system=session.interactions=new Interactions(session,chunks)
  const rest=session.rest=new InteractionNpc(session)
  car.syncFootprint(world)
  shopColliders(world)
  pumps(new Batch(),world,()=>{})
  t.after(()=>{rest.reset();system.reset();people.dispose();chunks.dispose()})
  return {session,world,chunks,player,people,system,rest}
}

test('Alle zwölf Trottoirs haben geprüfte öffentliche Abzweige, Hinwege und Rückwege',t=>{
  const {world,chunks,system,people}=setup(t)
  // Hier die bauliche Erreichbarkeit aller Sitze messen. Am Ausgangsort
  // steht eine Passantin direkt vor der Bank an der Weiherstrasse.
  people.obstacles.length=0
  const kinds=new Set()
  assert.equal(system.objects.size,343)
  assert.equal([...system.objects.values()].reduce((n,o)=>n+o.slots.length,0),850)
  for(const route of footpaths) {
    const places=destinations(route)
    assert.ok(places.length>=2)
    assert.equal(new Set(places.map(d=>d.id)).size,places.length)
    for(const d of places) {
      kinds.add(d.kind)
      const start=route[d.node]
      assert.ok(!start.cross && !route[d.node-1]?.cross,d.id)
      chunks.plan(start)
      assert.ok(clearPath(world,chunks,route,d),d.id)
      if(!d.place) continue
      const seats=system.objects.get(d.place).slots
      assert.ok(seats.every(s=>s.mode==='sit' && system.reachable(d.path.at(-1),s)),d.id)
    }
  }
  assert.deepEqual(kinds,new Set(['shop','stop','bench','cafe','window','view','park']))
  assert.deepEqual(destinations(null),[])
})

test('Der tatsächliche Fussweg zur Tamoil folgt dem Streifen und bleibt frei von Zapfsäulen und Mustang',t=>{
  const {world,player,chunks,people}=setup(t)
  player.reset(spawn)
  chunks.plan(player.position)
  for(const c of people.people.slice(0,6)) {
    const {route}=c,d=destinations(route).find(q=>q.kind==='shop')
    assert.deepEqual(d.path.at(-1),shopGate)
    assert.ok(clearPath(world,chunks,route,d))
    const bot={...c,node:d.node+2,direction:-1,pose:route[d.node+2]}
    const length=d.distance+distance(route[d.node+1],route[d.node+2])+distance(route[d.node],route[d.node+1])
    assert.ok(Math.abs(routeDistance(bot,d)-length)<1e-5)
    assert.equal(routeDistance({...bot,direction:1},d),Infinity)
  }
  const c=people.people[2],{route}=c,shop=destinations(route).find(d=>d.kind==='shop')
  assert.ok(route.slice(shop.node,c.node).some(p=>p.cross))
  assert.ok(routeDistance(c,shop)>distance(c.pose,shopGate)+20)
  const q=shop.path[2],release=world.box(q.x,q.z,1,1,2.5)
  assert.equal(clearPath(world,chunks,route,shop),false)
  release()
  chunks.plan(footpaths[8][6])
  assert.equal(clearPath(world,chunks,route,shop),false)
  chunks.plan(spawn)
  assert.ok(clearPath(world,chunks,route,shop))
  assert.equal(probeStep(world,{x:0,z:5,y:0},-3.58,8.65),null)
})

test('Neue Strassenquerungen verlaufen in beiden Richtungen auf vorhandenen gelben Streifen',()=>{
  const at=([x,z])=>({x,z})
  const {main}=kreisel
  const crossings=[
    [bahnhof.lane(78,-5.41),bahnhof.lane(78,5.15)],
    ...[21,88].flatMap(s=>[-6.35,s===21?9.8:10.22].map(d=>[main.at(s,d),main.at(s,17.24)]))
  ]
  const used=new Set()
  for(const route of footpaths) for(const d of destinations(route)) {
    for(const [i,q] of d.path.entries()) if(q.cross) {
      const index=crossings.findIndex(([a,b])=>distance(q,at(a))<.1 && distance(d.path[i+1],at(b))<.1)
      assert.ok(index>=0,d.id)
      used.add(index)
    }
  }
  assert.equal(used.size,crossings.length)
})

test('Bärenplatz · Die Wege neben den Streifen liegen ausserhalb der Schleppkurven beider Linienbusse',()=>{
  const bus=baerenRoute(kreisel)
  const samples=[]
  for(let d=0;d<bus.length;d+=.15) {
    const {x,z,yaw}=bus.pose(d)
    samples.push({x,z,c:Math.cos(yaw),s:Math.sin(yaw)})
  }
  const route=footpaths[8]
  for(const dest of destinations(route)) {
    let a=route[dest.node]
    for(const b of dest.path) {
      const n=Math.ceil(distance(a,b)/.22)
      if(!a.cross) for(let i=0;i<=n;i++) {
        const x=a.x+(b.x-a.x)*i/n,z=a.z+(b.z-a.z)*i/n
        for(const p of samples) {
          const u=x-p.x,v=z-p.z
          if(Math.abs(u)>8 || Math.abs(v)>8) continue
          assert.ok(Math.abs(u*p.c-v*p.s)>1.26+.32 || Math.abs(u*p.s+v*p.c)>6+.32,dest.id)
        }
      }
      a=b
    }
  }
})

test('Dreispitz · Vor dem 23-m-Streifen auf den abbiegenden Bus warten und nach der Pause zurückkehren',t=>{
  const {session,world,people,player,chunks,system,rest}=setup(t)
  const [x,z]=kreisel.platform.point(53,8)
  player.reset({x,z,y:0,yaw:0})
  chunks.plan(player.position)
  const bus=new PostBus(world,baerenRoute(kreisel),1)
  session.buses.push(bus)
  t.after(()=>bus.remove())
  const c=people.people[14],r=c.health.routine
  const d=destinations(c.route).find(q=>q.id==='7-2-park')
  c.node=d.node
  c.direction=-1
  Object.assign(c.pose,c.route[c.node])
  r.plan=d
  r.random=()=>.12
  let crossings=0,held=false,halt=0
  const dt=1/30
  for(let i=0;i<100*30 && r.plan;i++) {
    system.tick(dt)
    rest.update(dt)
    bus.update(dt,session)
    const moving=c.crossing
    people.update(dt,session,()=>true,chunks)
    if(c.crossing && !moving) crossings++
    if(!c.crossing && r.trip?.stage==='out' && r.trip.checked>1.1 &&
       people.canCross(c.pose,d.path[1]) && !busGap(session.buses,c.pose,d.path[1])) held=true
    halt=bus.speed<.1?halt+dt:0
    assert.ok(halt<9,'Bus bleibt länger als der normale Halt blockiert')
  }
  assert.ok(held,'Die gerade Tangente allein hätte den Streifen bereits freigegeben')
  assert.equal(crossings,2)
  assert.equal(r.history[0]?.success,true)
  assert.ok(distance(c.pose,c.route[d.node])<.055)
})

test('Abstecher zu öffentlichen Zielen mit echten Sitzabläufen und Rückkehr zum selben Knoten',t=>{
  const {people,player,chunks,system,rest}=setup(t)
  for(const route of footpaths) for(const d of destinations(route)) {
    if(d.kind==='shop') continue
    const start=route[d.node],c=people.people.find(p=>p.route===route),p=c.pose
    for(const hz of d.id==='park-mauer-1-36'?[30,60,120]:[30]) {
      rest.reset()
      system.reset()
      player.reset({...start,x:start.x+23,z:start.z+19,yaw:0})
      chunks.plan(player.position)
      c.node=d.node
      c.direction=route[c.node+1]?1:-1
      Object.assign(p,start)
      const r=c.health.routine
      r.plan=d
      r.deadline=240
      r.random=()=>.12
      let crossings=0,wasCrossing=false
      for(let i=0;i<hz*235 && r.plan;i++) {
        const x=p.x,z=p.z
        rest.update(1/hz)
        system.tick(1/hz)
        rest.walker(c,1/hz,true)
        if(c.crossing && !wasCrossing) crossings++
        wasCrossing=c.crossing
        assert.ok(Math.hypot(x-p.x,z-p.z)<.15,d.id)
      }
      assert.equal(crossings,d.path.some(q=>q.cross)?2:0,d.id)
      assert.equal(r.history[0]?.success,true,d.id)
      assert.equal(rest.stats.seats,d.place?1:0,d.id)
      assert.equal(system.claims.size,0,d.id)
      assert.equal(c.node,d.node)
      assert.equal(c.route,route)
      assert.ok(distance(p,start)<.055 && Math.abs(p.y-start.y)<.01,d.id)
    }
  }
})
