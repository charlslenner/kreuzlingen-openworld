import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { buildings, bruecken, haupt, project } from '../src/area.js'
import { bays, zoneStart } from '../src/hauptStreet.js'
import { NeighbourhoodBatch } from '../src/buildingSurfaces.js'
import { Car } from '../src/car.js'
import { Scooter } from '../src/scooter.js'
import { ChunkManager } from '../src/chunks.js'
import { CollisionWorld } from '../src/collision.js'
import { createIndex } from '../src/spatial.js'

const {at,length,nodes,segments}=haupt
const index=createIndex()
const houses=buildings.filter(b=>b.frontage?.street==='Hauptstrasse')
function setup() {
  const world=new CollisionWorld()
  return {world,chunks:new ChunkManager(new Scene(),world,{index})}
}

test('Hauptstrasse – vom Schweizer Zollplatz bis vor den Kreisel, gemeinsame Brückenstrasse',()=>{
  assert.equal(segments.size,35)
  assert.ok(length>820&&length<821)
  assert.deepEqual(nodes[0],project([578.91,-464.85]))
  assert.deepEqual(nodes.at(-1),project([735.74,336.72]))
  assert.deepEqual(nodes[2],bruecken.nodes[0])
  for(const r of segments) assert.ok(!bruecken.segments.has(r)&&['primary','minor'].includes(r.kind))
  for(const id of ['hotel','treppenhaus'])
    assert.equal(buildings.filter(b=>b.frontage?.street==='Brückenstrasse'&&b.frontage.id===id).length,1)
  assert.ok(haupt.stations[19]<zoneStart&&haupt.stations[20]>zoneStart)
  const labels=[...index.cells.values()].flatMap(c=>c.signs.flatMap(s=>s.labels.map(l=>l.name)))
  for(const name of ['Hotel SiX','Begegnungszone 20','BODAN','CIAO CIAO','swisscom','RAIFFEISEN'])
    assert.ok(labels.includes(name),name)
})

test('Hauptstrasse – jeder Modellteil gehört einem Abschnitt, drei Detailstufen',()=>{
  assert.equal(houses.length,68)
  assert.equal(new Set(houses.map(h=>h.frontage.id)).size,houses.length)
  for(const house of houses) {
    const {id,draw,top,solids}=house.frontage
    assert.equal([...index.cells.values()].filter(c=>c.buildings.includes(house)).length,1,id)
    for(const s of solids) assert.ok(s.p.flat().every(Number.isFinite)&&s.top>(s.base??0),id)
    const sizes=[0,1,2].map(lod=>{
      const b=new NeighbourhoodBatch()
      for(const _ of draw(b,house,lod)) { /* Modell vollständig aufbauen */ }
      assert.equal(b.positions.length,b.normals.length,id)
      assert.ok(b.positions.length&&b.positions.every(Number.isFinite),id)
      const peak=b.positions.reduce((y,v,i)=>i%3===1?Math.max(y,v):y,0)
      assert.ok(peak>=top-.03&&peak<top+1,id+' '+peak)
      return b.positions.length
    })
    assert.ok(sizes[0]>=sizes[1]&&sizes[1]>=sizes[2],id)
  }
})

