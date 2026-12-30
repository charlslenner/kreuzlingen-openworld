import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Group, Matrix4, Raycaster, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createDreispitzModel } from '../src/dreispitzModel.js'
import { dreispitzSeat, foyerDoors, galleryFlight, landing, mainFlight, stageFlight,
  dreispitzLocalFloor } from '../src/dreispitzLevels.js'
import { createDreispitzAccess } from '../src/dreispitzAccess.js'

const asset=new URL('../src/models/dreispitz.glb',import.meta.url)
async function decode(url) {
  assert.equal(url,asset.href)
  const file=await readFile(new URL(url))
  assert.ok(file.length<400000)
  return this.parseAsync(Uint8Array.from(file).buffer,'')
}

async function setup(t) {
  t.mock.method(GLTFLoader.prototype,'loadAsync',decode)
  const root=new Group(),model=createDreispitzModel(root)
  t.after(()=>model.dispose())
  model.update(37,0,-23)
  await model.ready
  root.updateMatrixWorld(true)
  return {root,model}
}

test('Dreispitz · ein Stuhlnetz an allen 460 Positionen und Freigabe nach Detailwechsel',async t=>{
  const {root,model}=await setup(t)
  const pieces=[...root.children[0].children]
  const get=name=>root.getObjectByName(name)
  const chairs=get('Konzertbestuhlung'),matrix=new Matrix4()
  assert.ok(chairs.isInstancedMesh && chairs.count===460 && chairs.visible)
  assert.ok(chairs.geometry.index.count<=3*60)
  assert.equal(get('Stuhl'),undefined)
  for(let i=0;i<460;i++) {
    chairs.getMatrixAt(i,matrix)
    const [x,z]=dreispitzSeat(Math.floor(i/20),i%20)
    const pos=new Vector3().setFromMatrixPosition(matrix)
    assert.ok(Math.hypot(pos.x-x,pos.z-z)<.00001)
  }
  const glazing=get('Glas').material
  assert.ok(glazing.transparent && !glazing.depthWrite)
  assert.ok(get('Licht').material.isMeshBasicMaterial)
  assert.ok(get('Aussen').castShadow)
  assert.ok(!get('Glas').castShadow)
  const triangles=()=>pieces.reduce((n,p)=>n+(p.visible?p.geometry.index.count/3*(p.count??1):0),0)
  assert.ok(triangles()<90000)
  model.update(-105,0,4)
  assert.ok(!get('Glas').material.transparent && !chairs.visible && !get('Saal').visible)
  assert.ok(triangles()<17000)
  model.update(39.7,3.39,-10)
  assert.ok(get('Saal').visible && chairs.visible && get('Fluegel').visible)
  assert.equal(get('Glas').material,glazing)
  let released=0,instances=0
  for(const mesh of pieces) mesh.geometry.addEventListener('dispose',()=>released++)
  chairs.addEventListener('dispose',()=>instances++)
  model.dispose()
  model.dispose()
  assert.equal(released,pieces.length)
  assert.equal(instances,1)
  assert.equal(root.children.length,0)
  const late=createDreispitzModel(root)
  late.dispose()
  await late.ready
  assert.equal(root.children.length,0)
})

test('Dreispitz · zwei echte Glasöffnungen, Saaltüren und Mittelgang ohne Restflächen',async t=>{
  const {root}=await setup(t)
  const probe=(x,y,t,distance)=>{
    const ray=new Raycaster(new Vector3(x,y,-t),new Vector3(1,0,0),0,distance)
    return ray.intersectObject(root,true)[0]?.object.name
  }
  for(const [start,end] of foyerDoors) {
    for(const height of [.04,.18,1.15,1.81,2.08]) {
      for(const t of [start+.22,(start+end)/2,end-.22])
        assert.equal(probe(22.25,height,t,1.5),undefined,[t,height])
      assert.equal(probe(22.25,height,start-.5,1.5),'Glas')
    }
  }
  for(const t of [12,13,14,32,33,34]) for(const y of [.17,1.25,1.9])
    assert.equal(probe(26,y,t,6.52),undefined,[t,y])
  for(const x of [39.19,39.7,40.21]) for(const y of [.37,.68,1.7]) {
    const ray=new Raycaster(new Vector3(x,y,-11),new Vector3(0,0,-1),0,29.1)
    assert.equal(ray.intersectObject(root,true)[0]?.object.name,undefined)
  }
})

test('Dreispitz · Freitreppe und beide Wangen lassen Platz vor dem Trottoir',async t=>{
  const {root}=await setup(t)
  const top=(x,z)=>new Raycaster(new Vector3(x,1,z),new Vector3(0,-1,0),0,5)
    .intersectObject(root,true)[0]?.point.y
  assert.equal(mainFlight.start,-3.36)
  for(const x of [4.4,21.32]) {
    assert.ok(top(x,3.34)>.57)
    assert.equal(top(x,3.4),undefined)
  }
  for(const x of [2,22]) {
    assert.ok(top(x,2.4)>.51)
    assert.equal(top(x,2.45),undefined)
  }
  assert.equal(top(13,3.4),undefined)
  assert.ok(Math.abs(top(13,3.25)+1.54*11/12)<.002)
})

test('Dreispitz · sichtbare Stufen und Galerie stimmen mit dem Standfuss überein',async t=>{
  const {root}=await setup(t)
  const steps=createDreispitzAccess()
  root.add(steps)
  root.updateMatrixWorld(true)
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,1.91)
  function check(x,t,y) {
    const floor=dreispitzLocalFloor(x,-t,y)
    ray.ray.origin.set(x,floor+1.86,-t)
    const hit=ray.intersectObject(root,true)[0]
    assert.ok(hit && Math.abs(hit.point.y-floor)<.005,[x,t,floor,hit?.object.name,hit?.point.y])
  }
  for(const flight of [mainFlight,stageFlight,galleryFlight]) {
    for(let i=0;i<flight.count;i++)
      check((flight.left+flight.right)/2,flight.start+(i+.5)*flight.depth,0)
  }
  for(const t of [landing+.48,44,39,31.8,22.67,10.23,6.7]) check(25.26,t,3.39)
  for(const t of [14.56,23.21,34.31]) check(30.65,t,3.39)
  for(const x of [29.02,32.6,39.2,44.36]) check(x,7.7,3.39)
  for(const x of [35.98,43.82]) check(x,44.7,.84)
  steps.traverse(p=>{p.geometry?.dispose();p.material?.dispose()})
})
