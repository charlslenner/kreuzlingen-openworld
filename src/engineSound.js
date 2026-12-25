import { MathUtils } from 'three'

// Eine Periode umfasst zwei Kurbelwellenumdrehungen. Kleine Unterschiede
// zwischen den Zündungen lassen auch halbe Motorordnungen hörbar werden.
const engines={
  car:{idle:870,redline:6700,shifts:[8,14,20,25],pulses:[1,.63,.78,.91,.71,.85,.61,.94],low:470,high:2260},
  bike:{idle:1420,redline:11400,shifts:[7,12,17,21,24],pulses:[1,.82,.92,.7],low:730,high:3950},
  bus:{idle:630,redline:2140,shifts:[4,7,10],pulses:[1,.63,.8,.71,.95,.68],low:275,high:1050}
}

export function motorWave(ctx,kind) {
  const {pulses}=engines[kind]
  const real=new Float32Array(97),imag=new Float32Array(97)
  for(let n=1;n<real.length;n++) {
    for(let i=0;i<pulses.length;i++) {
      const phase=n*(i*2*Math.PI/pulses.length+.018*Math.sin(i*1.7))
      const amp=pulses[i]/(1+(n/(pulses.length*2.1))**1.3)
      real[n]+=Math.cos(phase)*amp
      imag[n]+=Math.sin(phase)*amp
    }
    // Oberton des Ansaugtrakts und tiefere Auspuffresonanz.
    imag[n]+=(n===pulses.length/2?1.6:n===pulses.length*2?.95:0)
  }
  return ctx.createPeriodicWave(real,imag)
}

export function transmission(kind,speed,gear=0) {
  const spec=engines[kind],limits=spec.shifts
  while(gear<limits.length && speed>limits[gear]) gear++
  while(gear>0 && speed<limits[gear-1]*.79) gear--
  return gear
}

export class EngineSound {
  constructor(audio,kind,pan,starting) {
    const {ctx}=audio,t=ctx.currentTime
    this.audio=audio
    this.kind=kind
    this.gear=0
    this.rpm=engines[kind].idle
    this.gain=ctx.createGain()
    this.gain.gain.value=0
    this.pan=ctx.createStereoPanner()
    this.pan.pan.value=pan
    this.gain.connect(this.pan).connect(audio.vehicles)
    const cutoff=ctx.createBiquadFilter()
    cutoff.type='lowpass'
    cutoff.Q.value=.4
    this.cutoff=cutoff.frequency
    cutoff.connect(this.gain)
    this.exhaust=ctx.createOscillator()
    this.exhaust.setPeriodicWave(audio.wave[kind]??=motorWave(ctx,kind))
    this.exhaust.frequency.value=this.rpm/120
    this.exhaust.connect(cutoff)
    this.exhaust.start()
    this.intake=audio.loop(cutoff,kind==='bike'?1670:740,'bandpass')
    this.road=audio.loop(this.gain,670,'bandpass')
    this.brakes=audio.loop(this.gain,2650,'bandpass')
    this.squeal=ctx.createOscillator()
    this.squeal.type='triangle'
    this.skid=ctx.createGain()
    this.skid.gain.value=0
    this.squeal.connect(this.skid).connect(this.gain)
    this.squeal.start()
    this.start=starting ? t : -10
    this.shift=-10
    this.lastImpact=-10
    if(starting) {
      audio.shot(this.gain,.34,.36,910,320,.008)
      for(let i=0;i<4;i++) audio.shot(this.gain,.095,.22,94+i*12,55,.002,i*.076,true)
    }
  }

  update(body,volume,pan,distance,dt) {
    const {kind,audio}=this,{ctx}=audio,t=ctx.currentTime,spec=engines[kind]
    const speed=Math.abs(body.speed)
    const bus=kind==='bus'
    const delta=speed-(this.speed??speed)
    const braking=bus?delta<-.003:body.braking
    const gas=bus||body.state==='NPC_DRIVING'?delta>.002:body.throttle
    const gear=transmission(kind,speed,this.gear)
    if(gear!==this.gear && this.speed!==undefined) {
      this.shift=t
      audio.shot(this.gain,.12,.09,285,105,.018)
    }
    this.gear=gear
    const limit=spec.shifts[gear]??(bus?14:kind==='car'?33:29)
    const ratio=speed/limit
    const age=t-this.start,shift=t-this.shift
    const start=age<.27 ? .37 : 1+.69*Math.exp(-7*(age-.27))
    const target=start*(spec.idle+(spec.redline-spec.idle)*ratio*(gas?1:.91)+
      (gas?spec.idle*.29:0)+Math.sin(t*15)*14+Math.sin(t*9)*11)
    this.rpm=MathUtils.damp(this.rpm,target,shift<.18?22:gas?13:8,dt)
    const approach=MathUtils.clamp(((this.distance??distance)-distance)/dt,-32,32)
    const load=(gas?.98:.35)*(shift<.10?.6:1)
    this.exhaust.frequency.setTargetAtTime(this.rpm/(120*(1-approach/343)),t,.032)
    this.cutoff.setTargetAtTime(spec.low+spec.high*load*(.27+ratio),t,.08)
    this.gain.gain.setTargetAtTime(volume*(.19+.14*load+.056*ratio)*(age<.27?.52:1),t,.043)
    this.pan.pan.setTargetAtTime(pan,t,.045)
    this.intake.level.setTargetAtTime(.21*load+.1*ratio,t,.09)
    this.road.level.setTargetAtTime(.012*speed,t,.095)
    this.brakes.level.setTargetAtTime(braking?Math.min(.44,speed*.043):0,t,.055)
    this.squeal.frequency.setTargetAtTime(715+speed*8+Math.sin(t*26)*30,t,.03)
    this.skid.gain.setTargetAtTime(Math.max(0,Math.abs(body.slip||0)-.076)*.7,t,.045)
    if(body.impact>1.7 && t-this.lastImpact>.32) {
      this.lastImpact=t
      const force=Math.min(1,body.impact/14)
      audio.shot(this.gain,.23,.96*force,230,60,.002)
      audio.shot(this.gain,.16,.59*force,122,36,.003,0,true)
      audio.shot(this.gain,.085,.38*force,2100,500,.002,.025)
    }
    if(bus) {
      if(this.speed>0 && !speed) audio.shot(this.gain,.8,.57,3050,1200,.045)
      const opening=body.doorOpen>0 && this.door===0
      const closing=body.doorOpen<1 && this.door===1
      if(opening || closing) {
        audio.shot(this.gain,.62,.49,opening?1410:2240,550,.09)
        audio.shot(this.gain,.15,.28,178,61,.003,.62,true)
      }
      this.door=body.doorOpen
    }
    this.speed=speed
    this.distance=distance
  }

  stop() {
    const t=this.audio.ctx.currentTime
    this.gain.gain.setTargetAtTime(0,t,.02)
    this.exhaust.onended=()=>{
      this.gain.disconnect()
      this.pan.disconnect()
    }
    for(const node of [this.exhaust,this.squeal,this.road.source,this.brakes.source,this.intake.source])
      node.stop(t+.12)
  }
}
