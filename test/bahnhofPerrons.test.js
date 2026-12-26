import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { buildings, bahnhof, spawn } from '../src/area.js'
import { openings } from '../src/bahnhofAccess.js'
import { NeighbourhoodBatch } from '../src/buildingSurfaces.js'
import { createIndex } from '../src/spatial.js'
import { ChunkManager } from '../src/chunks.js'
import { CollisionWorld, contains } from '../src/collision.js'

const {point,local}=bahnhof
const houses=id=>buildings.filter(b=>b.frontage?.id===id)
const island=houses('perron')[0]
const index=createIndex()

test('Perrondach bleibt einmalig. Treppen und Rampe sind in allen Detailstufen offen',()=>{
  assert.equal(houses('perron').length,1)
  assert.equal([...index.cells.values()].filter(c=>c.buildings.includes(island)).length,1)
  for(const id of ['perron','busdach','zugang']) for(const lod of [0,1,2]) {
    const house=houses(id)[0],site=house.frontage,b=new NeighbourhoodBatch()
    for(const _ of site.draw(b,house,lod)) { /* auch alle Ausbauteile */ }
    const mesh=b.flush(new Scene())
    const {position,surface}=mesh.geometry.attributes
    const paving=[]
    for(let i=0;i<position.count;i+=3) {
      if(position.getY(i)>.4||position.getY(i+1)>.4||position.getY(i+2)>.4) continue
      paving.push([i,i+1,i+2].map(k=>[position.getX(k),position.getZ(k)]))
    }
    for(const q of openings) {
      for(let s=q.west+.08;s<q.east;s+=.45) for(const d of [-.94,0,.94]) {
        const p=point(s,q.v+q.w*d),note=[id,lod,q.id,s,d].join()
        assert.ok(!paving.some(t=>contains(t,...p)),'Deckplatte über Öffnung '+note)
        assert.ok(!site.solids.some(o=>!o.base&&contains(o.p,...p)),'Sperre in Öffnung '+note)
      }
    }
    if(id==='perron') {
      assert.ok(surface.array.every(Number.isFinite))
      // Auf beiden Seiten der beiden Ausschnitte tragen eigene Stützen das Dach.
      for(const q of openings.filter(q=>q.height)) for(const side of [-1,1]) {
        const posts=site.solids.filter(o=>o.top===site.base).map(o=>local(o.p[0]))
        assert.ok(posts.some(([s,v])=>s>q.west&&s<q.east&&(v-q.v)*side>q.w),q.id+' '+side)
      }
    }
    mesh.geometry.dispose()
  }
})

test('Beide Inselwege und der Hausperron bleiben über die Abschnittsgrenzen begehbar',()=>{
  const world=new CollisionWorld(),chunks=new ChunkManager(new Scene(),world,{index})
  const cells=new Set()
  for(const [a,b,v] of [[-48,168,36.25],[-48,168,41.4],[-24,215,25.68]]) {
    for(let s=a+.33;s<b-.33;s+=.23) {
      const [x,z]=point(s,v),p={x,z,y:.28}
      chunks.plan(p)
      cells.add(Math.floor(x/64)+','+Math.floor(z/64))
      assert.equal(world.clearBox(x,z,0,.3,.3,1.91,null,.28),true,'Weg '+[s,v])
      assert.ok(world.resolve(p,.28,{y:0},true)&&Math.abs(p.y-.28)<1e-5,'Auflage '+[s,v,p.y])
    }
    chunks.plan(spawn)
    const [x,z]=point(b-.4,v)
    assert.equal(world.nearby({x,z}).length,0)
  }
  assert.ok(cells.size>=4)
  chunks.dispose()
  assert.equal(world.cells.size,0)
})

test('Sektoren sind beidseitig lesbar. Richtung Osten steht Gleis 3 links und 2 rechts',()=>{
  const boards=island.frontage.labels.filter(s=>/^[23] | [23]$/.test(s.labels[0].name))
  const [x,z]=point(0,0),[a,b]=point(1,0),letters=new Set()
  for(const sign of boards) {
    const [,v]=local([sign.x,sign.z])
    const [front,rear]=sign.labels
    const [l,r]=front.name.split(' ')
    assert.equal(v>38.82?l:r,v>38.82?'3':'2')
    assert.equal(rear.name,r+' '+l)
    letters.add(v>38.82?r:l)
    const facing=yaw=>(a-x)*Math.sin(yaw)+(b-z)*Math.cos(yaw)
    assert.ok(facing(front.yaw)<-.999&&facing(rear.yaw)>.999)
  }
  assert.deepEqual([...letters].sort(),['A','B','C'])
})
