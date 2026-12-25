import test from 'node:test'
import assert from 'node:assert/strict'
import { Mesh, PlaneGeometry, MeshLambertMaterial, Scene, Texture, Vector3 } from 'three'
import { ChunkManager, detailLevel } from '../src/chunks.js'
import { CollisionWorld, contains } from '../src/collision.js'
import { createIndex, distance } from '../src/spatial.js'
import { WORLD, coverage } from '../src/config.js'
import { country, centre, dataCoverage, backdrop, buildings, shop, spawn, roads, trees } from '../src/area.js'
import { BODY } from '../src/player.js'

function setup() {
  const scene=new Scene(), world=new CollisionWorld()
  // Exercise real generated meshes and Three.js disposal without WebGL.
  function makeGround() {
    const map=new Texture({width:480,height:480})
    return new Mesh(new PlaneGeometry(),new MeshLambertMaterial({map}))
  }
  const chunks=new ChunkManager(scene,world,{makeGround})
  return {scene,world,chunks}
}

test('Swiss part of the kilometre radius has background coverage and no repeated rings, lines or trees',()=>{
  assert.equal(WORLD.radius,1000)
  assert.ok(dataCoverage>=coverage)
  for(const features of [buildings,roads,trees]) {
    const keys=features.map(obj=>obj.p ? obj.p.map(String).sort().join('/') : String(obj))
    assert.equal(new Set(keys).size,features.length)
    for(const sign of [-1,1]) for(const axis of [0,1]) {
      const p=centre.slice()
      p[axis]+=sign*WORLD.radius
      if(!country.inside(...p)) continue
      assert.ok(features.some(obj=>((obj.p?.[0]||obj)[axis]-centre[axis])*sign>WORLD.radius))
    }
  }
  assert.deepEqual(spawn,{x:3.2,z:22.8,yaw:Math.atan2(3.2,22.8)})
  assert.ok(Math.abs(shop.p[0][0]+9.35827)<.001)
})

test('Overlapping footprints have one owner, and both tiles draw the same road across the seam',()=>{
  const {cells,cell}=createIndex()
  const owners=[...cells.values()].flatMap(c=>c.buildings)
  assert.equal(new Set(owners).size,buildings.length+backdrop.buildings.length)
  assert.equal(owners.length,buildings.length+backdrop.buildings.length)
  assert.equal(owners.filter(h=>!h.scenery).length,buildings.length)
  let crossings=0
  for(const road of roads) {
    const [[x,z],[u,v]]=road.p
    if(Math.floor(x/WORLD.chunk)===Math.floor(u/WORLD.chunk)) continue
    const i=Math.floor(Math.min(x,u)/WORLD.chunk)
    const t=((i+1)*WORLD.chunk-x)/(u-x)
    const j=Math.floor((z+t*(v-z))/WORLD.chunk)
    for(const tile of [cell(i,j),cell(i+1,j)]) assert.ok(tile.roads.includes(road))
    crossings++
  }
  assert.ok(crossings>100)
})

test('Detail thresholds use hysteresis at both transitions',()=>{
  for(const [i,d] of [WORLD.near,WORLD.medium].entries()) {
    assert.equal(detailLevel(d-1,i+1),i)
    assert.equal(detailLevel(d+1,i),i)
    assert.equal(detailLevel(d+WORLD.hysteresis+1,i),i+1)
  }
})

test('Collision is ready before the first mesh and survives LOD changes',()=>{
  const {chunks,world}=setup()
  const point=trees.find(([x,z])=>Math.hypot(x,z)>700 && Math.hypot(x,z)<800 &&
    !buildings.some(({p})=>contains(p,x,z)))
  const [x,z]=point, pos=new Vector3(x+.28,0,z)
  chunks.plan(pos)
  assert.equal(chunks.pending,true)
  const trunk=world.nearby(pos).find(o=>contains(o.p,x,z))
  assert.ok(trunk)
  world.resolve(pos,0,new Vector3())
  assert.ok(pos.x>=x+.22+BODY-.001)
  chunks.pump(Infinity)
  assert.ok(world.nearby(pos).includes(trunk))
  chunks.plan({x:x+125,z})
  chunks.pump(Infinity)
  assert.ok(world.nearby(pos).includes(trunk))
  chunks.plan(spawn)
  assert.ok(!world.nearby(pos).includes(trunk))
  chunks.dispose()
  assert.equal(world.cells.size,0)
})

test('Round trips dispose graphics, keep permanent colliders and reproduce the same mesh',()=>{
  const {scene,chunks,world}=setup()
  world.box(0,0,1,1,2)
  const permanent=world.nearby({x:0,z:0})[0]
  chunks.warmStart(spawn)
  chunks.pump(Infinity)
  const first=[...chunks.active.values()].find(c=>c.level===0 && c.mesh && c.cell.buildings.length)
  const vertices=first.mesh.geometry.attributes.position.array.slice()
  const colours=first.mesh.geometry.attributes.color.array.slice()
  const resources=[first.mesh.geometry,first.ground.geometry,first.ground.material,first.ground.material.map]
  let disposed=0
  for(const obj of resources) obj.addEventListener('dispose',()=>disposed++)
  const initial=scene.children.length, count=world.cells.size
  for(let i=0;i<3;i++) {
    chunks.plan({x:800,z:120})
    chunks.pump(Infinity)
    assert.equal(chunks.active.has(first.cell.key),false)
    assert.equal(disposed,4)
    assert.equal(first.ground.material.map.image.width,0)
    assert.ok(chunks.active.size<100)
    chunks.plan(spawn)
    chunks.pump(Infinity)
    assert.equal(world.cells.size,count)
    assert.equal(scene.children.length,initial)
    const attr=chunks.active.get(first.cell.key).mesh.geometry.attributes
    assert.deepEqual(attr.position.array,vertices)
    assert.deepEqual(attr.color.array,colours)
  }
  chunks.dispose()
  assert.equal(scene.children.length,0)
  assert.deepEqual(world.nearby({x:0,z:0}),[permanent])
})

test('Moving and turning at a chunk edge never drops the current tile or leaves a stale job',()=>{
  const {chunks,world}=setup()
  for(let i=-64;i<=64;i++) {
    const pos={x:i*6,z:40}
    chunks.plan(pos,{x:6,z:0})
    chunks.pump(0)
    const active=[...chunks.active.values()]
    assert.ok(active.some(e=>distance(e.cell.bounds,pos.x,pos.z)===0))
    assert.ok(chunks.queue.every(e=>chunks.active.get(e.cell.key)===e))
    assert.ok(active.every(e=>!e.visible || distance(e.cell.bounds,pos.x,pos.z)<=WORLD.view))
  }
  chunks.dispose()
  assert.equal(world.cells.size,0)
  assert.equal(chunks.pending,false)
})
