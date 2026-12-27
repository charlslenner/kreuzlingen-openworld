import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene,Mesh,PlaneGeometry,MeshBasicMaterial,Texture } from 'three'
import { buildings,centre,rotation,schuetzen34,spawn } from '../src/area.js'
import { Batch } from '../src/geometry.js'
import { createIndex } from '../src/spatial.js'
import { ChunkManager } from '../src/chunks.js'
import { neighbourhood } from '../src/neighbourhood.js'
import { CollisionWorld,contains } from '../src/collision.js'
import { CAR } from '../src/config.js'
import { unusColliders } from '../src/unusCollision.js'
import { unusWorld } from '../src/unusSite.js'

const {site,p,h}=schuetzen34
function position(u,v) {
  const [x,z]=site.point(u,v)
  return {x,z}
}
function setup() {
  const scene=new Scene(),world=new CollisionWorld()
  const makeGround=()=>new Mesh(new PlaneGeometry(),new MeshBasicMaterial({map:new Texture({width:1,height:1})}))
  const chunks=new ChunkManager(scene,world,{makeGround})
  return {scene,world,chunks}
}

test('Schützenstrasse 34 matches the LV95 address and retains one complete T footprint',()=>{
  const east=2729773.373-2729738.269,south=1279243.952-1279156.108
  const c=Math.cos(rotation),s=Math.sin(rotation)
  const x=centre[0]+east*c-south*s,z=centre[1]+east*s+south*c
  assert.deepEqual(buildings.filter(b=>contains(b.p,x,z)),[schuetzen34])
  assert.equal(schuetzen34.egid,'191660695')
  assert.equal(h,8.93)
  assert.equal(p.length,15)
  for(const [i,u,v] of [[0,0,0],[5,15.09,37.06],[9,33.16,34.16],[14,44.62,0]]) {
    const [a,b]=site.point(u,v)
    assert.ok(Math.hypot(p[i][0]-a,p[i][1]-b)<.015)
    const [x,z]=unusWorld(u,-v)
    assert.ok(Math.hypot(x-a,z-b)<1e-7)
  }
  const cells=[...createIndex().cells.values()]
  const owners=cells.filter(cell=>cell.buildings.includes(schuetzen34))
  assert.equal(owners.length,1)
  assert.ok(cells.filter(cell=>cell.sites.includes(site)).length>1)
  const [l,t,r,b]=owners[0].bounds
  for(const [x,z] of site.extent) assert.ok(l<=x && x<=r && t<=z && z<=b)
})

test('Courtyard, stairs and street collisions are ready before drawing the house',()=>{
  const {world,chunks}=setup()
  chunks.plan(position(40,16))
  const walls=unusColliders(world)
  const clear=(u,v,car=false)=>{
    const [x,z]=site.point(u,v)
    return world.clearBox(x,z,0,car?CAR.halfWidth:.23,car?CAR.halfLength:.23,car?CAR.height:1.78)
  }
  for(const pt of [[1,1],[19,31],[40,-1],[8,10.5],[28.22,35.99],[25.02,38.6],
    [10,42],[38.23,20],[22,-5.85],[47.18,5]]) assert.ok(!clear(...pt),String(pt))
  for(const pt of [[42,16],[46,16],[15,42],[-6,15],[36.5,24]]) assert.ok(clear(...pt),String(pt))
  for(const pt of [[40,-10],[51,15],[22,47]]) assert.ok(clear(...pt,true),String(pt))
  assert.ok(!clear(10,42,true))
  const under=position(-6,15)
  assert.ok(world.nearby(under).some(o=>o.base>2 && contains(o.p,under.x,under.z)))
  walls.dispose()
  chunks.dispose()
  assert.equal(world.cells.size,0)
})

test('Detail levels keep finite geometry and simplify railings and fittings',()=>{
  const counts=[]
  for(let level=0;level<=2;level++) {
    const b=new Batch()
    for(const _ of site.draw(b,level)) { /* complete the time-sliced build */ }
    assert.equal(b.normals.length,b.positions.length)
    assert.equal(b.colors.length,b.positions.length)
    assert.ok(b.positions.every(Number.isFinite))
    counts.push(b.positions.length/9)
  }
  assert.ok(counts[0]<40000 && counts[1]<counts[0]/3 && counts[2]<1000)
})

test('Generic wall and window finishes leave the custom site untouched in a shared batch',()=>{
  const regular={p:[[100,100],[112,100],[112,112],[100,112]],h:6}
  const cell={buildings:[schuetzen34,regular],signs:[],paint:[],trees:[],lamps:[]}
  const scene=new Scene()
  for(let lod=0;lod<=2;lod++) {
    const original=new Batch()
    for(const _ of site.draw(original,lod)) { /* finish the custom site */ }
    const work=neighbourhood(cell,lod)
    let result=work.next()
    while(!result.done) result=work.next()
    const mesh=result.value.flush(scene)
    const {position,color,surface}=mesh.geometry.attributes
    const end=original.positions.length
    assert.deepEqual(position.array.slice(0,end),Float32Array.from(original.positions))
    assert.deepEqual(color.array.slice(0,end),Float32Array.from(original.colors))
    assert.ok(surface.array.subarray(0,end).every(value=>value===0))
    const kinds=new Set()
    for(let i=end+2;i<surface.array.length;i+=3) kinds.add(surface.array[i])
    assert.ok(kinds.has(1))
    assert.equal(kinds.has(2),lod<2)
    mesh.geometry.dispose()
    mesh.removeFromParent()
  }
})

test('Facade LOD follows the house and repeated reloads reproduce the same batch',()=>{
  const {scene,world,chunks}=setup()
  const entry=()=>[...chunks.active.values()].find(e=>e.cell.buildings.includes(schuetzen34))
  const visit=pos=>{chunks.plan(pos);chunks.pump(Infinity)}
  visit(spawn)
  assert.equal(entry().siteLevel,1)
  visit(position(42,16))
  assert.equal(entry().siteLevel,0)
  const initial=entry().mesh.geometry.attributes
  // Preload hysteresis retains different remote cells depending on approach.
  // Compare the actual local colliders at both wings, the stair and the yard.
  const contacts=()=>[[10,2],[24,34],[37,18],[10,42]].map(q=>
    world.nearby(position(...q)).map(o=>JSON.stringify([o.p,o.top,o.base])).sort())
  const colliders=contacts()
  for(let i=0;i<2;i++) {
    visit({x:810,z:0})
    assert.equal(entry(),undefined)
    assert.equal(world.nearby(position(25,36)).length,0)
    visit(position(42,16))
    assert.deepEqual(contacts(),colliders)
    for(const field of ['position','normal','color'])
      assert.deepEqual(entry().mesh.geometry.attributes[field].array,initial[field].array)
  }
  chunks.dispose()
  assert.equal(scene.children.length,0)
  assert.equal(world.cells.size,0)
})

