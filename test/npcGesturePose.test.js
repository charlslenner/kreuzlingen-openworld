import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Group,Quaternion,Scene,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {characterModel} from '../src/characterModel.js'
import {Car} from '../src/car.js'
import {citizenRigs} from '../src/citizenRig.js'
import {CollisionWorld} from '../src/collision.js'
import {NpcHealth} from '../src/combat.js'
import {FLEET_SPECS} from '../src/config.js'
import {createEmployeeModel} from '../src/employeeModel.js'
import {createNPC,seat} from '../src/npc.js'
import {Player} from '../src/player.js'
import {createScooterModels} from '../src/scooterModel.js'

async function load(name) {
  const data=await readFile(new URL('../src/models/'+name+'.glb',import.meta.url))
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(Uint8Array.from(data).buffer,'')
}
function person(id=0) {
  const pose={x:0,y:0,z:0,yaw:0,gait:0,phase:0,turn:0,look:0,blend:0,idle:0,swing:0}
  return {id,pose,health:new NpcHealth(pose,{...pose})}
}
const signal=(gesture,progress=.5,hand='both')=>({gesture,progress,hand,target:{x:0,y:1.57,z:3}})
const upper={lean:0,pitch:0,turn:0,look:0}
const at=(bone,x=0,y=0,z=0)=>bone.localToWorld(new Vector3(x,y,z))
const bench=()=>({mode:'sit',progress:1,height:.465,phase:'SEATED'})
const facing=(bone,x,y,z)=>new Vector3(x,y,z).applyQuaternion(bone.getWorldQuaternion(new Quaternion()))

test('Spielfigur winkt mit offener Hand im Stand und auf der Bank bei 30, 60 und 120 Hz',async()=>{
  const scene=new Scene(),avatar=characterModel(scene),player=new Player()
  player.reset({x:0,z:0,yaw:0})
  avatar.install(await load('spielfigur'))
  const bone=name=>scene.getObjectByName('Spielfigur').skeleton.getBoneByName(name)
  for(const seated of [false,true]) for(const hand of ['left','right']) {
    player.interaction=seated?bench():null
    player.socialPose=null
    avatar.draw(player,0,false)
    const s=hand==='left'?'L':'R',elbow=bone('LowerArm'+s),wrist=bone('Wrist'+s)
    const rest=at(wrist),feet=at(bone('FootL'))
    const samples=[]
    for(const hz of [30,60,120]) {
      let previous
      let low=Infinity,high=-Infinity
      for(let i=0;i<=hz;i++) {
        const t=i/hz
        player.socialPose=signal('wave',t,hand)
        player.socialPose.target.z=-3
        player.socialPose.seated=seated
        avatar.draw(player,0,false)
        const point=at(wrist,0,.115)
        if(previous) assert.ok(point.distanceTo(previous)<5.6/hz)
        previous=point
        if(hz===30) samples.push(point)
        else if(i%(hz/30)===0) assert.ok(samples[i*30/hz].distanceTo(point)<1e-5)
        if(t>.37 && t<.66) {
          low=Math.min(low,point.x)
          high=Math.max(high,point.x)
          assert.ok(point.y>rest.y+.48)
          assert.ok(facing(wrist,0,0,-1).z<-.81)
        }
        assert.ok(Math.abs(at(wrist).distanceTo(at(elbow))-.235)<.001)
        assert.ok(at(bone('FootL')).distanceTo(feet)<1e-5)
      }
      assert.ok(high-low>.052)
      assert.ok(at(wrist).distanceTo(rest)<1e-5)
    }
  }
  player.reset({x:0,z:0,yaw:0})
  assert.equal(player.socialPose,null)
})

