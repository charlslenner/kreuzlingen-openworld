import assert from 'node:assert/strict'
import test from 'node:test'
import { Box3, Raycaster, Scene, Vector3 } from 'three'
import { CAR } from '../src/config.js'
import { Car } from '../src/car.js'
import { createCarModel } from '../src/carModel.js'

const corners=['FrontLeft','FrontRight','RearLeft','RearRight']

test('Das Coupé passt in die Kollisionsfläche und die Kotflügel lassen vier echte Radausschnitte frei',()=>{
  const scene=new Scene()
  createCarModel(scene)
  const bounds=new Box3().setFromObject(scene,true)
  assert.equal(scene.children.length,1)
  assert.ok(bounds.min.x>=-CAR.halfWidth && bounds.max.x<=CAR.halfWidth)
  assert.ok(bounds.min.z>=-CAR.halfLength && bounds.max.z<=CAR.halfLength)
  assert.ok(Math.abs(bounds.min.y)<1e-6 && bounds.max.y<=CAR.height)
  const body=scene.getObjectByName('Lack')
  const shared=new Set()
  for(const name of corners) {
    const pivot=scene.getObjectByName(name),{x,y,z}=pivot.position
    assert.equal(x,(name.endsWith('Left')?-1:1)*CAR.halfTrack)
    assert.equal(z,(name.startsWith('Front')?-1:1)*CAR.wheelbase/2)
    assert.equal(y,CAR.tyreRadius)
    const wheel=pivot.getObjectByName(name+'_Roll')
    shared.add(wheel.geometry)
    const side=Math.sign(x)
    const ray=new Raycaster(new Vector3(side*1.25,y+.11,z),new Vector3(-side,0,0),0,.58)
    assert.ok(ray.intersectObject(wheel).length)
    assert.equal(ray.intersectObject(body).length,0)
    ray.ray.origin.y=.75
    assert.ok(ray.intersectObject(body).length)
  }
  assert.equal(shared.size,1)
})

test('Beide Vorderräder lenken, vier Räder federn einzeln und die Bremsen drehen sich nicht mit',()=>{
  const scene=new Scene(),car=new Car()
  const draw=createCarModel(scene)
  car.travel.set([.01,.02,-.02,-.01])
  car.roll=-1.82
  car.steer=.35
  car.bodyPitch=-.027
  car.bodyRoll=.015
  draw(car,true,true)
  const body=scene.getObjectByName('Karosserie')
  assert.equal(body.rotation.x,car.bodyPitch)
  assert.equal(body.rotation.z,car.bodyRoll)
  for(const [index,name] of corners.entries()){
    const pivot=scene.getObjectByName(name)
    const hub=pivot.getObjectByName(name+'_Roll')
    assert.equal(pivot.rotation.y,index<2?car.steer:0)
    assert.equal(hub.rotation.x,car.roll)
    assert.equal(Math.abs(pivot.children.find(m=>m!==hub).rotation.x),0)
    assert.equal(pivot.position.y,CAR.tyreRadius+car.travel[index])
  }
})

test('Sitzpose, Bremslicht und Rückfahrlicht folgen dem Fahrzustand auch nach dem Ausblenden',()=>{
  const scene=new Scene(),car=new Car()
  const draw=createCarModel(scene)
  const driver=scene.getObjectByName('Spielfigur am Lenkrad')
  const red=scene.getObjectByName('Bremsleuchten').material.color
  const white=scene.getObjectByName('Rückfahrleuchten').material.color
  draw(car,true,false)
  assert.ok(!driver.visible)
  const tail=red.r,off=white.r
  car.braking=true
  draw(car,true,true)
  assert.ok(driver.visible && red.r>tail && white.r===off)
  draw(car,false)
  assert.ok(!scene.getObjectByName('Sportwagen').visible)
  car.braking=false
  car.speed=-1
  draw(car,true,true)
  assert.ok(red.r===tail && white.r>off && white.r===white.g && white.g===white.b)
  car.stop()
  draw(car,true,false)
  assert.ok(!driver.visible && red.r===tail && white.r===off)
})
