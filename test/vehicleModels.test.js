import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { Box3,Group,Raycaster,Vector3 } from 'three'
import { CAR,FLEET_SPECS,SCOOTER } from '../src/config.js'
import { Car } from '../src/car.js'
import { detailedBike,detailedCar,loadVehicleModels } from '../src/vehicleModels.js'
import { damageContact,resetDamage } from '../src/vehicleDamage.js'
import { trafficModels } from '../src/trafficModels.js'
import { createCarModel } from '../src/carModel.js'

const bytes=await readFile(new URL('../src/models/fahrzeuge.glb',import.meta.url))
const scene=await loadVehicleModels(Uint8Array.from(bytes).buffer)
const specs=[CAR,...FLEET_SPECS]
const bounds=node=>new Box3().setFromObject(node,true)
const vector=new Vector3()
function checkBounds(group,spec) {
  const {min,max}=bounds(group)
  const epsilon=.0001
  assert.ok(min.x>=-spec.halfWidth-epsilon && max.x<=spec.halfWidth+epsilon,'Breite '+spec.plate)
  assert.ok(min.z>=-spec.halfLength-epsilon && max.z<=spec.halfLength+epsilon,'Länge '+spec.plate)
  assert.ok(Math.abs(min.y)<epsilon && max.y<=spec.height+epsilon,'Höhe '+spec.plate)
}

test('Lokale GLB-Flotte hat dreizehn unterschiedliche Scheibenprofile und vollständige Bauteile',()=>{
  assert.equal(scene.children.length,15)
  const profiles=new Set()
  for(const spec of specs) {
    const car=new Car(spec)
    const {group,parts,draw}=detailedCar(new Group(),spec)
    checkBounds(group,spec)
    const glass=bounds(parts.windshield)
    profiles.add([glass.min.z,glass.max.z,glass.max.y].map(v=>v.toFixed(2)).join('/'))
    for(const key of ['body','doorLeft','doorRight','hood','frontBumper','rearBumper','steering',
                      'headLeft','headRight','tailLeft','tailRight','mirrorLeft','mirrorRight']) {
      assert.ok(parts[key]?.isMesh,key)
      assert.ok(parts[key].geometry.attributes.color)
    }
    assert.ok(Math.abs(parts.steering.position.x-spec.seatX)<.0001)
    assert.ok(Math.abs(parts.steering.position.z-spec.seatZ+.42)<.05)
    for(const obj of [parts.hood,parts.frontBumper,parts.rearBumper])
      assert.ok(Math.abs(obj.position.z)>.85)
    Object.assign(car,{roll:.74,steer:.21,indicator:1,doorAngle:1.05,doorSide:-1})
    const pivot=parts.doorLeft.getWorldPosition(vector).clone()
    draw(car,.18)
    assert.ok(parts.doorLeft.getWorldPosition(vector).equals(pivot))
    assert.equal(parts.doorLeft.rotation.y,-1.05)
    assert.equal(parts.doorRight.rotation.y,0)
    assert.ok(parts.signalRight.visible && !parts.signalLeft.visible)
    const idle=parts.tailLeft.material.color.r
    car.braking=true
    draw(car,.6)
    assert.ok(!parts.signalRight.visible && parts.tailLeft.material.color.r>idle)
  }
  assert.equal(profiles.size,13)
})

test('S6 und GT behalten ihre eigenen Räder und geben beim Öffnen beide Türdurchgänge frei',()=>{
  for(const model of ['avant','gt']) {
    const spec=FLEET_SPECS.find(s=>s.model===model)
    const car=new Car(spec)
    const {group,parts,draw}=detailedCar(new Group(),spec)
    assert.equal(group.getObjectByName('FrontLeft_Roll').geometry,
      scene.getObjectByName('Teile_wheel'+model).geometry)
    for(const side of [-1,1]) {
      // Weg vom Standpunkt neben der offenen Tür bis zur Sitzkante.
      const stand=spec.halfWidth+.37
      const lateral=new Raycaster(new Vector3(side*stand,.66,spec.seatZ),
        new Vector3(-side,0,0),0,stand-.68)
      car.doorSide=side
      car.doorAngle=0
      draw(car)
      group.updateMatrixWorld()
      const door=side<0?parts.doorLeft:parts.doorRight
      assert.ok(lateral.intersectObject(door).length,spec.label)
      car.doorAngle=1.04
      draw(car)
      group.updateMatrixWorld()
      assert.equal(lateral.intersectObject(parts.frame).length,0,spec.label)
    }
  }
})

