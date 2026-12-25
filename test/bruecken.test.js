import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { buildings, bruecken, emmishofen, project, trees } from '../src/area.js'
import { parallelBays, perpendicular } from '../src/brueckenStreet.js'
import { NeighbourhoodBatch } from '../src/buildingSurfaces.js'
import { Car } from '../src/car.js'
import { Scooter } from '../src/scooter.js'
import { ChunkManager } from '../src/chunks.js'
import { CollisionWorld } from '../src/collision.js'
import { createIndex } from '../src/spatial.js'

const {at,frame,length,nodes,segments}=bruecken
const index=createIndex()
const houses=buildings.filter(b=>b.frontage?.street==='Brückenstrasse')
function setup() {
  const world=new CollisionWorld()
  return {world,chunks:new ChunkManager(new Scene(),world,{index})}
}

test('Brückenstrasse – beide Arme enden an den vorhandenen Knoten der Konstanzerstrasse',()=>{
  assert.equal(segments.size,21)
  assert.ok(length>567&&length<568)
  assert.deepEqual(nodes[0],project([582.09,-412.27]))
  assert.deepEqual(nodes.at(-1),project([38.72,-447.3]))
  for(const r of segments) assert.ok(r.kind==='minor'&&!emmishofen.segments.has(r))
  for(const p of [nodes[18],nodes[19]]) assert.ok(emmishofen.nodes.some(q=>String(q)===String(p)))
  for(const id of ['garden','arkade','buero','linde'])
    assert.equal(buildings.filter(b=>b.frontage?.street==='Emmishofen'&&b.frontage.id===id).length,1)
  assert.ok(buildings.find(b=>b.egid==='190066213').site)
})

test('Brückenstrasse – eindeutige Grundrisse, endliche Geometrie und konstante Dachhöhe',()=>{
  assert.equal(houses.length,33)
  assert.equal(new Set(houses.map(h=>h.frontage.id)).size,houses.length)
  for(const house of houses) {
    const {id,draw,top}=house.frontage
    assert.ok(!house.site&&!house.v)
    assert.equal([...index.cells.values()].filter(c=>c.buildings.includes(house)).length,1,id)
    const sizes=[0,1,2].map(lod=>{
      const b=new NeighbourhoodBatch()
      for(const _ of draw(b,house,lod)) { /* alle Flächen des Hauses */ }
      assert.equal(b.positions.length,b.normals.length,id)
      assert.ok(b.positions.length&&b.positions.every(Number.isFinite),id)
      const peak=b.positions.reduce((y,v,i)=>i%3===1?Math.max(y,v):y,0)
      if(!['sechs','sechsMitte'].includes(id)) assert.ok(peak>=top-.03&&peak<top+1,id+' '+peak)
      return b.positions.length
    })
    assert.ok(sizes[0]>=sizes[1]&&sizes[1]>=sizes[2],id)
  }
  const labels=[...index.cells.values()].flatMap(c=>c.signs.flatMap(s=>s.labels.map(l=>l.name)))
  for(const name of ['Zone 30','medbase','Dufourstrasse','Brückenstr.']) assert.ok(labels.includes(name))
})

test('Brückenstrasse – Allee, separater Fussweg, Querungen und Parkfelder',()=>{
  const {world,chunks}=setup()
  function clear(s,d,angle=0,w=1.055,l=2.33) {
    const [x,z]=at(s,d),{dx,dz}=frame(s)
    chunks.plan({x,z})
    return world.clearBox(x,z,Math.atan2(dx,dz)+angle,w,l,1.7)
  }
  for(let s=108;s<287;s+=.5) {
    assert.ok(clear(s,-8.5,0,.32,.32),'Fussweg '+s)
    if(s%20===0) {
      const [x,z]=at(s,-5.8)
      assert.ok(trees.some(p=>p.height>10&&Math.hypot(p[0]-x,p[1]-z)<10),'Baumreihe '+s)
    }
  }
  for(const [s,n,k,d] of [...perpendicular,...parallelBays]) for(let i=0;i<n;i++) {
    const t=s+(i+.5)*(d?2.5:6)
    assert.ok(clear(t,k*(d?d+2.4:s>330?4.14:3.82),d?Math.PI/2:0),'Parkfeld '+t)
  }
  for(const [s,side] of [[171,1],[193.6,-1],[291,1],[297,-1],[462.2,1]])
    for(let d=0;d<7;d+=.5) assert.ok(clear(s,d*side,Math.PI/2),'Zufahrt '+[s,d])
  for(let i=0;i<2;i++) {
    assert.ok(!clear(390,0,0,.1,.1))
    assert.ok(clear(390,2.28)&&clear(390,-2.28))
    chunks.plan({x:500,z:500})
    const [x,z]=at(390)
    assert.equal(world.nearby({x,z}).length,0)
  }
  chunks.dispose()
  assert.equal(world.cells.size,0)
})

test('Hauptstrasse bis Döbelistrasse – Fahrt mit Sportwagen und Motorrad in beiden Richtungen',()=>{
  const {world,chunks}=setup()
  for(const bike of [false,true]) for(const dir of [1,-1]) {
    const path=Array.from({length:Math.floor(length*4)+1},(_,i)=>{
      const s=i/4
      const island=Math.max(0,Math.min(1,(s-378)/8,(408-s)/10))
      return at(s,dir*(1.32+.98*island))
    })
    if(dir<0) path.reverse()
    const [x,z]=path[0],yaw=Math.atan2(x-path[4][0],z-path[4][1])
    const body=bike?new Scooter(world,{x,z,yaw:yaw+Math.PI},{}):new Car()
    if(bike) body.setState('PARKED','PLAYER_DRIVING')
    else {
      body.position.set(x,0,z)
      body.yaw=yaw
    }
    let i=0
    for(let step=0;step<3500&&i<path.length-3;step++) {
      const p=body.position,gap=([u,v])=>Math.hypot(u-p.x,v-p.z)
      while(i+1<path.length&&gap(path[i+1])<gap(path[i])) i++
      const s=dir>0?i/4:length-i/4
      assert.ok(gap(path[i])<.85,'Spur bei '+[s,dir,bike])
      const [u,v]=path[Math.min(i+17,path.length-1)]
      const delta=(body.cameraYaw??body.yaw)-Math.atan2(p.x-u,p.z-v)
      const input={gas:body.speed<(Math.abs(s-407)<22?4.4:8),steer:Math.max(-1,Math.min(1,Math.sin(delta)*3.45))}
      chunks.plan(p,body.velocity)
      if(bike) body.update(1/30,input,chunks)
      else body.update(1/30,input,world,chunks)
      assert.ok(body.speed>0,'Hindernis bei '+[s,dir,bike])
    }
    assert.ok(i>=path.length-3)
  }
  chunks.dispose()
})
