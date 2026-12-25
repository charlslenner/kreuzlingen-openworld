import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Mesh, MeshBasicMaterial, PlaneGeometry, Scene, Texture, Color } from 'three'
import { country, buildings } from '../src/area.js'
import { createIndex } from '../src/spatial.js'
import { WORLD } from '../src/config.js'
import { ChunkManager } from '../src/chunks.js'
import { CollisionWorld } from '../src/collision.js'
import { skyline, SkylineLayer } from '../src/skyline.js'
import { drawBuildings } from '../src/neighbourhood.js'
import { NeighbourhoodBatch } from '../src/buildingSurfaces.js'
import { ResolutionControl } from '../src/viewport.js'

function finish(work) {
  let result
  do result=work.next()
  while(!result.done)
  return result.value
}

test('Hochhaus bleibt beim Übergang vollständig, Fernansicht erzeugt keine Kollisionen',()=>{
  const scene=new Scene(),world=new CollisionWorld(),index=createIndex()
  const tower=buildings.find(b=>b.frontage?.id==='alleehochhaus')
  const cell=[...index.cells.values()].find(c=>c.buildings.includes(tower))
  const [l,t,r,b]=cell.bounds
  const chunks=new ChunkManager(scene,world,{index,makeGround:()=>new Mesh(
    new PlaneGeometry(),new MeshBasicMaterial({map:new Texture({width:1,height:1})})
  )})
  const visit=d=>chunks.plan({x:l-d,z:(t+b)/2})
  visit(340)
  chunks.pump(Infinity)
  const far=chunks.distant.get(cell.key).mesh
  assert.ok(far.visible && far.castShadow && far.receiveShadow)
  assert.ok(!chunks.active.has(cell.key))
  assert.ok(chunks.cameraFar>WORLD.buildingView+Math.hypot(r-l,b-t)+24)
  const {color,position}=far.geometry.attributes
  const orange=new Color(0xc97a57)
  let highest=-Infinity
  for(let i=0;i<position.count;i++) if(Math.abs(color.getX(i)-orange.r)<.003 &&
    Math.abs(color.getY(i)-orange.g)<.003 && Math.abs(color.getZ(i)-orange.b)<.003)
    highest=Math.max(highest,position.getY(i))
  assert.ok(Math.abs(highest-tower.ground-26.45)<.01)
  visit(175)
  const entry=chunks.active.get(cell.key)
  assert.ok(entry && far.visible)
  while(entry.level===undefined) {
    assert.ok(chunks.pending && far.visible && !entry.ground?.visible)
    chunks.pump(0)
  }
  assert.ok(!far.visible && entry.ground.visible && entry.mesh.visible)
  visit(186)
  assert.ok(!far.visible && entry.mesh.visible)
  visit(195)
  assert.ok(far.visible && !entry.mesh.visible && !entry.ground.visible)
  visit(184)
  assert.ok(far.visible && !entry.mesh.visible)
  let disposed=0
  far.geometry.addEventListener('dispose',()=>disposed++)
  visit(500)
  assert.equal(disposed,1)
  chunks.dispose()
  assert.equal(scene.children.length,0)
  assert.equal(world.cells.size,0)
})

test('Fernstufe hat dieselben generischen Firste und wesentlich weniger Dreiecke',()=>{
  const index=createIndex()
  let distant=0,medium=0,peaks=0
  for(const cell of index.cells.values()) {
    if(!cell.buildings.length) continue
    const detailed=new NeighbourhoodBatch()
    detailed.anchors=[]
    finish(drawBuildings(detailed,cell,1))
    const far=finish(skyline(cell))
    const offset=far.anchors[0].end
    distant+=(far.positions.length-offset)/9
    medium+=detailed.positions.length/9
    if(cell.buildings.some(b=>b.v || b.frontage || b.site)) continue
    function vertices(positions,start) {
      const set=new Set()
      for(let i=start;i<positions.length;i+=3) set.add(positions.slice(i,i+3).join())
      return set
    }
    const points=vertices(far.positions,offset),reference=vertices(detailed.positions,0)
    for(const house of cell.buildings) {
      const x=house.p.reduce((s,p)=>s+p[0]/house.p.length,0)
      const z=house.p.reduce((s,p)=>s+p[1]/house.p.length,0)
      const key=[x,house.h,z].map(Math.fround).join()
      if(reference.has(key)) {
        assert.ok(points.has(key))
        peaks++
      }
    }
  }
  assert.ok(peaks>300)
  assert.ok(distant<medium*.55,`${distant} von ${medium}`)
})

