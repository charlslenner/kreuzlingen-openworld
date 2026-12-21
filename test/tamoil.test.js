import test from 'node:test'
import assert from 'node:assert/strict'
import { Mesh, Raycaster, Scene, Vector3 } from 'three'
import { buildings, canopy, spawn } from '../src/area.js'
import { Car } from '../src/car.js'
import { ChunkManager } from '../src/chunks.js'
import { CollisionWorld, contains } from '../src/collision.js'
import { CAR, STATION, WORLD } from '../src/config.js'
import { seat } from '../src/npc.js'
import { Player, HEIGHT } from '../src/player.js'
import { floorHeight, wheelHeight } from '../src/roadSurface.js'
import { station } from '../src/station.js'
import { terrain } from '../src/terrain.js'
import { groundGeometry } from '../src/terrainMesh.js'

function setup() {
  const scene=new Scene(),world=new CollisionWorld()
  const ctx=new Proxy({},{get:()=>()=>ctx})
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  try { station(scene,world) }
  finally { delete globalThis.document }
  const chunks=new ChunkManager(scene,world)
  chunks.plan(spawn)
  scene.updateMatrixWorld()
  return {scene,world,chunks}
}

function ground(index,lod) {
  const tiles=[]
  for(const i of [-1,0]) for(const j of [-1,0]) {
    const tile=new Mesh(groundGeometry(index.cell(i,j),lod))
    tile.rotation.x=-Math.PI/2
    tile.position.set((i+.5)*WORLD.chunk,0,(j+.5)*WORLD.chunk)
    tile.updateMatrixWorld()
    tiles.push(tile)
  }
  return tiles
}

const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,.25)
function surface(meshes,x,z) {
  ray.ray.origin.set(x,terrain(x,z)+.12,z)
  const hits=ray.intersectObjects(meshes)
  // Bei x=0 bzw. z=0 teilen sich die angrenzenden Kacheln exakt die Kante.
  const count=new Set(hits.map(hit=>hit.object)).size
  assert.ok(count>=1 && count<=(x===0?2:1)*(z===0?2:1),[x,z].join())
  assert.ok(hits.every(hit=>Math.abs(hit.point.y-hits[0].point.y)<1e-5))
  return hits[0].point.y
}

test('Tamoil – genau ein Boden unter Zufahrt, Waschtor, Tankfeld, Schwelle und Shop',()=>{
  const {scene,chunks}=setup()
  for(const lod of [0,1,2]) {
    const tiles=ground(chunks.index,lod)
    const meshes=tiles.concat(scene.children)
    for(const [x,z] of [[-3.1,26.9],[-4.35,24.32],[-4.3,18.55],[-11.24,8.17],
      [3.3,14.84],[6.4,15.2],[8.4,21.2],[11.22,19.68],[6.7,24.9],[1.65,22.8],
      [-.001,9.25],[0,9.25],[.001,9.25],[0,0],[.13,-.79],[-.28,-3.13],[.19,28.01],[2.12,30.41]]) {
      assert.ok(Math.abs(surface(meshes,x,z)-terrain(x,z)-floorHeight(x,z))<1e-5)
    }
    for(const t of tiles) t.geometry.dispose()
  }
  chunks.dispose()
})

test('Tamoil – vier Radkontakte von der Konstanzerstrasse bis zu den Inseln und zurück',()=>{
  const {chunks,world}=setup()
  const tiles=ground(chunks.index,0)
  const car=new Car()
  car.position.set(-1.62,0,35.2)
  car.yaw=0
  const {halfTrack:w,wheelbase,tyreRadius}=CAR
  for(const reverse of [false,true]) {
    let steps=0
    while(reverse?car.position.z<35:car.position.z>8) {
      car.update(1/60,{gas:!reverse&&car.speed<6,brake:reverse,steer:0},world,chunks)
      assert.ok(++steps<450,'Hindernis bei '+car.position.z)
      if(steps%4) continue
      for(const v of [-wheelbase/2,wheelbase/2]) for(const u of [-w,w]) {
        const [x,z]=car.point(u,v)
        const hub=car.contact-v*Math.tan(car.pitch)+u*Math.tan(car.bank)+wheelHeight(car,{x:u,z:v},tyreRadius)
        assert.ok(Math.abs(surface(tiles,x,z)-(hub-tyreRadius))<.001)
      }
    }
    if(!reverse) {
      for(let i=0;i<60 && car.speed>0;i++) car.update(1/60,{gas:false,brake:true,steer:0},world,chunks)
      assert.equal(car.speed,0)
      assert.ok(car.position.z>4)
    }
  }
  for(const t of tiles) t.geometry.dispose()
  chunks.dispose()
})

