import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { DoubleSide, Raycaster, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { Player } from '../src/player.js'
import { CollisionWorld } from '../src/collision.js'
import { terrain } from '../src/terrain.js'
import { BERNEGG, local, world } from '../src/berneggSite.js'
import { berneggInteriorColliders, interiorFloor } from '../src/berneggInterior.js'

function setup(t,x,y,height,hz=60) {
  const collision=new CollisionWorld(), player=new Player()
  const bodies=berneggInteriorColliders(collision)
  t.after(()=>{
    bodies.dispose()
    assert.equal(collision.cells.size,0)
  })
  const [u,v]=world(x,y)
  player.reset({x:u,z:v,y:BERNEGG.y+height-terrain(u,v),yaw:BERNEGG.yaw})
  let forward=0
  const input={axes:()=>({right:0,forward})}
  const pos=()=>[...local(player.position.x,player.position.z),player.worldY-BERNEGG.y]
  function go(a,b) {
    for(let i=0;i<hz*6;i++) {
      const [s,r]=pos(),dx=a-s,dy=b-r,d=Math.hypot(dx,dy)
      if(d<.046 && player.speed<.12) return
      forward=Math.min(1,d*2.9)
      player.update(1/hz,input,BERNEGG.yaw+Math.atan2(-dx,dy),collision)
    }
    assert.fail('Weg nach '+[a,b]+' gesperrt bei '+pos())
  }
  function walk(h,...points) {
    for(const [a,b] of points) go(a,b)
    assert.ok(Math.abs(pos()[2]-h)<.06,'Erwartete Höhe '+h+' bei '+pos())
    assert.ok(player.grounded)
  }
  return {walk,collision,pos}
}

for(const hz of [30,60,120]) test('Bernegg · vom Hauptportal bis zur Dachterrasse und zurück mit '+hz+' Hz',t=>{
  const {walk}=setup(t,0,-8.7,0,hz)
  walk(.02,[0,-3])
  walk(4.3,[0,5.48])
  walk(4.3,[2.53,5.48],[2.53,-1.49],[0,-1.49])
  walk(8.6,[0,5.48])
  walk(8.62,[2.63,5.48],[2.63,0],[7.6,0],[11.45,0])
  walk(9.22,[11.45,-3.65])
  walk(8.62,[11.45,0])
  walk(8.6,[2.63,0],[2.63,5.48],[0,5.48])
  walk(4.3,[0,-1.49])
  walk(4.3,[-2.53,-1.49],[-2.53,5.48],[0,5.48])
  walk(.02,[0,-3],[0,-8.7])
})

test('Bernegg · von der leeren Garage zum Salon, Essplatz, Training und Garten',t=>{
  const {walk,collision}=setup(t,-10,-8,.01)
  walk(.02,[-10,-3.5],[6.1,-3.5])
  walk(.02,[6.1,-.1],[9.4,-.1],[9.4,3.4],[9.4,2],[13.3,2])
  walk(.02,[9.4,2],[9.4,.78],[5.45,.78],[5.45,3.5],[-13.6,3.5])
  walk(.02,[0,3.5],[0,7.43])
  for(const [a,b,clear] of [[-12,-3.5,true],[-7.4,-3.5,true],[-12,-1,false],[-6.45,-7,true],[-4.6,-7,false]]) {
    const [x,z]=world(a,b)
    assert.equal(collision.clearBox(x,z,BERNEGG.yaw,.92,2.38,1.61,null,BERNEGG.y+.016-terrain(x,z)),clear)
  }
})

test('Bernegg · beide Balkone, Bad, Ankleide, Schlafzimmer, Billardzimmer, Dusche und Sauna',t=>{
  const {walk}=setup(t,0,8.7,4.34)
  walk(4.32,[0,5.55],[2.51,5.55],[2.51,3.54],[8.45,3.54],[8.45,2.09])
  walk(4.32,[10.55,2.09],[10.55,3.54],[13.53,3.54],[13.53,-5.44],[5.55,-5.44],[5.55,-3.55])
  walk(4.34,[2.51,-3.55],[2.51,-6.3],[0,-6.3],[0,-8.75])
  walk(4.32,[0,-6.3],[-2.51,-6.3],[-2.51,-3.54],[-6.47,-3.54])
  walk(4.4,[-2.51,-3.54],[-2.51,3.43],[-7.31,3.43],[-7.31,1.25])
  walk(4.426,[-7.31,3.19],[-12.88,3.19])
})

test('Bernegg · Treppenunterseite, Fenster, Decken und Schrankfront halten die Kamera zurück',t=>{
  const {collision}=setup(t,0,5,.02)
  for(const [a,b,h,dx,dy,dz,min,max] of [[0,3.7,1.65,0,-1,0,1.78,2.5],
    [9.4,4.67,1.63,0,1,0,2,2.3],[13.51,1.28,6,1,0,0,1.1,1.3],
    [2.6,1.71,1.6,0,0,1,2.35,2.45]]) {
    const [x,z]=world(a,b), [u,v]=world(a+dx,b+dy)
    const d=collision.sight({x,y:BERNEGG.y+h,z},{x:u-x,y:dz,z:v-z},4)
    assert.ok(d>=min && d<=max,'Sichtweite '+d+' bei '+[a,b,h])
  }
  assert.equal(interiorFloor(0,4,0),.018)
  assert.ok(interiorFloor(0,4,4)>3.8)
  assert.ok(interiorFloor(0,4,8)>8.1)
  for(const y of [-53,-32,-9.8,10,20,38]) assert.equal(interiorFloor(0,y,0),undefined)
})

test('Bernegg · beide Treppenläufe und ihr Antrittspodest im exportierten Blender-Modell',async()=>{
  const bytes=await readFile(new URL('../src/models/bernegg.glb',import.meta.url))
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const {scene}=await loader.parseAsync(Uint8Array.from(bytes).buffer,'')
  const hall=scene.children.filter(m=>m.name.endsWith('Halle'))
  for(const mesh of hall) mesh.material.side=DoubleSide
  scene.updateMatrixWorld()
  const ray=(x,y,h,dx,dy,dh,d)=>new Raycaster(new Vector3(x,h,-y),new Vector3(dx,dh,-dy),0,d)
    .intersectObjects(hall)[0]
  for(const x of [-.9,0,.9]) assert.ok(Math.abs(ray(x,-1.5,5,0,0,-1,1)?.point.y-4.3)<.01)
  for(const h of [4.42,5.15,5.34,6.12]) for(const y of [-1.18,-1.52,-1.84])
    assert.ok(!ray(-2.44,y,h,1,0,0,4.88),'Seitlicher Zugang zum Podest bei '+[y,h])
  for(const base of [0,4.3]) for(let i=0;i<23;i++) {
    const y=-.8+5.3*(i+.5)/23, h=base+4.3*(i+1)/23
    const hit=ray(0,y,h+.35,0,0,-1,.5)
    assert.ok(Math.abs(hit?.point.y-h)<.01,'Stufe '+i+' bei '+base)
    assert.ok(Math.abs(interiorFloor(0,y,h)-hit.point.y)<.10)
    assert.ok(!ray(0,y,h+.05,0,0,1,1.8),'Kopffreiheit '+i)
  }
})
