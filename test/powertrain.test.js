import test from 'node:test'
import assert from 'node:assert/strict'
import { CAR, FLEET_SPECS, SCOOTER, GEARS, SURFACES, DYNAMICS } from '../src/config.js'
import { resetMotion } from '../src/driving.js'
import { driveSpeed } from '../src/powertrain.js'

// Freier Prüfstand ohne Weltgrenze, Steigung und Querkräfte.
function bench(spec,hz=120) {
  const v={spec,speed:0,reverseDelay:0}
  resetMotion(v)
  function step(gas=true,brake=false,handbrake=false,road=SURFACES.asphalt) {
    v.throttle=gas && !brake && !handbrake
    driveSpeed(v,1/hz,road,gas,brake,handbrake)
  }
  function full(seconds) {
    for(let i=0;i<hz*seconds;i++) step()
    return v.speed
  }
  return {v,step,full}
}

test('Die Motoren laufen bei 30, 60 und 120 Hz mit abnehmendem Schub aus',()=>{
  for(const spec of [CAR,SCOOTER,...FLEET_SPECS]) {
    const target=spec.playerTopSpeed??spec.topSpeed
    const profile=GEARS[spec.riderHeight?'bike':spec.kind??'car']
    assert.ok(target>100/3.6)
    let reference
    for(const hz of [30,60,120]) {
      const {v,full}=bench(spec,hz)
      const cruising=full(40)
      assert.ok(Math.abs(cruising-target)*3.6<.2)
      assert.ok(Math.abs(full(1)-cruising)<.002)
      assert.ok(v.gear===profile.limits.length && v.driveAccel>0)
      assert.ok(v.rpm>.8*profile.redline && v.rpm<profile.redline)
      if(reference) assert.ok(Math.abs(cruising-reference)<.002)
      reference=cruising

      // Ein äusserer Impuls über das Nenntempo bleibt zunächst erhalten.
      v.speed=target*1.1
      const after=full(.2)
      assert.ok(after>target && after<target*1.1)
      assert.ok(Math.abs(full(20)-cruising)<.01)
    }
  }
})

test('Stirnfläche, Luftwiderstand und Motorzustand verschieben das tatsächliche Endtempo',()=>{
  const reduced=bench({...CAR,aero:CAR.aero*.8})
  const larger=bench({...CAR,halfWidth:CAR.halfWidth*1.2})
  const damaged=bench(CAR)
  damaged.v.powerFactor=.58
  assert.ok(reduced.full(40)>CAR.topSpeed+.7)
  assert.ok(larger.full(40)<CAR.topSpeed-.7)
  assert.ok(damaged.full(40)<CAR.topSpeed-3)
})

test('Pedalwechsel trennt Bremse und Antrieb, auch bei Gegenrichtung und Handbremse',()=>{
  for(const hz of [30,60,120]) {
    const {v,step,full}=bench(CAR,hz)
    full(.5)
    assert.ok(v.driveAccel>0 && !v.brakeAccel && v.speed*3.6>12)
    step(false,true)
    assert.ok(!v.driveAccel && v.brakeAccel>0)
    for(let i=0;i<hz && v.speed>0;i++) step(false,true)
    assert.equal(v.speed,0)
    let waiting=0
    while(waiting<hz && v.speed===0) { step(false,true); waiting++ }
    assert.ok(waiting/hz>=DYNAMICS.reverseDelay && waiting/hz<=DYNAMICS.reverseDelay+2/hz)
    assert.ok(v.speed<0 && v.driveAccel<0 && !v.brakeAccel)
    step()
    assert.ok(v.brakeAccel>0 && !v.driveAccel)
    full(.5)
    const speed=v.speed
    step(true,false,true)
    assert.ok(v.speed<speed && !v.driveAccel && !v.brakeAccel)
    v.airborne=true
    step(false,true)
    assert.ok(!v.driveAccel && !v.brakeAccel)
  }
})

test('Auch ein schwer beschädigter Lieferwagen rangiert im Gras',()=>{
  const {v,step}=bench(FLEET_SPECS.find(spec=>spec.kind==='van'))
  v.powerFactor=.58
  for(let i=0;i<240;i++) step(true,false,false,SURFACES.grass)
  assert.ok(v.speed>1 && v.speed<3)
})
