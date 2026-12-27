import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Box3,Group,Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { HURACAN,VROD,GEARS } from '../src/config.js'
import { Car } from '../src/car.js'
import { Scooter } from '../src/scooter.js'
import { Session } from '../src/session.js'
import { CollisionWorld } from '../src/collision.js'
import { detailedBike,detailedCar,distantCar } from '../src/vehicleModels.js'
import { damageContact,resetDamage } from '../src/vehicleDamage.js'
import { gripPoint,footPoint } from '../src/motorcyclePose.js'
import { startBikeCrash } from '../src/motorcycleCrash.js'
import { stepTraffic } from '../src/city.js'

async function asset(spec) {
  const data=await readFile(new URL('../src/models/'+spec.model+'.glb',import.meta.url))
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const gltf=await loader.parseAsync(Uint8Array.from(data).buffer,'')
  assert.ok(gltf.parser.json.extensionsRequired.includes('EXT_meshopt_compression'))
  const distant=gltf.scene.getObjectByName(spec===VROD?'Vrod_distant':'Huracan_distant')
  assert.ok(distant.geometry.attributes.color && distant.geometry.index.count<6000)
  return gltf.scene
}

function extent(root) {
  const box=new Box3()
  root.updateWorldMatrix(true,true)
  root.traverseVisible(m=>{
    if(m.isMesh) box.union(new Box3().setFromObject(m,true))
  })
  return box
}

function checkSize(root,spec) {
  const {min,max}=extent(root)
  assert.ok(Math.max(-min.x,max.x)<spec.halfWidth+.001,[min.x,max.x])
  assert.ok(Math.max(-min.z,max.z)<spec.halfLength+.001,[min.z,max.z])
  assert.ok(Math.abs(min.y)<.001 && max.y<spec.height+.001,[min.y,max.y])
}

test('Huracán · Räder, Mittellicht, Fernmodell und eigene Schadenspuffer',async()=>{
  const scene=await asset(HURACAN)
  const car=new Car(HURACAN),root=new Group()
  const {parts,draw}=detailedCar(root,HURACAN,scene)
  const low=distantCar(new Group(),HURACAN,scene)
  checkSize(root,HURACAN)
  const body=parts.body.geometry
  Object.assign(car,{yaw:0,steer:.23,braking:true,wheelRoll:[.3,.5,.7,.9]})
  draw(car)
  low.draw(car)
  assert.ok(low.group.getObjectByName('Bremsleuchten').visible)
  for(const [i,key] of ['FrontLeft','FrontRight','RearLeft','RearRight'].entries()) {
    const pivot=root.getObjectByName(key)
    assert.equal(pivot.rotation.y,i<2?car.steer:0)
    assert.equal(pivot.getObjectByName(key+'_Roll').rotation.x,car.wheelRoll[i])
  }
  damageContact(car,0,2.26,24,24*HURACAN.mass,0,'vehicle')
  draw(car)
  assert.ok(!parts.tailCentre.visible && !parts.tailLeft.visible && !parts.tailRight.visible)
  assert.notEqual(parts.body.geometry,body)
  resetDamage(car)
  assert.ok(parts.tailCentre.visible && parts.body.geometry===body)
})

