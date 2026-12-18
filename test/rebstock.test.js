import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Scene } from 'three'
import { buildings, roads, trees } from '../src/area.js'
import { rebstockAxis } from '../src/rebstockStreet.js'
import { NeighbourhoodBatch } from '../src/buildingSurfaces.js'
import { createIndex } from '../src/spatial.js'
import { ChunkManager } from '../src/chunks.js'
import { CAR } from '../src/config.js'
import { CollisionWorld } from '../src/collision.js'
import { PostBus, busDoors } from '../src/postBus.js'
import { FollowCamera } from '../src/camera.js'
import { Session } from '../src/session.js'
import { BODY,HEIGHT } from '../src/player.js'

const index=createIndex(),cells=[...index.cells.values()]
const axis=rebstockAxis(roads)
const facades=buildings.filter(b=>b.frontage?.street==='Rebstockplatz')

test('Rebstockplatz – eindeutige Zuordnung, Silhouetten und lokale Detailstufen',()=>{
  assert.equal(facades.length,23)
  assert.equal(new Set(facades.map(b=>b.frontage.id)).size,23)
  const owners=cells.flatMap(c=>c.buildings)
  for(const house of facades) {
    assert.ok(!house.site)
    assert.equal(owners.filter(o=>o===house).length,1)
    const sizes=[0,1,2].map(lod=>{
      const batch=new NeighbourhoodBatch()
      for(const _ of house.frontage.draw(batch,house,lod)) { /* vollständig aufbauen */ }
      const {positions,normals,colors}=batch
      assert.ok(positions.every(Number.isFinite) && normals.every(Number.isFinite))
      assert.equal(positions.length,colors.length)
      if(house.egid==='665401') assert.ok(positions.some((v,i)=>i%3===1 && v>16))
      return positions.length/9
    })
    assert.ok(sizes[0]>sizes[1] && sizes[1]>sizes[2],house.frontage.id)
  }
  const signs=cells.flatMap(c=>c.signs)
  const sign=signs.find(s=>s.kind==='baer')
  assert.equal(sign.labels[0].name,'Bär + Sohn')
  assert.ok(Math.sin(sign.labels[0].yaw)<-.99)
  assert.equal(signs.filter(s=>s.kind==='bus').length,2)
  assert.equal(buildings.find(b=>b.egid==='665390').site.labels.filter(s=>s.kind==='bus').length,1)
  assert.equal(buildings.find(b=>b.egid==='665372').frontage.street,'Konstanzerstrasse')
  assert.equal(buildings.find(b=>b.egid==='665385').frontage.street,'Rebstockplatz')
})

test('Beide Fahrspuren, Trottoirs, Zufahrten und vier Kreiselarme sind durchgängig',()=>{
  assert.equal(axis.segments.size,17)
  assert.equal(axis.circle.length,23)
  const world=new CollisionWorld(),chunks=new ChunkManager(new Scene(),world,{index})
  const car=(x,z,yaw)=>assert.ok(world.clearBox(x,z,yaw,CAR.halfWidth+.05,CAR.halfLength+.05,CAR.height),
    'Fahrzeug bei '+[x,z])
  for(let x=-8;x<362;x+=.2) {
    const [u,v]=axis.at(x),[a,b]=axis.at(x+.1)
    chunks.plan({x:u,z:v})
    for(const s of [-1,1]) {
      car(...axis.at(x,s*2.16),Math.atan2(a-u,b-v))
      // An den Haltestellen und Wegweisern seitlich am Mast vorbeigehen.
      assert.ok([4.85,5.1,5.35,5.6].some(d=>world.clearBox(...axis.at(x,s*d),0,BODY,BODY,HEIGHT)),
        'Trottoir bei '+[x,s])
    }
  }
  for(let angle=0;angle<Math.PI*2;angle+=.015)
    car(377.5+Math.cos(angle)*11.7,75.5+Math.sin(angle)*11.7,-angle)
  const nodes=axis.circle.flatMap(r=>r.p.map(String))
  const sideRoads=roads.filter(r=>!axis.circle.includes(r) && r.p.some(p=>nodes.includes(String(p))))
  assert.equal(sideRoads.length,4)
  const checkArm=([x,z],[a,b],end)=>{
    chunks.plan({x,z})
    const len=Math.hypot(a-x,b-z)
    for(let d=0;d<Math.min(end,len);d+=.2) car(x+(a-x)*d/len,z+(b-z)*d/len,Math.atan2(a-x,b-z))
  }
  for(const arm of sideRoads) {
    const {p}=arm
    const [a,b]=nodes.includes(String(p[0]))?p:[p[1],p[0]]
    if(!axis.segments.has(arm)) checkArm(a,b,7)
  }
  for(const x of [73.45,136.81,174.12,190.7,225.35,266.13,325.37]) {
    const arms=roads.filter(r=>!axis.segments.has(r) && r.p.some(([u,z])=>Math.hypot(u-x,z-axis.at(x)[1])<.02))
    assert.equal(arms.length,x===325.37?2:1)
    for(const {p:[a,b]} of arms) {
      const [start,end]=Math.abs(a[1]-axis.at(x)[1])<.02?[a,b]:[b,a]
      checkArm(start,end,10)
    }
  }
  chunks.dispose()
  assert.equal(world.cells.size,0)
})