test('Passanten und Lenker behalten Blickgrenze, Gelenklängen, Detailwechsel und Griff am Einkauf',async()=>{
  const scene=new Scene(),rigs=citizenRigs(scene,await load('passanten'),32)
  for(let id=0;id<32;id++) {
    const p=person(id),{mesh}=rigs.profile(id)
    const bone=name=>mesh.skeleton.getBoneByName(name)
    const draw=(distance=2)=>rigs.draw(p,distance,1,upper)
    p.pose.gait=1
    p.pose.phase=1.16
    p.pose.prop=id%2?'bag':'can'
    p.health.socialPose=signal('wave')
    p.health.socialPose.target.x=2
    p.health.socialPose.target.z=-.13
    for(const distance of [1,23,1]) {
      draw(distance)
      const hand=bone('HandL'),head=bone('Head')
      const item=mesh.getObjectByName('Einkauf')
      const gap=at(item).distanceTo(at(bone('HandR'),0,-.092))
      assert.ok(Math.abs(gap-(p.pose.prop==='bag'?0:.065))<.001)
      assert.ok(head.rotation.y>.85 && head.rotation.y<=1.12)
      assert.ok(at(hand,0,-.092).y>at(bone('ArmL')).y+.14)
      assert.ok(facing(hand,-1,0,0).z>.77)
      const wrist=mesh.worldToLocal(at(hand)),elbow=mesh.worldToLocal(at(bone('ElbowL')))
      assert.ok(Math.abs(wrist.distanceTo(elbow)-.256)<1e-4)
    }
    p.crossing=p.health.crossing=true
    draw()
    assert.ok(at(bone('HandL')).y<at(bone('ArmL')).y-.37)
    assert.ok(Math.abs(bone('Head').rotation.y)<.2)
    p.crossing=p.health.crossing=false
    p.health.socialPose.hand='none'
    p.health.socialPose.target={x:0,y:1.34,z:3}
    draw()
    assert.ok(at(bone('HandL')).y<at(bone('ArmL')).y-.37)
    assert.ok(bone('Head').rotation.x>.15)
    draw(57)
    assert.equal(mesh.parent,null)
  }
  rigs.dispose()
})

test('Gespräch, Ablehnung und Dank lösen sich wieder, keine veränderte Ruhepose',async()=>{
  const rigs=citizenRigs(new Scene(),await load('passanten'),1),p=person()
  const {mesh}=rigs.profile(0)
  const bone=name=>mesh.skeleton.getBoneByName(name)
  const draw=()=>rigs.draw(p,1,1,upper)
  const gestures=['look','nod','raise','wave','shrug','point','shake','fold','palms','both',
    'hip','lean','shift','open','refuse','angry','thanks','warn','away','bye']
  for(const seated of [true,false]) {
    p.pose.interaction=seated?bench():null
    p.health.socialPose=null
    draw()
    const baseline=at(bone('HandR')),foot=at(bone('FootR'))
    for(const gesture of gestures) {
      let previous,max=0
      for(let i=0;i<=60;i++) {
        p.health.socialPose={...signal(gesture,i/60),seated}
        if(gesture==='point') p.health.socialPose.target.y=6
        draw()
        const point=at(bone('HandR'))
        assert.ok(at(bone('FootR')).distanceTo(foot)<1e-5)
        assert.ok(Math.abs(bone('Head').rotation.x)<=.72)
        if(i===30 && gesture==='point') {
          assert.ok(bone('Head').rotation.x<-.44)
          assert.ok(point.y>at(bone('ArmR')).y+.23)
        }
        if(gesture==='fold' && i===30) assert.ok(point.x>at(bone('HandL')).x)
        if(previous) assert.ok(point.distanceTo(previous)<.095,gesture)
        previous=point
        max=Math.max(max,point.distanceTo(baseline))
      }
      if(!['look','nod','shake','lean','shift','away'].includes(gesture)) assert.ok(max>.095,gesture)
      assert.ok(previous.distanceTo(baseline)<1e-5)
    }
  }
  rigs.dispose()
})

