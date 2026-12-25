import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { buildings,roads,untersee } from '../src/area.js'
import { createIndex } from '../src/spatial.js'
import { ChunkManager } from '../src/chunks.js'
import { CollisionWorld } from '../src/collision.js'
import { NeighbourhoodBatch } from '../src/buildingSurfaces.js'
import { Player } from '../src/player.js'
import { Car } from '../src/car.js'
import { Scooter } from '../src/scooter.js'
import { stops,parkingRows } from '../src/unterseeStreet.js'

const index=createIndex(), {at,segments,surface}=untersee
const houses=buildings.filter(b=>b.frontage?.street==='Unterseestrasse')

test('Unterseestrasse – Zuordnung, Bestand, LOD und einziges montiertes Schildmotiv',()=>{
  assert.equal(houses.length,30)
  assert.equal(new Set(houses.map(h=>h.frontage.id)).size,30)
  for(const id of ['665390','664875']) {
    const b=buildings.find(h=>h.egid===id)
    assert.ok(b.site&&!b.frontage)
  }
  assert.deepEqual(houses.flatMap(h=>h.frontage.labels.map(l=>l.labels[0].name)),['Linde','Linde'])
  for(const b of houses) {
    const sizes=[0,1,2].map(lod=>{
      const batch=new NeighbourhoodBatch()
      for(const _ of b.frontage.draw(batch,b,lod)) { /* vollständig aufbauen */ }
      assert.ok(batch.positions.every(Number.isFinite))
      return batch.positions.length
    })
    assert.ok(sizes[0]>=sizes[1]&&sizes[1]>sizes[2],b.frontage.id)
  }
  assert.equal(stops.length,4)
  assert.equal(segments.size,13)
  for(const [x,z] of surface) assert.ok(Math.abs(at(60-z)[0]-x)<.001)
})

function traverse(world,chunks,mode,dir) {
  const {at,local}=untersee
  const d=dir*(mode==='walk'?5.36:2.16)
  const t0=dir===1?1:489,[x,z]=at(t0,d)
  const yaw=Math.atan2(x-at(t0+dir,d)[0],dir)
  const body=mode==='walk'?new Player():mode==='car'?new Car():new Scooter(world,{x,z,yaw:yaw+Math.PI},{})
  if(mode==='walk') body.reset({x,z,yaw})
  if(mode==='car') {
    body.position.set(x,0,z)
    body.yaw=yaw
  }
  if(mode==='bike') body.setState('PARKED','PLAYER_DRIVING')
  for(let i=0;i<6000;i++) {
    const p=body.position,[t,offset]=local([p.x,p.z])
    if(dir===1?t>=489:t<=1) return i
    if(Math.abs(offset-d)>.62) throw Error([mode,t,offset])
    chunks.plan(p,body.velocity)
    const look=mode==='walk'?1.1:5
    const heading=Math.atan2(p.x-at(t+look*dir,d)[0],look*dir)
    const delta=(body.cameraYaw??body.yaw)-heading
    const input={gas:body.speed<10,steer:Math.min(1,Math.max(-1,Math.sin(delta)*3.1))}
    if(mode==='walk') body.update(1/30,{axes:()=>({forward:1,right:0})},heading,world)
    if(mode==='car') body.update(1/30,input,world,chunks)
    if(mode==='bike') body.update(1/30,input,chunks)
    if(!body.speed) throw Error([mode,dir,t,offset])
  }
  throw Error('Endpunkt verfehlt')
}

test('Unterseestrasse – Fussweg, Auto und Motorrad in beiden Richtungen mit Abschnittswechseln',()=>{
  const world=new CollisionWorld(), chunks=new ChunkManager(new Scene(),world,{index})
  for(const mode of ['walk','car','bike']) for(const dir of [1,-1]) traverse(world,chunks,mode,dir)
  chunks.dispose()
  assert.equal(world.cells.size,0)
})

test('Unterseestrasse – getrennte Anschlüsse, Zufahrten und offenes Linde-Dach',()=>{
  const world=new CollisionWorld(),chunks=new ChunkManager(new Scene(),world,{index})
  const nodes=new Set(surface.map(String))
  const arms=roads.filter(r=>r.kind==='minor'&&r.p.some(p=>nodes.has(String(p))))
  assert.equal(arms.length,9)
  for(const {p} of arms) {
    const [[x,z],[u,v]]=nodes.has(String(p[0]))?p:[p[1],p[0]]
    chunks.plan({x,z})
    const len=Math.hypot(u-x,v-z)
    for(let i=1;i<Math.min(10,len);i+=.25)
      assert.ok(world.clearBox(x+(u-x)*i/len,z+(v-z)*i/len,Math.atan2(u-x,v-z),1.11,2.36,1.36),[x,z,i].join())
  }
  for(const t of [45,58,169,193,267,288,319,345,422]) {
    const [x,z]=at(t)
    chunks.plan({x,z})
    for(let i=3;i<10;i+=.3)
      assert.ok(world.clearBox(...at(t,([58,169,193,288].includes(t)?1:-1)*i),Math.PI/2,1.11,2.36,1.36),[t,i].join())
  }
  for(const [a,n,d,s] of parkingRows) for(let i=0;i<n;i++) {
    const t=a+2.58*(i+.5), [x,z]=at(t,d+s*2.425)
    chunks.plan({x,z})
    assert.ok(world.clearBox(x,z,Math.PI/2,1.06,2.31,1.36),'Parkfeld bei '+t)
  }
  const [x,z]=at(282,-10.6)
  chunks.plan({x,z})
  assert.ok(world.clearBox(x,z,0,.35,.35,1.82))
  assert.ok(!world.clearBox(x,z,0,.35,.35,5))
  chunks.dispose()
})
