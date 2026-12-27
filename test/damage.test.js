import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Box3, Group, Raycaster, Scene, Vector3} from 'three'
import {Car} from '../src/car.js'
import {CollisionWorld} from '../src/collision.js'
import {CAR, FLEET_SPECS} from '../src/config.js'
import {Scooter} from '../src/scooter.js'
import {Session} from '../src/session.js'
import {loadVehicleModels,detailedCar,detailedBike} from '../src/vehicleModels.js'
import {damageContact,resetDamage,updateDamageVisuals} from '../src/vehicleDamage.js'
import {VehicleEffects} from '../src/vehicleEffects.js'
import {resolveTrafficContacts} from '../src/vehicleContacts.js'

const model=readFileSync(new URL('../src/models/fahrzeuge.glb',import.meta.url))
await loadVehicleModels(model.buffer.slice(model.byteOffset,model.byteOffset+model.byteLength))

function front(v,speed,x=0) {
  damageContact(v,x,-v.spec.halfLength,speed,speed*v.spec.mass,0,'wall')
}

function crash(spec,hz,angle,kmh=200,height=3) {
  const v=new Car(spec),world=new CollisionWorld()
  world.box(0,-13,130,.04,height)
  v.position.set(0,0,0)
  v.yaw=angle*Math.PI/180
  v.speed=kmh/3.6
  for(let i=0;i<hz && !v.impact;i++) v.update(1/hz,{},world)
  return v
}

test('Breite Fronttreffer bleiben über die frühere Winkelschwelle und bei tiefen Mauern wirksam',()=>{
  for(const spec of [CAR,FLEET_SPECS.find(s=>s.model==='gt')]) for(const hz of [30,60,120]) {
    const frontal=crash(spec,hz,0)
    for(const angle of [-5,-.1,0,.05,.06,.1,1,5]) {
      const v=crash(spec,hz,angle,200,angle===0?.46:3)
      assert.ok(v.impact>50 && !v.speed && v.disabled)
      assert.equal(v.rpm+v.gear+v.load,0)
      assert.equal(v.damage.level,4)
      assert.ok('hood' in v.damage.detached && 'frontBumper' in v.damage.detached)
      assert.ok(Math.abs(v.powerFactor-frontal.powerFactor)<.02)
      assert.ok(v.damage.wheelDamage[0] && v.damage.wheelDamage[1])
      assert.equal(v.damage.zones.rearBumper,undefined)
    }
    const graze=crash(spec,hz,75)
    assert.ok(graze.impact>0 && graze.speed>40 && !graze.disabled)
    assert.equal(graze.powerFactor,1)
  }
})

test('Schwerer Frontschaden staucht die Front weiter und blockiert Vorwärts- und Rückwärtsantrieb',()=>{
  const world=new CollisionWorld()
  const frontZ=v=>{
    const {draw,parts}=detailedCar(new Group())
    v.bodyPitch=v.bodyRoll=0
    draw(v)
    return new Box3().setFromObject(parts.body,true).min.z
  }
  const medium=crash(CAR,60,0,100),heavy=crash(CAR,60,0)
  assert.ok(!medium.disabled && heavy.disabled)
  assert.ok(frontZ(heavy)>frontZ(medium)+.1)
  heavy.stop()
  for(const input of [{gas:true},{brake:true}]) {
    for(let i=0;i<60;i++) heavy.update(1/60,input,world)
    assert.ok(heavy.disabled && !heavy.speed && !heavy.rpm)
  }
  heavy.speed=-4
  for(let i=0;i<30;i++) heavy.update(1/60,{brake:true},world)
  assert.ok(!heavy.speed && !heavy.gear && !heavy.rpm)
  resetDamage(heavy)
  heavy.update(1/60,{gas:true},world)
  assert.ok(!heavy.disabled && heavy.speed>0)
})

test('Radschaden bleibt am getroffenen Rad, Türkontakt und mittiger Pfosten verstellen die Spur nicht',()=>{
  for(const side of [-1,1]) {
    const v=new Car(),{group,draw}=detailedCar(new Group())
    v.yaw=0
    damageContact(v,side*CAR.halfWidth,0,16,16*CAR.mass,0,'wall')
    assert.ok(!v.damage.steeringPull && !v.damage.rollingDrag)
    damageContact(v,side*CAR.halfWidth,-CAR.wheelbase/2,16,16*CAR.mass,0,'vehicle')
    const damage=v.damage
    assert.ok(side*damage.steeringPull>0 && damage.rollingDrag>0)
    assert.equal(damage.wheelDamage.filter(n=>n>0).length,1)
    draw(v)
    const pivot=group.getObjectByName(side<0?'FrontLeft':'FrontRight')
    assert.ok(Math.abs(pivot.rotation.z)>.04)
    resetDamage(v)
    draw(v)
    assert.ok(!pivot.rotation.z)
    damageContact(v,0,-CAR.halfLength,29,29*CAR.mass,0,'post')
    assert.ok(!v.damage.steeringPull && !v.damage.rollingDrag)
  }
})

