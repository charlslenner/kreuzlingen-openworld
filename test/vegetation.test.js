import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Group, Matrix4 } from 'three'
import { country, kreisel, bruecken } from '../src/area.js'
import { WORLD } from '../src/config.js'
import { terrain } from '../src/terrain.js'
import { siteOffset } from '../src/siteGround.js'
import { NeighbourhoodBatch } from '../src/buildingSurfaces.js'
import { plantInstances } from '../src/foliage.js'
import { plantBatches, treeLevel, treeRecords } from '../src/vegetation.js'
import { flowerRing } from '../src/kreiselDetails.js'
import { placeDetails } from '../src/conform.js'
import { createIndex } from '../src/spatial.js'

test('Alle Kartenbäume stehen über alle Stufen am gleichen Geländepunkt',()=>{
  const index=createIndex()
  let count=0
  for(const cell of index.cells.values()) {
    const records=treeRecords(cell)
    for(const [i,{matrix,variant}] of records.entries()) {
      const [x,z]=cell.trees[i]
      assert.ok(country.inside(x,z))
      assert.ok(variant>=0&&variant<3)
      assert.deepEqual(matrix.elements.slice(12,15),[x,terrain(x,z)+siteOffset(x,z),z])
      assert.ok(matrix.determinant()>0)
      count++
    }
  }
  assert.ok(count>8000)
  for(const [lod,d] of [WORLD.treeNear,WORLD.treeMedium].entries()) {
    assert.equal(treeLevel((d-1)**2,lod+1),lod)
    assert.equal(treeLevel((d+1)**2,lod),lod)
    assert.equal(treeLevel((d+WORLD.hysteresis+1)**2,lod),lod+1)
  }
})

test('Laub und Nadeln teilen den Atlas und vereinfachen die Geometrie',()=>{
  const parent=new Group()
  const make=(kind,lod)=>plantInstances(parent,kind,kind,lod,1,()=>0x678044)
  for(const kind of ['shrub','crown','pine','cover','flower','perennial','grass']) {
    const [a,b,c]=[0,1,2].map(lod=>make(kind,lod))
    assert.equal(make(kind,0).geometry,a.geometry)
    assert.equal(a.material.map,c.material.map)
    assert.ok(a.material.alphaTest>0&&!a.material.transparent)
    for(const batch of [a,b,c]) {
      for(const attr of Object.values(batch.geometry.attributes)) assert.ok(attr.array.every(Number.isFinite))
      assert.equal(batch.material.map,parent.children[0].material.map)
    }
    if(a.castShadow) {
      assert.ok(a.geometry.index.count>b.geometry.index.count)
      assert.ok(b.geometry.index.count>c.geometry.index.count)
      assert.ok(!b.castShadow)
    }
  }
  for(const mesh of parent.children) mesh.dispose()
})

test('Balkon, Böschung und Beet behalten getrennte Höhenbezüge',()=>{
  const b=new NeighbourhoodBatch(),parent=new Group()
  const [x,z]=bruecken.at(167,-5.1)
  assert.ok(siteOffset(x,z)>0)
  b.datum=terrain(x,z)+2
  b.plant(x,3,z,.32,.42,.39,0x587438)
  b.box(x,2,z,1,1,1,0xffffff)
  const yard=b.positions.length
  b.plant(x,.4,z,.4,.4,.4,0x476c34)
  b.groundFrom(yard)
  plantBatches(parent,b.plants,0)
  const matrix=new Matrix4()
  const batch=parent.children[0]
  batch.getMatrixAt(0,matrix)
  assert.ok(Math.abs(matrix.elements[13]-b.datum-3)<1e-5)
  batch.getMatrixAt(1,matrix)
  assert.ok(Math.abs(matrix.elements[13]-terrain(x,z)-siteOffset(x,z)-.4)<1e-5)
  for(const lod of [0,1,2]) {
    const bed=new Group()
    flowerRing(bed,lod,kreisel.flowers)
    placeDetails(bed)
    const flowers=bed.children[0]
    for(let i=0;i<flowers.count;i++) {
      flowers.getMatrixAt(i,matrix)
      const [u,y,v]=matrix.elements.slice(12,15)
      assert.ok(Math.abs(y-matrix.elements[5]-terrain(u,v)-.42)<1e-5)
    }
    flowers.dispose()
  }
  batch.dispose()
})
