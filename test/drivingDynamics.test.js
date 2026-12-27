import test from 'node:test'
import assert from 'node:assert/strict'
import { Car } from '../src/car.js'
import { Scooter } from '../src/scooter.js'
import { CollisionWorld } from '../src/collision.js'
import { CAR,FLEET_SPECS,GEARS,SCOOTER } from '../src/config.js'
import { drivingAxes } from '../src/input.js'
import { surfaceType } from '../src/surfaceType.js'
import { loewen } from '../src/area.js'

const fps=[30,60,120]
function makeCar(speed=0,spec=CAR) {
  const car=new Car(spec)
  car.position.set(0,0,0)
  car.yaw=0
  car.speed=speed
  return car
}

test('Der 5.0 V8 zieht im mittleren Drehzahlbereich am stärksten und belastet die Hinterreifen',()=>{
  const {limits,redline}=GEARS.car
  assert.equal(limits.length,5)
  assert.equal(CAR.rearDrive.pull.length,limits.length)
  assert.ok(FLEET_SPECS.every(spec=>!spec.rearDrive))
  const world=new CollisionWorld()
  for(const hz of fps) {
    // Vergleich im selben Gang mit bereits voll getretenem Gaspedal.
    const pull=rpm=>{
      const speed=limits[0]*rpm/redline,car=makeCar(speed)
      car.rpm=rpm
      car.throttleTime=car.load=1
      car.update(1/hz,{gas:true},world)
      assert.equal(car.gear,1)
      return (car.speed-speed)*hz
    }
    const peak=pull(3200)
    assert.ok(peak>pull(1800)+.5 && peak>pull(5000)+1)

    // Dieselbe Kurve, einmal mit der gesamten Seitenhaftung zur Kontrolle.
    const corner=spec=>{
      const car=makeCar(14,spec)
      let slip=0
      for(let i=0;i<hz*.9;i++) {
        car.update(1/hz,{gas:true,steer:1},world)
        slip=Math.max(slip,Math.abs(car.slip))
      }
      for(let i=0;i<hz;i++) car.update(1/hz,{},world)
      assert.ok(Math.abs(car.spin)<.001 && Math.abs(car.lateral)<.01)
      return slip
    }
    const reference=corner({...CAR,rearDrive:{...CAR.rearDrive,gripUse:0}})
    assert.ok(corner(CAR)>reference+.02)
  }
})

test('Vorwärtsgänge schalten unter Last, Drehzahl fällt, Höchsttempo und Rückwärtsgang je Klasse',()=>{
  for(const spec of [CAR,...FLEET_SPECS,SCOOTER]) {
    const world=new CollisionWorld(),bike=spec===SCOOTER
    const v=bike?new Scooter(world,{x:0,z:0,yaw:0}):makeCar(0,spec)
    if(bike) v.setState('PARKED','PLAYER_DRIVING')
    const {idle,redline,limits}=GEARS[bike?'bike':spec.kind??'car']
    const tick=input=>bike?v.update(1/60,input):v.update(1/60,input,world)
    assert.equal(v.rpm,idle)
    let changes=0,dropped=0
    for(let i=0;i<60*24;i++) {
      // Gerade, freie Prüfstrecke wiederholen, bevor die Weltgrenze greift.
      if(Math.abs(v.position.z)>200) v.position.z=0
      const {gear,rpm}=v
      tick({gas:true})
      assert.ok(v.rpm>=idle && v.rpm<=redline && v.gear>=gear)
      if(v.gear!==gear) {
        assert.ok(v.shiftTime>0)
        changes++
      }
      if(v.rpm<rpm-95 && v.shiftTime>0) dropped++
    }
    assert.equal(changes,limits.length-1)
    assert.ok(dropped>0)
    const nominal=spec.playerTopSpeed??spec.topSpeed
    assert.ok(Math.abs(v.speed-nominal)<.01*nominal,spec.label??'Nenntempo')
    v.position.z=0
    for(let i=0;i<60*10;i++) tick({brake:true})
    assert.equal(v.gear,-1)
    assert.equal(v.speed,-spec.reverseSpeed)
  }
})

test('Beschleunigung, Vollbremsung und Slalom bei 30, 60 und 120 Hz',t=>{
  let reference
  for(const hz of fps) {
    const car=makeCar(),world=new CollisionWorld()
    let elapsed=0
    while(car.speed<100/3.6 && elapsed<5) {
      car.update(1/hz,{gas:true},world)
      elapsed+=1/hz
    }
    assert.ok(elapsed>3 && elapsed<=4)
    car.speed=100/3.6
    const distance=-car.position.z
    while(car.speed>0) car.update(1/hz,{brake:true},world)
    const stop=-car.position.z-distance
    assert.ok(stop>25 && stop<27)
    const slalom=makeCar(15)
    for(let i=0;i<hz*5;i++) {
      const steer=i<4*hz?Math.sin(Math.PI*(i+.5)/hz)*.67:0
      slalom.update(1/hz,{steer},world)
    }
    assert.ok(Math.abs(slalom.yaw)<.15)
    if(reference) {
      assert.ok(Math.abs(stop-reference.stop)<.12)
      assert.ok(slalom.position.distanceTo(reference.p)<.4)
    }
    reference={stop,p:slalom.position}
    t.diagnostic(hz+' Hz · 0 bis 100 km/h in '+elapsed.toFixed(3)+' s · Bremsweg '+stop.toFixed(2)+
      ' m · Slalomende '+slalom.position.x.toFixed(2)+' / '+slalom.position.z.toFixed(2)+' m')
  }
})

