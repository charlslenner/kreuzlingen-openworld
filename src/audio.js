import { MathUtils } from 'three'
import { contains } from './collision.js'
import { centre,rotation,shop,surface } from './area.js'
import { decodeSurface } from './groundTiles.js'
import { widths } from './markings.js'
import { MOVEMENT,WORLD } from './config.js'
import { EngineSound } from './engineSound.js'

const {clamp,smoothstep}=MathUtils
const levels=['master','vehicles','effects','ambience']
const storageKey='kreuzlingen.ton'
let cover

// Dieselben Prioritäten wie beim Zeichnen der Geländetextur. Die
// Strassenachsen reichen auch über den Ausschnitt der Bodenmaske hinaus.
export function footSurface({x,y,z},cell) {
  if(contains(shop.p,x,z)) return 'shop'
  if(x>=-14 && x<=13 && z>=0 && z<30) return z<16?'concrete':'asphalt'
  if(y<-.45 || cell.parking.some(p=>contains(p,x,z))) return 'asphalt'
  let paved=false
  for(const {p,kind} of cell.roads) {
    const width=widths[kind]??2
    for(let i=1;i<p.length;i++) {
      const [a,b]=p[i-1],u=p[i][0]-a,v=p[i][1]-b
      const t=clamp(((x-a)*u+(z-b)*v)/(u*u+v*v||1),0,1)
      const distance=Math.hypot(x-a-u*t,z-b-v*t)-width*.5
      if(distance<=0 && width>=4) return 'asphalt'
      if(distance<1.55) paved=true
    }
  }
  if(paved) return 'concrete'
  const dx=x-centre[0],dz=z-centre[1],c=Math.cos(rotation),s=Math.sin(rotation)
  const i=Math.floor(surface.span*.5+dx*c+dz*s),j=Math.floor(surface.span*.5+dz*c-dx*s)
  if(i>=0 && j>=0 && i<surface.span && j<surface.span) {
    cover??=decodeSurface(surface)
    if(cover[j*surface.span+i]===2) return 'concrete'
  }
  return 'grass'
}

export function attenuation(distance,radius) {
  return (1-smoothstep(distance,.6*radius,radius))/(1+.11*distance)
}

const steps={
  asphalt:[108,1650,.11,.29], concrete:[142,2350,.08,.23],
  grass:[77,3700,.205,.4], shop:[173,940,.095,.18]
}
const doorNear=p=>p && Math.abs(p.x)<1.35 && Math.abs(p.z)<1.72

export class GameAudio {
  engines=new Map()
  wave={}
  nextBird=6
  lastStep=0
  door=false
  paused=true

  constructor(doc=document) {
    this.controls={}
    let saved
    try { saved=JSON.parse(window.localStorage.getItem(storageKey)) } catch {}
    for(const key of [...levels,'muted']) {
      const input=this.controls[key]=doc.getElementById(key)
      if(key==='muted') input.checked=saved?.muted===true
      else if(Number.isFinite(saved?.[key])) input.value=clamp(saved[key],0,100)
      input.oninput=()=>this.settings()
    }
  }

  settings() {
    const values={muted:this.controls.muted.checked}
    for(const key of levels) values[key]=Number(this.controls[key].value)
    try { window.localStorage.setItem(storageKey,JSON.stringify(values)) } catch {}
    this.mix()
  }

  mix() {
    if(!this.ctx) return
    for(const key of levels) {
      const mute=key==='master' && this.controls.muted.checked
      this[key].gain.setTargetAtTime(mute?0:Number(this.controls[key].value)*.01,this.ctx.currentTime,.023)
    }
  }

  enable() {
    const Context=window.AudioContext??window.webkitAudioContext
    if(!Context || this.disabled) return
    this.paused=false
    if(!this.ctx && this.controls.muted.checked) return
    try {
      if(!this.ctx) this.setup(new Context({latencyHint:'interactive'}))
      if(this.ctx.state!=='running') this.ctx.resume().catch(()=>{})
    } catch {
      this.disabled=true
      this.ctx?.close().catch(()=>{})
    }
  }