test('Das offene Cabrio behält beim Detailwechsel dieselben Radachsen und alle Unfallteile',()=>{
  const stage=new Group(),car=new Car()
  const draw=createCarModel(stage)
  draw(car,true,0)
  const [root]=stage.children,[near,far]=root.children
  assert.ok(near.visible && !far.visible)
  assert.ok(near.getObjectByName('engine') && !near.getObjectByName('windowLeft'))
  const headroom=new Raycaster(new Vector3(CAR.seatX,1.5,CAR.seatZ),new Vector3(0,-1,0),0,.34)
  assert.equal(headroom.intersectObject(scene.getObjectByName('Auto0')).length,0)
  draw(car,true,70**2)
  assert.ok(!near.visible && far.visible)
  for(const id of ['FrontLeft','FrontRight','RearLeft','RearRight'])
    assert.ok(near.getObjectByName(id).position.equals(far.getObjectByName(id).position))
  const count=far.children.length
  car.yaw=0
  damageContact(car,0,-CAR.halfLength,24,24*CAR.mass,0,'wall')
  draw(car,true,70**2)
  assert.ok(near.visible && !far.visible && !near.getObjectByName('Motorhaube').visible)
  resetDamage(car)
  draw(car,true,70**2)
  assert.ok(!near.visible && far.visible)
  assert.equal(far.children.length,count)
  assert.ok(near.getObjectByName('Motorhaube').visible)
})

test('Kleine Fahrzeugdetails werden getrennt von Rädern und Innenraum ausgeblendet',()=>{
  const spec=FLEET_SPECS[6],car=new Car(spec)
  const {group,draw,parts}=detailedCar(new Group(),spec)
  const [wheel,brake]=group.getObjectByName('FrontLeft').children
  for(const [d,show] of [[1,true],[24,false],[20,false],[12,true]]) {
    draw(car,0,d*d)
    assert.equal(brake.visible,show)
    assert.equal(parts.steering.visible,show)
    assert.ok(parts.body.visible && wheel.visible)
  }
})

test('Räder in der GLB folgen vier Aufstandspunkten und bleiben in offenen Radkästen',()=>{
  const geometries=new Set()
  for(const spec of specs) {
    const {group,draw,parts}=detailedCar(new Group(),spec)
    const car=new Car(spec)
    car.travel.set([.012,.013,-.014,.015])
    car.steer=.26
    car.roll=-.14
    draw(car)
    group.updateMatrixWorld()
    for(const [i,name] of ['FrontLeft','FrontRight','RearLeft','RearRight'].entries()) {
      const wheel=group.getObjectByName(name)
      const {x,y,z}=wheel.position
      assert.equal(y,spec.tyreRadius+car.travel[i])
      assert.equal(wheel.rotation.y,i<2?.26:0)
      assert.equal(wheel.children[0].rotation.x,-.14)
      assert.equal(wheel.children[1].rotation.x,0)
      geometries.add(wheel.children[0].geometry)
      const side=Math.sign(x)
      const ray=new Raycaster(new Vector3(x+side*.34,y+.073,z),new Vector3(-side,0,0),0,.34)
      assert.ok(ray.intersectObject(wheel).length)
      assert.equal(ray.intersectObject(parts.body,false).length,0)
    }
  }
  assert.equal(geometries.size,5)
})

test('Ein verformtes Teil gehört nur seinem Auto, die Originalpuffer kehren mit Reset zurück',()=>{
  for(const spec of [CAR,FLEET_SPECS[0],...FLEET_SPECS.filter(s=>s.kind==='van'||s.model)]) {
    const car=new Car(spec)
    car.yaw=0
    const {parts,draw}=detailedCar(new Group(),spec)
    const other=detailedCar(new Group(),spec).parts
    const base=parts.body.geometry
    const before=base.attributes.position.array.slice()
    damageContact(car,-spec.halfWidth,-spec.halfLength,11,11*spec.mass,0,'wall')
    draw(car)
    assert.notEqual(parts.body.geometry,base)
    assert.equal(other.body.geometry,base)
    assert.deepEqual(base.attributes.position.array,before)
    assert.ok(!parts.headLeft.visible && parts.headRight.visible)
    assert.ok(parts.hood.rotation.x>0)
    car.damage.time+=.4
    damageContact(car,0,-spec.halfLength,24,24*spec.mass,0,'wall')
    draw(car)
    assert.ok(!parts.hood.visible && !parts.frontBumper.visible)
    resetDamage(car)
    assert.equal(parts.body.geometry,base)
    assert.ok(parts.hood.visible && parts.frontBumper.visible && parts.headLeft.visible)
    assert.equal(Math.abs(parts.hood.rotation.x),0)
  }
})

test('Beschädigte Türen und Leuchten überstehen den Wechsel beider Fahrzeug-Detailstufen',()=>{
  const car=new Car(FLEET_SPECS[3]),scene=new Group()
  car.position.set(0,0,0)
  car.yaw=0
  const draw=trafficModels(scene,[car])
  const observer=new Vector3()
  damageContact(car,-car.spec.halfWidth,0,12,car.spec.mass*12,0,'wall')
  draw(observer,0)
  const {doorLeft,mirrorLeft}=car.damageView
  const panel=doorLeft.geometry
  for(let i=0;i<8;i++) draw(observer.set(i%2?0:132,0,0),i)
  assert.equal(scene.children.length,1)
  assert.equal(scene.children[0].children.length,2)
  assert.equal(car.damageView.doorLeft.geometry,panel)
  assert.ok(!mirrorLeft.visible)
  resetDamage(car)
  assert.ok(mirrorLeft.visible)
  assert.notEqual(doorLeft.geometry,panel)
})

