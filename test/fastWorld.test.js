import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Scene, Vector3 } from 'three'
import { FollowCamera } from '../src/camera.js'
import { Car } from '../src/car.js'
import { ChunkManager } from '../src/chunks.js'
import { CollisionWorld } from '../src/collision.js'
import { CAMERA, FLEET_SPECS, WORLD } from '../src/config.js'
import { worldY } from '../src/terrain.js'
import { resolveTrafficContacts } from '../src/vehicleContacts.js'

const gt=FLEET_SPECS.find(v=>v.model==='gt')
const van=FLEET_SPECS.find(v=>v.kind==='van')
const rates=[30,60,120]

function car(spec,kmh,z=0) {
  const v=new Car(spec)
  v.position.set(0,0,z)
  v.yaw=0
  v.speed=kmh/3.6
  return v
}

test('GT aus 320 km/h bis zum Halt – Bremsweg, Vorhalt und sichtbarer Umriss',t=>{
  const distances=[]
  for(const hz of rates) {
    const v=car(gt,320),world=new CollisionWorld()
    const views=[852/393,393/852].map(aspect=>{
      const camera=new PerspectiveCamera(58,aspect,.1,800)
      const f=new FollowCamera(camera,world)
      f.reset(v)
      f.switchMode(true)
      return f
    })
    const corner=new Vector3()
    let start
    for(let i=0;i<9*hz && v.speed>0;i++) {
      if(i===hz) {
        // Nach dem Einschwingen der Kamera immer dasselbe Starttempo.
        v.speed=320/3.6
        start=v.position.z
      }
      v.update(1/hz,i<hz?{gas:true}:{brake:true},world)
      for(const f of views) {
        f.update(1/hz,v,false,true)
        if(i<hz-1) continue
        const {camera}=f
        if(i===hz-1) {
          assert.ok(v.speed*3.6>310 && f.distance>8)
          const base=camera.aspect<1?CAMERA.portraitFov:CAMERA.fov
          assert.ok(Math.abs(camera.fov-base-CAMERA.driveFov-CAMERA.fastFov)<.2)
          assert.ok(Math.abs(v.position.z-f.focus.z-CAMERA.maxAhead)<.04)
        }
        camera.updateMatrixWorld()
        for(const x of [-gt.halfWidth,gt.halfWidth]) for(const z of [-gt.halfLength,gt.halfLength]) {
          corner.set(v.position.x+x,worldY(v.position),v.position.z+z).project(camera)
          assert.ok(Math.max(Math.abs(corner.x),Math.abs(corner.y))<.96,
            [hz,camera.aspect,i,v.speed,...corner.toArray()].join(' · '))
        }
      }
    }
    assert.equal(v.speed,0)
    assert.ok(!v.impact && !v.damage)
    const distance=start-v.position.z
    assert.ok(distance>210 && distance<300)
    distances.push(distance)
    t.diagnostic(hz+' Hz · '+distance.toFixed(2)+' m')
  }
  assert.ok(Math.max(...distances)-Math.min(...distances)<1)
})

test('Beim Handbremsdrift bleibt auch im Hochformat die ganze Fahrzeugfläche im Bild',()=>{
  for(const hz of rates) {
    const world=new CollisionWorld(),v=car(gt,60)
    const camera=new PerspectiveCamera(73,393/852,.1,800)
    const follow=new FollowCamera(camera,world)
    follow.reset(v)
    follow.switchMode(true)
    v.velocity.z=-v.speed
    const point=new Vector3()
    for(let i=-hz;i<hz;i++) {
      if(i<0) v.position.addScaledVector(v.velocity,1/hz)
      else v.update(1/hz,i<.6*hz?{handbrake:true,steer:1}:{},world)
      follow.update(1/hz,v,false,true)
      if(i<0) continue
      camera.updateMatrixWorld()
      for(const x of [-gt.halfWidth,gt.halfWidth]) for(const z of [-gt.halfLength,gt.halfLength]) {
        const [a,b]=v.point(x,z)
        point.set(a,worldY(v.position)+gt.height,b).project(camera)
        assert.ok(Math.abs(point.x)<.99,[hz,i,point.x].join(' · '))
      }
    }
  }
})

test('Kamera folgt der tatsächlichen Bahn und überlässt dem Kamerafinger den Blick',()=>{
  const v=car(gt,72),f=new FollowCamera(new PerspectiveCamera(),new CollisionWorld())
  v.lateral=6
  v.velocity.set(v.lateral,0,-v.speed)
  f.reset(v)
  f.switchMode(true)
  for(let i=0;i<60;i++) {
    v.position.addScaledVector(v.velocity,1/60)
    f.update(1/60,v,false,true)
  }
  const travel=Math.atan2(-v.lateral,v.speed)
  assert.ok(f.yaw>travel && f.yaw<travel*.6)
  f.beginLook()
  f.drag(80,-14)
  const free=f.yaw
  for(let i=0;i<30;i++) f.update(1/60,v,false,true)
  assert.equal(f.yaw,free)
})

