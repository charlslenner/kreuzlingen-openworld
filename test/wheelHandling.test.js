import test from 'node:test'
import assert from 'node:assert/strict'
import { Car } from '../src/car.js'
import { CollisionWorld } from '../src/collision.js'
import { CAR, FLEET_SPECS, SURFACES } from '../src/config.js'
import { steerWheel } from '../src/driving.js'
import { driveSpeed } from '../src/powertrain.js'
import { tyreStep } from '../src/tyres.js'
import { roadGrip } from '../src/surfaceType.js'
import { steeringValue } from '../src/input.js'

const rates=[30,60,120],asphalt=SURFACES.asphalt
function rig(kmh,spec=CAR) {
  const v=new Car(spec)
  v.position.set(0,0,0)
  v.speed=kmh/3.6
  v.yaw=0
  return v
}

test('Lenkachse bei 60 km/h folgt der progressiven Kennlinie und bleibt analog dosierbar',()=>{
  for(const hz of rates) {
    const v=rig(60)
    const lock=-steerWheel(v,1,4)
    assert.ok(lock>.14 && lock<.15)
    v.steerAxis=v.steerTime=v.steerDemand=0
    const step=(n,demand)=>{
      for(let i=0;i<n;i++) v.steer=steerWheel(v,demand,1/hz)
      return -v.steer/lock
    }
    assert.ok(Math.abs(step(.1*hz,1)-.291)<.004)
    assert.ok(Math.abs(step(.1*hz,1)-.526)<.009)
    assert.ok(step(.8*hz,1)>.99)
    assert.ok(Math.abs(step(.1*hz,0)-.115)<.004)
    const touch=steeringValue(.5)
    assert.ok(Math.abs(step(hz,-touch)+touch)<.001)
    assert.ok(Math.abs(step(hz,0))<.001)
  }
})

test('Die Räder erkennen den Belag einzeln und einseitiger Grip spiegelt das Bremsmoment',()=>{
  const x=310,z=120
  const plot=(a,b,surface)=>({roadway:true,surface,p:[[a,110],[b,110],[b,130],[a,130]]})
  function stop(left,right) {
    const v=rig(70)
    v.position.set(x,0,z)
    const cell={emmishofenPlots:[plot(300,x,left),plot(x,320,right)]}
    const road=roadGrip(v,{index:{cell:()=>cell}})
    assert.deepEqual(v.wheels.map(w=>w.surface),[left,right,left,right].map(k=>SURFACES[k]))
    driveSpeed(v,.005,road,false,true)
    tyreStep(v,road,.005)
    return v.spin
  }
  const a=stop('grass','asphalt'),b=stop('asphalt','grass')
  assert.ok(a<0 && Math.abs(a+b)<1e-8)
  assert.equal(stop('asphalt','asphalt'),0)
})

test('Abgehobene Hinterräder übertragen weder Motorleistung noch Handbremse',()=>{
  const v=rig(0)
  v.wheels[2].grounded=v.wheels[3].grounded=false
  for(let i=0;i<120;i++){
    driveSpeed(v,1/120,asphalt,true,false)
    tyreStep(v,asphalt,1/120)
  }
  assert.equal(v.speed,0)
  v.speed=15
  v.handbrake=true
  driveSpeed(v,.005,asphalt,false,false,true)
  tyreStep(v,asphalt,.005)
  assert.equal(v.speed,15)
  assert.ok(v.wheels.every(w=>!w.locked))
})

test('Heckantrieb lässt das Heck unter Last stärker ausbrechen als Allrad oder Frontantrieb',()=>{
  function corner(driveFront) {
    const v=rig(50,{...CAR,driveFront}),world=new CollisionWorld()
    let slip=0
    for(let n=0;n<60;n++) {
      v.update(1/60,{gas:true,steer:1},world)
      slip=Math.max(slip,Math.abs(v.slip))
    }
    return {slip,angle:-v.yaw}
  }
  const rear=corner(0),all=corner(.4),front=corner(1)
  // Lastwechsel bleiben spürbar, auch wenn der Regler das Ausbrechen begrenzt.
  assert.ok(rear.slip>all.slip+.02 && rear.slip>front.slip+.02 && rear.slip<.12)
  assert.ok(rear.angle>all.angle && rear.angle>front.angle)
  assert.ok(front.angle>.5 && all.angle>.5)
})

test('Unter Vollgas lenken alle Autos ein, ohne in der ersten Sekunde wegzurutschen',()=>{
  for(const hz of rates) for(const spec of [CAR,...FLEET_SPECS]) for(const speed of [50,90]) {
    const v=rig(speed,spec),world=new CollisionWorld()
    let beta=0
    for(let n=0;n<hz;n++) {
      v.update(1/hz,{gas:true,steer:1},world)
      beta=Math.max(beta,Math.abs(Math.atan2(v.lateral,v.speed))*180/Math.PI)
    }
    const turn=-v.yaw*180/Math.PI
    const context=[spec.model??spec.kind,hz,speed,beta,turn].join(' ')
    assert.ok(beta<6,context)
    assert.ok(turn>(spec.kind==='van'?.65:1)*(speed===50?27:16),context)
    assert.ok(v.speed>=speed/3.6 && !v.handbrake,context)
    for(let n=0;n<hz;n++) v.update(1/hz,{gas:true},world)
    assert.ok(v.tractionControl<.01,context)
  }
})

test('Handbremse blockiert nur hinten, Viertel- und Halbwendung bleiben reproduzierbar',()=>{
  for(const hz of rates) for(const [speed,time,min,max] of [[65,1.4,85,108],[150,2.5,165,193]]) {
    const v=rig(speed),world=new CollisionWorld()
    for(let i=0;i<Math.round(hz*.35);i++) v.update(1/hz,{steer:1},world)
    v.update(1/hz,{steer:1,handbrake:true},world)
    const angles=v.wheelRoll.slice()
    v.update(1/hz,{steer:1,handbrake:true},world)
    assert.deepEqual(v.wheels.map(w=>w.locked),[false,false,true,true])
    assert.equal(v.wheelRoll[2],angles[2])
    assert.equal(v.wheelRoll[3],angles[3])
    assert.notEqual(v.wheelRoll[0],angles[0])
    for(let i=2;i<hz*time;i++) v.update(1/hz,{steer:1,handbrake:true},world)
    for(let i=0;i<hz*.6;i++) v.update(1/hz,{},world)
    const degrees=-v.yaw*180/Math.PI
    assert.ok(degrees>min && degrees<max,String(degrees))
    assert.ok(v.wheels.every(w=>!w.locked))
  }
})

test('Vollbremsung auf unebenem Gelände bei 270 bis 320 km/h endet ohne Dreher',()=>{
  for(const hz of rates) for(const spec of FLEET_SPECS.filter(s=>s.model)) {
    const v=rig(spec.topSpeed*3.6,spec),world=new CollisionWorld()
    for(let i=0;i<hz*9 && v.speed>0;i++) v.update(1/hz,{brake:true},world)
    assert.equal(v.speed,0)
    assert.ok(Math.abs(v.lateral)<.1 && Math.abs(v.yaw)<.05)
    assert.ok(Math.abs(v.position.x)<.85,String(v.position.x))
  }
})