test('Tamoil – freie Shoptür, Durchgang am Waschtor und feste Einbauten',()=>{
  const {chunks,world}=setup()
  const player=new Player()
  player.reset(spawn)
  const input={axes:()=>({right:0,forward:1})}
  for(let i=0;i<480;i++) player.update(1/60,input,spawn.yaw,world)
  assert.ok(player.grounded && player.position.z<-3)
  assert.ok(world.clearBox(0,0,0,1.18,.12,2.74))
  assert.ok(!world.clearBox(0,0,0,1.18,.12,2.76))
  for(let z=16;z<31;z+=.25) assert.ok(world.clearBox(-3.86,z,0,.32,.32,HEIGHT))
  for(const [x,z] of [[-4.95,24.7],[-5,18.55],[16.7,10.77],
    [-8.42,.7],[-6.3,.7],[-4.28,.82],[-2.97,.82],[-1.85,.89],[3.62,.86],[4.75,.78]])
    assert.ok(!world.clearBox(x,z,0,.13,.13,HEIGHT),[x,z].join())
  for(const x of [-1,0,1]) for(let z=-1;z<=2;z+=.2)
    assert.ok(world.clearBox(x,z,0,.2,.2,HEIGHT))
  const wash=buildings.find(h=>h.egid==='665395').site.labels.find(l=>l.kind==='wash')
  assert.ok(Math.sin(wash.labels[0].yaw)>.99 && wash.z>22)
  assert.equal(buildings.filter(h=>h.egid==='400059335' && h.frontage).length,1)
  chunks.dispose()
})

test('Tamoil – drei Inseln in einer Querreihe, Stützen bis zum Dach und freie Fahrgassen',()=>{
  const {scene,chunks,world}=setup()
  const {pumps,row}=STATION
  assert.equal(pumps.length,3)
  const objects=new Set(pumps.flatMap(x=>world.nearby({x,z:row})))
  const islands=[...objects].filter(o=>o.top===.13 && o.p.some(p=>contains(canopy.p,...p)))
  assert.equal(islands.length,3)
  const probe=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,4)
  for(const x of pumps) {
    const island=islands.find(o=>contains(o.p,x,row))
    assert.ok(island && island.p.every(p=>contains(canopy.p,...p)))
    assert.ok(!world.clearBox(x,row-.48,0,.1,.1,.15,null,4))
    assert.ok(!world.clearBox(x,row+.7,0,.1,.1,HEIGHT))
    probe.ray.origin.set(x,3.6,row+.7)
    assert.ok(Math.abs(probe.intersectObjects(scene.children)[0].point.y-2.23)<1e-4)
    assert.ok(!world.clearBox(x,row+2,0,.11,.11,CAR.height))
  }
  for(const x of [-8.5,-5.75,-1.62,2.25,6.65]) for(let z=4;z<=14;z+=.25)
    assert.ok(world.clearBox(x,z,0,CAR.halfWidth+.05,CAR.halfLength+.05,CAR.height),[x,z].join())
  chunks.dispose()
})

test('Tamoil – alle drei Zapfsäulen von der Konstanzerstrasse aus anfahren',()=>{
  const {chunks,world}=setup()
  for(const [i,x] of [-3.25,-1.62,2.25].entries()) {
    const car=new Car()
    car.position.set(x,0,35)
    car.yaw=0
    // Links erst nach dem Waschtor versetzen und vor der Insel gegenlenken.
    for(let step=0;car.position.z>STATION.row;step++) {
      const z=car.position.z
      const steer=i!==0 || z>18.5 ? 0 : z>13.95 ? -1 : car.yaw>.044 ? 1 : 0
      car.update(1/60,{gas:car.speed<3,brake:false,steer},world,chunks)
      assert.ok(step<800 && car.speed>0,[i,car.position.x,z].join())
    }
    assert.ok(Math.abs(car.position.x-STATION.pumps[i])<2.5 && Math.abs(car.yaw)<.05)
  }
  chunks.dispose()
})

test('Tamoil – ein Preispylon am Rand vor Haus 37, Trottoir und alte Standorte frei',()=>{
  const {chunks,world}=setup()
  const {pylon,container}=STATION
  assert.ok(pylon.x>10 && pylon.x<13 && pylon.z>26 && pylon.z<28)
  assert.ok(Math.hypot(pylon.x-seat.x,pylon.z-seat.z)<2.5)
  assert.equal(world.nearby(pylon).filter(o=>o.top>5 && contains(o.p,pylon.x,pylon.z)).length,1)
  for(const {x,z} of [pylon,container,{x:10.34,z:27.24}])
    assert.ok(!world.clearBox(x,z,0,.1,.1,HEIGHT))
  for(const [x,z] of [[11.22,18.46],[9.12,17.66],[-4.45,12.02],[4.45,12.02],[seat.x,seat.z]])
    assert.ok(world.clearBox(x,z,0,.3,.3,HEIGHT))
  for(let x=6;x<14;x+=.2) assert.ok(world.clearBox(x,29,0,.32,.32,HEIGHT))
  chunks.dispose()
})
