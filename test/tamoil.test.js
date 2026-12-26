import test from 'node:test'
import assert from 'node:assert/strict'
import { Mesh, PerspectiveCamera, Raycaster, Scene, Vector3 } from 'three'
import { buildings, canopy, shop, spawn } from '../src/area.js'
import { FollowCamera } from '../src/camera.js'
import { Car } from '../src/car.js'
import { ChunkManager } from '../src/chunks.js'
import { CollisionWorld, contains } from '../src/collision.js'
import { CAR, STATION, WORLD } from '../src/config.js'
import { seat } from '../src/npc.js'
import { Player, BODY, HEIGHT } from '../src/player.js'
import { layout } from '../src/shopLayout.js'
import { scooterTrip } from '../src/scooterRoute.js'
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
      [-.001,9.25],[0,9.25],[.001,9.25],[0,0],[.13,-.79],[-.28,-3.13],[.19,28.01],[2.12,30.41],
      [-.001,-2],[0,-2],[.001,-2],[-5.67,-2],[-3.14,-2.93],[-4,-4.4]]) {
      assert.ok(Math.abs(surface(meshes,x,z)-terrain(x,z)-floorHeight(x,z))<1e-5)
    }
    for(const t of tiles) t.geometry.dispose()
  }
  chunks.dispose()
})

test('avec – Weg vom Start, beide Gänge, Querung und Rückweg zu Fuss und im Lauf',()=>{
  const {world,chunks}=setup()
  const player=new Player(),p=player.position
  for(const running of [false,true]) {
    player.reset(spawn)
    for(const [x,z] of [[0,0],[0,-1.59],[-5.87,-1.59],[-5.87,-4.13],
      [-3.14,-4.3],[-3.14,-1.56],[-3.14,-4.3],[-.48,-4.35],[0,-1.3],[0,2]]) {
      const dir=Math.atan2(p.x-x,p.z-z)
      const input={axes:()=>({forward:1,right:0,running})}
      for(let i=0;i<600 && Math.hypot(p.x-x,p.z-z)>(running?.31:.13);i++)
        player.update(1/60,input,dir,world)
      for(let i=0;i<20;i++) player.update(1/60,{axes:()=>({forward:0,right:0})},dir,world)
      assert.ok(Math.hypot(p.x-x,p.z-z)<.16 && player.grounded,JSON.stringify({running,x,z,p}))
    }
  }
  const [x,z]=scooterTrip.shopWalk.at(-1)
  assert.deepEqual([x,z],[0,-5.6])
  for(let v=1.8;v>=z-.001;v-=.05) assert.ok(world.clearBox(x,v,0,BODY,BODY,HEIGHT))
  assert.ok(world.clearBox(0,0,0,1.249,.05,2.749))
  assert.ok(!world.clearBox(0,0,0,1.251,.05,2.749))
  assert.ok(!world.clearBox(0,0,0,1.249,.05,2.751))
  chunks.dispose()
})

test('avec – Möbel, Trefferlinien und freier Kassenplatz',()=>{
  const {world,chunks,scene}=setup()
  for(const part of Object.values(layout).flat()) {
    if(part===layout.flowers) continue
    const {x,z,h,base}=part
    assert.ok(contains(shop.p,x,z))
    assert.ok(!world.clearBox(x,z,0,.01,.01,(h-base)/2,null,base+.001),[x,z].join())
  }
  assert.equal(layout.lamps.length,3)
  assert.ok(world.clearBox(-5.85,-2.22,0,.73,1.04,HEIGHT))
  assert.ok(world.clearBox(-8.1,-2.18,0,.45,1.7,HEIGHT))
  const ray=(x,z,dx,dz)=>world.sight({x,y:terrain(x,z)+1.36,z},{x:dx,y:0,z:dz},3)
  assert.ok(ray(-1.82,-1.89,0,-1)<.6)
  assert.ok(ray(-6.28,-3.27,-1,0)<.55)
  assert.ok(ray(-3.14,-1.59,0,-1)>2.93)
  assert.ok(ray(-5.85,-1.6,0,-1)>2.8)
  const mesh=scene.getObjectByName('avec – Ladeneinrichtung')
  assert.ok(mesh && mesh.geometry.attributes.position.count<150000)
  chunks.dispose()
})

test('avec – Drehung und Sprung an Regal, Kühlschrank, Glas und Theke',()=>{
  const {world,chunks}=setup(),player=new Player()
  for(const aspect of [852/393,393/852]) {
    const camera=new PerspectiveCamera(58,aspect,.1,400)
    const follow=new FollowCamera(camera,world)
    const still={axes:()=>({forward:0,right:0})}
    for(const [x,z] of [[0,-.47],[-.85,-3],[-3.13,-3.25],[-4.24,-5.17],
      [-6.34,-2.54],[-7.99,-4.45],[.04,-5.6]]) {
      player.reset({x,z,yaw:0})
      follow.reset(player)
      follow.looking=true
      for(let i=0;i<120;i++) {
        follow.targetYaw=i*.06
        follow.targetPitch=.4+.45*Math.cos(i*.11)
        still.jump=i===16
        player.update(1/60,still,0,world)
        follow.update(1/60,player,true)
        const p=camera.position
        assert.ok(p.y<(contains(shop.p,p.x,p.z)?3.55:4.18) && player.position.y+HEIGHT<3.55,
          JSON.stringify({x,z,i,p}))
        assert.ok(world.clearBox(p.x,p.z,0,.015,.015,.03,null,p.y-terrain(p.x,p.z)-.015),
          JSON.stringify({x,z,i,p}))
      }
      assert.ok(player.grounded && player.position.y===0)
    }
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
    // Links erst nach dem Waschtor versetzen, ab der freien Fahrgasse
    // bei x = −5,75 m mit dem jeweiligen Wendekreis gegenlenken.
    for(let step=0;car.position.z>STATION.row;step++) {
      const z=car.position.z
      const steer=i!==0 || z>18.5 ? 0 : car.position.x> -5.75 ? -1 : car.yaw>.044 ? 1 : 0
      car.update(1/60,{gas:car.speed<3,brake:false,steer},world,chunks)
      assert.ok(step<800 && car.speed>0,[i,car.position.x,z].join())
      assert.equal(car.impact,0)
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
