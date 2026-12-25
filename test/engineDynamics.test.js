import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { Car } from '../src/car.js'
import { GEARS } from '../src/config.js'
import { GameAudio } from '../src/audio.js'
import { combustion,bandCount,EngineSound } from '../src/engineSound.js'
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

function graph() {
  const sources=[]
  const param=()=>({setTargetAtTime(value){assert.ok(Number.isFinite(value));this.value=value}})
  const node=()=>({
    gain:param(),pan:param(),Q:param(),frequency:param(),playbackRate:param(),
    connect(other){return other},
    disconnect(){this.disconnected=true},
    setPeriodicWave(){},
    start(){sources.push(this)},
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
    for(const rpm of [900,2500,6500]) {
      car.rpm=rpm
      car.load=.9
      for(let n=0;n<24;n++) {
        audio.ctx.currentTime+=1/60
        motor.update(car,1,0,0,1/60)
      }
      assert.ok(Math.abs(motor.rpm-rpm)<30)
      const levels=motor.bands.map(b=>b.level.gain.value)
      assert.equal(levels.filter(x=>x>1e-6).length,2)
      assert.ok(Math.abs(levels.reduce((a,b)=>a+b*b,0)-1)<.0001)
    }
    motor.stop()
    motor.exhaust.onended()
    assert.ok(sources.every(s=>s.stopped && s.disconnected))
  }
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