test('Vorhalt bei starkem seitlichem Rutschen und Queransicht beim Einsteigen',()=>{
  const v=car(gt,0),camera=new PerspectiveCamera(73,393/852,.1,800)
  const follow=new FollowCamera(camera,new CollisionWorld())
  follow.reset(v)
  follow.switchMode(true)
  follow.beginLook()
  follow.drag(-Math.PI/(2*CAMERA.drag),0)
  const transition={point:{x:1.7,z:0,side:1}}
  for(let i=0;i<60;i++) follow.update(1/60,v,false,true,transition)
  camera.updateMatrixWorld()
  assert.equal(follow.yaw,Math.PI/2)
  for(const z of [-gt.halfLength,gt.halfLength]) {
    const point=new Vector3(gt.halfWidth,worldY(v.position),z).project(camera)
    assert.ok(Math.abs(point.x)<.99)
  }

  follow.reset(v)
  follow.switchMode(true)
  v.speed=52
  v.velocity.set(67,0,-v.speed)
  for(let i=0;i<60;i++) {
    if(i===45) v.velocity.x=-67
    v.position.addScaledVector(v.velocity,1/60)
    follow.update(1/60,v,false,true)
    const offset=Math.hypot(v.position.x-follow.focus.x,v.position.z-follow.focus.z)
    assert.ok(offset<=CAMERA.maxAhead+1e-6)
  }
})

test('320 km/h – Kollisionen und höhere Details in Fahrtrichtung vorladen',()=>{
  const world=new CollisionWorld(),chunks=new ChunkManager(new Scene(),world)
  const p={x:0,z:0},speed=320/3.6
  chunks.plan(p,{x:100/3.6,z:0})
  const distant=WORLD.view+WORLD.preload+1.75*WORLD.chunk
  assert.ok(!chunks.ready(distant,0,2))
  const medium=chunks.active.get('2,0').target
  chunks.plan(p,{x:speed,z:0})
  assert.ok(chunks.ready(distant,0,2) && !chunks.ready(-distant,0,2))
  assert.ok(chunks.active.get('2,0').target<medium)
  for(const hz of rates) {
    for(let i=0;i<hz;i++) {
      p.x=i*speed/hz
      chunks.plan(p,{x:speed,z:0})
      assert.ok(chunks.ready(p.x+speed/hz,0,3))
      assert.ok(chunks.ready(p.x+speed,0,3))
      assert.ok(chunks.active.size<105)
    }
  }
  p.x=0
  chunks.plan(p,{x:-speed,z:0})
  assert.ok(chunks.ready(-distant,0,2) && !chunks.ready(distant,0,2))
  assert.ok(chunks.queue.every(e=>chunks.active.get(e.cell.key)===e))
  chunks.dispose()
  assert.equal(world.cells.size,0)
  assert.equal(chunks.pending,false)
})

test('Schnelle Eckberührung zwischen zwei freien Endlagen bleibt ein einzelner Kontakt',()=>{
  for(const dt of [1/30,1/60,1/120,.06]) {
    const a=car(gt,320),b=car(gt,0),world=new CollisionWorld()
    a.lateral=6
    const dx=a.lateral*dt,dz=a.speed*dt
    a.stepX=-2*gt.halfWidth-.25*dx
    a.stepZ=-2*gt.halfLength+.75*dz
    a.position.set(a.stepX+dx,0,a.stepZ-dz)
    assert.equal(resolveTrafficContacts([b,a],world),1)
    assert.ok(b.lateral>0 && a.speed<320/3.6)
    assert.equal(resolveTrafficContacts([b,a],world),0)
  }
})

test('Ein Auffahrstoss darf den Lieferwagen vorübergehend über das eigene Nenntempo schieben',()=>{
  const a=car(gt,320,gt.halfLength+van.halfLength-.1),b=car(van,110)
  const world=new CollisionWorld()
  assert.equal(resolveTrafficContacts([a,b],world),1)
  const after=b.speed
  assert.ok(after>van.topSpeed && after<320/3.6)
  b.update(1/60,{},world)
  assert.ok(b.speed>van.topSpeed && b.speed<after)
})

test('Eine 4 cm starke Wand hält auch bei 320 km/h, starke Fronttreffer kosten mehr Motorleistung',()=>{
  for(const hz of rates) {
    const world=new CollisionWorld()
    world.box(0,-13,9,.04,3)
    let previous=1
    for(const kmh of [100,200,320]) {
      const v=car(gt,kmh)
      for(let i=0;i<hz && !v.impact;i++) v.update(1/hz,{},world)
      assert.ok(v.impact>kmh/3.6*.88)
      assert.equal(v.speed,0)
      assert.ok(v.position.z>=-12.98+gt.halfLength)
      assert.equal(v.damage.level,4)
      assert.ok(v.damage.zones.engine && !v.damage.zones.rearBumper)
      assert.ok(v.powerFactor>0 && v.powerFactor<previous)
      previous=v.powerFactor
    }
  }
})
