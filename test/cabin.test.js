import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Box3, Group, Scene, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { cabin,occupantMotion } from '../src/cabin.js'
import { Car } from '../src/car.js'
import { characterModel } from '../src/characterModel.js'
import { CollisionWorld } from '../src/collision.js'
import { Session } from '../src/session.js'
import { CAR,FLEET_SPECS,HURACAN } from '../src/config.js'
import { Pedestrians } from '../src/pedestrians.js'
import { detailedCar,loadVehicleModels } from '../src/vehicleModels.js'

function setup(spec) {
  const world=new CollisionWorld()
  const s=new Session(world,{reset(){},switchMode(){}},{setMode(){},drive:()=>({})})
  const car=spec===CAR?s.car:new Car(spec)
  if(car!==s.car) s.fleet=[car]
  car.position.set(0,0,0)
  car.yaw=car.bank=car.pitch=car.contact=0
  return {s,car,world}
}

test('Übernahme und Ausstieg berücksichtigen Rückstoss und Drehung nach einem Kontakt',()=>{
  const {s,car,world}=setup(FLEET_SPECS[3])
  s.people=new Pedestrians(null,world,s.fleet)
  car.ai=true
  car.state='FOLLOWING'
  s.player.reset({x:-1.7,z:.21,yaw:0})
  car.rebound=-1.55
  assert.equal(s.interact(),false)
  assert.equal(car.rebound,-1.55)
  car.rebound=-.65
  assert.ok(s.interact())
  s.update(1/60)
  assert.ok(car.rebound<0 && car.position.z>0 && !car.doorAngle)
  for(let i=0;i<300 && s.transition;i++) s.update(1/60)
  assert.equal(car.state,'PLAYER_CONTROLLED')
  assert.equal(car.rebound,0)
  for(const property of ['lateral','spin','rebound']) {
    car[property]=.65
    assert.equal(s.interact(),false)
    assert.equal(car[property],.65)
    car[property]=0
  }
  assert.ok(s.interact())
})

test('Der Blick zur Gefahrenstelle bleibt beim bisherigen Lenker',()=>{
  const {s,car,world}=setup(FLEET_SPECS[3])
  s.people=new Pedestrians(null,world,s.fleet)
  Object.assign(car,{ai:true,state:'FOLLOWING',look:.8,caution:1,watchAngle:.8})
  s.player.reset({x:-1.7,z:.21,yaw:0})
  assert.ok(s.interact())
  s.cancelTransition()
  assert.equal(occupantMotion({},car,0).look,.8)
  assert.ok(s.interact())
  for(let i=0;i<240 && s.transition;i++) s.update(1/60)
  assert.equal(s.vehicle,car)
  assert.equal(car.driver,null)
  assert.equal(occupantMotion({},car,0).look,0)
  car.steer=.2
  assert.ok(occupantMotion({},car,0).look>0)
})

