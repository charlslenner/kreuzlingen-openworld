import test from 'node:test'
import assert from 'node:assert/strict'
import { CatmullRomCurve3, Scene, Vector3, Mesh, PlaneGeometry, MeshBasicMaterial, Texture } from 'three'
import { buildings, bahnhof, spawn } from '../src/area.js'
import { NeighbourhoodBatch } from '../src/buildingSurfaces.js'
import { CollisionWorld } from '../src/collision.js'
import { ChunkManager } from '../src/chunks.js'
import { Car } from '../src/car.js'
import { Scooter } from '../src/scooter.js'
import { Player } from '../src/player.js'
import { createIndex } from '../src/spatial.js'


const {ring,lane,point,local}=bahnhof
const index=createIndex()
const [x,z]=point(ring.s,ring.v)
const centre={x,z}
function setup() {
  const world=new CollisionWorld(),scene=new Scene()
  const makeGround=()=>new Mesh(new PlaneGeometry(),new MeshBasicMaterial({map:new Texture({width:1,height:1})}))
  const chunks=new ChunkManager(scene,world,{index,makeGround})
  chunks.plan(centre)
  return {scene,chunks,world}
}

test('Ein geschlossener Bahnhofskreisel mit drei Armen und unverändertem Apollo-Anschluss',()=>{
  assert.equal(bahnhof.segments.size,40)
  assert.equal(ring.nodes.length,26)
  assert.deepEqual(ring.nodes[0],ring.nodes.at(-1))
  for(const p of [bahnhof.south.at(-1),bahnhof.west[0],bahnhof.east[0]])
    assert.ok(ring.nodes.some(q=>String(q)===String(p)))
  assert.equal(bahnhof.rails.length,25)
  assert.ok(bahnhof.rails.every(line=>line.every(([,d])=>d>26)))
  assert.ok(Math.abs(local(bahnhof.west.at(-1))[0]-13.13)<.1)
})

test('Kartengebäude am Bahnhof mit offenen Dächern, korrekten Seiten und lokalen Schildern',()=>{
  const houses=buildings.filter(b=>b.frontage?.street==='Bahnhofstrasse')
  assert.equal(houses.length,19)
  const north=['bahnhof','westbau','busdach','zugang','hausperron','dachfuge','avec','gleisbau','bandbau']
  const signs=new Set()
  for(const b of houses) {
    const {id,base,draw,labels,solids}=b.frontage
    assert.ok(b.p.every(p=>local(p)[1]*(north.includes(id)?1:-1)>0),id)
    assert.equal([...index.cells.values()].filter(c=>c.buildings.includes(b)).length,1)
    if(['busdach','hausperron','zugang'].includes(id)) assert.ok(base>4)
    for(const label of labels) signs.add(label.labels[0].name)
    for(const s of solids) assert.ok(s.p.flat().every(Number.isFinite)&&s.top>(s.base??0))
    let previous=Infinity
    for(const lod of [0,1,2]) {
      const batch=new NeighbourhoodBatch()
      for(const _ of draw(batch,b,lod)) { /* bis zur letzten Fläche */ }
      assert.ok(batch.positions.every(Number.isFinite)&&batch.positions.length>0,id)
      assert.equal(batch.positions.length,batch.normals.length)
      assert.ok(batch.positions.length<=previous,id)
      previous=batch.positions.length
    }
  }
  for(const name of ['Kreuzlingen','avec','Selecta','Marc Lang','PIZZERIA AROMA','Park31','Hotel','RESTAURANT'])
    assert.ok(signs.has(name),name)
  assert.equal(buildings.filter(b=>b.frontage?.id==='perron').length,1)
})

test('Freie Querungen, Einmündungen und Fahrspuren über die ganze Strecke',()=>{
  const {world,chunks}=setup()
  function clear(at,t,w=1.06,l=2.31) {
    const [x,z]=at(t),[u,v]=at(t+.01)
    chunks.plan({x,z})
    return world.clearBox(x,z,Math.atan2(u-x,v-z),w,l,1.82)
  }
  assert.ok(!world.clearBox(x,z,0,1,2,1.36))
  for(let a=0;a<2*Math.PI;a+=.015) assert.ok(clear(ring.at,a),'Kreis '+a)
  for(const d of [-2.14,2.14]) for(let s=14;s<248;s+=.25)
    assert.ok(clear(t=>lane(t,d),s),'Fahrbahn '+[s,d])
  for(const s of [78,140,235]) for(let v=-5;v<=5;v+=.2)
    assert.ok(clear(d=>lane(s,d),v,.32,.32),'Querung '+[s,v])
  for(const s of [73,132.4,191.1]) for(let v=-14;v<=0;v+=.25)
    assert.ok(clear(d=>point(s,d),v),'Einmündung '+[s,v])
  for(let s=143;s<240;s+=.5) assert.ok(clear(t=>point(t,19.5),s,.3,.3),'Wartebereich '+s)
  chunks.dispose()
  assert.equal(world.cells.size,0)
})