test('Dachkontakt verformt nur das eigene Dach und den Scheibenrahmen, ohne Reifenspuren',()=>{
  for(const spec of [CAR,FLEET_SPECS[0],FLEET_SPECS.find(s=>s.model==='gt')]) {
    const v=new Car(spec),{draw,parts}=detailedCar(new Group(),spec)
    const fx=new VehicleEffects(new Scene(),new CollisionWorld())
    const glass=parts.windshield.geometry
    const height=()=>new Box3().setFromObject(parts.windshield,true).max.y
    const intact=height()
    v.yaw=0
    v.speed=9
    v.tyreSlip=1
    v.wheels[0].slide=1
    v.rollover={offsetX:.31,offsetZ:.03}
    damageContact(v,0,0,16,16*spec.mass,0,'landing',{roof:true})
    assert.ok(v.damage.zones.roof && !v.damage.zones.engine && !v.damage.zones.doorRight)
    draw(v)
    assert.ok(height()<intact-.03)
    assert.notEqual(parts.windshield.geometry,glass)
    fx.emit(v,.02)
    v.position.z-=.3
    fx.emit(v,.02)
    assert.equal(fx.track,0)
    assert.ok(fx.particles.some(p=>p.gravity===10 && Math.abs(p.x-v.position.x-.31)<.001))
    assert.equal(detailedCar(new Group(),spec).parts.windshield.geometry,glass)
    resetDamage(v)
    assert.equal(parts.windshield.geometry,glass)
    fx.dispose()
  }
})
test('Ein Kontakt schädigt nur die getroffenen Zonen und lässt sich nicht durch Teilschritte vervielfachen',()=>{
  const car=new Car()
  car.yaw=0
  front(car,2,-.9)
  assert.equal(car.damage.level,1)
  const before=car.damage.zones.frontLeft
  for(let i=0;i<15;i++) front(car,2,-.9)
  assert.equal(car.damage.zones.frontLeft,before)
  assert.equal(car.damage.zones.headRight,undefined)
  assert.equal(car.damage.zones.engine,undefined)
  car.damage.time+=.32
  front(car,5,-.91)
  assert.equal(car.damage.level,2)
  car.damage.time+=.32
  front(car,5,-.91)
  assert.equal(car.damage.level,4)
  assert.equal(car.damage.zones.rearCentre,undefined)
  const world=new CollisionWorld()
  resetDamage(car)
  car.speed=22
  car.update(.04,{gas:true},world,{ready:()=>false})
  assert.equal(car.damage,null)
})

test('GLB-Verformung bleibt lokal, übersteht Parkieren und verschwindet beim vollständigen Reset',()=>{
  const world=new CollisionWorld(),scene=new Scene()
  const s=new Session(world,{reset(){}},{setMode(){}})
  const v=s.car
  const other=new Car(FLEET_SPECS[0])
  s.fleet=[other]
  const a=detailedCar(scene),b=detailedCar(scene)
  const source=b.parts.body.geometry
  const points=source.attributes.position.array.slice()
  v.yaw=other.yaw=0
  front(v,11,-.81)
  front(other,20)
  s.park(v)
  a.draw(v)
  assert.equal(a.parts.headLeft.visible,false)
  assert.equal(a.parts.headRight.visible,true)
  assert.equal(a.parts.tailLeft.visible,true)
  assert.notEqual(a.parts.body.geometry,source)
  assert.deepEqual(source.attributes.position.array,points)
  assert.ok(a.parts.body.geometry.attributes.position.array.every(Number.isFinite))
  assert.ok(a.parts.wear.marks.length>0)
  assert.ok(other.powerFactor<1 && other.powerFactor>.45)
  const rev=v.damage.revision
  a.group.visible=false
  a.group.visible=true
  a.draw(v)
  assert.equal(v.damage.revision,rev)
  s.reset()
  assert.equal(a.parts.body.geometry,source)
  assert.equal(a.parts.headLeft.visible,true)
  assert.equal(other.powerFactor,1)
  assert.equal(other.damage,null)
})

