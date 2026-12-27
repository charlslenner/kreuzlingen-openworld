import { MathUtils } from 'three'
import { contains } from './collision.js'
import { shop } from './area.js'
import { surfaceType } from './surfaceType.js'
import { MOVEMENT,NPC_VOICE,WORLD,engineProfile } from './config.js'
import { NpcReactions,canSpeak } from './npcReactions.js'
import { voiceFiles,VoicePool } from './npcVoices.js'
import { attacks } from './strike.js'
import { EngineSound } from './engineSound.js'
import { RotorSound } from './rotorSound.js'
import { worldY } from './terrain.js'

const {clamp,smoothstep}=MathUtils
const levels=['master','vehicles','effects','ambience']
const storageKey='kreuzlingen.ton'
const hornHz={car:385,bike:526,city:453,hatch:425,saloon:403,estate:371,suv:349,van:312}

export function footSurface(p,cell) {
  const kind=surfaceType(p,cell)
  return kind==='pavement' || kind==='paving'?'concrete':kind
}

export function attenuation(distance,radius) {
  return (1-smoothstep(distance,.6*radius,radius))/(1+.11*distance)
}

const steps={
  asphalt:[108,1650,.11,.29], concrete:[142,2350,.08,.23],
  grass:[77,3700,.205,.4], gravel:[114,2310,.17,.39], shop:[173,940,.095,.18]
}
const doorNear=p=>p && Math.abs(p.x)<1.35 && Math.abs(p.z)<1.72

export class GameAudio {
  engines=new Map()
  fading=new Map()
  nearest=[]
  shots=0
  events=new WeakMap()
  reactions=new NpcReactions()
  voicePools={}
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

  get voiceMuted() {
    const {muted,master,effects}=this.controls
    return muted.checked || Number(master.value)===0 || Number(effects.value)===0
  }

