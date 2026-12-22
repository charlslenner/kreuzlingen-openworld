import test from 'node:test'
import assert from 'node:assert/strict'
import { Color, Mesh, MeshBasicMaterial, PlaneGeometry, Raycaster, Scene, Texture, Vector3 } from 'three'
import { buildings, centre, rotation, spawn } from '../src/area.js'
import landmarkSurvey from '../src/landmarkSurvey.json' with { type: 'json' }
import base from '../src/area.json' with { type: 'json' }
import { ChunkManager } from '../src/chunks.js'
import { CollisionWorld, contains } from '../src/collision.js'
import { Batch } from '../src/geometry.js'
import { station } from '../src/station.js'
import { CAR } from '../src/config.js'

const targets=[
  ['665399',[-39,5],[3,41.5]],
  ['665390',[-179,319],[328.5,37]],
  ['664875',[143,428],[285,-297]],
  ['665395',[-1,5],[-23.5,16]]
]
function project([x,z]) {
  const c=Math.cos(rotation),s=Math.sin(rotation)
  return [centre[0]+x*c-z*s,centre[1]+x*s+z*c]
}
const asPosition=([x,z])=>({x,z})
const makeMesh=()=>new Mesh(new PlaneGeometry(),new MeshBasicMaterial({map:new Texture({width:1,height:1})}))

test('Thai Express entrance, display glazing and sign face the Konstanzerstrasse bus lane',()=>{
  const site=buildings.find(b=>b.egid==='665390').site
  const sign=site.labels.find(s=>s.kind==='thai')
  const roadPoint=new Vector3(341.5,1.8,62.3)
  const normal=new Vector3(Math.sin(sign.labels[0].yaw),0,Math.cos(sign.labels[0].yaw))
  assert.ok(normal.dot(roadPoint.clone().sub(new Vector3(sign.x,1.8,sign.z)).normalize())>.95)
  const batch=new Batch()
  for(const _ of site.draw(batch,0)) { /* inspect the rendered street elevation */ }
  const mesh=batch.flush(new Scene())
  const expected=new Color(0x58727a)
  // Sightlines through the door pane and the adjoining display pane from the road.
  for(const x of [338.92,341.7]) {
    const ray=new Raycaster(new Vector3(x,1.8,62),new Vector3(0,0,-1))
    const [hit]=ray.intersectObject(mesh)
    assert.ok(hit && Math.abs(hit.point.z-46.55)<.35)
    assert.ok(hit.face.normal.dot(normal)>.99)
    const colour=new Color().fromBufferAttribute(mesh.geometry.attributes.color,hit.face.a)
    assert.ok(Math.abs(colour.r-expected.r)+Math.abs(colour.g-expected.g)+Math.abs(colour.b-expected.b)<1e-5)
  }
  const world=new CollisionWorld(),chunks=new ChunkManager(new Scene(),world,{makeGround:makeMesh})
  chunks.plan({x:341,z:60})
  for(let z=47.2;z<=61;z+=.4) assert.ok(world.clearBox(338.92,z,0,.23,.23,1.78))
  assert.ok(world.clearBox(roadPoint.x,roadPoint.z,1.06,CAR.halfWidth,CAR.halfLength,CAR.height))
  mesh.geometry.dispose()
  chunks.dispose()
})