test('Massiver Aufprall, abgelöste Teile, Rauch und Bremsspuren nutzen begrenzte Puffer',()=>{
  const scene=new Scene(),world=new CollisionWorld(),v=new Car()
  const fx=v.effects=new VehicleEffects(scene,world)
  const {parts}=detailedCar(scene)
  v.position.set(0,0,0)
  v.contact=v.yaw=0
  v.speed=10
  v.tyreSlip=v.wheels[2].slide=v.wheels[3].slide=.9
  front(v,25)
  for(let i=0;i<3;i++) updateDamageVisuals(v,parts)
  assert.equal(parts.hood.visible,false)
  assert.equal(parts.frontBumper.visible,false)
  assert.equal(parts.rearBumper.visible,true)
  const count=()=>fx.fragments.filter(e=>e.mesh).length
  assert.equal(count(),2)
  for(let i=0;i<18;i++) fx.release(v,parts.hood)
  assert.equal(count(),8)
  for(let i=0;i<20;i++) {
    fx.update(.04,[v],v.position,()=>true)
    v.position.z-=.1
    for(const piece of fx.fragments) assert.ok(piece.mesh.position.y>=piece.floor)
  }
  assert.ok(fx.dots.visible && fx.marks.visible)
  for(let i=0;i<300;i++) fx.update(.04,[],v.position,()=>true)
  assert.equal(count(),0)
  assert.ok(!fx.dots.visible && !fx.marks.visible)
  resetDamage(v)
  assert.equal(parts.hood.visible,true)
  fx.dispose()
})

test('Ein beschädigter Motor raucht nach dem Aufprall kurz und im Stand nicht weiter',()=>{
  const v=new Car(),fx=new VehicleEffects(new Scene(),new CollisionWorld())
  v.yaw=0
  v.ai=true
  front(v,25)
  const step=()=>{
    v.damage.time+=.04
    fx.update(.04,[v],v.position,()=>true)
  }
  step()
  assert.ok(fx.particles.some(p=>p.life>0 && p.gravity<0))
  for(let i=0;i<200;i++) step()
  assert.equal(fx.dots.visible,false)
  damageContact(v,0,v.spec.halfLength,2,2*v.spec.mass,0,'vehicle')
  step()
  assert.equal(fx.dots.visible,false,'Ein Heckkontakt startet den Motorrauch nicht erneut')
  v.speed=5
  for(let i=0;i<115;i++) step()
  assert.ok(fx.dots.visible)
  for(let i=0;i<80;i++) step()
  assert.equal(fx.dots.visible,false)
  fx.dispose()
})

test('Foxbody – Radlauf, Tür und Scheibe reagieren am jeweiligen Kontakt und bleiben getrennt',()=>{
  const v=new Car(),scene=new Scene(),{parts,draw}=detailedCar(scene)
  const fx=new VehicleEffects(scene,new CollisionWorld())
  const {doorLeft,doorRight,windshield,body}=parts
  const originals=[doorLeft,doorRight,windshield,body].map(m=>m.geometry)
  const hit=(z,speed)=>damageContact(v,-v.spec.halfWidth,z,speed,speed*v.spec.mass,0,'wall')
  v.yaw=0
  hit(v.spec.wheelbase/2,8)
  draw(v)
  assert.ok(v.damage.zones.rearFenderLeft)
  assert.equal(v.damage.zones.doorLeft,undefined)
  assert.equal(v.damage.zones.windshield,undefined)
  assert.equal(doorLeft.geometry,originals[0])
  assert.ok(parts.wear.marks.some(mark=>{
    const p=mark.geometry.attributes.position
    return mark.parent===body && p.getY(0)>.65 && p.getZ(0)>1
  }),'Die Spur liegt über dem hinteren Rad')
  hit(-.415,14)
  draw(v)
  assert.equal(parts.mirrorLeft.visible,false)
  assert.equal(parts.mirrorRight.visible,true)
  assert.notEqual(doorLeft.geometry,originals[0])
  assert.equal(doorRight.geometry,originals[1])
  assert.equal(windshield.geometry,originals[2])
  const crack=()=>windshield.getObjectByName('Glasbruch').geometry.attributes.position.array
  const initial=crack().slice()
  assert.ok(initial[0]<-.3)
  fx.emit(v,.02)
  const glass=fx.particles.filter(p=>p.gravity===12)
  assert.equal(glass.length,9)
  assert.ok(glass.every(p=>p.x-v.position.x<-.3 && Math.abs(p.z-v.position.z)<.6))
  v.damage.time+=.4
  damageContact(v,.72,v.spec.halfLength,9,9*v.spec.mass,0,'vehicle')
  draw(v)
  assert.deepEqual(crack(),initial)
  v.doorAngle=1
  v.doorSide=-1
  draw(v)
  assert.equal(doorLeft.rotation.y,-1)
  resetDamage(v)
  for(const [i,m] of [doorLeft,doorRight,windshield,body].entries()) assert.equal(m.geometry,originals[i])
  assert.equal(parts.mirrorLeft.visible,true)
  assert.equal(windshield.getObjectByName('Glasbruch'),undefined)
  fx.dispose()
})

