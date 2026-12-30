import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { bernrain } from '../src/area.js'
import { bernrainGardens } from '../src/bernrainGardens.js'
import { NeighbourhoodBatch } from '../src/buildingSurfaces.js'
import { ChunkManager } from '../src/chunks.js'
import { CollisionWorld } from '../src/collision.js'
import { BODY,HEIGHT } from '../src/player.js'

const {at,local}=bernrain

test('Bergrichtung und Versatz bleiben auch in der Kurve beim Bächliweg eindeutig',()=>{
  for(let s=0;s<597;s+=.25) for(const d of [-9,0,8.19]) {
    const [u,v]=local(at(s,d))
    assert.ok(Math.abs(s-u)<1e-6&&Math.abs(d-v)<1e-6,[s,d].join())
  }
})

test('Kirchplatz, Sammelstelle, Böschung und Gartenanlagen in drei Detailstufen',()=>{
  const cell={signs:[]}
  bernrainGardens(bernrain,()=>cell,()=>{},()=>{})
  const objects=cell.streetObjects
  assert.equal(objects.flatMap(o=>o.solids).filter(s=>s.top===7.47).length,29)
  const sizes=[0,1,2].map(lod=>{
    const batch=new NeighbourhoodBatch()
    for(const {draw} of objects) draw(batch,lod)
    const {positions,colors,normals,plants}=batch
    assert.ok([positions,colors,normals].every(a=>a.length===positions.length&&a.every(Number.isFinite)))
    if(!lod) for(const kind of ['flower','shrub','grass']) assert.ok(plants.some(p=>p.kind===kind))
    return positions.length
  })
  assert.ok(sizes[0]>sizes[1]&&sizes[1]>sizes[2]&&sizes[2]>0)
})

test('Zäune, Unterstand und Mauern sperren, Durchgänge bleiben beim Neuladen frei',()=>{
  const world=new CollisionWorld(),chunks=new ChunkManager(new Scene(),world)
  const check=(s,d,free)=>{
    const [x,z]=at(s,d)
    chunks.plan({x,z})
    assert.equal(world.clearBox(x,z,0,BODY,BODY,HEIGHT),free,[s,d].join())
  }
  for(let n=0;n<2;n++){
    for(const [s,d] of [[84,9.4],[116,-6.37],[173,8.39],[182.87,10.45],[223,8.43],
      [237,-7.23],[272,7.74],[290,8.26],[421,-7.43],[480,-6.2],[540,-6.95],[557,7.48]])
      check(s,d,false)
    for(const [s,d] of [[556.4,-6.6],[486,8.35],[411,-7.43],[268,8.22],[262.7,-9.82],
      [232,-9.67],[176.3,10.45],[161.3,8.7],[54,7.74]]) check(s,d,true)
  }
  chunks.dispose()
  assert.equal(world.cells.size,0)
})