test('Inseln, Gartenmauer, Treppen und Baumstämme folgen dem Laden und Entladen',()=>{
  const world=new CollisionWorld(),chunks=new ChunkManager(new Scene(),world,{index})
  const hit=(x,z)=>!world.clearBox(x,z,0,.09,.09,HEIGHT)
  for(let i=0;i<2;i++) {
    chunks.plan({x:188,z:39})
    for(const x of [-7.65,116.48,123.76]) assert.ok(hit(...axis.at(x)))
    assert.ok(!hit(...axis.at(120.12)))
    assert.ok(hit(362.88,73.09))
    assert.ok(hit(377.5,75.5))
    assert.ok(hit(...axis.at(252,-6.24)))
    assert.ok(hit(81.36,27.73))
    for(const pt of trees.filter(t=>t.rebstock)) assert.ok(hit(...pt))
    chunks.plan({x:-600,z:-350})
    assert.ok(!hit(...axis.at(252,-6.24)) && !hit(377.5,75.5))
  }
  chunks.dispose()
  const paint=cells.flatMap(c=>c.paint)
  assert.equal(paint.filter(s=>s.x>352 && s.x<362 && s.color===0xffdd52).length,8)
  assert.ok(!paint.some(s=>s.x>0 && s.x<340 && Math.abs(s.z-axis.at(s.x)[1])<4 && s.color===0xe4dfca))
})

test('Mitfahrt ab Weiherstrasse über Rebstockplatz mit vorgemerktem Ausstieg',()=>{
  const world=new CollisionWorld(),chunks=new ChunkManager(new Scene(),world,{index})
  const bus=new PostBus(world)
  const session=new Session(world,new FollowCamera(new PerspectiveCamera(),world),{setMode(){}},null,bus)
  let boarded=false,turn=false
  for(let i=0;i<4600;i++) {
    chunks.plan(bus.position,bus.velocity)
    bus.update(.05,session)
    if(session.passenger) session.update(.05,chunks)
    if(!boarded && bus.accessible && bus.pose.x<10) {
      session.player.reset(bus.doorPoint(busDoors[0],2.8))
      assert.ok(session.interact() && session.passenger)
      boarded=true
    }
    if(boarded && !turn && bus.pose.x>385) {
      assert.ok(session.interact() && session.exitRequested)
      turn=true
    }
    if(turn && !session.passenger) break
  }
  assert.ok(turn && !session.passenger && bus.accessible && bus.pose.x>25)
  const {x,z}=session.player.position
  assert.ok(z<31 && world.clearBox(x,z,0,BODY,BODY,HEIGHT))
  chunks.dispose()
})
