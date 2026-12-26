import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Raycaster, Scene, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { WORLD } from '../src/config.js'
import { bahnhof,spawn } from '../src/area.js'
import { across } from '../src/bahnhofRails.js'
import { CollisionWorld } from '../src/collision.js'
import { thurbo } from '../src/thurboSite.js'
import { ThurboStop } from '../src/thurbo.js'

const file=await readFile(new URL('../src/models/thurbo.glb',import.meta.url))
const load=()=>new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(Uint8Array.from(file).buffer,'')
const {point,doors,length}=thurbo

test('Alle acht Achsen stehen auf Gleis 3, die Türen öffnen zum Inselperron',async()=>{
  for(const x of [0,4.805,19.7,34.595,49.642,length]) {
    for(const dx of x===0||x===length?[0]:[-1.05,1.05]) {
      const [s,v]=bahnhof.local(point(x+dx))
      assert.ok(Math.abs(across(s)[2].at(s)-v)<.001)
      assert.ok(Math.abs(bahnhof.local(point(x+dx,thurbo.edge(x+dx)))[1]-42.5)<.001)
    }
  }
  const {scene}=await load()
  const near=scene.children.filter(m=>!['mittel','fern'].includes(m.name))
  const ray=new Raycaster()
  for(const x of doors) for(const dx of [-.58,0,.58]) for(const y of [.72,1.63,2.42]) {
    ray.set(new Vector3(x+dx,y,2.5),new Vector3(0,0,-1))
    const hit=ray.intersectObjects(near)[0]
    assert.ok(hit && hit.point.z<0,'Einstieg versperrt bei '+[x+dx,y])
    ray.set(new Vector3(x+dx,y,-2.5),new Vector3(0,0,1))
    const opposite=ray.intersectObjects(near)[0]
    assert.ok(opposite && opposite.point.z< -1.36,'Türe auf Gleisseite offen')
  }
})

test('Ein GTW über Abschnittsgrenzen, gebündelte Detailstufen und Freigabe bei Ortswechsel',async()=>{
  const scene=new Scene(),world=new CollisionWorld()
  let requests=0
  const stop=new ThurboStop(scene,world,()=>{requests++;return load()})
  stop.plan(spawn.x,spawn.z)
  assert.equal(requests,0)
  for(let cycle=1;cycle<=2;cycle++) {
    stop.plan(...point(0,150))
    assert.ok(world.cells.size>0)
    await stop.ready
    assert.equal(scene.children.length,1)
    const root=scene.children[0],shadow=stop.shadow
    const cabins=root.children.filter(m=>m.name.startsWith('innen'))
    assert.equal(cabins.length,3)
    const fabric=cabins[0].material.map
    assert.ok(fabric && cabins.every(m=>m.material.map===fabric && m.geometry.attributes.uv))
    let released=0
    fabric.addEventListener('dispose',()=>released++)
    const disposed=new Set()
    for(const m of root.children) m.geometry.addEventListener('dispose',()=>disposed.add(m))
    for(const [x,z,count,max] of [[0,150,1,1200],[8,76,1,3500],[0,2,6,65000],
      [length,2,6,65000],[30,WORLD.trainNear+3,6,65000],[28,122,1,1200]]) {
      stop.plan(...point(x,z))
      assert.equal(scene.children[0],root)
      assert.equal(stop.shadow,shadow)
      const shown=root.children.filter(m=>m.visible&&m.layers.isEnabled(0))
      assert.equal(shown.length,count)
      assert.ok(shown.reduce((n,m)=>n+(m.geometry.index?.count??m.geometry.attributes.position.count)/3,0)<max)
    }
    assert.equal(requests,cycle)
    stop.plan(spawn.x,spawn.z)
    assert.equal(disposed.size,root.children.length)
    assert.equal(released,1)
    assert.equal(scene.children.length,0)
    assert.equal(world.cells.size,0)
  }
})

test('Eine verspätete Dekodierung ersetzt den neu geladenen Zug nicht',async()=>{
  const scene=new Scene(),world=new CollisionWorld()
  const late=Promise.withResolvers()
  let first=true
  const stop=new ThurboStop(scene,world,()=>first?late.promise:load())
  stop.plan(...point(8,2))
  const pending=stop.ready
  stop.dispose()
  first=false
  stop.plan(...point(46,3))
  await stop.ready
  const current=scene.children[0]
  late.resolve(await load())
  await pending
  assert.equal(scene.children.length,1)
  assert.equal(scene.children[0],current)
  stop.dispose()
  assert.equal(world.cells.size,0)
})