test('Landmarks use the measured footprints once and own their outdoor fittings',()=>{
  const world=new CollisionWorld(),chunks=new ChunkManager(new Scene(),world,{makeGround:makeMesh})
  const cells=[...chunks.index.cells.values()]
  for(const [id,mapPoint,route] of targets) {
    const point=project(mapPoint)
    const matches=buildings.filter(b=>contains(b.p,...point))
    assert.deepEqual(matches.map(b=>b.egid),[id])
    const [building]=matches
    const owners=cells.filter(c=>c.buildings.includes(building))
    assert.equal(owners.length,1)
    const [owner]=owners
    assert.ok(building.site.extent.every(([x,z])=>x>=owner.bounds[0] && x<=owner.bounds[2] &&
      z>=owner.bounds[1] && z<=owner.bounds[3]))
    chunks.plan(asPosition(point))
    assert.ok(!world.clearBox(...point,0,.23,.23,1.78))
    assert.ok(world.clearBox(...route,0,.27,.27,1.78),id)
    assert.ok(world.clearBox(...route,0,.94,1.4,1.4),id)
    const counts=[]
    for(const lod of [0,2]) {
      const b=new Batch()
      for(const _ of building.site.draw(b,lod)) { /* finish the batch */ }
      assert.ok(b.positions.every(Number.isFinite),id)
      counts.push(b.positions.length/9)
    }
    assert.ok(counts[0]>counts[1] && counts[0]<12500,id)
  }
  assert.deepEqual(landmarkSurvey.origin,base.origin)
  assert.equal(landmarkSurvey.replaced.length,4)
  for(const p of landmarkSurvey.replaced)
    assert.ok(!buildings.some(b=>String(b.p)===String(p.map(project))))
  chunks.dispose()
  assert.equal(world.cells.size,0)
})

test('Landmark labels, geometry and colliders reload consistently',()=>{
  const world=new CollisionWorld(),scene=new Scene()
  const chunks=new ChunkManager(scene,world,{makeGround:makeMesh,makeLabels:makeMesh})
  const visit=point=>{
    chunks.plan(asPosition(point))
    chunks.pump(Infinity)
  }
  for(const [id,point] of targets) {
    const pos=project(point)
    visit(pos)
    const entry=[...chunks.active.values()].find(e=>e.cell.buildings.some(b=>b.egid===id))
    const {cell,mesh}=entry
    assert.ok(mesh.children.length)
    let disposed=0
    for(const child of mesh.children) {
      const owned=child.userData.sharedPlant?child:child.material.map
      owned.addEventListener('dispose',()=>disposed++)
    }
    const original=mesh.geometry.attributes.position.array
    visit([-800,300])
    assert.ok(!chunks.active.has(cell.key))
    assert.ok(!world.nearby(asPosition(pos)).some(o=>contains(o.p,...pos)))
    assert.equal(disposed,mesh.children.length)
    visit(pos)
    assert.deepEqual(chunks.active.get(cell.key).mesh.geometry.attributes.position.array,original)
    assert.ok(!world.clearBox(...pos,0,.23,.23,1.78))
  }
  chunks.dispose()
  assert.equal(scene.children.length,0)
  assert.equal(world.cells.size,0)
})

test('Tamoil keeps a clear shop entrance, fuel lane and car parking on the full collision map',()=>{
  const scene=new Scene(),world=new CollisionWorld()
  const context=new Proxy({},{
    get:(target,key)=>key==='createLinearGradient'?()=>({addColorStop(){}}):target[key]??(()=>{})
  })
  globalThis.document={createElement:()=>({getContext:()=>context})}
  try { station(scene,world) }
  finally { delete globalThis.document }
  const chunks=new ChunkManager(scene,world,{makeGround:makeMesh})
  chunks.plan(spawn)
  for(let z=-2;z<=spawn.z;z+=.3) assert.ok(world.clearBox(0,z,0,.25,.25,1.78),String(z))
  assert.ok(!world.clearBox(3,0,0,.23,.23,1.78))
  assert.ok(!world.clearBox(4.45,9.35,0,.23,.23,1.78))
  for(let z=4;z<30;z+=.4)
    assert.ok(world.clearBox(0,z,0,CAR.halfWidth,CAR.halfLength,CAR.height),String(z))
  assert.ok(world.clearBox(CAR.parking.x,CAR.parking.z,CAR.parking.yaw,
    CAR.halfWidth,CAR.halfLength,CAR.height))
  chunks.dispose()
})