  pause() {
    this.paused=true
    if(this.ctx && this.ctx.state!=='closed') this.ctx.suspend().catch(()=>{})
  }

  setup(ctx) {
    this.ctx=ctx
    for(const key of levels) {
      this[key]=ctx.createGain()
      this[key].gain.value=0
      this[key].connect(key==='master'?ctx.destination:this.master)
    }
    this.mix()
    this.noise=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate)
    const data=this.noise.getChannelData(0)
    for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1
    this.wind=this.loop(this.ambience,335,'lowpass')
    this.leaves=this.loop(this.ambience,3400,'bandpass')
    this.hum=this.loop(this.ambience,147,'bandpass')
    this.hum.filter.Q.value=4
  }

  loop(output,frequency,type) {
    const {ctx}=this
    const filter=ctx.createBiquadFilter(),source=ctx.createBufferSource(),gain=ctx.createGain()
    filter.type=type
    filter.frequency.value=frequency
    gain.gain.value=0
    source.buffer=this.noise
    source.loop=true
    source.connect(filter).connect(gain).connect(output)
    source.start(0,Math.random()*2)
    return {source,level:gain.gain,filter}
  }

  // Kurze Hüllkurven laufen auf der Audio-Uhr weiter, auch zwischen Frames.
  shot(output,duration,volume,from,to,attack=.003,delay=0,tone=false,pan=0) {
    const {ctx}=this
    if(volume<.0001 || this.paused) return
    const start=ctx.currentTime+delay,end=start+duration
    const source=tone?ctx.createOscillator():ctx.createBufferSource()
    const gain=ctx.createGain()
    let node=source
    if(!tone) {
      source.buffer=this.noise
      node=ctx.createBiquadFilter()
      node.type='bandpass'
      node.Q.value=.86
      source.connect(node)
    }
    node.frequency.setValueAtTime(from,start)
    node.frequency.exponentialRampToValueAtTime(to,end)
    gain.gain.setValueAtTime(0,start)
    gain.gain.linearRampToValueAtTime(volume,start+attack)
    gain.gain.exponentialRampToValueAtTime(.00001,end)
    node.connect(gain)
    let stereo
    if(pan) {
      stereo=ctx.createStereoPanner()
      stereo.pan.value=pan
      gain.connect(stereo).connect(output)
    } else gain.connect(output)
    source.onended=()=>{
      source.disconnect()
      node.disconnect()
      gain.disconnect()
      stereo?.disconnect()
    }
    if(tone) source.start(start)
    else source.start(start,Math.random())
    source.stop(end)
  }

  footstep(p,index,weight,landing=false) {
    const {x,z}=p.position
    const cell=index.cell(Math.floor(x/WORLD.chunk),Math.floor(z/WORLD.chunk))
    const kind=footSurface(p.position,cell)
    const [bass,high,tail,grain]=steps[kind]
    const colour=.89+Math.random()*.22
    const pan=p.steps%2?.08:-.08
    this.shot(this.effects,.128,.15*weight,bass*colour,49,.004,0,true,pan)
    this.shot(this.effects,tail,.33*weight,high*colour,high*.31,.005,0,false,pan)
    this.shot(this.effects,tail*1.21,grain*weight,high*.8,high*.6,.009,landing?.066:.034,false,pan)
    if(kind==='shop') this.shot(this.effects,.085,.05*weight,433,272,.004,.019,true)
  }

  actorSounds(player,combat,index) {
    if(player.jumped) this.footstep(player,index,.55)
    if(this.airborne && player.grounded) this.footstep(player,index,1.3,true)
    else if(player.grounded && player.steps>this.lastStep)
      this.footstep(player,index,.47+.55*clamp(player.speed/MOVEMENT.run,0,1))
    this.airborne=!player.grounded
    this.lastStep=player.steps
    if(combat.swung) this.shot(this.effects,.215,.21,490,2140,.079,0,false,combat.side*.23)
    if(combat.struck) {
      this.shot(this.effects,.153,.25,162,45,.006,0,true)
      this.shot(this.effects,.107,.48,780,116,.003)
    }
  }

  vehicle(body,kind,active,listener,yaw,dt,inside) {
    const dx=body.position.x-listener.x,dz=body.position.z-listener.z
    const distance=Math.hypot(dx,dz)
    let sound=this.engines.get(body)
    if(!active || distance>=72) {
      if(sound) {
        sound.stop()
        this.engines.delete(body)
      }
      return
    }
    const pan=(dx*Math.cos(yaw)-dz*Math.sin(yaw))/(distance+1)
    if(!sound) {
      sound=new EngineSound(this,kind,pan,kind!=='bus' && body.speed<.5)
      this.engines.set(body,sound)
    }
    sound.update(body,attenuation(distance,72)*(inside?.45:1),pan,distance,dt)
  }

  update(dt,session,yaw,index,combat,employee,rider) {
    if(!this.ctx || this.paused || this.disabled || this.ctx.state!=='running') return
    const {car,player,bike,vehicle,subject,driving}=session
    const p=subject.position,t=this.ctx.currentTime
    const inside=!driving && contains(shop.p,p.x,p.z)
    if(!driving && combat) this.actorSounds(player,combat,index)
    if(this.inCar!==undefined && this.inCar!==(vehicle===car)) {
      this.shot(this.vehicles,.109,.39,1700,300)
      this.shot(this.vehicles,.24,.27,109,42,.003,.14,true)
      this.shot(this.vehicles,.24,.45,420,104,.008,.14)
    }
    this.inCar=vehicle===car
    this.vehicle(car,'car',this.inCar,p,yaw,dt,inside)
    this.vehicle(bike,'bike',bike.state!=='PARKED' && bike.riderBlend>.75,p,yaw,dt,inside)
    for(const bus of session.buses) this.vehicle(bus,'bus',true,p,yaw,dt,inside)

    const distance=Math.hypot(p.x,p.z),station=attenuation(distance,34)
    const door=!!((!driving && doorNear(p)) || doorNear(employee) || doorNear(rider))
    if(door!==this.door && distance<15) {
      const pan=(p.z*Math.sin(yaw)-p.x*Math.cos(yaw))/(distance+1)
      this.shot(this.effects,.64,.24*station,door?1200:2150,450,.095,0,false,pan)
      this.shot(this.effects,.54,.032*station,door?460:620,door?704:395,.16,0,true,pan)
      this.shot(this.effects,.08,.24*station,390,132,.003,.52,false,pan)
    }
    this.door=door
    if(t<(this.nextMix??0)) return
    this.nextMix=t+.1
    const outdoor=inside?.18:1
    this.wind.level.setTargetAtTime(outdoor*(.085+.026*Math.sin(t*.52)+.004*Math.abs(subject.speed)),t,.22)
    this.leaves.level.setTargetAtTime(outdoor*(.009+.005*Math.sin(t*.63)+.003*Math.sin(t*1.17)),t,.37)
    this.hum.level.setTargetAtTime(inside?.21:.17*station,t,.12)
    if(t>this.nextBird && !inside) {
      this.nextBird=t+11+Math.random()*24
      const pan=Math.random()*1.6-.8,pitch=2500+Math.random()*1250
      for(let i=0;i<3;i++) {
        const note=pitch*(1+Math.random()*.14)
        this.shot(this.ambience,.127,.016,note,note*1.42,.038,.175*i,true,pan)
        this.shot(this.ambience,.098,.008,note*1.32,note*.81,.012,.175*i+.066,true,pan)
      }
    }
  }
}
