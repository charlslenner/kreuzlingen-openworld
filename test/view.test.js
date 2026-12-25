import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera } from 'three'
import { dimensions } from '../src/viewport.js'
import { FollowCamera } from '../src/camera.js'
import { CollisionWorld } from '../src/collision.js'
import { Player } from '../src/player.js'
import { Car } from '../src/car.js'

test('CSS aspect and buffer proportions survive rotation, high DPR and resolution changes',()=>{
  for(const [w,h] of [[852,393],[393,852],[844,390],[667,375],[320,568],[1366,768],[390.5,712.25]]) {
    for(const scale of [1,.88,.64]) {
      const {aspect,pixelsX,pixelsY}=dimensions(w,h,3,scale)
      assert.equal(aspect,w/h)
      assert.ok(Math.abs(pixelsX-aspect*pixelsY)<.51*(1+aspect))
      assert.ok(pixelsX*pixelsY<=2003000)
    }
  }
  assert.equal(dimensions(0,393,3,1),null)
  assert.equal(dimensions(393,0,3,1),null)
})

function setup() {
  const world=new CollisionWorld(),player=new Player()
  player.reset({x:0,z:0,yaw:0})
  const follow=new FollowCamera(new PerspectiveCamera(),world)
  follow.reset(player)
  function move(right,forward,frames) {
    const input={axes:()=>({right,forward,running:false})}
    for(let i=0;i<frames;i++) {
      player.update(1/60,input,follow.movementYaw(input.axes()),world)
      follow.update(1/60,player,false)
    }
  }
  return {follow,player,move,world}
}

test('Holding left, right or reverse stays straight while the camera follows',()=>{
  for(const [x,z] of [[-1,0],[1,0],[0,-1]]) {
    const {player,follow,move}=setup()
    move(x,z,600)
    assert.ok(player.position.x*x-player.position.z*z>33)
    assert.ok(Math.abs(Math.sin(follow.yaw-player.yaw))<.001)
    assert.ok(Math.cos(follow.yaw-player.yaw)>.99)
  }
})

test('Look gesture has priority, returns with delay and stays put when stationary',()=>{
  const {follow,move,player}=setup()
  move(0,1,60)
  follow.beginLook()
  follow.drag(300,20)
  move(1,0,100)
  assert.ok(Math.abs(follow.yaw+1.5)<.001)
  follow.endLook()
  move(1,0,30)
  assert.ok(Math.abs(follow.yaw+1.5)<.001)
  move(1,0,180)
  assert.ok(Math.abs(follow.yaw-player.yaw)<.01)
  move(0,0,60)
  follow.drag(150,20)
  move(0,0,180)
  assert.ok(Math.abs(follow.yaw-player.yaw+.75)<.01)
})

test('Vehicle camera follows smoothly and retracts at a wall beyond walking distance',()=>{
  const {world,follow}=setup()
  const car=new Car()
  car.position.set(0,0,0)
  car.yaw=Math.PI
  follow.switchMode(true)
  follow.update(1/60,car,false,true)
  assert.ok(Math.abs(follow.yaw)<.08 && follow.distance<6)
  for(let i=0;i<180;i++) follow.update(1/60,car,false,true)
  assert.ok(follow.distance>6 && follow.distance<7 && Math.cos(follow.yaw-car.yaw)>.99)
  world.box(0,-5.7,10,.1,5)
  follow.update(1/60,car,false,true)
  assert.ok(follow.distance<5.8)
})
