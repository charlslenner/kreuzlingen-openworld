import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { CollisionWorld, contains } from '../src/collision.js'
import { Player, BODY, HEIGHT, RADIUS } from '../src/player.js'
import { FollowCamera } from '../src/camera.js'
import { buildings, centre, roads, shop, spawn, trees } from '../src/area.js'

const controls = (forward=1, right=0, running=true) => ({
  jump:false, axes:()=>({forward,right,running})
})
function init() {
  const player=new Player()
  player.reset(spawn)
  return { player, world:new CollisionWorld() }
}
function advance(player,world,input,frames,yaw=0) {
  for (let i=0; i<frames; i++) player.update(1/60,input,yaw,world)
}

test('Local map includes station, neighbourhood, trees and main street',()=>{
  assert.ok(buildings.length>50 && trees.length>50)
  assert.ok(roads.some(r=>r.kind==='secondary'))
  assert.ok(contains(shop.p,0,-2))
  assert.ok(!contains(shop.p,spawn.x,spawn.z))
  for (const {p} of buildings) {
    assert.ok(!contains(p,spawn.x,spawn.z))
    assert.ok(p.flat().every(Number.isFinite))
  }
})

test('Spawn faces entrance and route clears the surrounding buildings',()=>{
  const {player,world}=init()
  for (const {p,h} of buildings) world.add(p,h)
  advance(player,world,controls(),193,spawn.yaw)
  assert.ok(contains(shop.p,player.position.x,player.position.z))
  advance(player,world,controls(-1),140,spawn.yaw)
  assert.ok(!contains(shop.p,player.position.x,player.position.z))
})

test('Diagonal motion is normalised and sprint is faster than walking',()=>{
  const {player,world}=init()
  advance(player,world,controls(1,1),60)
  assert.ok(Math.abs(player.speed-30/3.6)<.001)
  advance(player,world,controls(1,0,false),60)
  assert.ok(Math.abs(player.speed-12/3.6)<.001)
})

test('Jump respects overhead clearance, gravity and landing',()=>{
  const {player,world}=init()
  player.position.set(0,0,0)
  world.box(0,0,10,10,4,2.5)
  const input=controls(0)
  input.jump=true
  advance(player,world,input,10)
  assert.ok(player.position.y>0 && player.position.y<=2.5-HEIGHT)
  assert.equal(player.grounded,false)
  advance(player,world,input,60)
  assert.equal(player.position.y,0)
  assert.equal(player.grounded,true)
})

test('Thin wall blocks sprint and ray, camera retracts before the wall',()=>{
  const {player,world}=init()
  player.position.set(0,0,1)
  world.box(0,0,8,.05,3)
  advance(player,world,controls(),60)
  assert.ok(Math.abs(player.position.z-BODY-.025)<1e-5)
  const cam=new FollowCamera(new PerspectiveCamera(),world)
  player.position.set(0,0,-2)
  player.yaw=0
  cam.reset(player)
  cam.update(1/60,player,false)
  assert.ok(cam.camera.position.z<-.1 && cam.distance<2)
})

test('Low obstacles allow jumping on top and walking off',()=>{
  const {player,world}=init()
  player.position.set(0,0,2)
  world.box(0,0,5,2,.78)
  const input=controls(1,0,false)
  input.jump=true
  advance(player,world,input,48)
  assert.equal(player.position.y,.78)
  advance(player,world,input,80)
  assert.equal(player.position.y,0)
})

test('World boundary is measured from the official address point',()=>{
  const {player,world}=init()
  advance(player,world,controls(),Math.ceil((RADIUS+100)*60/(30/3.6)))
  const origin = new Vector3(centre[0],0,centre[1])
  assert.ok(Math.abs(player.position.distanceTo(origin)-RADIUS)<1e-5)
})
