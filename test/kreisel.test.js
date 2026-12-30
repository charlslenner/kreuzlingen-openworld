import test from 'node:test'
import assert from 'node:assert/strict'
import { CatmullRomCurve3, Scene, Vector3, Mesh, PlaneGeometry, MeshBasicMaterial, Texture } from 'three'
import { buildings, haupt, kreisel, spawn } from '../src/area.js'
import { elevation } from '../src/landmarks.js'
import { NeighbourhoodBatch } from '../src/buildingSurfaces.js'
import { CollisionWorld } from '../src/collision.js'
import { ChunkManager } from '../src/chunks.js'
import { Car } from '../src/car.js'
import { Scooter } from '../src/scooter.js'
import { Player } from '../src/player.js'
import { createIndex } from '../src/spatial.js'

const {main,north,west,park,south,school,bear,fountain,flowers}=kreisel
const index=createIndex()
const frame=elevation(main.at(0),main.at(main.length))
const local=([x,z])=>frame.local([x,0,z])
function setup() {
  const world=new CollisionWorld(),scene=new Scene()
  const makeGround=()=>new Mesh(new PlaneGeometry(),new MeshBasicMaterial({map:new Texture({width:1,height:1})}))
  const chunks=new ChunkManager(scene,world,{index,makeGround})
  chunks.plan(fountain)
  return {scene,chunks,world}
}

test('Zwei geschlossene Kreisel gegen den Uhrzeigersinn mit gemeinsamem Anschluss',()=>{
  assert.equal(kreisel.segments.size,78)
  assert.ok(main.length>110&&main.length<111)
  assert.deepEqual(haupt.nodes.at(-1),fountain.nodes.at(-1))
  for(const r of kreisel.segments) assert.ok(!haupt.segments.has(r))
  for(const {nodes,x,z,radius} of [fountain,flowers]) {
    assert.ok(radius>9&&radius<10)
    for(let i=0;i<nodes.length;i++) {
      const [a,b]=nodes[i],[u,v]=nodes[(i+1)%nodes.length]
      assert.ok((a-x)*(v-z)-(b-z)*(u-x)<0)
      assert.ok(Math.abs(Math.hypot(a-x,b-z)-radius)<.7)
    }
  }
  const rows=kreisel.trimmed.filter(pt=>!pt.height)
  assert.ok(rows.length>=24&&rows.every(pt=>local(pt)[1]>13))
})

test('Eckhäuser, Ladenfronten und Dachaufbauten sind je einmal verankert',()=>{
  const houses=buildings.filter(b=>b.frontage?.street==='Löwenkreisel–Bärenkreisel'||b.frontage?.id==='abschluss')
  assert.equal(houses.length,16)
  const names=new Set()
  for(const h of houses) {
    const {id,draw,top,solids,labels}=h.frontage
    for(const label of labels) names.add(label.labels[0].name)
    assert.equal([...index.cells.values()].filter(c=>c.buildings.includes(h)).length,1)
    assert.equal(houses.filter(b=>b.frontage.id===id).length,1)
    if(['ceha','abschluss','terrasse','fachwerk','rot','gruen'].includes(id))
      assert.ok(h.p.every(pt=>local(pt)[1]*(id==='ceha'?1:-1)>0),id)
    for(const s of solids) assert.ok(s.p.flat().every(Number.isFinite)&&s.top>(s.base??0),id)
    let previous=Infinity
    for(const lod of [0,1,2]) {
      const batch=new NeighbourhoodBatch()
      for(const _ of draw(batch,h,lod)) { /* bis zur letzten Fläche */ }
      const p=batch.positions
      assert.ok(p.length&&p.length<=previous&&p.every(Number.isFinite),id)
      assert.equal(p.length,batch.normals.length)
      const peak=p.reduce((y,v,i)=>i%3===1?Math.max(y,v):y,-Infinity)
      assert.ok(Math.abs(peak-top)<.5,id+' '+peak)
      previous=p.length
    }
  }
  assert.deepEqual(names,new Set(['ceha!','MIGROS','DENNER','NEUROTH']))
})

test('Fahrzeugflächen rundum frei, Hindernisse und acht Querungen an der richtigen Stelle',()=>{
  const {world,chunks}=setup()
  function clear(at,t,w=1.06,l=2.31) {
    const [x,z]=at(t),[u,v]=at(t+.01)
    return world.clearBox(x,z,Math.atan2(u-x,v-z),w,l,1.82)
  }
  for(const r of [fountain,flowers]) {
    assert.ok(!world.clearBox(r.x,r.z,0,1,2,1.36))
    const arc=t=>[r.x+r.radius*Math.cos(t),r.z-r.radius*Math.sin(t)]
    for(let t=0;t<2*Math.PI;t+=.02) assert.ok(clear(arc,t))
  }
  for(const [arm,s] of [[main,21],[main,88],[bear,17],[south,28],[west,20],[north,19],[school,19],[park,19]]) {
    for(let d=-6;d<=6;d+=.25) assert.ok(clear(u=>arm.at(s,u),d,.34,.34),'Querung '+[s,d])
    for(const side of [-1,1]) for(let t=13;t<(arm===main?97:arm.length-4);t+=.25) {
      const d=side*(arm===main?3.24:arm===north?1.6:2.28)
      assert.ok(clear(u=>arm.at(u,d),t),'Fahrspur '+[s,t,d])
    }
  }
  assert.ok(!clear(main.at,51,.2,.2))
  chunks.dispose()
  assert.equal(world.cells.size,0)
})