test('Hauptstrasse – freie Parkfelder, Fahrspuren, Einmündungen und Kollisionsfreigabe',()=>{
  const {world,chunks}=setup()
  function clear(s,d,w=1.06,l=2.31,height=1.7) {
    const [x,z]=at(s,d),[a,b]=at(s+.5,d)
    chunks.plan({x,z})
    return world.clearBox(x,z,Math.atan2(a-x,b-z),w,l,height)
  }
  for(const side of [-1,1]) for(let s=0;s<length;s+=.5)
    assert.ok(clear(s,side*1.51),'Spur '+[s,side])
  for(const [a,n,k] of bays) for(let i=0;i<n;i++) {
    const s=a+i*6+3
    assert.ok(clear(s,k*(s<zoneStart?4.65:4.24)),'Parkfeld '+[s,k])
  }
  for(const [s,k] of [[53,1],[95,-1],[128,1],[241,1],[241,-1],[370,-1],[375,1],[441,1],
    [474,-1],[527,-1],[561,1],[671,1],[682,-1],[705,1],[748,-1],[748,1]])
    for(let d=0;d<7;d+=.5) assert.ok(clear(s,k*d,2.31,1.06),'Kreuzung '+[s,k,d])
  assert.ok(clear(-15,0,1,2,4.5))
  assert.ok(!clear(-15,0,1,2,5))
  for(let i=0;i<2;i++) {
    assert.ok(!clear(155,4.58,.2,.2))
    assert.ok(!clear(649,5.29,.2,.2))
    const [x,z]=at(155,4.58)
    assert.equal(world.nearby({x,z}).length,0)
  }
  chunks.dispose()
  assert.equal(world.cells.size,0)
})

test('Hauptstrasse – beidseitig zusammenhängende Fusswege zwischen Bäumen, Mobiliar und Läden',()=>{
  const {world,chunks}=setup()
  // Ein Viertelmeter pro Schritt, seitlich höchstens eine Rasterspalte wechseln.
  const columns=Array.from({length:24},(_,i)=>i)
  for(const side of [-1,1]) {
    let previous=new Set(columns)
    for(let s=1;s<length-3;s+=.25) {
      const [x,z]=at(s),[u,v]=at(s+1),yaw=Math.atan2(u-x,v-z)
      chunks.plan({x,z})
      const next=new Set()
      for(const i of columns) {
        const d=5.7+i*.25
        if(s<40&&d<6.8) continue
        if(!previous.has(i)&&!previous.has(i-1)&&!previous.has(i+1)) continue
        const [a,b]=at(s,d*side)
        if(world.clearBox(a,b,yaw,.37,.37,1.8)) next.add(i)
      }
      assert.ok(next.size,'Trottoir '+[s,side])
      previous=next
    }
  }
  chunks.dispose()
})

test('Hauptstrasse – Sportwagen und Motorrad durchfahren die Strecke in beiden Richtungen',()=>{
  const {world,chunks}=setup()
  for(const bike of [false,true]) for(const dir of [1,-1]) {
    const path=Array.from({length:Math.floor(length*4)+1},(_,i)=>at(i/4,dir*1.5))
    if(dir<0) path.reverse()
    const [x,z]=path[0],yaw=Math.atan2(x-path[4][0],z-path[4][1])
    const body=bike?new Scooter(world,{x,z,yaw:yaw+Math.PI},{}):new Car()
    if(bike) body.setState('PARKED','PLAYER_DRIVING')
    else {
      body.position.set(x,0,z)
      body.yaw=yaw
    }
    let i=0
    for(let step=0;step<5200&&i<path.length-3;step++) {
      const p=body.position,gap=([u,v])=>Math.hypot(u-p.x,v-p.z)
      while(i+1<path.length&&gap(path[i+1])<gap(path[i])) i++
      const s=dir>0?i/4:length-i/4
      assert.ok(gap(path[i])<.96,'Spur bei '+[s,dir,bike])
      const [u,v]=path[Math.min(i+17,path.length-1)]
      const delta=(body.cameraYaw??body.yaw)-Math.atan2(p.x-u,p.z-v)
      const input={gas:body.speed<(Math.abs(s-376)<20?4.4:8),steer:Math.max(-1,Math.min(1,Math.sin(delta)*3.45))}
      chunks.plan(p,body.velocity)
      if(bike) body.update(1/30,input,chunks)
      else body.update(1/30,input,world,chunks)
      assert.ok(body.speed>0,'Hindernis bei '+[s,dir,bike])
    }
    assert.ok(i>=path.length-3)
  }
  chunks.dispose()
})