test('Foxbody – alle vier Schadensstufen, mittlere Bremsleuchte und einseitiger Lichtausfall',()=>{
  const v=new Car(),scene=new Scene(),{parts,draw}=detailedCar(scene)
  const other=detailedCar(scene).parts
  const {tailLeft,tailRight,tailCentre,reverse,signalRight}=parts
  v.yaw=0
  draw(v)
  assert.equal(v.damage?.level??0,0)
  for(const [n,speed] of [2,3,5,6].entries()) {
    damageContact(v,.64,v.spec.halfLength,speed,speed*v.spec.mass,0,'wall')
    draw(v)
    assert.equal(v.damage.level,n+1)
    assert.equal(tailRight.visible,n<2)
    assert.equal(tailLeft.visible,true)
    assert.equal(tailCentre.visible,true)
    assert.equal(parts.frontBumper.visible,true)
    assert.equal(parts.rearBumper.visible,n<3)
    if(n===0) {
      assert.notDeepEqual(tailRight.geometry.attributes.position.array,other.tailRight.geometry.attributes.position.array)
    }
    v.damage.time+=.3
  }
  const only=(mesh,axis,sign)=>mesh.geometry.index.array.every(i=>
    sign*mesh.geometry.attributes.position.getComponent(i,axis)>0)
  assert.ok(only(reverse,0,-1) && only(signalRight,2,-1))
  assert.equal(other.tailRight.visible,true)
  assert.notEqual(reverse.geometry,other.reverse.geometry)
  let disposed=false
  reverse.geometry.addEventListener('dispose',()=>{disposed=true})
  damageContact(v,0,v.spec.halfLength,20,20*v.spec.mass,0,'vehicle')
  draw(v)
  assert.ok(disposed)
  assert.equal(tailCentre.visible,false)
  assert.equal(reverse.visible,false)
  resetDamage(v)
  draw(v)
  assert.equal(tailCentre.visible,true)
  assert.equal(reverse.geometry,other.reverse.geometry)
  assert.equal(signalRight.geometry,other.signalRight.geometry)
})

test('Die TG-Schilder folgen der eingedrückten Aufnahme und bleiben vor dem Blech',()=>{
  const v=new Car(),scene=new Scene(),{parts,draw}=detailedCar(scene)
  v.yaw=0
  for(const sign of [-1,1]) {
    const plate=sign<0?parts.frontPlate:parts.rearPlate
    const original=plate.geometry
    const speed=sign<0?13:25
    damageContact(v,0,sign*v.spec.halfLength,speed,speed*v.spec.mass,0,'wall')
    draw(v)
    scene.updateMatrixWorld()
    assert.notDeepEqual(plate.geometry.attributes.position.array,original.attributes.position.array)
    assert.equal(plate.parent.visible,true)
    const ray=new Raycaster(new Vector3(),new Vector3(0,0,-sign))
    const pos=plate.geometry.attributes.position
    for(let i=0;i<pos.count;i++) {
      const p=new Vector3().fromBufferAttribute(pos,i).applyMatrix4(plate.matrixWorld)
      ray.ray.origin.copy(p).z=sign*3
      const hit=ray.intersectObject(plate.parent,false)[0]
      const gap=sign*(p.z-hit.point.z)
      assert.ok(gap>0 && gap<.02)
    }
    draw(v,0,100**2)
    assert.equal(plate.visible,false)
    resetDamage(v)
    assert.equal(plate.geometry,original)
    assert.equal(plate.visible,false)
  }
})

test('Auffahrunfall setzt unterschiedliche Schadenszonen und erreicht ein Motorrad in dessen eigener Orientierung',()=>{
  const world=new CollisionWorld(),a=new Car(),b=new Car(FLEET_SPECS[1])
  a.yaw=b.yaw=0
  a.position.set(0,0,0)
  b.position.set(0,0,-4)
  a.speed=20
  resolveTrafficContacts([a,b],world)
  assert.ok(a.damage.zones.frontCentre && b.damage.zones.rearCentre)
  assert.ok(!b.damage.zones.frontCentre)
  const bike=new Scooter(world,{x:0,z:0,yaw:0})
  const root=new Group(),draw=detailedBike(root)
  damageContact(bike,.4,1,12,12*bike.spec.mass,2,'vehicle')
  draw(bike)
  assert.ok(bike.damage.zones.frontLeft)
  assert.equal(bike.damageView.mirrorLeft.visible,false)
  assert.equal(bike.damageView.headLeft.visible,false)
  resetDamage(bike)
  assert.equal(bike.damageView.mirrorLeft.visible,true)
})
