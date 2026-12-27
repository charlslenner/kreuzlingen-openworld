import { MathUtils } from 'three'
import { GEARS } from './config.js'
import { gearIndex } from './powertrain.js'

// 5.0 H.O. mit Kreuzkurbelwelle. Pro 720° zünden vier Zylinder je Bank.
// Aus den beiden Endrohren hört man ungleiche Abstände von 90°, 180° und
// 270°. Die näher klingende Bank (1–4) erhält etwas mehr Direktschall.
const firingOrder=[1,3,7,2,6,5,4,8]

// Zündstärken, Resonanzen von Endtopf und Ansaugtrakt in Hz, Ventilgeräusch
// und Laufzeit der ersten Reflexion im Auspuff. Eigenständige Klangentwürfe.
const engines={
  city:  {pulses:[.94,.68,.82],body:142,port:478,tick:.24,pipe:.0093},
  hatch: {pulses:[.97,.84,.62,.81],body:112,port:385,tick:.21,pipe:.011},
  saloon:{pulses:[1,.8,.62,.93,.72,.67],body:93,port:337,tick:.12,pipe:.016},
  estate:{pulses:[.76,.95,.69,.9],body:87,port:292,tick:.22,pipe:.013},
  suv:   {pulses:[.93,.77,.73,1,.83],body:78,port:230,tick:.48,pipe:.0135},
  van:   {pulses:[1,.53,.87,.6],body:75,port:210,tick:.64,pipe:.016},
  car:   {pulses:firingOrder.map(c=>c<=4?1:.49),body:81,port:267,tick:.13,pipe:.0098},
  bike:  {pulses:[1,.82,.92,.7],body:206,port:795,tick:.39,pipe:.0042},
  huracan:{pulses:[1,.76,.97,.92,.86,.93,.79,.94,.89,.83],body:152,port:618,tick:.29,pipe:.0062},
  vrod:  {pulses:[1,.87],body:91,port:348,tick:.2,pipe:.0126},
  bus:   {pulses:[1,.63,.8,.71,.95,.68],body:61,port:162,tick:.57,pipe:.022}
}

const tau=2*Math.PI,cycle=1536,cycles=8,sampleRate=24000
const baseRpm=120*sampleRate/cycle
export const bandCount=4
const bandRpm=({idle,redline},i)=>idle*(redline/idle)**(i/(bandCount-1))

// Die beiden Abgaswege schwingen unterschiedlich aus. Die kurze Druckfront
// trägt auch auf kleinen Lautsprechern, der längere Nachlauf liefert den Bass.
function v8Impulse(hz,level,left) {
  const {body,port}=engines.car
  const pulse=new Float32Array(Math.ceil(hz*.057))
  for(let j=0;j<pulse.length;j++) {
    const t=j/hz
    const pressure=(1-Math.exp(-3100*t))*Math.exp(-t*(430+130*level))
    const bass=Math.sin(tau*(body+(left?9:0))*t)*Math.exp(-t*98)
    const growl=Math.sin(tau*(left?174:153)*t)*Math.exp(-t*135)
    const inlet=Math.sin(tau*(port+(left?23:0))*t)*Math.exp(-t*218)
    pulse[j]=.72*pressure+.62*bass+.35*growl+(.18+.26*level)*inlet
  }
  return pulse
}

// Druckimpulse und abklingende Rohrresonanzen im Winkelraster der
// Kurbelwelle. Jeder Puffer enthält acht ganze Viertaktzyklen. Auch das
// Ausschwingen der letzten Zündung wird am Schleifenanfang mitgerechnet.
// So teilen sich alle vier Drehzahlbereiche eine durchgängige Zündphase.
export function combustion(kind,band) {
  const {pulses,body,port,tick,pipe}=engines[kind]
  const rpm=bandRpm(GEARS[kind],band)
  const hz=cycle*rpm/120,level=band/(bandCount-1)
  const wave=new Float32Array(cycle*cycles)
  const v8=kind==='car'
  const primary=v8?v8Impulse(hz,level,false):new Float32Array(Math.ceil(hz*.036))
  const secondary=v8?v8Impulse(hz,level,true):primary
  let seed=body*3571
  const noise=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296-.5)
  if(!v8) for(let i=0;i<primary.length;i++) {
    const t=i/hz
    const pressure=(1-Math.exp(-3600*t))*Math.exp(-t*(408+90*level))
    const exhaust=Math.sin(tau*body*t)*Math.exp(-t*119)
    const inlet=Math.sin(tau*port*t)*Math.exp(-t*232)
    const valves=(Math.sin(tau*(1450+port)*t)*.56+noise())*Math.exp(-t*860)
    primary[i]=pressure*.84+exhaust*.53+inlet*(.21+level*.39)+tick*valves
  }
  // Winzige Zündversätze und Druckschwankungen unterscheiden die Zylinder.
  const spacing=cycle/pulses.length
  const turbulence=Math.min(1,tau*port*2.4/hz)
  for(let i=0;i<pulses.length*cycles;i++) {
    const cylinder=pulses[i%pulses.length]
    const left=v8 && firingOrder[i%pulses.length]>4
    const impulse=left?secondary:primary
    // Die Zündstreuung des V8 bleibt über alle Drehzahlbereiche korreliert.
    // Der Rauschgenerator für die Strömung läuft davon unabhängig weiter.
    const timing=v8?Math.sin(i*93.41+5.8)*.5:noise()
    const start=Math.round((i+.11+(left?.18:0)+timing*(.104-.058*level))*spacing)
    const peak=cylinder*(1+noise()*(v8?.54-.22*level:.33))
    let k=start,air=0
    for(let j=0;j<impulse.length;j++) {
      air+=turbulence*(noise()-air)
      wave[k]+=impulse[j]*peak*(1+air*(.55+tick))
      if(++k===wave.length) k=0
    }
  }
  const data=new Float32Array(wave.length)
  const delay=Math.round(hz*pipe),n=data.length
  let mean=0
  for(let i=0;i<n;i++) {
    const pressure=wave[i]-.38*wave[(i-delay+n)%n]+.15*wave[(i-2*delay+n)%n]
    mean+=data[i]=Math.tanh(pressure*(1.26+level*.4))
  }
  mean/=n
  let peak=0,square=0
  for(let i=0;i<n;i++) {
    data[i]-=mean
    peak=Math.max(peak,Math.abs(data[i]))
    square+=data[i]**2
  }
  const normalise=Math.min(.87/peak,.225/Math.sqrt(square/n))
  for(let i=0;i<n;i++) data[i]*=normalise
  return data
}

