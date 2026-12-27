import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Group,Mesh,PerspectiveCamera,Raycaster,Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { BERNEGG,world,local,berneggCut } from '../src/berneggSite.js'
import { berneggWaterAt,createBerneggPool } from '../src/berneggPool.js'
import { berneggColliders } from '../src/bernegg.js'
import { SWIM,WORLD } from '../src/config.js'
import { CollisionWorld,contains } from '../src/collision.js'
import { FollowCamera } from '../src/camera.js'
import { ChunkManager } from '../src/chunks.js'
import { Player } from '../src/player.js'
import { floorHeight } from '../src/roadSurface.js'
import { terrain } from '../src/terrain.js'
import { groundGeometry } from '../src/terrainMesh.js'
import { createIndex } from '../src/spatial.js'

const surface=BERNEGG.y-.0265

test('Bernegg · Gelände und komprimiertes Modell lassen das Becken bis zum Grund offen',async()=>{
  const bytes=await readFile(new URL('../src/models/bernegg.glb',import.meta.url))
  const data=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)
  const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data,'')
  scene.updateMatrixWorld()
  const ground=new Group()
  for(const cell of createIndex().cells.values()) if(cell.cuts.includes(berneggCut)) {
    const tile=new Mesh(groundGeometry(cell))
    tile.rotation.x=-Math.PI/2
    tile.position.set(cell.left+WORLD.chunk/2,0,cell.top+WORLD.chunk/2)
    ground.add(tile)
  }
  assert.ok(ground.children.length)
  ground.updateMatrixWorld()
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,3)
  for(let a=-10;a<=10;a++) for(let b=15;b<=25;b++) {
    ray.ray.origin.set(a,1,-b)
    assert.equal(ray.intersectObject(scene).length,0,'Becken im Modell verdeckt bei '+[a,b])
    const [x,z]=world(a,b)
    ray.ray.origin.set(x,BERNEGG.y+1,z)
    assert.equal(ray.intersectObject(ground).length,0,'Gelände im Becken bei '+[a,b])
  }
})

for(const hz of [30,60,120]) test('Bernegg · ins Wasser springen, schwimmen und über alle vier Ränder aussteigen bei '+hz+' Hz',()=>{
  const scene=new Group(),collision=new CollisionWorld(),player=new Player()
  const chunks=hz===60?new ChunkManager(scene,collision):null
  const bodies=berneggColliders(collision)
  const axes={forward:1,right:0,running:false},input={axes:()=>axes}
  const camera=new PerspectiveCamera(65,2,.06,500)
  const follow=new FollowCamera(camera,collision)
  for(const [a,b] of [[0,13.8],[0,26.2],[-11.3,20],[11.3,20]]) {
    const [x,z]=world(a,b),yaw=BERNEGG.yaw+Math.atan2(a,20-b)
    player.reset({x,z,y:floorHeight(x,z),yaw})
    chunks?.plan(player.position)
    follow.reset(player)
    follow.pitch=follow.targetPitch=-.6
    const tick=()=>{
      player.update(1/hz,input,yaw,collision)
      follow.update(1/hz,player,false,false)
      if(player.water) assert.ok(camera.position.y>surface+.07)
      assert.ok(player.worldY>=surface-SWIM.draft-1e-6)
    }
    axes.forward=1
    axes.running=false
    input.jump=true
    tick()
    assert.ok(player.jumped && !player.water)
    for(let i=0;i<2*hz && !player.swimming;i++) tick()
    assert.ok(player.swimming && player.splash>0)
    assert.equal(player.water.name,'Gartenpool')
    axes.forward=0
    for(let i=0;i<2*hz;i++) tick()
    assert.ok(!player.grounded && player.swimming && player.speed<.001)
    assert.ok(Math.abs(player.immersion-SWIM.draft)<.001)
    const steps=player.steps
    input.jump=true
    axes.forward=1
    for(let i=0;i<hz;i++) tick()
    assert.ok(!player.jumped && Math.abs(player.speed-SWIM.speed)<.02)
    axes.running=true
    for(let i=0;i<hz;i++) tick()
    assert.ok(Math.abs(player.speed-SWIM.fast)<.02)
    assert.equal(steps,player.steps)
    for(let i=0;i<hz*10 && player.water;i++) tick()
    assert.ok(!player.swimming && player.grounded && !player.water)
    const [u,v]=local(player.position.x,player.position.z)
    assert.ok((u-a)*a+(v-b)*(b-20)<-1.7*(a*a+(b-20)**2))
  }
  bodies.dispose()
  chunks?.dispose()
  assert.equal(collision.cells.size,0)
})

test('Bernegg · auf Höhe beider Leitern ohne Sprung durch das Becken',()=>{
  const collision=new CollisionWorld(),player=new Player()
  const bodies=berneggColliders(collision)
  const input={axes:()=>({forward:1,right:0})}
  for(const a of [-6,6]) {
    const [x,z]=world(a,14.1)
    player.reset({x,z,y:floorHeight(x,z),yaw:BERNEGG.yaw})
    let swimming=false
    for(let i=0;i<60*10;i++) {
      player.update(1/60,input,BERNEGG.yaw,collision)
      swimming||=player.swimming
      if(local(player.position.x,player.position.z)[1]>25.75) break
    }
    assert.ok(swimming && player.grounded && !player.water)
    assert.ok(local(player.position.x,player.position.z)[1]>25.75)
  }
  bodies.dispose()
})

test('Bernegg · Wasserlinie, Geländeöffnung, Fahrgrenze und Freigabe des Gartenpools',()=>{
  const parent=new Group(),collision=new CollisionWorld()
  const bodies=berneggColliders(collision)
  const pool=createBerneggPool(parent)
  const plane=parent.getObjectByName('Gartenpool · Wasser')
  const material=plane.material
  assert.equal(plane.position.y+BERNEGG.y,surface)
  for(const a of [-10,0,10]) for(const b of [15,20,25]) {
    const [x,z]=world(a,b)
    assert.ok(contains(berneggCut,x,z))
    assert.equal(berneggWaterAt(x,z).surface,surface)
    assert.ok(!collision.clearBox(x,z,0,.4,1,1.3,null,BERNEGG.y-terrain(x,z)))
  }
  for(const point of [[0,14.8],[0,25.2],[10.2,20],[-10.2,20],[11.45,-3.65]])
    assert.equal(berneggWaterAt(...world(...point)),undefined)
  pool.update(2,-1,-21,.1,{water:{},speed:1,velocity:{x:1,z:0},splash:.5})
  assert.deepEqual(material.uniforms.centre.value.toArray(),[2,-21])
  assert.equal(material.uniforms.motion.value.z,.5)
  pool.update(0,0,150)
  assert.notEqual(plane.material,material)
  pool.update(0,0,-20)
  assert.equal(plane.material,material)
  assert.deepEqual(material.uniforms.motion.value.toArray(),[0,0,0])
  let released=false
  material.addEventListener('dispose',()=>{released=true})
  pool.dispose()
  bodies.dispose()
  assert.ok(released)
  assert.equal(parent.children.length,0)
  assert.equal(collision.cells.size,0)
})