test('Echte Türangeln und Griffe, Standfuss, Dachfreiheit und Hände an vierzehn Lenkrädern',async()=>{
  const data=async name=>Uint8Array.from(await readFile(new URL('../src/models/'+name+'.glb',import.meta.url))).buffer
  globalThis.self=globalThis
  globalThis.createImageBitmap=async()=>({width:1,height:1})
  try {
    await loadVehicleModels(await data('fahrzeuge'))
    const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    const asset=await loader.parseAsync(await data('spielfigur'),'')
    const huracan=await loader.parseAsync(await data('huracan'),'')
    const scene=new Scene(),avatar=characterModel(scene)
    avatar.install(asset)
    const point=(name,y=0)=>asset.scene.getObjectByName(name).localToWorld(new Vector3(0,y,0))
    for(const spec of [CAR,...FLEET_SPECS,HURACAN]) {
      const {parts,draw}=detailedCar(new Group(),spec,spec===HURACAN?huracan.scene:undefined)
      const q=cabin(spec)
      for(const side of [-1,1]) {
        const {s,car,world}=setup(spec)
        const suffix=side<0?'L':'R',door=side<0?parts.doorLeft:parts.doorRight
        assert.ok(door.position.distanceTo(new Vector3(q.hingeX*side,0,q.hingeZ))<.001)
        s.player.reset({x:side*1.8,z:.12,yaw:0})
        const sounds=[]
        s.onSound=name=>sounds.push(name)
        for(const exiting of [false,true]) {
          if(exiting && side===1) world.box(-1.56,0,.2,1,2)
          assert.ok(s.interact())
          assert.equal(car.doorSide,side)
          let hold=0,pull=0,planted=0,start
          for(let i=0;i<170 && s.transition;i++) {
            s.update(1/60)
            const r=s.player.ride
            if(!r?.active) continue
            avatar.draw(s.player,1/60,false)
            scene.updateMatrixWorld()
            assert.deepEqual(asset.scene.parent.scale.toArray(),[1,1,1])
            if(car.doorAngle>.001 && car.doorAngle<q.opening-.001) {
              assert.ok(r.handle>.999)
              draw(car)
              const handle=new Vector3(side*(r.inside?q.innerX:q.outerX),r.inside?q.innerY:q.outerY,
                r.inside?q.innerZ:q.outerZ)
              door.localToWorld(handle.sub(door.position))
              const error=point('Wrist'+suffix,.126).distanceTo(handle)
              assert.ok(error<.025,[spec.label,side,i,error])
              if(r.inside) pull++
              else hold++
            }
            if(r.feet[side<0?0:1].step===0) {
              const foot=point('Foot'+suffix)
              start??=foot
              assert.ok(foot.distanceTo(start)<.008 && Math.abs(foot.y-.023)<.008,[spec.label,side,i,foot.y])
              planted++
            }
            const head=point('Head')
            if(Math.abs(head.x)<spec.halfWidth-.18) assert.ok(head.y+.273<spec.height,[spec.label,side,i,head.y])
          }
          assert.ok(hold>=14 && pull>=14 && planted>=22,[spec.label,side,hold,pull,planted])
          assert.equal(s.transition,null)
          assert.equal(s.driving,!exiting)
          if(exiting) continue
          for(const steer of [0,-.46,.46]) {
            Object.assign(car,{steer,speed:12,accel:steer?8:-14,yawRate:steer*1.3})
            s.syncRider()
            avatar.draw(s.player,1/60,false)
            scene.updateMatrixWorld()
            draw(car)
            const bounds=new Box3()
            asset.scene.traverse(mesh=>{
              if(!mesh.isSkinnedMesh) return
              mesh.computeBoundingBox()
              bounds.union(mesh.boundingBox.clone().applyMatrix4(mesh.matrixWorld))
            })
            assert.ok(bounds.max.y<spec.height-.015 && bounds.min.y>.12,[spec.label,bounds.max.y])
            for(const sign of [-1,1]) {
              const grip=parts.steering.localToWorld(new Vector3(sign*.157,0,0))
              const error=point(sign===1?'WristR':'WristL',.126).distanceTo(grip)
              assert.ok(error<.017,[spec.label,side,steer,error])
            }
          }
          car.stop()
        }
        assert.deepEqual(sounds,['open','close','open','close'])
      }
    }
  } finally {
    delete globalThis.self
    delete globalThis.createImageBitmap
  }
})

test('Belegter Schwenkbereich, Abbruch vor der Freigabe und Erhalt des laufenden Wagens',()=>{
  const {s,car,world}=setup(FLEET_SPECS[3])
  s.people=new Pedestrians(null,world,s.fleet)
  const driver=car.driver,obstacle=s.people.people[0].pose
  car.ai=true
  car.state='FOLLOWING'
  car.steer=.16
  car.rpm=1300
  const wheels=car.wheelRoll=new Float32Array([.1,.2,.3,.4])
  s.player.reset({x:-1.7,z:.21,yaw:0})
  Object.assign(obstacle,{x:-1.84,z:-.54,y:0})
  assert.equal(s.interact(),false)
  obstacle.x=-20
  assert.ok(s.interact())
  s.update(.36)
  assert.ok(driver.notice>.5 && s.transition.running)
  obstacle.x=-1.84
  s.update(1/60)
  assert.equal(s.vehicle,null)
  assert.equal(car.driver,driver)
  assert.ok(car.ai && !car.doorAngle && !driver.notice)
  obstacle.x=-20
  car.rpm=1300
  assert.ok(s.interact())
  const rpm=car.rpm
  for(let i=0;i<200 && s.transition;i++) {
    assert.ok(s.transition.running)
    s.update(1/60)
    if(i===0) assert.ok(car.rpm<rpm && car.rpm>950)
  }
  assert.equal(car.driver,null)
  assert.equal(s.vehicle,car)
  assert.equal(car.wheelRoll,wheels)
  assert.equal(car.steer,.16)
  assert.equal(car.state,'PLAYER_CONTROLLED')
})
