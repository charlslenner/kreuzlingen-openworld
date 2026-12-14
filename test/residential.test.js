import test from 'node:test'
import assert from 'node:assert/strict'
import { Mesh, MeshBasicMaterial, PlaneGeometry, Raycaster, Scene, Texture, Vector3 } from 'three'
import clipping from 'polygon-clipping'
import { buildings, centre, roads, rotation } from '../src/area.js'
import { ChunkManager } from '../src/chunks.js'
import { CollisionWorld, contains } from '../src/collision.js'
import { WORLD } from '../src/config.js'
import { Batch } from '../src/geometry.js'
import { groundTile, releaseGround } from '../src/groundTiles.js'
import { widths } from '../src/markings.js'
import { createIndex } from '../src/spatial.js'
import residential from '../src/residentialSurvey.json' with {type:'json'}

const sites = [
  {id:'664887', house:[300,576], solid:[289,577], road:[284,578], walk:[288,582]},
  {id:'190066213', house:[45,-426], solid:[39.3,-435], road:[40,-447], walk:[53,-435]},
  {id:'191351280', house:[16,-119], solid:[34,-123.6], road:[44,-114], walk:[41,-120]}
]
const byId = id => buildings.find(b => b.egid === id)
const project = ([x,z]) => [
  centre[0]+x*Math.cos(rotation)-z*Math.sin(rotation),
  centre[1]+x*Math.sin(rotation)+z*Math.cos(rotation)
]
const position = ([x,z]) => ({x,z})
const ground = () => new Mesh(new PlaneGeometry(), new MeshBasicMaterial({map:new Texture({width:1,height:1})}))

test('Residential buildings have one owner and never cover a second footprint', () => {
  const {cells} = createIndex()
  for (const {id, house} of sites) {
    const b = byId(id)
    assert.deepEqual(buildings.filter(o => contains(o.p,...project(house))),[b])
    const owners = [...cells.values()].filter(c => c.buildings.includes(b))
    assert.equal(owners.length,1)
    const [l,t,r,d] = owners[0].bounds
    assert.ok(b.site.extent.every(([x,z]) => x>=l && x<=r && z>=t && z<=d))
    for (const other of buildings) {
      if (other===b || !other.p.some(([x,z]) => Math.hypot(x-b.p[0][0],z-b.p[0][1])<55)) continue
      assert.deepEqual(clipping.intersection([b.p],[other.p]),[],id)
    }
    const triangles = [0,1,2].map(lod => {
      const batch = new Batch()
      for (const _ of b.site.draw(batch,lod)) { /* collect the shared batch */ }
      assert.ok(batch.positions.every(Number.isFinite),id)
      return batch.positions.length/9
    })
    assert.ok(triangles[0]>triangles[1] && triangles[1]>triangles[2] && triangles[0]<12000,id)
  }
  for (const {p, h} of residential.retained) assert.ok(buildings.some(b =>
    b.h===h && b.p.length===p.length && p.map(project).every(([x,z],i)=>
      Math.hypot(x-b.p[i][0],z-b.p[i][1])<1e-7)))
})

test('Residential fittings clear road and pavement and reload with their colliders', () => {
  const world = new CollisionWorld(), scene = new Scene()
  const chunks = new ChunkManager(scene,world,{makeGround:ground})
  try {
    for (const {id, house, solid, road, walk} of sites) {
      const b = byId(id)
      const pos = position(project(house))
      const clear = (p, halfWidth=.23) => world.clearBox(...project(p),0,halfWidth,.23,1.78)
      chunks.plan(pos)
      assert.ok(!clear(house) && !clear(solid),id)
      assert.ok(clear(walk) && clear(road,.91),id)
      const footprints = []
      b.site.obstacles({add(p) {footprints.push(p)}},[])
      for (const p of footprints) {
        for (const {p:[a,c], kind} of roads) {
          if (!widths[kind] || Math.min(...[a,c].map(([x,z])=>Math.hypot(x-p[0][0],z-p[0][1])))>165) continue
          const dx=c[0]-a[0], dz=c[1]-a[1]
          const f=(widths[kind]/2+(widths[kind]>=4 ? 1.55 : 0))/Math.hypot(dx,dz)
          const x=dz*f, z=-dx*f
          if (!Number.isFinite(x+z)) continue
          const road=[[a[0]+x,a[1]+z],[c[0]+x,c[1]+z],[c[0]-x,c[1]-z],[a[0]-x,a[1]-z]]
          assert.deepEqual(clipping.intersection([p],[road]),[],id)
        }
      }
      chunks.pump(Infinity)
      const {cell,mesh} = [...chunks.active.values()].find(entry => entry.cell.buildings.includes(b))
      const vertices = mesh.geometry.attributes.position.array
      let disposed = false
      mesh.geometry.addEventListener('dispose',()=>{disposed=true})
      chunks.plan({x:690,z:680})
      assert.ok(disposed && !chunks.active.has(cell.key))
      assert.ok(!world.nearby(pos).some(o=>contains(o.p,pos.x,pos.z)),id)
      chunks.plan(pos)
      assert.ok(!clear(house) && !clear(solid),id)
      chunks.pump(Infinity)
      assert.deepEqual(chunks.active.get(cell.key).mesh.geometry.attributes.position.array,vertices)
    }
  } finally {
    chunks.dispose()
  }
  assert.equal(scene.children.length,0)
  assert.equal(world.cells.size,0)
})

test('The garage ramp opens through one ground tile and has a visible sloping floor', () => {
  const b = byId('191351280')
  const {groundCut} = b.site
  const x = Math.floor(groundCut[0][0]/WORLD.chunk), z = Math.floor(groundCut[0][1]/WORLD.chunk)
  const cell = createIndex().cell(x,z)
  assert.ok(groundCut.every(([x,z])=>x>cell.left && x<cell.left+WORLD.chunk &&
    z>cell.top && z<cell.top+WORLD.chunk))
  const context = new Proxy({}, {get(target,key) {
    if (key==='createImageData') return (w,h)=>({data:new Uint8ClampedArray(w*h*4)})
    if (key==='createRadialGradient') return ()=>({addColorStop(){}})
    if (key==='createPattern') return ()=>({setTransform(){}})
    return target[key]??(()=>{})
  }})
  globalThis.document={createElement:()=>({getContext:()=>context})}
  globalThis.DOMMatrix=class {scale() {return this}}
  let tile
  try { tile=groundTile(cell) }
  finally {
    delete globalThis.document
    delete globalThis.DOMMatrix
  }
  tile.updateMatrixWorld()
  const p = groundCut.reduce(([x,z],[a,b])=>[x+a/4,z+b/4],[0,0])
  const down = new Vector3(0,-1,0)
  const ray = new Raycaster(new Vector3(p[0],2,p[1]),down)
  assert.equal(ray.intersectObject(tile).length,0)
  const batch = new Batch()
  for (const _ of b.site.draw(batch,0)) { /* load the ramp with its facade */ }
  const mesh = batch.flush(new Scene())
  const [hit] = ray.intersectObject(mesh)
  assert.ok(hit && hit.point.y < -.85 && hit.point.y > -1.28)
  const away = new Raycaster(new Vector3(p[0]+6,2,p[1]),down)
  assert.ok(away.intersectObject(tile).length)
  releaseGround(tile)
  mesh.geometry.dispose()
})
