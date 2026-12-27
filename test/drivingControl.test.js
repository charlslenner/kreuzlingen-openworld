import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera } from 'three'
import { CAR, FLEET_SPECS, SCOOTER } from '../src/config.js'
import { Car } from '../src/car.js'
import { Scooter } from '../src/scooter.js'
import { FollowCamera } from '../src/camera.js'
import { CollisionWorld } from '../src/collision.js'
import { recordImpulse, steeringAngle } from '../src/driving.js'
import { worldY } from '../src/terrain.js'

const hzList=[30,60,120]
const right={steer:1},left={steer:-1},gas={gas:true},brake={brake:true}

function setup(spec,kmh=0,hz=60) {
  const world=new CollisionWorld()
  const bike=spec===SCOOTER
  const v=bike?new Scooter(world,{x:0,z:0,yaw:Math.PI}):new Car(spec)
  if(bike) v.setState('PARKED','PLAYER_DRIVING')
  else {
    v.position.set(0,0,0)
    v.yaw=0
  }
  v.speed=kmh/3.6
  const yaw=v.yaw
  const tick=(input={})=>bike?v.update(1/hz,input):v.update(1/hz,input,world)
  function run(seconds,input={},follow) {
    for(let i=0;i<Math.round(seconds*hz);i++) {
      tick(input)
      follow?.update(1/hz,v,false,true)
    }
  }
  return {v,world,run,tick,heading:()=>(yaw-v.yaw)*180/Math.PI}
}

test('Kurze Lenkeingaben korrigieren die Spur sofort und drehen nach dem Loslassen wenig nach',()=>{
  for(const hz of hzList) for(const spec of [CAR,SCOOTER]) {
    for(const kmh of [12,30,50,60,90,100]) {
      if(kmh>(spec.playerTopSpeed??spec.topSpeed)*3.6) continue
      for(const duration of [.1,.2]) {
        const {v,run,heading}=setup(spec,kmh,hz)
        run(duration,right)
        const initial=heading()
        assert.ok(initial>(spec===CAR && kmh>=90?.10:.14) && v.steer<0)
        run(1-duration)
        // Die neue Kennlinie setzt sanfter ein und lässt die Räder auslaufen.
        const bike=spec===SCOOTER
        assert.ok(heading()>initial && heading()<initial*(duration===.1?5.6:2.6))
        const limit=duration===.1?(bike?.55:.26):(bike?1.54:.76)
        assert.ok(v.position.x>.07 && v.position.x<limit)
        assert.ok(Math.abs(v.steer)<.0001)
      }
    }
  }
})

test('Unter Last bleibt das Auto dosierbar, langes Halten lenkt voll ein, Gegenlenken wirkt rasch',()=>{
  for(const hz of hzList) {
    const tap=setup(CAR,60,hz)
    tap.run(.2,{gas:true,steer:1})
    tap.run(.8,gas)
    assert.ok(tap.v.position.x>.74 && tap.v.position.x<.94)
    const {v,run,heading}=setup(CAR,60,hz)
    run(.1,right)
    const initial=v.steer
    run(.5,right)
    assert.ok(heading()>14 && v.steer<2*initial)
    run(.2,left)
    assert.ok(v.spin>0 && v.steer>0)
    run(.9)
    assert.ok(Math.abs(v.spin)<.001 && Math.abs(v.lateral)<.01)
  }
})

test('Handbremsdrift baut sich während der Eingabe auf und läuft kontrolliert aus',()=>{
  for(const hz of hzList) for(const kmh of [30,60,90,100]) {
    const straight=setup(CAR,kmh,hz),counter=setup(CAR,kmh,hz)
    for(const rig of [straight,counter]) {
      rig.run(.3,{handbrake:true,steer:1})
      const turn=rig.heading()
      assert.ok(turn>3 && turn<14 && rig.v.tyreSlip>.1)
      rig.run(.2,rig===counter?left:{})
      rig.run(1.1)
      assert.ok(rig.heading()<turn+10)
      assert.ok(Math.abs(rig.v.spin)<.001 && Math.abs(rig.v.lateral)<.01)
    }
    assert.ok(counter.heading()<straight.heading()-1)
  }
})

test('Gaspedal, Bremsdruck und Rückwärtsgang bauen sich auf, die Maschine richtet sich wieder auf',()=>{
  for(const spec of [CAR,SCOOTER]) for(const hz of hzList) {
    const {v,run}=setup(spec,0,hz)
    run(.5,gas)
    assert.ok(v.speed*3.6>12 && v.speed*3.6<16)
    v.speed=60/3.6
    run(.1,brake)
    const drop=60-v.speed*3.6
    assert.ok(drop>3.4 && drop<4.3)
    run(.2,brake)
    assert.ok(60-v.speed*3.6>drop*3.35)
    run(.2)
    v.speed=2
    run(.2,brake)
    assert.equal(v.speed,0)
    run(.4,brake)
    assert.ok(v.speed<0 && v.speed>=-spec.reverseSpeed)
    run(1.6)
    assert.equal(v.speed,0)
    if(spec===SCOOTER) {
      v.speed=17
      run(.6,{steer:1,handbrake:true})
      assert.ok(v.lean>.3 && v.lean<spec.maxLean && v.frontOffset>0)
      assert.ok(!v.handbrake && !v.lockup)
      run(.6)
      assert.ok(Math.abs(v.lean)<.003)
    }
  }
})

