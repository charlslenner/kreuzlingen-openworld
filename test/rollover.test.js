import test from 'node:test'
import assert from 'node:assert/strict'
import { Euler, PerspectiveCamera, Vector3 } from 'three'
import { Car } from '../src/car.js'
import { CAR, FLEET_SPECS } from '../src/config.js'
import { CollisionWorld } from '../src/collision.js'
import { Session } from '../src/session.js'
import { tripCar, wreckExit } from '../src/rollover.js'
import { alignVehicle } from '../src/roadSurface.js'
import { resolveTrafficContacts } from '../src/vehicleContacts.js'
import { FollowCamera } from '../src/camera.js'
import { worldY } from '../src/terrain.js'
import { carPose } from '../src/boarding.js'

const rates=[30,60,120]
function setup(world,spec=CAR,car=new Car(spec)) {
  car.position.set(0,0,0)
  car.yaw=0
  alignVehicle(car,spec,world)
  return car
}
function settle(car,world,hz,observe) {
  for(let i=0;i<8*hz && !car.rollover?.settled;i++) {
    car.update(1/hz,{gas:true},world)
    observe?.(car)
  }
  assert.ok(car.rollover?.settled)
  assert.equal(Math.hypot(car.speed,car.lateral,car.spin),0)
}

test('Seitlicher Aufprall kippt das Auto, Dachkontakt und Auslauf sind zeitstabil',()=>{
  const positions=[]
  for(const hz of rates) {
    const w=new CollisionWorld(),v=setup(w),a=setup(w,FLEET_SPECS.find(s=>s.model==='gt'))
    a.speed=200/3.6
    a.yaw=-Math.PI/2
    a.position.x=-v.spec.halfWidth-a.spec.halfLength+.05
    assert.equal(resolveTrafficContacts([a,v],w),1)
    assert.ok(v.rollover && !a.rollover)
    assert.equal(wreckExit(v,w),null)
    let air=false,side=false
    const f=new FollowCamera(new PerspectiveCamera(58,852/393,.1,800),w)
    f.reset(v)
    f.switchMode(true)
    settle(v,w,hz,()=>{
      air ||= v.airborne
      side ||= Math.abs(Math.cos(v.bank))<.14
      const r=v.rollover
      const centre=new Vector3(0,CAR.height/2,0).applyEuler(new Euler(v.pitch,v.yaw,v.bank,'YXZ'))
      assert.ok(Math.hypot(centre.x+r.offsetX,centre.z+r.offsetZ)<1e-6)
      const ride=carPose(v,v.position,1,0)
      const seat=new Vector3(CAR.seatX,0,CAR.seatZ).applyEuler(new Euler(v.pitch,v.yaw,v.bank,'YXZ'))
      assert.ok(Math.abs(worldY(ride)-v.contact-seat.y)<1e-5)
      f.update(1/hz,v,false,true)
      assert.ok(Math.abs(new Vector3(1,0,0).applyQuaternion(f.camera.quaternion).y)<1e-6)
    })
    assert.ok(air && side && Math.cos(v.bank)<-.99 && v.damage.zones.roof>0)
    assert.ok(v.position.x>2)
    positions.push(v.position.x)
    const end=v.position.clone()
    v.update(.1,{brake:true},w)
    assert.deepEqual(v.position,end)
    assert.ok(wreckExit(v,w))
  }
  assert.ok(Math.max(...positions)-Math.min(...positions)<.02)
})

test('Ein höherer Schwerpunkt kippt früher, ein leichter Streifer bleibt folgenlos',()=>{
  const w=new CollisionWorld()
  const van=setup(w,FLEET_SPECS.find(s=>s.kind==='van'))
  const gt=setup(w,FLEET_SPECS.find(s=>s.model==='gt'))
  assert.ok(!tripCar(gt,16) && tripCar(van,16))
  assert.ok(!tripCar(gt,3,0,.22) && !tripCar(gt,28,0,.08))
  for(const spec of [CAR,...FLEET_SPECS]) {
    const v=setup(w,spec)
    v.speed=200/3.6
    const remove=w.box(0,-10,12,.05,3)
    for(let i=0;i<40&&!v.impact;i++) v.update(1/60,{},w)
    assert.ok(v.impact>50 && !v.rollover)
    remove()
  }
})