function sampleBank(ctx,kind) {
  return Array.from({length:bandCount},(_,i)=>{
    const buffer=ctx.createBuffer(1,cycle*cycles,sampleRate)
    buffer.getChannelData(0).set(combustion(kind,i))
    return buffer
  })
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
  return gearIndex(GEARS[kind].limits,speed,gear)
}

export class EngineSound {
  constructor(audio,kind,pan,starting) {
    const {ctx}=audio,t=ctx.currentTime
    this.audio=audio
    this.kind=kind
    this.gear=0
    this.rpm=GEARS[kind].idle
    this.gain=ctx.createGain()
    this.gain.gain.value=0
    this.pan=ctx.createStereoPanner()
    this.pan.pan.value=pan
    this.gain.connect(this.pan).connect(audio.vehicles)
    const cutoff=this.filter=ctx.createBiquadFilter()
    cutoff.type='lowpass'
    cutoff.Q.value=.4
    this.cutoff=cutoff.frequency
    cutoff.connect(this.gain)
    const samples=audio.samples??={}
    const bank=samples[kind]??=sampleBank(ctx,kind)
    this.sources=[]
    this.bands=bank.map(buffer=>{
      const source=ctx.createBufferSource(),level=ctx.createGain()
      level.gain.value=0
      source.buffer=buffer
      source.loop=true
      source.playbackRate.value=this.rpm/baseRpm
      source.connect(level).connect(cutoff)
      this.sources.push(source)
      return {source,level}
    })
    const at=ctx.currentTime
    for(const source of this.sources) source.start(at)
    if(kind==='car') {
      // Die Resonanz des V8 folgt direkt den vier Zündspuren, ohne zweiten
      // Taktgeber. Damit bleibt auch bei Lastwechseln die Phase erhalten.
      this.exhaust=ctx.createBiquadFilter()
      this.exhaust.type='bandpass'
      this.exhaust.Q.value=.83
      this.exhaust.frequency.value=92
      for(const {level} of this.bands) level.connect(this.exhaust)
    } else {
      this.exhaust=ctx.createOscillator()
      this.exhaust.setPeriodicWave(audio.wave[kind]??=motorWave(ctx,kind))
      this.exhaust.frequency.value=this.rpm/120
      this.exhaust.start()
      this.sources.push(this.exhaust)
    }
    this.overrun=ctx.createGain()
    this.overrun.gain.value=0
    this.exhaust.connect(this.overrun).connect(cutoff)
    this.intake=audio.loop(cutoff,engines[kind].port*(kind==='car'?1.8:2.7),'bandpass')
    this.road=audio.loop(this.gain,670,'bandpass')
    this.brakes=audio.loop(this.gain,2650,'bandpass')
    this.squeal=ctx.createOscillator()
    this.squeal.type='triangle'
    this.skid=ctx.createGain()
    this.skid.gain.value=0
    this.squeal.connect(this.skid).connect(this.gain)
    this.squeal.start()
    this.sources.push(this.squeal,this.road.source,this.brakes.source,this.intake.source)
    this.start=starting ? t : -10
    this.shift=-10

    if(starting) {
      audio.shot(this.gain,.34,.36,910,320,.008)
      for(let i=0;i<4;i++) audio.shot(this.gain,.095,.22,94+i*12,55,.002,i*.076,true)
    }
  }