test('GLB-Motorrad hat unabhängige Federung, Gabel, Ständer und bruchfähige Spiegel',()=>{
  const root=new Group(),draw=detailedBike(root)
  const bike={spec:SCOOTER,yaw:0,lean:0,steer:0,roll:0,state:'PARKED'}
  const fork=root.getObjectByName('Lenkkopf')
  const front=fork.getObjectByName('Vorderrad')
  const rear=root.getObjectByName('Hinterrad')
  const stand=root.getObjectByName('Seitenständer')
  draw(bike)
  root.updateMatrixWorld()
  assert.ok(stand.visible && Math.abs(bounds(stand).min.y)<.01)
  bike.state='PLAYER_DRIVING'
  draw(bike)
  assert.ok(!stand.visible)
  checkBounds(root,SCOOTER)
  Object.assign(bike,{steer:.26,travel:[.013,0,-.033,0],roll:1.23})
  damageContact(bike,SCOOTER.halfWidth,SCOOTER.halfLength,12,12*SCOOTER.mass,0,'wall')
  draw(bike)
  assert.equal(front.position.y,SCOOTER.tyreRadius-.033)
  assert.equal(rear.position.y,SCOOTER.tyreRadius+.013)
  assert.equal(fork.rotation.y,.26)
  assert.equal(front.rotation.x,1.23)
  assert.equal(rear.rotation.x,1.23)
  assert.ok(!bike.damageView.mirrorLeft.visible && bike.damageView.mirrorRight.visible)
  assert.ok(bounds(bike.damageView.mirrorLeft).min.x>0)
  assert.ok(bounds(bike.damageView.headLeft).min.x>0)
  for(const side of [-1,0,1]) {
    resetDamage(bike)
    damageContact(bike,side*SCOOTER.halfWidth,-SCOOTER.halfLength,12,12*SCOOTER.mass,0,'wall')
    draw(bike)
    assert.ok(!bike.damageView.tailLeft.visible)
    assert.ok(bike.damageView.mirrorLeft.visible && bike.damageView.mirrorRight.visible)
    assert.ok(bike.damageView.headLeft.visible && bike.damageView.headRight.visible)
  }
})

test('Blinker und Rückfahrlichter leuchten ausschliesslich an intakten Lampen',()=>{
  const car=new Car()
  Object.assign(car,{yaw:0,indicator:-1,speed:-1})
  const {draw,parts}=detailedCar(new Group())
  const {signalLeft,signalRight,reverse}=parts
  const source=[signalLeft.geometry,signalRight.geometry,reverse.geometry]
  const hit=(x,z)=>{
    damageContact(car,x*CAR.halfWidth,z*CAR.halfLength,12,12*CAR.mass,0,'wall')
    draw(car)
  }
  const only=(mesh,axis,sign)=>{
    const {index,attributes}=mesh.geometry
    assert.ok(mesh.visible && index.count>0)
    for(const i of index.array) assert.equal(Math.sign(attributes.position.getComponent(i,axis)),sign)
  }
  hit(-1,-1)
  only(signalLeft,2,1)
  hit(-1,1)
  assert.ok(!signalLeft.visible)
  only(reverse,0,1)
  car.indicator=1
  hit(1,1)
  assert.ok(!reverse.visible)
  only(signalRight,2,-1)
  resetDamage(car)
  draw(car)
  assert.ok(reverse.visible && signalRight.visible)
  for(const [i,m] of [signalLeft,signalRight,reverse].entries()) assert.equal(m.geometry,source[i])
})

test('Beim Umfallen und Aufrichten bleiben Spiegel und Rasten auf Bodenniveau',()=>{
  const root=new Group(),draw=detailedBike(root)
  const bike={spec:SCOOTER,state:'PARKED',lean:0,steer:0,roll:0}
  for(const fallSide of [-1,1]) {
    for(let step=0;step<=20;step++) {
      const fall=step/20
      draw({...bike,fallSide,fall})
      root.updateMatrixWorld()
      const box=new Box3()
      root.traverseVisible(m=>{ if(m.isMesh) box.union(bounds(m)) })
      assert.ok(Math.abs(box.min.y)<.022,'Bodenabstand '+box.min.y+' bei '+fall)
      assert.ok(Math.max(Math.abs(box.min.x),box.max.x)<.635,'Breite '+box.min.x+' bis '+box.max.x)
    }
    draw(bike)
    assert.equal(root.position.length(),0)
    assert.ok(root.getObjectByName('Seitenständer').visible)
  }
})

