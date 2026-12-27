import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Box3, Euler, Group, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { aviationModel } from '../src/aviationModel.js'
import { characterModel } from '../src/characterModel.js'
import { Player } from '../src/player.js'
import { WORLD } from '../src/config.js'

async function decode(url) {
  const bytes=await readFile(new URL(url))
  return this.parseAsync(Uint8Array.from(bytes).buffer,'')
}

test('MH-6M · beide Detailstufen am selben Mast und nur ein Modell nach Ortswechsel',async t=>{
  const load=t.mock.method(GLTFLoader.prototype,'loadAsync',decode)
  const actors=new Group(),player=new Player()
  const h={position:new Vector3(),yaw:0,pitch:0,roll:0,rotor:0}
  const {promise,resolve}=Promise.withResolvers()
  const draw=aviationModel(actors,{helicopter:h,player,subject:player},resolve)
  player.reset({x:WORLD.buildingView+10,z:0,yaw:0})
  draw(0)
  assert.equal(load.mock.callCount(),0)
  player.position.x=0
  draw(0)
  await promise
  const part=name=>actors.getObjectByName(name)
  const fuselage=part('Zelle'),main=part('Hauptrotor')
  assert.ok(part('Kanzel').material.transparent && !part('Kanzel').material.depthWrite)
  assert.ok(Math.abs(new Box3().setFromObject(fuselage,true).min.y)<.01)
  for(const prefix of ['','Fern']) {
    const head=part(prefix+'Hauptrotor'),tail=part(prefix+'Heckrotor')
    assert.ok(head.position.distanceTo(new Vector3(0,2.615,0))<.001)
    assert.ok(tail.position.distanceTo(new Vector3(.235,1.57,-4.8))<.001)
  }
  h.rotor=1
  draw(1/60)
  assert.ok(main.visible && main.rotation.y>0 && part('Heckrotor').rotation.x<0)
  player.position.x=WORLD.medium
  draw(0)
  assert.ok(!main.visible && part('FernHauptrotor').visible)
  assert.equal(main.rotation.y,part('FernHauptrotor').rotation.y)
  player.position.x=WORLD.buildingView+10
  draw(0)
  assert.ok(!part('MH-6M Little Bird').visible)
  player.position.x=0
  draw(0)
  assert.equal(part('Hauptrotor'),main)
  assert.equal(load.mock.callCount(),1)
})

test('MH-6M · Spielfigur im Sitz, Hände an den Hebeln und den Fallschirmgurten',async()=>{
  const actors=new Group(),player=new Player(),avatar=characterModel(actors)
  const asset=await decode.call(new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
    new URL('../src/models/spielfigur.glb',import.meta.url))
  avatar.install(asset)
  const h={position:new Vector3(),yaw:0,pitch:0,roll:0}
  player.reset({x:0,z:0,yaw:0})
  const point=(bone,y=0)=>asset.scene.getObjectByName(bone).localToWorld(new Vector3(0,y,0))
  const pose=()=>{avatar.draw(player,1/60,false);actors.updateMatrixWorld(true)}
  player.ride={helicopter:h}
  pose()
  const bounds=new Box3().setFromObject(asset.scene,true)
  assert.ok(bounds.min.y>.72 && bounds.max.y<1.959,[bounds.min.y,bounds.max.y])
  assert.ok(point('WristR',.126).distanceTo(new Vector3(.291,1.082,.778))<.02)
  assert.ok(point('WristL',.126).distanceTo(new Vector3(.536,.986,.778))<.025)
  h.pitch=.15;h.yaw=2;h.roll=-.32
  pose()
  const stick=new Vector3(.291,1.082,.778).applyEuler(new Euler(h.pitch,h.yaw,h.roll,'YXZ'))
  assert.ok(point('WristR',.126).distanceTo(stick)<.02)
  player.ride=null
  player.position.set(WORLD.buildingView+100,30,0)
  player.parachute={open:0,bank:.3,age:.84}
  const draw=aviationModel(actors,{helicopter:h,player,subject:player})
  draw(0)
  const wing=actors.getObjectByName('Schirmkappe und Fangleinen')
  assert.ok(!wing.visible)
  player.parachute.open=1
  draw(0)
  pose()
  assert.ok(wing.visible)
  for(const side of [-1,1]) {
    const hand=point(side<0?'WristL':'WristR',.126)
    const grip=wing.localToWorld(new Vector3(side*.34,.289,-.154))
    assert.ok(hand.distanceTo(grip)<.025)
  }
  player.parachute=null
  draw(0)
  assert.ok(!wing.parent.visible)
})