test('Zu Fuss in beiden Richtungen zwischen der Westausfahrt und der Apollo-Zufahrt',()=>{
  const {chunks,world}=setup()
  for(const d of [-8.14,5.34]) {
    const dir=d<0?1:-1,player=new Player()
    const path=Array.from({length:881},(_,i)=>{
      const s=dir>0?15+i/4:235-i/4
      // Zwischen Parkbucht und Hecke, vor dem Hotel an der Treppe vorbei.
      if(d>0) return lane(s,Math.min(d,5.03+Math.max(0,s-69)*.08))
      return point(s,d)
    })
    const [x,z]=path[0]
    player.reset({x,z,yaw:0})
    const input={axes:()=>({forward:1,right:0})}
    let i=0
    for(let step=0;step<2300&&i<path.length-2;step++) {
      const p=player.position,gap=([u,v])=>Math.hypot(u-p.x,v-p.z)
      while(i+1<path.length&&gap(path[i+1])<gap(path[i])) i++
      const [u,v]=path[Math.min(i+3,path.length-1)]
      chunks.plan(p)
      player.update(1/30,input,Math.atan2(p.x-u,p.z-v),world)
      assert.ok(gap(path[i])<.36&&player.speed>1.4,'Trottoir '+[d,i])
    }
    assert.ok(i>=path.length-2)
  }
  chunks.dispose()
})


function drivePath(dir) {
  const west=[15,40,70,82,108,137,163,185,210,226,237,244].map(s=>lane(s,-dir*2.14))
  const arc=(start,n)=>Array.from({length:n},(_,i)=>ring.at((start+i)*Math.PI/8))
  const controls=dir>0?[...west,point(251,.1),...arc(10,7),point(280.8,16.3),point(286,20),point(301,21.2)]:
    [point(301,25.6),point(286,25.2),point(279,23.8),point(274,23.7),...arc(4,21),point(256,8.7),point(251,5.1),...west.reverse()]
  const curve=new CatmullRomCurve3(controls.map(([x,z])=>new Vector3(x,0,z)))
  return curve.getSpacedPoints(Math.ceil(curve.getLength()*4))
}

test('Sportwagen und Motorrad durchfahren die Bahnhofstrasse samt voller Kreiselrunde',()=>{
  for(const bike of [false,true]) for(const dir of [1,-1]) {
    const {world,chunks}=setup(),path=drivePath(dir)
    const {x,z}=path[0],yaw=Math.atan2(x-path[4].x,z-path[4].z)
    const body=bike?new Scooter(world,{x,z,yaw:yaw+Math.PI},{}):new Car()
    if(bike) body.setState('PARKED','PLAYER_DRIVING')
    else {
      body.position.set(x,0,z)
      body.yaw=yaw
    }
    let i=0
    for(let step=0;step<3100&&i<path.length-3;step++) {
      const p=body.position
      while(i+1<path.length&&p.distanceTo(path[i+1])<p.distanceTo(path[i])) i++
      const target=path[Math.min(i+14,path.length-1)]
      const angle=(body.cameraYaw??body.yaw)-Math.atan2(p.x-target.x,p.z-target.z)
      const input={gas:body.speed<4.65,steer:Math.max(-1,Math.min(1,Math.sin(angle)*3.9))}
      chunks.plan(p,body.velocity)
      if(bike) body.update(1/30,input,chunks)
      else body.update(1/30,input,world,chunks)
      assert.ok(body.speed>0&&p.distanceTo(path[i])<1.2,'Spur '+[bike,dir,i,...local([p.x,p.z])])
    }
    assert.ok(i>=path.length-3)
    chunks.dispose()
  }
})


test('Schriftplatten, Bepflanzung, Gleis- und Veloinstanzen werden abschnittsweise geladen',()=>{
  const {scene,chunks,world}=setup()
  const labels=[...index.cells.values()].flatMap(c=>c.signs.flatMap(s=>s.labels))
  assert.equal(labels.filter(l=>l.name==='STADT BAHNHOF'&&l.vertical).length,1)
  chunks.warmStart(centre)
  chunks.pump(Infinity)
  let disposed=0
  for(const name of ['Ziergras','Helle Blüten','Gleis- und Platzdetails','Veloräder']) {
    const mesh=scene.getObjectByName(name)
    assert.ok(mesh?.isInstancedMesh,name)
    assert.ok(mesh.instanceMatrix.array.every(Number.isFinite))
    mesh.addEventListener('dispose',()=>disposed++)
  }
  chunks.plan(spawn)
  assert.equal(disposed,4)
  assert.equal(world.nearby(centre).length,0)
  chunks.dispose()
})