test('V-Rod · Lenkung, Griff- und Fussposition, Ständer, Aufbau und Bodenkontakt beim Sturz',async()=>{
  const scene=await asset(VROD),root=new Group()
  const bike=new Scooter(new CollisionWorld(),VROD.parking,null,VROD)
  const draw=detailedBike(root,VROD,scene)
  const fork=root.getObjectByName('Lenkkopf'),stand=root.getObjectByName('Seitenständer')
  draw(bike)
  assert.ok(stand.visible && Math.abs(extent(stand).min.y)<.02,String(extent(stand).min.y))
  bike.setState('PARKED','PLAYER_DRIVING')
  bike.riderBlend=1
  draw(bike)
  assert.ok(!stand.visible)
  checkSize(root,VROD)
  assert.ok(fork.getObjectByName('Windschild') && fork.getObjectByName('mirrorLeft'))
  const {rider}=VROD
  for(const steer of [-.55,0,.55]) {
    Object.assign(bike,{steer,roll:1.2,frontOffset:.1})
    draw(bike)
    assert.equal(fork.rotation.y,steer)
    assert.equal(fork.getObjectByName('Vorderrad').rotation.x,1.3)
    for(const side of [-1,1]) {
      const grip=gripPoint(new Vector3(),side,steer,rider)
      grip.z+=rider.seatZ
      const pin=fork.localToWorld(new Vector3(side*rider.grip.x,rider.grip.y,rider.grip.z-rider.column))
      assert.ok(pin.distanceTo(grip)<.001)
      const foot=footPoint(new Vector3(),side,6,0,0,rider)
      assert.ok(Math.abs(foot.z+.084+rider.seatZ-rider.peg.z)<.001)
    }
  }
  bike.parkPlayer()
  for(const fallSide of [-1,1]) for(let i=0;i<=20;i++) {
    bike.fall=i/20
    bike.fallSide=fallSide
    draw(bike)
    const {min,max}=extent(root)
    assert.ok(Math.abs(min.y)<.022,[i,min.y])
    assert.ok(Math.max(-min.x,max.x)<VROD.fallenHalfWidth,[i,min.x,max.x])
  }
})

test('Ein Sturz und das Aufrichten der V-Rod verändern das rote Motorrad nicht',()=>{
  const world=new CollisionWorld(),red=new Scooter(world,{x:10,z:1,yaw:0})
  const s=new Session(world,{reset(){},switchMode(){}},{setMode(){},drive:()=>({})},red)
  const {vrod}=s
  vrod.setState('PARKED','PLAYER_DRIVING')
  vrod.position.set(0,0,0)
  vrod.yaw=0
  s.vehicle=vrod
  vrod.impact=21
  damageContact(vrod,0,1,21,21*VROD.mass,0,'wall')
  assert.ok(startBikeCrash(s))
  for(let i=0;i<120 && s.player.crash;i++) s.update(1/60)
  assert.equal(vrod.fall,1)
  assert.ok(!red.fall && !red.damage && red.x===10 && red.state==='PARKED')
  vrod.stop()
  assert.ok(s.entry()===vrod && s.interact())
  for(let i=0;i<180 && s.transition;i++) s.update(1/60)
  assert.ok(s.vehicle===vrod && !s.transition && !vrod.fall && vrod.damage)
  s.reset()
  assert.ok(!vrod.damage && vrod.position.x===VROD.parking.x)
})

test('Beide Schlossfahrzeuge behalten ihre Position und Belegung nach der Fahrt und bei Ortswechseln',()=>{
  for(const hz of [30,60,120]) for(const name of ['vrod','huracan']) {
    const world=new CollisionWorld(),input={setMode(){},drive:()=>({gas:true})}
    const s=new Session(world,{reset(){},switchMode(){}},input)
    const v=s[name],bike=v===s.vrod
    const p=bike?v.point(.8):v.point(-1.58,.72)
    s.player.reset({x:bike?p.x:p[0],z:bike?p.z:p[1],y:v.position.y,yaw:0})
    assert.ok(s.interact() && s.vehicle===v)
    const start=v.position.clone()
    for(let i=0;i<3*hz;i++) s.update(1/hz)
    assert.ok(v.position.distanceTo(start)>1 && v.speed>3)
    assert.ok(v.rpm>GEARS[v.spec.engine].idle && v.rpm<=GEARS[v.spec.engine].redline)
    v.stop()
    assert.ok(s.interact())
    for(let i=0;i<3*hz && s.transition;i++) s.update(1/hz)
    const parked=v.position.clone(),foot=s.player.position.clone()
    s.player.reset({x:0,z:0,yaw:0})
    s.traffic={drivers:[],update(){}}
    s.people={update(){},reset(){},people:[],occupies:()=>false}
    s.vehicles=[s.car,...s.garage]
    stepTraffic(1/hz,s)
    assert.ok(!s.driving && v.position.equals(parked))
    assert.equal(world.nearby(parked).filter(o=>o.owner===v).length,1)
    s.player.reset({...foot,yaw:0})
    assert.ok(s.interact() && s.vehicle===v)
    s.reset()
    assert.ok(s[name]===v && v.position.equals(start))
    assert.equal(world.nearby(start).filter(o=>o.owner===v).length,1)
  }
})