test('Zu Fuss in beiden Richtungen zwischen den Kreiseln und am Unterstand vorbei',()=>{
  const {chunks,world}=setup()
  for(const d of [-7.5,6.08,10.6]) {
    const dir=d<0?1:-1,player=new Player()
    const path=Array.from({length:325},(_,i)=>main.at(dir>0?15+i/4:96-i/4,d))
    const [x,z]=path[0]
    player.reset({x,z,yaw:0})
    const input={axes:()=>({forward:1,right:0})}
    let i=0
    for(let step=0;step<800&&i<path.length-2;step++) {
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

// Stützpunkte für die Testlenkung in Metern entlang der Verbindungslinie.
// Auf dem Hinweg westlich, auf dem Rückweg östlich um beide Mittelinseln.
function drivePath(dir) {
  const ref=(s,d)=>frame.point(s,d)
  const controls=dir>0?
    [north.at(33,1.6),north.at(18,1.8),ref(-10,-5.8),ref(-5,-8.8),ref(0,-9.6),ref(6,-8.4),
      main.at(16,-3.2),main.at(30,-3.2),main.at(75,-3.2),main.at(94,-3.2),
      ref(101,-5.4),ref(106,-8.3),ref(111,-9.6),ref(117,-7.3),ref(121,-3.1),
      south.at(17,-2.84),south.at(24,-2.7),south.at(32,-2.48),south.at(40,-2.48)]:
    [south.at(40,2.48),south.at(32,2.48),south.at(17,2.48),ref(119,7),ref(113,9.6),
      ref(107,9.1),ref(101,6.4),main.at(94,3.2),main.at(75,3.2),main.at(30,3.2),main.at(16,3.2),
      ref(9,5.3),ref(4,8.7),ref(-1,9.7),ref(-7,7.2),ref(-11,3.3),north.at(18,-1.8),north.at(33,-1.6)]
  const curve=new CatmullRomCurve3(controls.map(([x,z])=>new Vector3(x,0,z)))
  return curve.getSpacedPoints(Math.ceil(curve.getLength()*4))
}

test('Sportwagen und Motorrad durchfahren beide Kreisel und beide Richtungsfahrbahnen',()=>{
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
    for(let step=0;step<1800&&i<path.length-3;step++) {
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

test('Fontäne, Blumen, Glas, Uhr und Baumkronen werden mit dem Abschnitt abgebaut',()=>{
  const {scene,chunks,world}=setup()
  for(let i=0;i<2;i++) {
    chunks.warmStart(fountain)
    chunks.warmStart(flowers)
    chunks.pump(Infinity)
    let disposed=0
    for(const name of ['Fontäne','Gischt','Gelber Blumenring','Perronuhr','Geschnittene Parkbäume']) {
      const mesh=scene.getObjectByName(name)
      assert.ok(mesh?.isInstancedMesh,name)
      if(name==='Fontäne') assert.ok(mesh.material.transparent)
      mesh.addEventListener('dispose',()=>disposed++)
      const plant=name==='Gelber Blumenring'||name==='Geschnittene Parkbäume'
      assert.equal(!!mesh.userData.sharedPlant,plant)
      for(const resource of [mesh.material,mesh.geometry])
        resource.addEventListener('dispose',()=>{
          assert.ok(!plant,'Gemeinsame Ressourcen bleiben erhalten')
          disposed++
        })
    }
    // Anders als die Uhr hat die an das Gelände angepasste Verglasung
    // ein zusammenhängendes Netz mit eigener Geometrie und Material.
    const glass=scene.getObjectByName('Glas der Wartehalle')
    assert.ok(glass?.isMesh&&glass.material.transparent)
    const freed=new Set()
    for(const resource of [glass.geometry,glass.material])
      resource.addEventListener('dispose',()=>freed.add(resource))
    chunks.plan(spawn)
    assert.equal(disposed,11)
    assert.equal(freed.size,2)
    assert.equal(scene.getObjectByName(glass.name),undefined)
    assert.equal(world.nearby(fountain).length,0)
    assert.equal(world.nearby(flowers).length,0)
  }
  chunks.dispose()
})
