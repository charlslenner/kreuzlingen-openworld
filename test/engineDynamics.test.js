import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { Car } from '../src/car.js'
import { GEARS } from '../src/config.js'
import { GameAudio } from '../src/audio.js'
import { combustion,bandCount,EngineSound } from '../src/engineSound.js'
import { rotorWave,RotorSound } from '../src/rotorSound.js'
import { damageContact,resetDamage } from '../src/vehicleDamage.js'

test('Neun eigene Klangfarben mit vier nahtlosen und pegelbegrenzten Drehzahlbereichen',()=>{
  const unique=new Set()
  for(const kind of Object.keys(GEARS)) {
    for(let band=0;band<bandCount;band++) {
      const data=combustion(kind,band)
      let sum=0,energy=0,max=0
      for(let i=0;i<data.length;i++) {
        const sample=data[i]
        sum+=sample
        energy+=sample*sample
        if(i) max=Math.max(max,Math.abs(data[i]-data[i-1]))
        assert.ok(Math.abs(sample)<.88)
      }
      const rms=Math.sqrt(energy/data.length)
      assert.ok(Math.abs(sum/data.length)<1e-6 && rms>.13 && rms<.24)
      assert.ok(Math.abs(data.at(-1)-data[0])<max)
      unique.add(data.slice(0,24).join(','))
    }
  }
  assert.equal(unique.size,9*bandCount)
})

test('Der 5.0 V8 behält Zündfrequenz und tiefe Bankimpulse beim Überblenden',()=>{
  // Je acht Viertaktzyklen pro Puffer, mit acht Zündungen pro Zyklus.
  const amplitude=(wave,order)=>{
    let real=0,imag=0
    for(let i=0;i<wave.length;i++) {
      const phase=2*Math.PI*8*order*i/wave.length
      real+=Math.cos(phase)*wave[i]
      imag+=Math.sin(phase)*wave[i]
    }
    return 2*Math.hypot(real,imag)/wave.length
  }
  let previous
  for(let band=0;band<bandCount;band++) {
    const wave=combustion('car',band)
    assert.ok(amplitude(wave,8)>.065)
    assert.ok(amplitude(wave,3)+amplitude(wave,5)>(band===0?.06:.17))
    if(previous) {
      const blend=wave.map((sample,i)=>(sample+previous[i])/Math.SQRT2)
      const rms=Math.sqrt(blend.reduce((sum,x)=>sum+x*x,0)/blend.length)
      assert.ok(rms>.17 && rms<.31)
      assert.ok(Math.max(...blend.map(Math.abs))<1)
    }
    previous=wave
  }
})

function graph() {
  const sources=[]
  const param=()=>({
    setTargetAtTime(value){assert.ok(Number.isFinite(value));this.value=value},
    setValueAtTime(value){this.value=value},
    linearRampToValueAtTime(value,t){this.value=value;this.end=t}
  })
  const node=()=>({
    gain:param(),pan:param(),Q:param(),frequency:param(),playbackRate:param(),
    connect(other){return other},
    disconnect(){this.disconnected=true},
    setPeriodicWave(){},
    start(t){this.startTime=t;sources.push(this)},
    stop(){assert.ok(!this.stopped);this.stopped=true}
  })
  const ctx={
    currentTime:0,createGain:node,createBiquadFilter:node,createBufferSource:node,
    createStereoPanner:node,createOscillator:node,createPeriodicWave:()=>({}),
    createBuffer:(channels,n)=>({getChannelData:()=>new Float32Array(n)})
  }
  const audio=new GameAudio({getElementById:()=>({})})
  audio.ctx=ctx
  audio.paused=false
  audio.vehicles=node()
  audio.shot=()=>{}
  return {audio,sources}
}

test('Motoren verwenden die echte Drehzahl, teilen Audiopuffer und geben alle Quellen wieder frei',()=>{
  const {audio,sources}=graph()
  const car=new Car()
  let first
  for(let i=0;i<18;i++) {
    const motor=new EngineSound(audio,'car',0,false)
    const buffer=motor.bands[0].source.buffer
    first??=buffer
    assert.equal(buffer,first)
    for(const rpm of [900,2500,GEARS.car.redline-300]) {
      car.rpm=rpm
      car.load=.9
      for(let n=0;n<24;n++) {
        audio.ctx.currentTime+=1/60
        motor.update(car,1,0,0,1/60)
      }
      assert.ok(Math.abs(motor.rpm-rpm)<30)
      const levels=motor.bands.map(b=>b.level.gain.value)
      for(const {source} of motor.bands) {
        assert.equal(source.startTime,motor.bands[0].source.startTime)
        assert.equal(source.playbackRate.value,motor.bands[0].source.playbackRate.value)
      }
      assert.equal(levels.filter(x=>x>1e-6).length,2)
      assert.ok(Math.abs(levels.reduce((a,b)=>a+b*b,0)-1)<.0001)
    }
    motor.stop()
    motor.sources[0].onended()
    assert.ok(motor.exhaust.disconnected)
    assert.ok(sources.every(s=>s.stopped && s.disconnected))
  }
})