test('Die Fernansicht zeigt dieselben Häuser und durchgehenden Boden auf beiden Seiten',()=>{
  const scene=new Scene()
  let checked=0,swiss=0,german=0
  for(const cell of createIndex().cells.values()) {
    const [l,t,r,b]=cell.bounds
    if(!cell.buildings.length || !country.nearby(l,t,r,b).length) continue
    const mesh=finish(skyline(cell)).flush(scene)
    const p=mesh.geometry.attributes.position
    for(let i=0;i<p.count;i++) {
      const x=p.getX(i),z=p.getZ(i)
      assert.ok(Number.isFinite(p.getY(i)))
      if(country.inside(x,z)) swiss++
      else if(country.nearest(x,z).d>10) german++
    }
    mesh.geometry.dispose()
    checked++
  }
  assert.ok(checked>0 && swiss>1000 && german>1000)
})

test('Auflösung ignoriert kurze Einbrüche und erholt sich erst nach längerer Reserve',()=>{
  const control=new ResolutionControl()
  function run(fps,seconds) {
    for(let i=0;i<seconds*fps;i++) control.sample(1/fps)
    return control.scale
  }
  assert.equal(run(30,4),1)
  control.sample(5)
  assert.equal(run(30,4),1)
  assert.equal(run(30,3),.95)
  assert.equal(run(30,30),.85)
  control.sample(5)
  assert.equal(run(60,8),.85)
  assert.equal(run(60,6),.9)
  assert.equal(run(60,40),1)
})


test('Wenden verwirft den halbfertigen Austausch, ohne die sichtbare Kachel zu verlieren',()=>{
  const scene=new Scene(),world=new CollisionWorld()
  const chunks=new ChunkManager(scene,world,{makeGround:()=>new Mesh(
    new PlaneGeometry(),new MeshBasicMaterial({map:new Texture({width:1,height:1})})
  )})
  const origin={x:3,z:22}
  chunks.plan(origin)
  chunks.pump(Infinity)
  const entry=chunks.active.get('0,0'),old=entry.mesh
  chunks.plan({x:155,z:22},{x:22,z:0},-Math.PI/2)
  const job=chunks.queue.indexOf(entry)
  assert.ok(job>=0)
  while(chunks.queue[0]!==entry || !chunks.staging.children.length) {
    assert.ok(chunks.pending)
    chunks.pump(0)
  }
  assert.ok(old.visible && old.parent===scene)
  let disposed=false
  const pending=chunks.staging.children[0]
  pending.geometry.addEventListener('dispose',()=>disposed=true)
  chunks.plan(origin,{x:-22,z:0},Math.PI/2)
  assert.ok(disposed && old.visible && old===entry.mesh)
  chunks.dispose()
  assert.equal(chunks.staging.children.length,0)
  assert.equal(chunks.skylineGroup.children.length,0)
})

test('Gebündelte Fernkacheln teilen den Puffer und geben ihn am Ende frei',()=>{
  const group=new SkylineLayer(true)
  const index=createIndex()
  const empty=[0,1,2].map(i=>({...index.cell(i,0),buildings:[]}))
  const items=empty.map(()=>({}))
  const install=i=>group.install(items[i],finish(skyline(empty[i])))
  install(0)
  install(1)
  const page=items[0].page
  assert.equal(page,items[1].page)
  assert.ok(page.receiveShadow && page.castShadow)
  const revision=page.userData.shadowRevision
  group.show(items[0],true)
  assert.equal(page.userData.shadowRevision,revision)
  let released=0
  page.geometry.addEventListener('dispose',()=>released++)
  group.show(items[0],false)
  assert.equal(page.getVisibleAt(items[0].instanceId),false)
  assert.equal(page.getVisibleAt(items[1].instanceId),true)
  group.release(items[0])
  assert.equal(released,0)
  install(2)
  assert.ok(page.userData.shadowRevision>revision)
  assert.equal(items[2].geometryId,items[0].geometryId)
  assert.equal(items[2].page,page)
  assert.equal(page.getVisibleAt(items[2].instanceId),true)
  group.release(items[1])
  group.release(items[2])
  assert.equal(released,1)
  assert.equal(group.children.length,0)
})
