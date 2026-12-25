import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { buildings, project, schuetzen } from '../src/area.js'
import { NeighbourhoodBatch } from '../src/buildingSurfaces.js'
import { ChunkManager } from '../src/chunks.js'
import { CollisionWorld } from '../src/collision.js'
import { elevation } from '../src/landmarks.js'
import { createIndex } from '../src/spatial.js'
import { foundation } from '../src/terrain.js'
import { kerbProfile } from '../src/kerbProfile.js'

const { at, local }=schuetzen
const index=createIndex()
const houses=buildings.filter(b=>b.frontage?.street==='Schützenstrasse'&&local(b.p[0])[0]>468.08)
const get=id=>houses.find(h=>h.frontage.id===id)

test('Hauptstrasse bis Gutenbergstrasse – 15 eindeutige Grundrisse mit stabilen Dächern',()=>{
  assert.equal(houses.length,15)
  assert.equal(new Set(houses.map(h=>h.frontage.id)).size,15)
  for(const house of houses) {
    const {id,draw,top,solids}=house.frontage
    assert.equal([...index.cells.values()].filter(c=>c.buildings.includes(house)).length,1,id)
    assert.ok(Number.isFinite(foundation(house)))
    for(const s of solids) assert.ok(s.top>s.base&&s.p.flat().every(Number.isFinite),id)
    let previous=Infinity
    for(const lod of [0,1,2]) {
      const batch=new NeighbourhoodBatch()
      for(const _ of draw(batch,house,lod)) { /* alle Fassaden und Dachflächen */ }
      const p=batch.positions
      assert.ok(p.length&&p.length<=previous&&p.every(Number.isFinite),id)
      assert.equal(p.length,batch.normals.length)
      assert.equal(p.length,batch.colors.length)
      previous=p.length
      const high=p.reduce((h,v,i)=>i%3===1?Math.max(h,v):h,0)
      assert.ok(high>=top-.02&&high<=top+1,id+' Dachhöhe '+high)
    }
  }
})

test('STADTMITTE, Eingang Karussell und Tankstelle bleiben getrennt beschriftet',()=>{
  const centre=get('stadtmitte')
  assert.deepEqual(centre.p[0],project([642.13,96.42]))
  const signs=centre.frontage.labels.flatMap(s=>s.labels).filter(l=>l.name==='STADTMITTE'&&l.vertical)
  assert.equal(signs.length,2)
  assert.ok(signs.every(l=>l.h>4*l.w&&l.decal))
  assert.ok(Math.abs(Math.cos(signs[0].yaw-signs[1].yaw))<.08)
  const names=id=>get(id).frontage.labels.flatMap(s=>s.labels.map(l=>l.name))
  for(const name of ['coop','MANOR','karussell']) assert.ok(names('karussell').includes(name))
  assert.ok(names('kreuzgiebel').includes('coop'))
  assert.ok([...index.cells.values()].some(c=>c.signs.some(s=>s.labels.some(l=>l.name==='pronto'))))
  for(const id of ['eckeNord','rundeEcke','metall'])
    assert.equal(buildings.filter(h=>h.frontage?.id===id&&h.frontage.street==='Hauptstrasse').length,1)
})

test('Coop – freie Tankstelleneinfahrt, zwei feste Zapfinseln und lichte Durchfahrt',()=>{
  const world=new CollisionWorld(),chunks=new ChunkManager(new Scene(),world,{index})
  const roof=elevation(at(515,-24),at(514,-24))
  const [x,z]=roof.point(0,0),[u,v]=roof.point(0,1),yaw=Math.atan2(u-x,v-z)
  chunks.plan({x,z})
  for(let d=0;d<25;d+=.25) {
    const [a,b]=roof.point(0,d)
    assert.ok(world.clearBox(a,b,yaw,1.05,2.35,1.75),'Tankzufahrt bei '+d)
    assert.equal(kerbProfile(world,a,b,.32),0)
  }
  assert.ok(world.clearBox(x,z,yaw,1.06,2.31,4.12))
  assert.ok(!world.clearBox(x,z,yaw,1.06,2.31,4.84))
  for(const k of [-1,1]) assert.ok(!world.clearBox(...roof.point(k*2.91,0),yaw,.22,.22,1.8))
  assert.ok(!world.clearBox(...at(495.89,-6.84),yaw,.2,.2,1.8))
  chunks.dispose()
  assert.equal(world.cells.size,0)
})
