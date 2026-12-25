import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { buildings,emmishofen,project,roads,country,backdrop } from '../src/area.js'
import { createIndex } from '../src/spatial.js'
import { CollisionWorld } from '../src/collision.js'
import { ChunkManager } from '../src/chunks.js'
import { NeighbourhoodBatch } from '../src/buildingSurfaces.js'
import { replacedRoads,roadHeight } from '../src/underpass.js'
import { ringRoads } from '../src/bahnhofStreet.js'
import { Car } from '../src/car.js'
import { Scooter } from '../src/scooter.js'
import { parallel,transverse } from '../src/emmishofenStreet.js'

const {at,nodes,segments,length,frame}=emmishofen
const index=createIndex()
const houses=buildings.filter(b=>b.frontage?.street==='Emmishofen')
function setup() {
  const world=new CollisionWorld()
  const chunks=new ChunkManager(new Scene(),world,{index})
  return {world,chunks}
}
test('Emmishofen – nur der oberirdische Strassenzug bis zum Zoll',()=>{
  assert.equal(segments.size,38)
  assert.deepEqual(nodes[0],project([-77.85,-413.78]))
  assert.deepEqual(nodes.at(-1),project([286.94,-579.76]))
  assert.ok(length>612&&length<614)
  for(const road of segments) assert.ok(!ringRoads.has(road)&&!replacedRoads.has(road))
  for(let t=0;t<length;t+=.5) for(const d of [-4,0,4]) assert.equal(roadHeight(...at(t,d)),0)
})

test('Emmishofen – eindeutige Zuordnung, Detailstufen und physische Beschriftung',()=>{
  // Die beiden weiteren individuellen Grundrisse sind reine Kulisse.
  const visible=backdrop.buildings.filter(h=>h.frontage?.street==='Emmishofen')
  assert.deepEqual(visible.map(h=>h.frontage.id).sort(),['durchfahrt','zollOst'])
  assert.ok(visible.every(h=>h.scenery))
  assert.ok(!houses.some(h=>['zollOst','durchfahrt'].includes(h.frontage.id)))
  assert.equal(houses.length,31)
  assert.equal(new Set(houses.map(b=>b.frontage.id)).size,31)
  assert.ok(houses.every(b=>!b.site&&!b.v))
  assert.ok(buildings.find(b=>b.egid==='190066213').site)
  for(const house of houses) {
    const {draw,id}=house.frontage
    const sizes=[0,1,2].map(level=>{
      const b=new NeighbourhoodBatch()
      for(const _ of draw(b,house,level)) { /* vollständiger Aufbau */ }
      assert.ok(b.positions.length&&b.positions.every(Number.isFinite),id)
      assert.equal(b.positions.length,b.normals.length)
      return b.positions.length
    })
    assert.ok(sizes[0]>=sizes[1]&&sizes[1]>=sizes[2],id)
  }
  const labels=id=>houses.find(b=>b.frontage.id===id).frontage.labels.map(l=>l.labels[0].name)
  assert.deepEqual(labels('pailin'),[...'PAILIN','P','150 Parkplätze'])
  assert.deepEqual(labels('zollDach'),['ZOLL'])
})

test('Emmishofen – beide Fahrspuren, Seitenstrassen und offene Überdachungen',()=>{
  const {world,chunks}=setup()
  for(let t=1;t<length;t+=.25) {
    const {dx,dz}=frame(t)
    const [x,z]=at(t)
    chunks.plan({x,z})
    for(const d of [-2.2,2.2])
      assert.equal(world.clearBox(...at(t,d),Math.atan2(dx,dz),1.11,2.36,1.36),
        country.fits(...at(t,d),Math.atan2(dx,dz),1.11,2.36),'Spur '+[t,d])
  }
  const keys=new Set(nodes.map(String))
  for(const {p} of roads.filter(r=>r.kind==='minor'&&r.p.some(p=>keys.has(String(p))))) {
    const [[x,z],[u,v]]=keys.has(String(p[0]))?p:[p[1],p[0]]
    chunks.plan({x,z})
    const len=Math.hypot(u-x,v-z)
    for(let i=1;i<Math.min(10,len);i+=.25)
      assert.ok(world.clearBox(x+(u-x)*i/len,z+(v-z)*i/len,Math.atan2(u-x,v-z),1.11,2.36,1.36),'Zufahrt '+[x,z,i])
  }
  for(const [x,z] of [at(604,-2),at(610,3),project([123,-245])]) {
    chunks.plan({x,z})
    assert.ok(world.clearBox(x,z,0,.26,.26,1.9,null,.29),[x,z].join())
    assert.ok(!world.clearBox(x,z,0,.26,.26,5.8,null,.29),[x,z].join())
    chunks.plan({x:480,z:190})
    assert.equal(world.nearby({x,z}).length,0)
  }
  chunks.dispose()
  assert.equal(world.cells.size,0)
})

test('Emmishofen – Parkfelder und Zufahrt bei SOCAR bleiben frei',()=>{
  const {world,chunks}=setup()
  for(const [start,n,side,d] of [...transverse,...parallel]) for(let i=0;i<n;i++) {
    const t=start+(i+.5)*(d?2.55:6)
    const {dx,dz}=frame(t),[x,z]=at(t,side*(d?d+2.375:6.025))
    chunks.plan({x,z})
    assert.ok(world.clearBox(x,z,Math.atan2(dx,dz)+(d?Math.PI/2:0),1.06,2.31,1.36),'Parkfeld '+t)
  }
  const [x,z]=project([-49.59,-412])
  chunks.plan({x,z})
  assert.ok(world.clearBox(x,z,Math.PI/2,1.06,2.31,1.36))
  chunks.dispose()
})

test('Emmishofen – Fahrt mit Sportwagen und Motorrad in beiden Richtungen',()=>{
  const {world,chunks}=setup()
  for(const bike of [false,true]) for(const dir of [1,-1]) {
    const d=dir*2.17
    const path=Array.from({length:Math.floor((length-(bike?1.6:3))*4)},(_,i)=>at(.25*i,d))
    if(dir<0) path.reverse()
    const [x,z]=path[0],yaw=Math.atan2(x-path[4][0],z-path[4][1])
    const body=bike?new Scooter(world,{x,z,yaw:yaw+Math.PI},{}):new Car()
    if(bike) body.setState('PARKED','PLAYER_DRIVING')
    else {
      body.position.set(x,0,z)
      body.yaw=yaw
    }
    let i=0
    for(let step=0;step<3500 && i<path.length-3;step++) {
      const p=body.position,gap=([u,v])=>Math.hypot(u-p.x,v-p.z)
      while(i+1<path.length && gap(path[i+1])<gap(path[i])) i++
      assert.ok(gap(path[i])<.8,'Abweichung bei '+[bike,dir,i/4])
      const [u,v]=path[Math.min(i+17,path.length-1)]
      const delta=(body.cameraYaw??body.yaw)-Math.atan2(p.x-u,p.z-v)
      const input={gas:body.speed<8,steer:Math.min(1,Math.max(-1,Math.sin(delta)*3.45))}
      chunks.plan(p,body.velocity)
      if(bike) body.update(1/30,input,chunks)
      else body.update(1/30,input,world,chunks)
      assert.ok(body.speed>0,'Hindernis bei '+[bike,dir,i/4])
    }
    assert.ok(i>=path.length-3)
  }
  chunks.dispose()
})