test('Dame grüsst mit rechts, die Zigarette bleibt in der linken Hand am Rollator',()=>{
  const scene=new Scene(),world=new CollisionWorld()
  let lady
  globalThis.document={createElement:()=>({getContext:()=>({fillRect(){},fillText(){}})})}
  try {lady=createNPC(scene,world)} finally {delete globalThis.document}
  const cigarette=scene.getObjectByName('Zigarette'),left=cigarette.parent
  const right=scene.getObjectByName('Unterarm -1')
  const palm=()=>at(right,.082,.002,.262)
  const initial=palm()
  for(let i=0;i<=90;i++) {
    lady.health.socialPose=signal('wave',i/90)
    lady.health.socialPose.target={x:seat.x-2,y:1.6,z:seat.z}
    lady.draw(1/60,seat)
    assert.equal(cigarette.parent,left)
    assert.ok(cigarette.visible && at(cigarette).distanceTo(at(left))<.001)
    if(i===45) {
      assert.ok(palm().y>initial.y+.34)
      assert.ok(palm().y>at(left).y+.28)
    }
    assert.equal(lady.health.inSeat,true)
  }
})

test('Mitarbeiter hält den Standfuss beim Winken und den Griff beim Bedienen',async()=>{
  const root=new Group(),model=createEmployeeModel(root),p=person(31)
  model.install(await load('studiofigur'))
  const bone=name=>root.getObjectByName('Studiocharakter').skeleton.getBoneByName(name)
  const palm=()=>at(bone('ElbowR'),0,-.291,.006),sole=()=>at(bone('ShinL'),0,-.462,.16)
  model.animate(p.health,0)
  const initial=palm(),foot=sole()
  p.health.socialPose=signal('wave')
  p.health.socialPose.target.x=2
  model.animate(p.health,0)
  assert.ok(palm().y>initial.y+.6)
  assert.ok(sole().distanceTo(foot)<.001)
  Object.assign(p.pose,{activity:'serve',reach:new Vector3(-.17,1.13,.495),progress:.5})
  model.animate(p.health,0)
  assert.ok(palm().distanceTo(p.pose.reach)<.014)
  for(const activity of ['arms','watch']) {
    p.health.socialPose=null
    p.pose.activity=activity
    model.animate(p.health,0)
    const held=palm()
    p.health.socialPose=signal('raise')
    p.health.socialPose.target.x=2
    model.animate(p.health,0)
    assert.ok(palm().distanceTo(held)<.001)
    assert.ok(bone('Head').rotation.y>.4)
    assert.ok(bone('Head').rotation.x>.05)
  }
})

test('Lenker nickt nur im Stillstand, beide Hände behalten die Griffe',async()=>{
  const rigs=citizenRigs(new Scene(),await load('passanten'),1)
  const personInCar=person()
  const car=personInCar.car=new Car(FLEET_SPECS[0])
  car.position.set(0,0,0)
  car.yaw=car.pitch=car.bank=car.contact=0
  const bone=name=>rigs.profile(0).mesh.skeleton.getBoneByName(name)
  function draw(socialPose) {
    personInCar.health.socialPose=socialPose
    rigs.draw(personInCar,1,0,upper)
    return {left:at(bone('HandL')),right:at(bone('HandR')),look:bone('Head').rotation.y}
  }
  for(const speed of [0,3]) {
    car.speed=speed
    const base=draw(null)
    const greeting=signal('wave')
    greeting.target={x:-2,y:1.52,z:-2}
    const current=draw(greeting)
    assert.ok(current.left.distanceTo(base.left)<.001)
    assert.ok(current.right.distanceTo(base.right)<.001)
    assert.ok(speed?current.look===base.look:current.look>.5)
  }
  rigs.dispose()
})

test('Motorradfahrer winkt zu Fuss und behält im Sattel beide Hände am Lenker',()=>{
  const model=createScooterModels(new Scene()),p=person(32)
  model.scooter.visible=false
  const bike={position:new Vector3(),yaw:0,contact:0,bank:0,speed:0,pitch:0,lean:0}
  function hands() {
    model.draw(bike,p.pose,p.health)
    return [-1,1].map(side=>at(model.rider.getObjectByName('Hand '+side)))
  }
  const initial=hands()
  p.health.socialPose=signal('wave')
  assert.ok(hands()[0].y>initial[0].y+.6)
  for(const blend of [.24,1]) {
    p.pose.blend=blend
    const grip=hands()
    p.health.socialPose=null
    hands().forEach((hand,i)=>assert.ok(hand.distanceTo(grip[i])<.001))
    p.health.socialPose=signal('both')
  }
})