test('Unterschiedliche Wendekreise, Lastwechsel und Bremswege bei der ganzen Flotte',()=>{
  const cars=[CAR,...FLEET_SPECS].map(spec=>{
    const rig=setup(spec,6),{v}=rig
    for(let i=0;i<60;i++) {
      v.speed=6/3.6
      rig.tick(right)
    }
    const radius=Math.abs(v.speed/v.yawRate)
    assert.ok(radius>3 && radius<6)
    assert.ok(new Set(v.wheelRoll).size===4)
    const {steer,rpm,load}=v,angles=v.wheelRoll.slice()
    assert.ok(steeringAngle(v)<steer)
    v.stop(true)
    assert.deepEqual(v.wheelRoll,angles)
    assert.deepEqual([v.steer,v.rpm,v.load],[steer,rpm,load])
    v.yawRate=-.51
    v.suspend(.4,-13,16)
    assert.ok(v.bodyRoll>0 && v.bodyPitch<-.03)
    const stop=setup(spec,60)
    for(let i=0;i<120 && stop.v.speed>0;i++) stop.tick(brake)
    assert.equal(stop.v.speed,0)
    return {spec,radius,roll:v.bodyRoll,distance:-stop.v.position.z}
  })
  const byKind=kind=>cars.find(c=>c.spec.kind===kind)
  const van=byKind('van'),suv=byKind('suv'),city=byKind('city')
  const avant=cars.find(c=>c.spec.model==='avant'),gt=cars.find(c=>c.spec.model==='gt')
  assert.ok(city.radius<cars[0].radius && cars[0].radius<van.radius)
  assert.ok(suv.roll>cars[0].roll*1.3)
  assert.ok(van.distance>cars[0].distance+1.5)
  assert.ok(gt.radius<avant.radius && avant.radius<van.radius)
  assert.ok(gt.roll<avant.roll && gt.distance<avant.distance && avant.distance<van.distance)
})

test('Die Kamera lässt das Fahrzeug vorausdrehen, fängt auf und ignoriert kurze Rückwärtsimpulse',()=>{
  for(const hz of hzList) {
    const {world,v,run}=setup(CAR,0,hz)
    const follow=new FollowCamera(new PerspectiveCamera(),world)
    follow.reset(v)
    follow.switchMode(true)
    run(1.25,gas,follow)
    run(.65,right,follow)
    const lag=follow.yaw-v.yaw
    assert.ok(lag>.09 && lag<.25)
    run(1,{},follow)
    assert.ok(Math.abs(follow.yaw-v.yaw)<.01)
    v.speed=60/3.6
    run(.3,brake,follow)
    assert.ok(follow.brakeDive>.3)
    v.speed=-1.2
    run(.2,brake,follow)
    assert.ok(!follow.reversing)
    run(.15,brake,follow)
    assert.ok(follow.reversing)
    follow.beginLook()
    follow.drag(100,15)
    const manual=follow.yaw
    run(.5,gas,follow)
    assert.equal(follow.yaw,manual)
  }
})

test('Front- und Seitenstösse an Auto und Motorrad geben die Richtung an die Kamera weiter',()=>{
  for(const spec of [CAR,SCOOTER]) for(const side of [-1,1]) {
    const {world,v}=setup(spec)
    const follow=new FollowCamera(new PerspectiveCamera(),world)
    follow.reset(v)
    follow.switchMode(true,spec===SCOOTER)
    v.impact=9
    recordImpulse(v,side*5,7)
    assert.ok(v.impactForward< -6 && v.impactSide*side>4)
    follow.update(1/60,v,false,true)
    assert.ok(follow.side*side<0 && follow.kick>0)
    v.impact=0
    for(let i=0;i<60;i++) follow.update(1/60,v,false,true)
    assert.ok(Math.abs(follow.side)+Math.abs(follow.kick)<.0001)
    follow.punch(side)
    follow.update(1/60,v)
    assert.ok(follow.side*side>0)
  }
})

test('Bei Höchstgeschwindigkeit bleiben Heck und Hinterrad mit Rand im Querformat sichtbar',()=>{
  for(const spec of [CAR,SCOOTER]) for(const hz of hzList) {
    const {world,v,run}=setup(spec,(spec.playerTopSpeed??spec.topSpeed)*3.6,hz)
    const camera=new PerspectiveCamera(58,852/393,.1,400)
    const follow=new FollowCamera(camera,world)
    follow.reset(v)
    follow.switchMode(true,spec===SCOOTER)
    follow.targetYaw=follow.yaw=0
    run(1.2,gas,follow)
    camera.updateMatrixWorld()
    const rear=v.position.clone()
    rear.z+=spec.halfLength
    rear.y=worldY(v.position)
    const projected=rear.project(camera)
    assert.ok(projected.y>-.9 && projected.y<-.45)
    assert.ok(Math.abs(projected.x)<.01)
  }
})
