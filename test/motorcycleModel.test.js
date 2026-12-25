import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Box3, Scene, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { characterModel } from '../src/characterModel.js'
import { CollisionWorld } from '../src/collision.js'
import { SCOOTER } from '../src/config.js'
import { column, peg, riderSeatZ, scooterGrip } from '../src/motorcyclePose.js'
import { Player } from '../src/player.js'
import { scooterPose, VEHICLE_STATE } from '../src/scooter.js'
import { createScooterModels } from '../src/scooterModel.js'
import { ScooterTrip } from '../src/scooterNpc.js'

const {PARKED,NPC_DRIVING,PLAYER_DRIVING}=VEHICLE_STATE
function size(mesh) {
  mesh.updateWorldMatrix(true,true)
  return new Box3().setFromObject(mesh,true)
}
const point=mesh=>mesh.getWorldPosition(new Vector3())
function setup() {
  const trip=new ScooterTrip(new CollisionWorld())
  const scene=new Scene()
  const {scooter,rider,draw}=createScooterModels(scene)
  const {bike}=trip
  bike.position.set(0,0,0)
  bike.pitch=bike.yaw=bike.bank=bike.contact=0
  const stand=scooter.getObjectByName('Seitenständer')
  const fork=scooter.getObjectByName('Lenkkopf')
  const grip=side=>fork.localToWorld(new Vector3(side*scooterGrip.x,scooterGrip.y,scooterGrip.z-column))
  return {trip,bike,scene,rider,scooter,stand,fork,grip,draw:()=>draw(bike,trip.rider)}
}

test('Motorrad passt zur Kollisionsfläche, steht auf dem Ständer und bewegt Gabel, Räder und Bremslicht',()=>{
  const {bike,scooter,stand,fork,draw}=setup()
  const front=fork.getObjectByName('Vorderrad')
  const rear=scooter.getObjectByName('Hinterrad')
  const brake=scooter.getObjectByName('Bremsleuchte')
  const light=brake.material.color.getHex()
  draw()
  assert.ok(stand.visible && Math.abs(size(stand).min.y)<.01)
  assert.ok(Math.abs(fork.parent.rotation.z)>.05)
  assert.ok(bike.setState(PARKED,PLAYER_DRIVING))
  bike.riderBlend=1
  draw()
  assert.ok(!stand.visible && fork.parent.rotation.z===0)
  const box=size(fork.parent)
  assert.ok(Math.max(-box.min.x,box.max.x)<=SCOOTER.halfWidth)
  assert.ok(Math.max(-box.min.z,box.max.z)<=SCOOTER.halfLength)
  assert.ok(box.max.y<=SCOOTER.height && Math.abs(box.min.y)<.001)
  assert.ok(Math.abs(point(front).z-point(rear).z-SCOOTER.wheelbase)<.001)
  assert.ok(size(rear).max.x>size(front).max.x+.025)
  Object.assign(bike,{steer:.32,lean:-.26,roll:2.13,braking:true})
  draw()
  assert.equal(front.rotation.x,bike.roll)
  assert.equal(rear.rotation.x,bike.roll)
  assert.equal(fork.rotation.y,bike.steer)
  assert.equal(fork.parent.rotation.z,bike.lean)
  assert.notEqual(brake.material.color.getHex(),light)
  bike.parkPlayer()
  draw()
  assert.equal(brake.material.color.getHex(),light)
  assert.ok(stand.visible)
})

test('Fahrer lehnt sich zusammen mit dem Motorrad, hält beide Griffe und stützt sich beim Halt ab',()=>{
  const {trip,bike,rider,fork,grip,draw}=setup()
  assert.ok(bike.setState(PARKED,NPC_DRIVING))
  trip.speed=8
  for(const steer of [-.38,0,.38]) {
    bike.steer=steer
    bike.lean=-steer
    trip.onBike(1)
    draw()
    assert.ok(rider.getObjectByName('Integralhelm').visible)
    for(const side of [-1,1]) {
      const hand=point(rider.getObjectByName('Hand '+side))
      assert.ok(hand.distanceTo(grip(side))<.001)
      const foot=fork.parent.worldToLocal(point(rider.getObjectByName('Schuh '+side)))
      assert.ok(Math.abs(foot.y-peg.y-.085)<.001)
      assert.ok(Math.abs(foot.x-side*peg.x)<.001)
    }
  }
  bike.steer=bike.lean=trip.speed=0
  trip.onBike(1)
  draw()
  assert.ok(size(rider.getObjectByName('Schuh -1')).min.y<.04)
  trip.onBike(0,0,true)
  draw()
  assert.ok(!rider.getObjectByName('Integralhelm').visible)
})

test('Spielfigur greift beim Lenken zu, mit verbundenen Schuhgelenken und abnehmbarem Helm',async()=>{
  const {bike,scene,grip,draw,fork}=setup()
  const avatar=characterModel(scene)
  globalThis.self=globalThis
  globalThis.createImageBitmap=async()=>({width:1,height:1})
  try {
    const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    const data=await readFile(new URL('../src/models/spielfigur.glb',import.meta.url))
    const glb=await loader.parseAsync(Uint8Array.from(data).buffer,'')
    avatar.install(glb)
    const bone=name=>glb.scene.getObjectByName(name)
    const player=new Player()
    player.reset({x:0,z:0,yaw:0})
    bike.setState(PARKED,PLAYER_DRIVING)
    bike.riderBlend=1
    bike.speed=4
    for(const steer of [-.53,0,.53]) {
      bike.steer=steer
      bike.lean=-steer*.6
      player.ride=scooterPose(bike,{x:0,z:0,yaw:0,side:-1},1,0,riderSeatZ)
      avatar.draw(player,.016,false)
      draw()
      assert.ok(bone('Integralhelm').visible)
      for(const [side,suffix] of [[1,'L'],[-1,'R']]) {
        const palm=bone('Wrist'+suffix).localToWorld(new Vector3(0,.126,0))
        assert.ok(palm.distanceTo(grip(side))<.052,'Handabstand '+palm.distanceTo(grip(side)))
        const foot=fork.parent.worldToLocal(point(bone('Foot'+suffix)))
        assert.ok(Math.abs(foot.y-peg.y)<.04)
        assert.ok(Math.abs(foot.x-side*peg.x)<.025)
      }
    }
    player.ride=null
    avatar.draw(player,.016,false)
    assert.ok(!bone('Integralhelm').visible)
    for(const suffix of ['L','R']) assert.ok(point(bone('Foot'+suffix)).y<.06)
  } finally {
    delete globalThis.createImageBitmap
    delete globalThis.self
  }
})