  update(body,volume,pan,distance,dt) {
    const {kind,audio}=this,{ctx}=audio,t=ctx.currentTime,spec=GEARS[kind]
    const bike=kind==='bike'||kind==='vrod'
    const speed=bike?Math.max(0,body.speed):Math.abs(body.speed)
    const bus=kind==='bus'
    const delta=speed-(this.speed??speed)
    const braking=bus?delta<-.003:body.braking
    const governed=bus||body.state==='NPC_DRIVING'||!body.rpm
    const gas=governed?delta>.002:body.throttle
    const gear=governed?transmission(kind,speed,this.gear):Math.max(0,body.gear-1)
    if(gear!==this.gear && this.speed!==undefined) {
      this.shift=t
      audio.shot(this.gain,.12,.16,285,105,.018)
      audio.shot(this.gain,.087,.065,163,87,.007,.055,true)
    }
    this.gear=gear
    const age=t-this.start
    const start=age<.25 ? .48 : 1+.53*Math.exp(-8*(age-.25))
    const target=governed?Math.max(spec.idle,spec.redline*speed/spec.limits[gear]):body.rpm
    const jitter=Math.sin(t*15)*14+Math.sin(t*9)*11
    this.rpm=MathUtils.damp(this.rpm,start*target+jitter,governed?13:32,dt)
    const approach=MathUtils.clamp(((this.distance??distance)-distance)/Math.max(dt,.001),-32,32)
    const pitch=this.rpm*(body.spec?.variant?1.045:1)/(1-approach/343)
    const demand=governed?gas?1:.16:body.load
    if(this.demand>.55 && demand<.35 && speed>6 && t-this.shift>.16)
      audio.shot(this.gain,.19,.15,engines[kind].port*2.9,410,.018)
    this.demand=demand
    const load=demand*(.37+.63*MathUtils.smoothstep(t-this.shift,.052,.142))
    const ratio=MathUtils.clamp(this.rpm/spec.redline,0,1)
    const f=MathUtils.clamp(Math.log(this.rpm/spec.idle)/Math.log(spec.redline/spec.idle),0,1)
    const band=(bandCount-1)*f
    for(let i=0;i<this.bands.length;i++) {
      const {source,level}=this.bands[i]
      const weight=Math.max(0,1-Math.abs(i-band))
      source.playbackRate.setTargetAtTime(pitch/baseRpm,t,.016)
      level.gain.setTargetAtTime(Math.sin(Math.PI*.5*weight),t,.03)
    }
    if(kind==='car') {
      this.exhaust.frequency.setTargetAtTime(72+pitch*.021,t,.029)
      this.overrun.gain.setTargetAtTime(.19+.25*load+.13*(1-ratio),t,.038)
    } else {
      this.exhaust.frequency.setTargetAtTime(pitch/120,t,.018)
      this.overrun.gain.setTargetAtTime(.045+(1-load)*.22*ratio,t,.038)
    }
    this.cutoff.setTargetAtTime(610+engines[kind].port*(1.5+load*4+ratio*2.4),t,.05)
    this.gain.gain.setTargetAtTime(volume*(.25+.32*load+.15*ratio)*(age<.25?.52:1),t,.035)
    this.pan.pan.setTargetAtTime(pan,t,.045)
    this.intake.level.setTargetAtTime((bike?.33:.45)*load+.15*ratio,t,.05)
    const rough=body.surface==='grass' || body.surface==='gravel'
    const rolling=rough?body.surface==='grass'?340:1720:body.surface==='paving'?920:640
    this.road.filter.frequency.setTargetAtTime(rolling+speed*9,t,.08)
    this.road.level.setTargetAtTime(body.airborne?0:Math.min(.47,speed*(rough?.028:.011)),t,.082)
    const skid=body.airborne?0:(body.tyreSlip??0)*(rough?.16:1)
    const lateral=Math.min(1,Math.abs((body.yawRate??0)*speed)*.074)
    this.brakes.filter.frequency.setTargetAtTime(2540+speed*19-1210*skid,t,.06)
    this.brakes.level.setTargetAtTime((braking?Math.min(.27,speed*.016):0)+.37*skid+
      (rough || body.airborne?0:.097*lateral*lateral),t,.049)
    this.squeal.frequency.setTargetAtTime(646+engines[kind].body*.78+speed*8+Math.sin(t*26)*30,t,.03)
    this.skid.gain.setTargetAtTime(skid*.145,t,.045)
    if(body.handbrake && !this.handbrake) audio.shot(this.gain,.17,.24,1350,460)
    this.handbrake=body.handbrake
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
    const end=t+.025,level=this.gain.gain
    level.setValueAtTime(level.value,t)
    level.linearRampToValueAtTime(0,end)
    this.sources[0].onended=()=>{
      for(const node of this.sources) node.disconnect()
      if(this.kind==='car') this.exhaust.disconnect()
      for(const {level} of this.bands) level.disconnect()
      for(const node of [this.gain,this.pan,this.filter,this.skid,this.overrun]) node.disconnect()
    }
    for(const node of this.sources) node.stop(end)
    return end
  }
}
