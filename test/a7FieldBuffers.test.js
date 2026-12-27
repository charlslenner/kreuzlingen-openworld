import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { Batch } from '../src/geometry.js'
import { A7Batch } from '../src/a7Batch.js'
import { A7 } from '../src/config.js'
import { a7 } from '../src/a7.js'
import { prepareLandscape } from '../src/a7Landscape.js'
import { drawField, prepareFields } from '../src/a7Fields.js'

prepareLandscape(()=>{})
const size=A7.field
const start=x=>Math.floor(x/size)*size
function field(x,z,Type=A7Batch) {
  const batch=new Type()
  drawField(batch,start(x),start(z),size)
  return batch
}

test('A7 – gestaffeltes Vorladen schliesst vor dem ersten Feld ab und bleibt erhalten',()=>{
  assert.equal(prepareFields(size),false)
  let steps=1
  while(!prepareFields(size)) assert.ok(++steps<200)
  const {x,z}=a7.at(3460)
  const batch=field(x,z)
  assert.ok(batch.positions.length>3*batch.groundVertices)
  assert.equal(prepareFields(size),true)
  assert.deepEqual(field(x,z).positions,batch.positions)
})

test('A7 – indizierter Boden und anschliessende Landschaft bleiben im selben Netz',()=>{
  const scene=new Scene()
  for(const s of [1450,3500,7800,a7.turn,19000]) {
    const {x,z}=a7.at(s)
    const regular=field(x,z,Batch),batch=field(x,z)
    const count=batch.groundVertices
    assert.equal(count,(size/8+1)**2)
    assert.equal(batch.groundIndices.length,(size/8)**2*6)
    assert.ok(batch.groundIndices.every(i=>i<count))
    assert.equal(batch.positions.length,regular.positions.length-3*(batch.groundIndices.length-count))
    const mesh=batch.flush(scene)
    const {index,attributes:{position,normal,color}}=mesh.geometry
    assert.equal(scene.children.length,1)
    assert.equal(index.count,regular.positions.length/3)
    assert.equal(normal.count,position.count)
    assert.equal(color.count,position.count)
    const bytes=index.array.byteLength+position.array.byteLength+normal.array.byteLength+color.array.byteLength
    assert.ok(bytes<regular.positions.length*3*4*.67)
    const channels=['getX','getY','getZ']
    for(let i=0;i<index.count;i++) {
      const k=index.getX(i)
      for(let j=0;j<3;j++) {
        assert.equal(position.array[3*k+j],Math.fround(regular.positions[3*i+j]))
        assert.ok(Math.abs(normal.getComponent(k,j)-regular.normals[3*i+j])<.009)
        assert.ok(Math.abs(color[channels[j]](k)-regular.colors[3*i+j])<.001)
      }
    }
    mesh.geometry.dispose()
    mesh.removeFromParent()
  }
})

test('A7 – Höhe, Normale und Farbklasse stimmen an beiden Feldkanten überein',()=>{
  const {x,z}=a7.at(3460)
  const origin=field(x,z)
  for(const [u,v] of [[size,0],[0,size]]) {
    const next=field(x+u,z+v)
    let shared=0
    for(let i=0;i<3*origin.groundVertices;i+=3) {
      if(u&&origin.positions[i]!==start(x+u)||v&&origin.positions[i+2]!==start(z+v)) continue
      for(let j=0;j<3*next.groundVertices;j+=3) {
        if(origin.positions[i]!==next.positions[j]||origin.positions[i+2]!==next.positions[j+2]) continue
        for(const name of ['positions','normals','colors'])
          for(let k=0;k<3;k++) assert.equal(origin[name][i+k],next[name][j+k])
        shared++
      }
    }
    assert.equal(shared,size/8+1)
  }
})
