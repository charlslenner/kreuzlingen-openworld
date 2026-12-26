import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Scene, Vector3 } from 'three'
import { CollisionWorld } from '../src/collision.js'
import { Session } from '../src/session.js'
import { createFleet } from '../src/fleet.js'
import { trafficModels } from '../src/trafficModels.js'
import { Pedestrians } from '../src/pedestrians.js'
import { FLEET_SPECS } from '../src/config.js'
import { alignVehicle } from '../src/roadSurface.js'
import { GameAudio } from '../src/audio.js'
import { motorWave } from '../src/engineSound.js'

function setup(i=0) {
  const world=new CollisionWorld()
  const session=new Session(world,{reset(){},switchMode(){}},{setMode(){},drive:()=>({gas:true})})
  const car=createFleet()[i]
  session.fleet=[car]
  session.people=new Pedestrians(null,world,session.fleet)
  car.position.set(0,0,0)
  car.yaw=0
  car.ai=true
  car.state='FOLLOWING'
  alignVehicle(car,car.spec)
  car.syncFootprint(world)
  session.player.reset({x:-1.6,z:.12,yaw:0})
  return {car,session,world,driver:car.driver}
}

function finish(session) {
  let frames=0
  while(session.transition && frames++<200) session.update(1/60)
  assert.ok(!session.transition)
  return frames
}

test('Alle zwölf Lenker verlassen ihren einzigen Sitz, danach bleibt das Fahrzeug am Abstellort',()=>{
  const ids=new Set()
  for(let i=0;i<FLEET_SPECS.length;i++) {
    const {session:s,world,car,driver}=setup(i)
    ids.add(car.spec.plate)
    car.speed=3
    assert.equal(s.entry(),null)
    car.speed=1.2
    assert.equal(s.entry(),car)
    assert.ok(s.interact())
    assert.equal(car.ai,false)
    assert.equal(car.state,'BOARDING')
    assert.equal(s.interact(),false)
    let angle=0,sawExit=false
    for(let n=0;n<180 && s.transition;n++) {
      s.update(1/60)
      angle=Math.max(angle,car.doorAngle)
      if(driver.exit?.progress>.1) sawExit=true
      if(car.driver && s.player.ride) assert.equal(s.player.ride.blend,0)
      if(n>12) assert.equal(car.speed,0)
    }
    assert.ok(angle>1 && sawExit)
    assert.equal(driver.car,null)
    assert.equal(car.driver,null)
    assert.equal(s.subject,car)
    assert.equal(car.doorAngle,0)
    assert.equal(car.state,'PLAYER_CONTROLLED')
    assert.equal(s.player.ride.blend,1)
    assert.equal(world.nearby(car.position).filter(o=>o.owner===car).length,0)
    for(let k=0;k<90;k++) s.update(1/60)
    assert.ok(car.speed>3 && car.speed<car.spec.topSpeed)
    assert.equal(s.interact(),false)
    car.stop()
    const here=car.position.clone()
    assert.ok(s.interact())
    assert.ok(finish(s)>60)
    assert.ok(!s.driving && !car.ai)
    assert.equal(car.state,'ABANDONED')
    assert.equal(world.nearby(here).filter(o=>o.owner===car).length,1)
    assert.ok(s.interact())
    finish(s)
    assert.equal(s.subject,car)
    s.reset()
    assert.equal(s.driving,false)
    assert.ok(car.position.equals(here))
    assert.equal(world.nearby(here).filter(o=>o.owner===car).length,1)
  }
  assert.equal(ids.size,12)
})

test('Abbruch vor und nach Sitzfreigabe und blockierte Schwenkfläche',()=>{
  for(const elapsed of [.66,1.64]) {
    const {session:s,world,car,driver}=setup()
    const wall=world.box(-1.45,-.4,.13,.15,3)
    assert.equal(s.interact(),false)
    wall()
    assert.ok(s.interact())
    s.update(elapsed)
    s.reset()
    assert.ok(!s.transition && !s.vehicle && !s.player.ride)
    assert.equal(!!car.driver,elapsed<1)
    assert.equal(!!car.ai,elapsed<1)
    assert.equal(!!driver.exit,false)
    assert.equal(car.doorAngle,0)
    assert.equal(world.nearby(car.position).filter(o=>o.owner===car).length,1)
  }
})

test('Sieben Fahrzeugklassen, gemeinsame Ersatzräder, feste Türscharniere und stabile Detailwechsel',()=>{
  const scene=new Scene(),cars=createFleet()
  const draw=trafficModels(scene,cars)
  const wheels=new Set(),types=new Set()
  for(const car of cars) {
    car.position.set(0,0,0)
    car.yaw=car.bank=car.pitch=car.contact=0
    car.braking=true
    car.indicator=-1
    car.steer=.31
    car.roll=1
    types.add(car.spec.kind)
  }
  draw(new Vector3(),.25)
  for(const [i,root] of scene.children.entries()) {
    const car=cars[i],spec=car.spec
    const bounds=new Box3().setFromObject(root,true)
    assert.ok(bounds.max.x<=spec.halfWidth+.06 && bounds.min.x>=-spec.halfWidth-.06)
    assert.ok(bounds.max.y<=spec.height+.01 && bounds.max.z<=spec.halfLength+.002)
    const door=root.getObjectByName('Fahrertür')
    const hinge=door.getWorldPosition(new Vector3())
    car.doorSide=-1
    car.doorAngle=1.04
    draw(new Vector3(),.25)
    assert.ok(door.rotation.y< -1 && door.getWorldPosition(new Vector3()).equals(hinge))
    assert.equal(root.getObjectByName('Blinker links').visible,true)
    assert.equal(root.getObjectByName('Bremsleuchten').visible,true)
    for(const name of ['FrontLeft','FrontRight','RearLeft','RearRight']) {
      const pivot=root.getObjectByName(name)
      assert.equal(pivot.rotation.y,name.startsWith('Front')?.31:0)
      assert.equal(pivot.children[0].rotation.x,1)
      wheels.add(pivot.children[0].geometry)
    }
  }
  assert.equal(wheels.size,2)
  assert.equal(types.size,7)
  for(let i=0;i<30;i++) draw(new Vector3(i%2?0:85,0,0),i)
  assert.ok(scene.children.every(root=>root.children.length===2))
  draw(new Vector3(221,0,0),0)
  assert.ok(scene.children.every(root=>!root.visible))
})

test('Höchstens fünf räumliche Motoren mit Vorrang für das aktive Auto',()=>{
  const cars=createFleet(),active=cars.at(-1)
  const s={vehicles:cars,buses:[],vehicle:active}
  const audio=new GameAudio({getElementById:()=>({})})
  audio.ctx={currentTime:1}
  audio.vehicle=body=>audio.engines.set(body,{stop(){}})
  for(const [i,c] of cars.entries()) {
    c.ai=c!==active
    c.position.set(i,0,0)
  }
  audio.motors(s,new Vector3(),0,.04,false)
  assert.equal(audio.engines.size,5)
  assert.ok(audio.engines.has(active))
  audio.motors(s,new Vector3(90,0,0),0,.04,false)
  assert.equal(audio.engines.size,0)
  const ctx={createPeriodicWave:(a,b)=>JSON.stringify([...a,...b])}
  assert.equal(new Set(FLEET_SPECS.map(s=>motorWave(ctx,s.kind))).size,7)
})