test('Gegenlenken nach der Handbremse stabilisiert das Heck ohne Energiegewinn',()=>{
  for(const hz of fps) {
    const world=new CollisionWorld(),car=makeCar(21)
    for(let i=0;i<hz*.4;i++) car.update(1/hz,{handbrake:true,steer:1},world)
    assert.ok(car.lockup>.9 && car.tyreSlip>.92 && car.spin<-.6 && car.lateral<-.6)
    assert.ok(car.wheelRoll[0]!==car.wheelRoll[1] && car.wheelRoll[1]!==car.wheelRoll[3])
    const spin=car.spin
    for(let i=0;i<hz*2;i++) {
      const speed=car.velocity.length()
      car.update(1/hz,{steer:i<hz*.4?-.95:0},world)
      assert.ok(car.velocity.length()<speed+.02)
    }
    assert.ok(car.spin>spin && Math.abs(car.spin)<.02 && Math.abs(car.lateral)<.1)
    assert.ok(car.lockup<.001 && car.tyreSlip<.001)
  }
})

test('Trottoir, Pflaster, Kiesplatz und Gras sind erkennbar, loser Boden senkt die Haftung',()=>{
  const cell={roads:[{p:[[295,120],[330,120]],kind:'secondary'},{p:[[295,130],[330,130]],kind:'footway'}],parking:[]}
  const surface=z=>surfaceType({x:310,y:0,z},cell)
  assert.equal(surface(120),'asphalt')
  assert.equal(surface(125),'pavement')
  assert.equal(surface(130),'paving')
  assert.equal(surface(140),'grass')
  const [x,z]=loewen.at(46,17)
  assert.equal(surfaceType({x,z,y:0},cell),'gravel')
  const coast=kind=>{
    const car=makeCar(16),world=new CollisionWorld()
    car.surface=kind
    for(let i=0;i<60;i++) car.update(1/60,{},world)
    return car.speed
  }
  assert.ok(coast('grass')<coast('gravel') && coast('gravel')<coast('asphalt'))
})

for(const degrees of [10,30,60,90]) test('Wandkontakt mit '+degrees+'° bleibt über drei Bildraten vergleichbar',t=>{
  let previous
  for(const hz of fps) {
    const car=makeCar(17),world=new CollisionWorld()
    const a=degrees*Math.PI/180
    world.box(0,0,.025,90,3)
    car.position.x=-1.25-CAR.halfLength*Math.sin(a)
    car.yaw=-a
    let peak=0
    for(let i=0;i<hz;i++) {
      car.update(1/hz,{},world)
      peak=Math.max(peak,car.impact)
      assert.ok(car.velocity.length()<17.01)
      assert.ok(world.clearBox(car.position.x,car.position.z,car.yaw,CAR.halfWidth,CAR.halfLength,CAR.height))
    }
    assert.ok(peak>1 && car.damage?.revision)
    if(previous) assert.ok(car.position.distanceTo(previous)<.12)
    previous=car.position
    if(degrees===90) assert.equal(car.speed,0)
    else assert.ok(car.position.z< -2)
    t.diagnostic(hz+' Hz · Resttempo nach 1 s '+car.velocity.length().toFixed(2)+
      ' m/s · Drehung '+((car.yaw+a)*180/Math.PI).toFixed(2)+'°')
  }
})

test('Fehlende Kollisionsabdeckung stoppt ohne Schaden und ohne Aufprall',()=>{
  const car=makeCar(CAR.topSpeed)
  car.update(1/30,{gas:true},new CollisionWorld(),{ready:()=>false})
  assert.ok(!car.speed && !car.impact && !car.damage)
})

test('Analoge Lenkung lässt die Mitte frei, reagiert progressiv und gibt den Pfeilen Vorrang',()=>{
  const steer=(x,left=false)=>drivingAxes(new Set(),new Set(left?['gas','left']:['gas']),x).steer
  assert.equal(steer(.08),0)
  assert.equal(steer(-.05),0)
  assert.ok(steer(.42)>.1 && steer(.42)<.35)
  assert.equal(steer(-.42),-steer(.42))
  assert.equal(steer(1),1)
  assert.equal(steer(.92,true),-1)
})