  mix() {
    if(!this.ctx) return
    if(this.voiceMuted) this.stopVoice()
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
    // Sanfte Summenbegrenzung bei mehreren gleichzeitigen Kontakten.
    // Der lineare Bereich lässt leise Umgebungsgeräusche unverändert.
    const output=ctx.createWaveShaper()
    output.curve=Float32Array.from({length:2049},(_,i)=>{
      const x=i/1024-1,u=Math.abs(x)
      return u<.58?x:Math.sign(x)*(.58+.38*Math.tanh((u-.58)/.38))
    })
    output.connect(ctx.destination)
    for(const key of levels) {
      this[key]=ctx.createGain()
      this[key].gain.value=0
      this[key].connect(key==='master'?output:this.master)
    }
    this.mix()
    this.noise=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate)
    const data=this.noise.getChannelData(0)
    for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1
    this.wind=this.loop(this.ambience,335,'lowpass')
    this.leaves=this.loop(this.ambience,3400,'bandpass')
    this.hum=this.loop(this.ambience,147,'bandpass')
    this.hum.filter.Q.value=4
    this.loadVoices(ctx)
  }

  async loadVoices(ctx) {
    await Promise.all(Object.entries(voiceFiles).map(([group,files])=>{
      const pool=this.voicePools[group]=new VoicePool()
      return pool.load(ctx,files)
    }))
    if(!Object.values(this.voicePools).some(pool=>pool.buffers.length)) {
      this.voiceFailed=true
      this.stopVoice()
    }
  }

  stopVoice() {
    this.voice?.source?.stop()
    this.voice=null
  }

  resetVoice() {
    this.stopVoice()
    this.reactions=new NpcReactions()
  }

  updateVoice(dt,session,yaw,combat) {
    if(!session.people || this.voiceFailed || this.voiceMuted) return
    const {ctx}=this,t=ctx.currentTime
    if(!this.voice) {
      const npc=this.reactions.update(dt,session,combat)
      if(!npc) return
      // Die erste Eingabe kann zugleich der erste Schlag sein. Nur kurz
      // auf den Decoder warten und niemals einen alten Zuruf nachholen.
      this.voice={npc,expires:t+.35}
    }
    const voice=this.voice,{npc}=voice
    if(!canSpeak(npc) || !session.people.bodies.includes(npc) || !voice.source && t>voice.expires)
      return this.stopVoice()
    const listener=session.subject.position,p=npc.pose,x=p.x-listener.x,z=p.z-listener.z
    const d=Math.hypot(x,z,worldY(p)-worldY(listener))
    if(d>=NPC_VOICE.radius) return this.stopVoice()
    const volume=NPC_VOICE.volume*attenuation(d,NPC_VOICE.radius)
    const pan=(x*Math.cos(yaw)-z*Math.sin(yaw))/(d+1)
    if(!voice.source) {
      const buffer=this.voicePools[npc.personality.voice].take()
      if(!buffer) return
      const source=voice.source=ctx.createBufferSource()
      const gain=ctx.createGain(),stereo=ctx.createStereoPanner()
      source.buffer=buffer
      source.connect(gain).connect(stereo).connect(this.effects)
      voice.level=gain.gain
      voice.pan=stereo.pan
      voice.level.value=volume
      voice.pan.value=pan
      source.onended=()=>{
        source.disconnect()
        gain.disconnect()
        stereo.disconnect()
        if(this.voice===voice) this.voice=null
      }
      source.start(t+.08)
    } else {
      voice.level.setTargetAtTime(volume,t,.025)
      voice.pan.setTargetAtTime(pan,t,.025)
    }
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
  shot(output,duration,volume,from,to,attack=.003,delay=0,tone=false,pan=0,hold=0) {
    const {ctx}=this
    if(volume<.0001 || this.paused || this.shots>=26) return
    this.shots++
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
    if(hold) gain.gain.setValueAtTime(volume,start+attack+hold)
    gain.gain.exponentialRampToValueAtTime(.00001,end)
    node.connect(gain)
    let stereo
    if(pan) {
      stereo=ctx.createStereoPanner()
      stereo.pan.value=pan
      gain.connect(stereo).connect(output)
    } else gain.connect(output)
    source.onended=()=>{
      this.shots--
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
    const run=smoothstep(p.speed,MOVEMENT.walk,MOVEMENT.run)
    const colour=(.89+Math.random()*.22)*(1-.135*run)
    const pan=p.steps%2?.08:-.08
    this.shot(this.effects,.128,.15*weight,bass*colour,49,.004,0,true,pan)
    this.shot(this.effects,tail,.33*weight,high*colour,high*.31,.005,0,false,pan)
    this.shot(this.effects,tail*1.21,grain*weight,high*.8,high*.6,.009,landing?.066:.034,false,pan)
    if(run>.1 && !landing) this.shot(this.effects,.084,.12*run,2850,1080,.012,.021,false,pan)
    if(weight>.72) this.shot(this.effects,.18,.052*weight,3170*colour,1170,.036,.046,false,-pan)
    if(kind==='shop') this.shot(this.effects,.085,.05*weight,433,272,.004,.019,true)
  }

  actorSounds(player,combat,index) {
    if(player.jumped && !player.water) this.footstep(player,index,.55)
    if(player.water) {
      const entering=!this.inWater
      const stroke=player.swimming?player.swimPhase<this.lastStroke:player.steps>this.lastStep
      if(entering || stroke && player.speed>.15) {
        const amount=entering?(this.airborne?1:.70):Math.min(.55,.19+player.speed*.15)
        this.shot(this.effects,.36,.27*amount,620,160,.022)
        this.shot(this.effects,.42,.16*amount,2140,530,.051,.045)
        this.shot(this.effects,.24,.09*amount,3620,1680,.014,.107)
      }
      this.lastStroke=player.swimPhase
    }
    else if(this.airborne && player.grounded) this.footstep(player,index,.69+.72*(player.landForce??1),true)
    else if(player.grounded && player.steps>this.lastStep)
      this.footstep(player,index,.47+.55*clamp(player.speed/MOVEMENT.run,0,1))
    this.inWater=!!player.water
    this.airborne=!player.grounded && !player.water
    this.lastStep=player.steps
    const t=this.ctx.currentTime
    if(player.speed>MOVEMENT.run*.86 && t>=(this.breath??0)) {
      this.breath=t+.78+Math.random()*.13
      this.shot(this.effects,.47,.075,840,450,.095)
      this.shot(this.effects,.32,.046,1280,840,.087,.41)
    }
    const colour=.87+.26*Math.random()
    if(combat.swung) {
      const move=attacks[combat.variant]
      this.shot(this.effects,move.peak+.028,.186*combat.power,480*colour,move.hook?1470:1880,
        move.peak*.48,.034,false,combat.side*.23)
      this.shot(this.effects,.23,.074,2800*colour,770,.024,0,false,-combat.side*.13)
    }
    if(combat.struck) {
      this.shot(this.effects,.153,.25*combat.power,162*colour/combat.power,45,.006,0,true,combat.side*.14)
      this.shot(this.effects,.107,.48,780*colour,116,.003,0,false,combat.side*.14)
    }
  }

  event(kind,pose,strength,listener,yaw,profile) {
    if(this.paused || this.ctx?.state!=='running' || this.controls.muted.checked) return
    const x=pose.x-listener.x,z=pose.z-listener.z,d=Math.hypot(x,z)
    const pan=(x*Math.cos(yaw)-z*Math.sin(yaw))/(d+1)
    const weight=attenuation(d,kind==='step'?15:52)
    if(!weight) return
    const colour=.9+Math.random()*.2
    const shot=(length,gain,from,to,tone=false,delay=0)=>
      this.shot(kind==='step'||kind==='impact'||kind==='ground'||kind==='rise'||kind==='stumble'||kind==='counter'?this.effects:this.vehicles,length,
        gain*weight,from,to,.005,delay,tone,pan)
    if(kind==='step') {
      const shoe=pose.shoe??0
      shot(.083+shoe*.016,.07*strength,(1920-shoe*290)*colour,498)
      shot(.097,.038*strength,(120-shoe*13)*colour,56,true)
      if(pose.running) shot(.128,.047*strength,3100,1740,false,.043)
    } else if(kind==='stumble') {
      shot(.146,.19*strength,1700*colour,540)
      shot(.123,.08*strength,170,69,true,.064)
    } else if(kind==='ground') {
      shot(.184,.21*strength,128*colour,49,true)
      shot(.26,.29*strength,850*colour,209)
      shot(.32,.098*strength,2480*colour,1230,false,.06)
    } else if(kind==='rise') {
      shot(.37,.16*strength,1730*colour,860)
      shot(.167,.097*strength,840,179,false,.21)
    } else if(kind==='counter') {
      shot(.15,.23,156*colour,46,true)
      shot(.11,.42,730*colour,114)
    } else if(kind==='impact') {
      const f=clamp(strength/13,.05,1)
      shot(.156,.21*f,148,52,true)
      shot(.137,.27*f,638*colour,214)
      if(strength<8) shot(.162,.12,2020*colour,370,false,.083)
    } else if(kind==='open') {
      shot(.102,.32,1850*colour,500)
      shot(.194,.18,380,141,false,.064)
      shot(.255,.057,760*colour,390,true,.079)
    } else if(kind==='close') {
      shot(.214,.28,109*colour,41,true)
      shot(.091,.16,2430,960,false,.018)
      shot(.146,.39,731,147)
      shot(.091,.16,1530,847,false,.043)
    } else if(kind==='bell') {
      shot(.04,.039,2570,1230)
      shot(.38,.082,1489,1485,true)
      shot(.17,.038,3408,3401,true)
    } else if(kind==='horn') {
      const f=hornHz[profile]??hornHz.car
      this.shot(this.vehicles,.21,.136*weight,f*.982,f,.009,0,true,pan,.137)
      const overtone=profile==='bike'?2:1.26
      this.shot(this.vehicles,.19,.081*weight,f*overtone*.99,f*overtone,.008,.005,true,pan,.126)
    } else if(kind==='bump') {
      shot(.19,.23*strength,126*colour,48,true)
      shot(.11,.21*strength,730,124*colour)
      if(strength>.65) shot(.24,.14*strength,469*colour,218,false,.065)
    } else if(kind==='scrape') {
      shot(.214,.22*strength,1867*colour,910)
      shot(.177,.17*strength,566,373)
      shot(.087,.062*strength,1357*colour,1541,true,.044)
    } else if(kind==='crash') {
      const crush=profile==='heavy'
      shot(crush?.42:.1+.16*strength,.54*strength,(crush?263:380)*colour,60)
      shot(crush?.26:.15,.31*strength,(crush?87:122)*colour,36,true)
      if(strength>.28) shot(.133,.31*strength,2100*colour,480,false,.025)
      if(strength>.67) {
        shot(crush?.55:.37,.36*strength,crush?1280:710,216,false,.069)
        shot(.24,.18*strength,177*colour,95,true,crush?.22:.11)
      }
    } else if(kind==='glass') {
      shot(.21,.43,5430,1990)
      for(let i=1;i<4;i++) shot(.125,.075/i,1847*colour*i,1563*i,true,i*.039)
    } else if(kind==='part' || kind==='stand' || kind==='rattle') {
      const drop=kind==='part'
      shot(drop?.27:.09,.24*strength,drop?1220:2340,334)
      shot(.126,.13*strength,(drop?302:681)*colour,drop?134:415,true,.019)
      if(drop) shot(.19,.23*strength,1042,272,false,.17)
    } else if(kind==='off') {
      shot(.26,.19,104,36,true)
      shot(.16,.145,318,128,false,.066)
    }
  }

  // Motoren nach Distanz auswählen. Ein kleiner Bonus für laufende
  // Quellen vermeidet ständiges Umschalten bei dichtem Verkehr.
  motors(session,p,yaw,dt,inside) {
    const {nearest,engines}=this,t=this.ctx.currentTime
    nearest.length=0
    // Auch auf dem selbstständigen Rückflug bleibt derselbe Rotor aktiv.
    // Er teilt sich die fünf Motorplätze mit dem Strassenverkehr.
    const heli=session.helicopter
    if(heli?.rotor>0) {
      const q=heli.position
      const distance=(q.x-p.x)**2+(q.z-p.z)**2+(worldY(q)-worldY(p))**2
      if(distance<160**2) nearest.push({body:heli,kind:'rotor',
        priority:session.piloting?-1:distance*(engines.has(heli)?.8:1)})
    }
    for(const body of session.vehicles) {
      if(body===heli) continue
      const distance=body.position.distanceToSquared(p)
      if(distance>=72**2) continue
      let entry=this.events.get(body)
      if(!entry) {
        entry={body,nextImpact:0,nextScrape:0,nextBump:0,nextRattle:0}
        this.events.set(body,entry)
      }
      if(body.impact>1.1 && t>=entry.nextImpact) {
        entry.nextImpact=t+.32
        this.event('crash',body.position,Math.min(1,.07+body.impact/18),p,yaw,body.impact>23?'heavy':null)
      }
      if(body.scrape>.8 && t>=entry.nextScrape) {
        entry.nextScrape=t+.145
        this.event('scrape',body.position,Math.min(1,body.scrape/10),p,yaw)
      }
      if(body.bump>.06 && t>=entry.nextBump) {
        entry.nextBump=t+.126
        this.event('bump',body.position,Math.min(1,body.bump),p,yaw)
      }
      if(body.horn>0 && !entry.honking)
        this.event(body.spec?.electric?'bell':'horn',body.position,1,p,yaw,body.spec?.riderHeight?'bike':body.spec?.kind)
      entry.honking=body.horn>0
      const d=body.damage
      if(entry.damage!==d || entry.revision!==d?.revision) {
        const glass=(d?.zones.windshield??0)>=1.4
        const parts=d?Object.keys(d.detached).length:0
        if(d && d.time-d.last.time<.15) {
          if(glass && !entry.glass) this.event('glass',body.position,1,p,yaw)
          if(parts>(entry.parts??0)) this.event('part',body.position,1,p,yaw)
        }
        entry.loose=d && ['hood','frontBumper','rearBumper'].some(k=>d.zones[k]>2 && !(k in d.detached))
        entry.glass=glass
        entry.parts=parts
        entry.damage=d
        entry.revision=d?.revision
      }
      if(entry.loose && Math.abs(body.speed)>3 && t>=entry.nextRattle) {
        entry.nextRattle=t+.45+Math.random()*.76
        this.event('rattle',body.position,body.bump?.55:.27,p,yaw)
      }
      if(body.spec?.electric) continue
      const bus=session.buses.includes(body),bike=!!body.spec?.riderHeight
      const running=bike ? body.state!=='PARKED' && body.riderBlend>=.75 :
        !body.disabled && !body.rollover && (bus || body.ai ||
          session.vehicle===body && (!session.transition || session.transition.exiting || session.transition.running))
      if(entry.running && !running) this.event('off',body.position,1,p,yaw)
      if(bike && entry.running!==undefined && entry.running!==running)
        this.event('stand',body.position,.85,p,yaw)
      if(!running) entry.starting=false
      else if(!entry.running) entry.starting=session.vehicle===body && !session.transition?.running
      entry.running=running
      if(!running) continue
      entry.kind=bus?'bus':engineProfile(body.spec)
      entry.priority=body===session.vehicle?-1:distance*(engines.has(body)?.8:1)
      nearest.push(entry)
    }
    nearest.sort((a,b)=>a.priority-b.priority)
    nearest.length=Math.min(5,nearest.length)
    // Auch ausklingende Motoren belegen bis zum letzten Sample einen Platz.
    // Die Audio-Uhr steht bei einer Pause zusammen mit den Quellen still.
    const {fading}=this
    for(const [body,end] of fading) if(t>=end) fading.delete(body)
    for(const [body,sound] of engines) if(!nearest.some(entry=>entry.body===body)) {
      fading.set(body,sound.stop())
      engines.delete(body)
    }
    for(const entry of nearest) {
      const {body,kind,starting}=entry
      if(fading.has(body) || !engines.has(body) && engines.size+fading.size>=5) continue
      this.vehicle(body,kind,p,yaw,dt,inside,starting)
      entry.starting=false
    }
  }

  vehicle(body,kind,listener,yaw,dt,inside,starting) {
    const dx=body.position.x-listener.x,dz=body.position.z-listener.z
    const rotor=kind==='rotor'
    const height=rotor || listener.y>3 ? worldY(body.position)-worldY(listener) : 0
    const distance=Math.hypot(dx,height,dz)
    let sound=this.engines.get(body)
    const pan=(dx*Math.cos(yaw)-dz*Math.sin(yaw))/(distance+1)
    if(!sound) {
      sound=rotor?new RotorSound(this,pan):
        new EngineSound(this,kind,pan,starting && kind!=='bus' && !body.ai && Math.abs(body.speed)<.5)
      this.engines.set(body,sound)
    }
    sound.update(body,attenuation(distance,rotor?160:72)*(inside?.45:1),pan,distance,dt)
  }

  update(dt,session,yaw,index,combat,employee,rider) {
    if(!this.ctx || this.paused || this.disabled || this.ctx.state!=='running') return
    const {player,subject,driving}=session
    const p=subject.position,t=this.ctx.currentTime
    const chute=player.parachute
    const flying=!!(session.piloting || chute)
    const inside=!driving && !flying && (contains(shop.p,p.x,p.z) || !!session.egelsee?.inside)
    if(chute) {
      // Kein Laufgeräusch im freien Fall. Beim Aufspannen einmalig
      // Stoff und Leinen hörbar machen, danach übernimmt der Fahrtwind.
      if(!this.deployed && chute.open>.16) {
        this.shot(this.effects,.34,.28,2600,350,.042)
        this.shot(this.effects,.17,.18,570,115,.009,.068)
      }
      this.airborne=true
    } else if(!driving && combat) this.actorSounds(player,combat,index)
    this.deployed=chute?.open>.16
    this.updateVoice(dt,session,yaw,combat)
    this.motors(session,p,yaw,dt,inside)

    const distance=Math.hypot(p.x,p.z,flying?p.y:0),station=attenuation(distance,34)
    const door=!!((!driving && !flying && doorNear(p)) || doorNear(employee) || doorNear(rider))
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
    const air=chute?clamp(-player.velocity.y/27,0,1):0
    this.wind.filter.frequency.setTargetAtTime(335+air*1250,t,.12)
    this.wind.level.setTargetAtTime(outdoor*(.085+.026*Math.sin(t*.52)+.004*Math.abs(subject.speed)+air*.24),t,.22)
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