test('Ein seitlich verhaktes Rad kippt den Wagen, die massive Kante bleibt gesperrt',()=>{
  for(const hz of rates) {
    const w=new CollisionWorld(),v=setup(w)
    w.box(2,0,.5,100,.4)
    v.lateral=17
    for(let i=0;i<hz && !v.rollover;i++) v.update(1/hz,{},w)
    assert.ok(v.rollover)
    settle(v,w,hz,()=>assert.ok(v.position.x+v.rollover.halfWidth<=1.751))
    assert.ok(Math.cos(v.bank)<-.99)
    assert.ok(wreckExit(v,w)?.side<0)
  }
})

test('Dach, Seiten und Unterboden bleiben unter einer niedrigen Garagendecke',()=>{
  const world=new CollisionWorld(),v=setup(world)
  world.box(0,0,12,12,4,1.88)
  tripCar(v,30)
  for(let n=0;n<480;n++) {
    v.update(1/60,{},world)
    if(v.rollover) assert.ok(v.rollover.height+v.rollover.bottom<=1.881)
  }
  assert.ok(!v.rollover || v.rollover.settled)
})

test('Die Kamera behält beim freien Schwenk neben einer Gebäudeecke das Heck im Bild',()=>{
  const world=new CollisionWorld(),v=setup(world)
  tripCar(v,19)
  settle(v,world,60)
  const r=v.rollover
  world.box(-4,2,.6,3,4)
  for(const aspect of [852/393,393/852]) {
    const f=new FollowCamera(new PerspectiveCamera(60,aspect,.1,800),world)
    f.reset(v)
    f.switchMode(true)
    f.beginLook()
    f.drag(Math.PI/2,0,1)
    for(let i=0;i<60;i++) f.update(1/60,v,false,true)
    f.camera.updateMatrixWorld()
    assert.equal(f.yaw,-Math.PI/2)
    for(const x of [-r.halfWidth,r.halfWidth]) for(const z of [-r.halfLength,r.halfLength]) {
      const corner=new Vector3(x,r.cy,z)
      const ray=f.camera.position.clone().sub(corner),d=ray.length()
      assert.ok(world.sight(corner,ray.normalize(),d)>=d-.01)
      const image=corner.project(f.camera)
      assert.ok(Math.max(Math.abs(image.x),Math.abs(image.y))<1)
    }
  }
})

test('Freie Seite, gesperrter Ausstieg, stehendes Hindernis und Reset nach Seitenlage',()=>{
  const world=new CollisionWorld(),follow=new FollowCamera(new PerspectiveCamera(),world)
  const s=new Session(world,follow,{setMode(){},drive:()=>({})})
  s.removeParked()
  const v=s.vehicle=setup(world,CAR,s.car)
  tripCar(v,19)
  assert.equal(s.interact(),false)
  settle(v,world,60)
  assert.ok(Math.abs(Math.cos(v.bank))<.015)
  assert.equal(wreckExit(v,world,{ready:()=>false}),null)
  assert.equal(wreckExit(v,world,null,()=>true),null)
  const wall=world.box(-1.4,0,.32,7,3)
  const p=s.exitPoint()
  assert.ok(p.side===1)
  const second=world.box(1.4,0,.32,7,3)
  const front=world.box(0,-2.9,4,.2,3),rear=world.box(0,2.9,4,.2,3)
  assert.equal(s.interact(),false)
  second()
  assert.equal(s.interact(),true)
  assert.ok(!s.vehicle && !s.player.ride && s.player.position.x>0)
  assert.ok(!world.clearBox(0,0,0,.2,.2,1.8))
  assert.ok(!s.canEnter(v))
  assert.equal(follow.focus.x,s.player.position.x)
  wall()
  front()
  rear()
  s.reset()
  assert.ok(!v.rollover && !v.disabled && !v.damage)
  assert.equal(v.position.x,CAR.parking.x)
  assert.ok(world.clearBox(0,0,0,.2,.2,1.8))
})