test('Schnelle Wechsel reservieren auch für ausklingende Motoren einen der fünf Plätze',()=>{
  const {audio}=graph(),p=new Vector3()
  const vehicles=Array.from({length:6},(_,i)=>{
    const car=new Car()
    car.ai=true
    car.position.set(3+i,0,0)
    return car
  })
  const s={vehicles,buses:[]}
  const tick=t=>{
    audio.ctx.currentTime=t
    audio.motors(s,p,0,.005,false)
    assert.ok(audio.engines.size+audio.fading.size<=5)
    for(const body of audio.engines.keys()) assert.ok(!audio.fading.has(body))
  }
  tick(0)
  const last=audio.engines.get(vehicles[4])
  s.vehicle=vehicles[5]
  tick(.01)
  assert.equal(last.gain.gain.value,0)
  assert.equal(last.gain.gain.end,audio.fading.get(vehicles[4]))
  assert.equal(audio.engines.size,4)
  s.vehicle=vehicles[4]
  tick(.02)
  assert.ok(!audio.engines.has(s.vehicle))
  tick(.036)
  assert.ok(audio.engines.has(s.vehicle))
  s.vehicle=vehicles[5]
  tick(.04)
  tick(.07)
  assert.ok(audio.engines.has(s.vehicle))
  assert.equal(audio.engines.size,5)
})

test('Rotor läuft weich an und bleibt beim Absprung dieselbe räumliche Quelle',()=>{
  const data=rotorWave()
  let sum=0,energy=0
  for(const sample of data) {
    assert.ok(Math.abs(sample)<.88)
    sum+=sample
    energy+=sample**2
  }
  assert.ok(Math.abs(sum/data.length)<1e-6)
  assert.ok(Math.sqrt(energy/data.length)>.1)
  assert.ok(Math.abs(data.at(-1)-data[0])<.04)

  const {audio,sources}=graph()
  const helicopter={position:new Vector3(),velocity:new Vector3(),rotor:0,speed:0}
  const s={vehicles:[],buses:[],helicopter,piloting:true}
  const listener=new Vector3()
  const tick=()=>{
    audio.ctx.currentTime+=.05
    audio.motors(s,listener,0,.05,false)
  }
  tick()
  assert.equal(sources.length,0)
  helicopter.rotor=.2
  tick()
  const rotor=audio.engines.get(helicopter)
  assert.ok(rotor instanceof RotorSound)
  assert.ok(rotor.source.playbackRate.value<.25)
  helicopter.rotor=1
  tick()
  const level=rotor.gain.gain.value
  assert.ok(level>.4 && level<.7)
  assert.ok(rotor.source.playbackRate.value>1)
  s.piloting=false
  helicopter.position.set(15,45,0)
  tick()
  assert.equal(audio.engines.get(helicopter),rotor)
  assert.equal(sources.length,1)
  assert.ok(rotor.pan.pan.value>0 && rotor.pan.pan.value<.4)
  assert.ok(rotor.gain.gain.value<level*.2)
  helicopter.position.y=170
  tick()
  assert.equal(audio.engines.size,0)
  assert.equal(rotor.gain.gain.value,0)
  rotor.source.onended()
  assert.ok(sources.every(s=>s.stopped && s.disconnected))
  helicopter.position.set(0,0,0)
  tick()
  assert.equal(audio.engines.get(helicopter).source.buffer,rotor.source.buffer)
  helicopter.rotor=0
  tick()
  assert.equal(audio.engines.size,0)
})

test('Auch der Helikopter belegt bei dichtem Verkehr einen der fünf Motorplätze',()=>{
  const {audio}=graph(),p=new Vector3()
  const helicopter={position:p,velocity:new Vector3(),rotor:1,speed:0}
  const vehicles=Array.from({length:6},(_,i)=>{
    const car=new Car()
    car.ai=true
    car.position.set(i,0,0)
    return car
  })
  const session={vehicles,buses:[],vehicle:helicopter,helicopter,piloting:true}
  audio.motors(session,p,0,1/60,false)
  assert.equal(audio.engines.size,5)
  assert.ok(audio.engines.get(helicopter) instanceof RotorSound)
})

test('Pause hält Rotor und Schirmgeräusch an, beim Fortsetzen startet keine zweite Schleife',()=>{
  const {audio,sources}=graph()
  audio.ctx.state='running'
  audio.ctx.suspend=async()=>{audio.ctx.state='suspended'}
  audio.ctx.resume=async()=>{audio.ctx.state='running'}
  audio.nextMix=Infinity
  const effects=[]
  audio.shot=(...args)=>effects.push(args)
  const h={position:new Vector3(10,68,0),velocity:new Vector3(),rotor:1,speed:3}
  const p={position:new Vector3(14,60,0),velocity:new Vector3(0,-9,0),parachute:{open:0}}
  const s={helicopter:h,subject:p,player:p,vehicles:[],buses:[]}
  const tick=()=>audio.update(1/60,s,0,null,{})
  tick()
  audio.pause()
  p.parachute.open=.4
  tick()
  assert.equal(effects.length,0)
  assert.equal(sources.length,1)
  assert.equal(audio.ctx.state,'suspended')
  globalThis.window={AudioContext:class {}}
  try {
    audio.enable()
    tick()
    audio.pause()
    audio.enable()
    p.parachute.open=1
    tick()
    assert.equal(effects.length,2)
    assert.equal(sources.length,1)
    h.rotor=0
    tick()
    assert.equal(audio.engines.size,0)
    assert.equal(sources[0].stopped,true)
  } finally { delete globalThis.window }
})

test('Glasbruch und abgerissene Teile sind pro Schaden nur einmal hörbar, Reset gibt beides frei',()=>{
  const car=new Car(),events=[]
  car.position.set(0,0,0)
  car.yaw=0
  const audio=new GameAudio({getElementById:()=>({})})
  audio.ctx={currentTime:1}
  audio.event=kind=>events.push(kind)
  const session={vehicles:[car],buses:[]}
  const tick=()=>audio.motors(session,new Vector3(),0,1/60,false)
  for(let i=0;i<2;i++) {
    resetDamage(car)
    tick()
    damageContact(car,0,-2.25,24,24*car.spec.mass,0,'wall')
    for(let n=0;n<12;n++) tick()
  }
  assert.deepEqual(events,['glass','part','glass','part'])
})
