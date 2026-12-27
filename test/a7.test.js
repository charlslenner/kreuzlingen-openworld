import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Scene, Vector3 } from 'three'
import { a7, a7Position, motorwayName } from '../src/a7.js'
import { MotorwayLayer } from '../src/a7Layer.js'
import { A7, WORLD } from '../src/config.js'
import { centre, spawn } from '../src/area.js'
import { terrain, worldY } from '../src/terrain.js'
import { passages } from '../src/passages.js'
import { floorHeight, alignVehicle } from '../src/roadSurface.js'
import { surfaceType } from '../src/surfaceType.js'
import { CollisionWorld } from '../src/collision.js'
import { ChunkManager } from '../src/chunks.js'
import { FollowCamera } from '../src/camera.js'
import { Session } from '../src/session.js'

test('A7 – Stadtgrenze nur in beiden Röhren auf Fahrbahnhöhe durchlässig',()=>{
  const world=new CollisionWorld()
  for(const r of passages.filter(p=>p.kind==='motorway')) {
    const section=r.sections.find(f=>Math.hypot(f.x-centre[0],f.z-centre[1])>WORLD.radius+12)
    const {x,z,dx,dz}=section,yaw=Math.atan2(dx,dz)
    const y=section.height()-terrain(x,z)
    assert.ok(y< -4)
    const cell={roads:[],parking:[]}
    assert.equal(surfaceType({x,z,y},cell),'asphalt')
    assert.equal(surfaceType({x,z,y:0},cell),'grass')
    assert.ok(world.clearBox(x,z,yaw,1.1,2.5,1.8,null,y))
    assert.ok(!world.clearBox(x,z,yaw,1.1,2.5,1.8,null,0))
    const [u,v]=section.point((r.name.endsWith('West')?1:-1)*(r.w+3))
    assert.ok(!world.clearBox(u,v,yaw,.4,.4,1.8,null,y))
    const p=new Vector3(x,y,z)
    world.resolve(p,y,new Vector3(),true)
    assert.ok(p.distanceTo(new Vector3(x,y,z))<.001)
    p.y=0
    world.resolve(p,0,new Vector3(),true)
    assert.ok(Math.hypot(p.x-centre[0],p.z-centre[1])<=WORLD.radius+.001)
  }
})

test('A7 – keine Stufen an Portalen und Achsenstössen, beide Spuren auf dem Belag',()=>{
  const {spans,tunnels,off,on}=a7.route
  assert.equal(tunnels.length,8)
  assert.ok(a7.length>28500&&a7.length<28600)
  assert.ok(off<a7.turn&&on>a7.turn)
  for(const {a,b} of spans) {
    assert.ok(Math.abs(b.h-a.h)<.06*Math.hypot(b.x-a.x,b.z-a.z))
    for(const d of [-1.78,1.78]) {
      const p=a7.at((a.s+b.s)/2,d),q=a7Position(p.x,p.z)
      assert.ok(q?.edge>1.7)
      assert.ok(Math.abs(q.s-(a.s+b.s)/2)<.01)
      assert.ok(Math.abs(floorHeight(p.x,p.z,p.y)-p.y)<.002)
    }
  }
  for(const [t,label] of [[5,'Girsberg'],[3100,'Müllheim'],[a7.turn,'Anschluss'],[a7.turn+500,'Kreuzlingen']]) {
    const {x,z}=a7.at(t)
    assert.ok(motorwayName(a7Position(x,z)).includes(label))
  }
})

test('A7 – Leitplanke und Decke vor dem ersten Bild aktiv, Entladen und Wiederaufbau',()=>{
  const scene=new Scene(),world=new CollisionWorld(),layer=new MotorwayLayer(scene,world)
  for(const t of [0,5500,a7.turn,22000,a7.length,0]) {
    const p=a7.at(t),yaw=Math.atan2(p.dx,p.dz)
    layer.plan(p.x,p.z)
    assert.ok(layer.ready(p.x,p.z,3))
    assert.ok(world.clearBox(p.x,p.z,yaw,1.15,2.55,2,null,p.y))
    const wall=a7.at(t,-p.w+.7)
    assert.ok(!world.clearBox(wall.x,wall.z,yaw,.85,1.92,1.9,null,wall.y))
    if(p.tunnel) assert.ok(!world.clearBox(p.x,p.z,yaw,1,2,A7.clearance+.2,null,p.y))
    while(layer.queue.length) layer.step()
    assert.ok(layer.active.size<100)
    for(const mesh of scene.children) {
      assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite))
      assert.ok(mesh.geometry.attributes.normal.array.every(Number.isFinite))
    }
  }
  let freed=0
  const count=scene.children.length
  for(const mesh of scene.children) mesh.geometry.addEventListener('dispose',()=>freed++)
  layer.plan(spawn.x,spawn.z)
  assert.equal(freed,count)
  assert.equal(scene.children.length,0)
  assert.equal(world.cells.size,0)
})

test('A7 – Ausstieg auf dem Seerücken, Wiedereinstieg und Rückkehr zur Station',()=>{
  const world=new CollisionWorld(),chunks=new ChunkManager(new Scene(),world)
  const input={axes:()=>({forward:0,right:0}),drive:()=>({steer:0}),setMode(){}}
  const game=new Session(world,new FollowCamera(new PerspectiveCamera(),world),input)
  const {car,player}=game
  const p=a7.at(3600,1.6)
  assert.ok(p.h>130)
  chunks.plan(p)
  assert.ok(chunks.outside)
  car.detach()
  car.position.set(p.x,p.y,p.z)
  car.yaw=Math.atan2(-p.dx,-p.dz)
  alignVehicle(car,car.spec,world)
  game.park(car)
  const [x,z]=car.point(-1.9,0)
  player.reset({x,z,y:floorHeight(x,z,p.y),yaw:car.yaw})
  for(const driving of [true,false,true]) {
    assert.ok(game.interact())
    for(let i=0;i<160;i++) game.update(1/60,chunks)
    assert.equal(game.driving,driving)
    assert.ok(!game.transition)
    assert.ok(Math.abs(worldY(game.subject.position)-p.h)<.5)
  }
  game.reset()
  chunks.plan(player.position)
  assert.ok(!game.driving&&!chunks.outside)
  assert.equal(chunks.motorway.active.size,0)
  assert.equal(player.position.x,spawn.x)
  assert.equal(player.position.z,spawn.z)
  chunks.dispose()
})
