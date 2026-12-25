import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Group, LinearMipmapLinearFilter, Matrix4, ShaderLib, Texture } from 'three'
import { country, kreisel, bruecken, backdrop } from '../src/area.js'
import { terrain } from '../src/terrain.js'
import { siteOffset } from '../src/siteGround.js'
import { NeighbourhoodBatch } from '../src/buildingSurfaces.js'
import { advanceWind, configureFoliage, plantInstances, plantMaterial, sightDistance } from '../src/foliage.js'
import { plantBatches, treeRecords } from '../src/vegetation.js'
import { flowerRing } from '../src/kreiselDetails.js'
import { placeDetails } from '../src/conform.js'
import { createIndex } from '../src/spatial.js'

test('Alle Kartenbäume stehen über alle Stufen am gleichen Geländepunkt',()=>{
  const index=createIndex()
  let count=0,remote=0
  for(const cell of index.cells.values()) {
    const records=treeRecords(cell)
    for(const [i,{matrix,variant}] of records.entries()) {
      const [x,z]=cell.trees[i]
      assert.equal(country.inside(x,z),!cell.trees[i].scenery)
      if(cell.trees[i].scenery) remote++
      assert.ok(variant>=0&&variant<3)
      assert.deepEqual(matrix.elements.slice(12,15),[x,terrain(x,z)+siteOffset(x,z),z])
      assert.ok(matrix.determinant()>0)
      count++
    }
  }
  assert.ok(count-remote>8000)
  assert.equal(remote,backdrop.trees.length)
  assert.equal(remote,124)
})

test('Blattmasken nutzen die verfügbare Mehrfachabtastung und schreiben immer Tiefe',()=>{
  for(const samples of [4,1,0]) {
    configureFoliage({getContext:()=>({getParameter:()=>samples})})
    const map=new Texture()
    const leaf=plantMaterial({map,alphaTest:.43})
    assert.equal(leaf.alphaToCoverage,samples>1)
    assert.equal(leaf.alphaTest,.43)
    assert.ok(leaf.depthTest&&leaf.depthWrite&&!leaf.transparent)
    assert.ok(map.generateMipmaps&&map.anisotropy>=2)
    assert.equal(map.minFilter,LinearMipmapLinearFilter)
    const shader={...ShaderLib.lambert,uniforms:{}}
    leaf.onBeforeCompile(shader)
    assert.equal(shader.uniforms.sightDistance,sightDistance)
    assert.match(shader.fragmentShader,/depthToLeaf < sightDistance/)
    assert.match(shader.fragmentShader,samples>1 ? /diffuseColor.a \*= visibility/ : /visibility <= fract/)
    const trunk=plantMaterial({map})
    const solid={...ShaderLib.lambert,uniforms:{}}
    trunk.onBeforeCompile(solid)
    assert.equal(solid.uniforms.sightDistance,undefined)
    assert.equal(solid.uniforms.windPhase,undefined)
    assert.equal(solid.vertexShader,ShaderLib.lambert.vertexShader)
    trunk.dispose()
    leaf.dispose()
    map.dispose()
  }
})

test('Wind folgt der Spielzeit und bleibt über Baumarten und Detailwechsel synchron',()=>{
  const parent=new Group()
  function compile(kind,lod) {
    const mesh=plantInstances(parent,kind,kind,lod,1,()=>0x678044)
    const shader={...ShaderLib.lambert,uniforms:{}}
    mesh.material.onBeforeCompile(shader)
    const {vertexShader:source}=shader
    const transform=source.indexOf('mvPosition = instanceMatrix')
    const wind=source.indexOf('mvPosition.xz +=')
    assert.ok(transform>=0 && transform<wind && wind<source.indexOf('mvPosition = modelViewMatrix'))
    return shader.uniforms.windPhase
  }
  const phase=compile('crown',0)
  const initial=phase.value.clone()
  const versions=parent.children[0].instanceMatrix.version
  for(let i=0;i<30;i++) advanceWind(1/30)
  const elapsed=phase.value.clone()
  assert.ok(elapsed.distanceTo(initial)>.1)
  assert.equal(compile('pine',1),phase)
  assert.equal(compile('shrub',2),phase)
  advanceWind(0)
  assert.deepEqual(phase.value,elapsed)
  for(const hz of [60,120]) {
    phase.value.copy(initial)
    for(let i=0;i<hz;i++) advanceWind(1/hz)
    assert.ok(phase.value.distanceTo(elapsed)<1e-10)
  }
  assert.equal(parent.children[0].instanceMatrix.version,versions)
  phase.value.copy(initial)
  for(const mesh of parent.children) mesh.dispose()
})

test('Laub und Nadeln behalten an Abschnittsgrenzen Geometrie, Licht und Blattmaske',()=>{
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
    for(const batch of [b,c]) {
      assert.equal(batch.geometry,a.geometry)
      assert.equal(batch.material,a.material)
      assert.equal(batch.castShadow,a.castShadow)
      assert.equal(batch.receiveShadow,a.receiveShadow)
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
