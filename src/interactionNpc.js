import { MathUtils } from 'three'
import { sees } from './attention.js'
import { citizenStyle } from './citizenStyle.js'
import { WORLD } from './config.js'
import { NPC_INTERACTIONS as cfg } from './interactionConfig.js'
import { widths } from './markings.js'
import { danger,evade,pedestrianFloor } from './pedestrianSafety.js'
import { angle } from './scooterRoute.js'
import { DAY } from './npcRoutineConfig.js'
import { createRoutine,periodAt,range,updateNeeds } from './npcRoutine.js'
import { excursion,interruptRoutine } from './npcExcursion.js'
import { NpcShopping } from './npcShopping.js'
import { memoryGaze,placeRisk } from './npcMemoryReaction.js'
import { terrain } from './terrain.js'

const {clamp,damp,lerp}=MathUtils
const gap=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)

// Die Zugänge der Möbel enthalten absolute Höhen, die Erinnerung enthält
// den Stand über dem lokalen Boden. Tisch- und Sitzhöhe spielen keine Rolle.
function seatRisk(h,slot) {
  if(!h.memory) return 0
  const {x,y,z}=slot.access
  return placeRisk(h,{x:slot.x,y:y-terrain(x,z),z:slot.z})
}

// Der Abstecher beginnt auf einem bereits freigegebenen Gehweg. Die
// generalisierten Strassenbreiten reichen teils ein wenig ins Trottoir.
// Von dort nur parallel zur Achse oder von der Fahrbahn weg gehen.
function offRoad(index,p,q) {
  if(!index) return false
  const roads=index.cell(Math.floor(p.x/WORLD.chunk),Math.floor(p.z/WORLD.chunk)).roads
  const steps=Math.ceil(gap(p,q)/.2)
  for(const {kind,p:[[ax,az],[bx,bz]]} of roads) {
    if(!(widths[kind]>=3)) continue
    const dx=bx-ax,dz=bz-az,len=dx*dx+dz*dz||1
    const distance=(x,z)=>{
      const u=x-ax,v=z-az,t=clamp((u*dx+v*dz)/len,0,1)
      return Math.hypot(u-dx*t,v-dz*t)
    }
    const min=Math.min(widths[kind]/2+.23,distance(p.x,p.z))-.035
    for(let j=1;j<=steps;j++)
      if(distance(lerp(p.x,q.x,j/steps),lerp(p.z,q.z,j/steps))<min) return false
  }
  return true
}

// Eine Instanz pro Spiel. Auch die selbstständigen Abstecher benutzen
// dieselben Angebote, Zugänge, Bewegungsphasen und Rückwege.
export class InteractionNpc {
  states=new Map()
  time=0

  constructor(session,seed=DAY.seed) {
    this.session=session
    this.system=session.interactions
    this.seed=seed
    this.shop=new NpcShopping(session)
    this.bindPeople()
  }

  bindPeople() {
    const {people,lady,employee,scooterNPC}=this.session
    this.period=periodAt(0)
    this.stats={started:0,completed:0,aborted:0,failed:0,shops:0,seats:0}
    this.needsAt=DAY.needsStep
    for(const citizen of people.people) this.state(citizen.health,citizen)
    for(const actor of [lady,employee,scooterNPC]) if(actor) this.state(actor.health)
  }

  update(dt) {
    if(!(dt>0)) return
    this.time+=dt
    while(this.time+1e-8>=this.needsAt) {
      this.period=periodAt(this.needsAt)
      for(const r of this.states.values()) updateNeeds(r,DAY.needsStep,this.needsAt)
      this.needsAt+=DAY.needsStep
    }
  }

  reset() {
    this.shop.reset()
    for(const [health,r] of this.states) {
      health.socialHold=null
      if(r.citizen) r.citizen.companion=null
      health.cancelRest?.()
      if(r.trip && r.citizen && health.hp && !health.active) health.onRespawn()
      health.pose.activity=health.pose.prop=null
    }
    this.time=0
    this.states.clear()
    this.bindPeople()
    this.session.lady?.resetDay?.(this.seed)
  }

  state(health,citizen) {
    let state=this.states.get(health)
    if(!state) {
      state=createRoutine(health,this.time,this.seed,citizen)
      Object.defineProperty(health,'routine',{value:state,configurable:true})
      this.states.set(health,state)
    }
    return state
  }

  interrupt(health) { interruptRoutine(this,health.routine) }

  offer(health,role,remaining=Infinity,citizen) {
    const p=health.pose,sys=this.system
    if(health.active || !health.hp || health.seated || p.interaction || health.notice ||
       gap(p,this.session.subject.position)>WORLD.npcRange) return false
    const state=this.state(health)
    if(this.time<state.next) return false
    const {random}=state
    state.next=this.time+cfg.scan*(.75+.5*random())
    const parking=role==='parking',shopping=role==='rider',working=role==='employee'
    const limit=parking?cfg.parkingLimit:working?cfg.workLimit:shopping?cfg.shoppingLimit:Infinity
    const radius=parking?cfg.driverSearch:working || shopping?cfg.shopSearch:cfg.search
    if(sys.chunks && !sys.chunks.ready(p.x,p.z,radius)) return false
    const style=citizen && citizenStyle(citizen.id)
    const profile=health.personality
    let best=Infinity,chosen,duration
    for(const slot of sys.near(p,radius)) {
      if(!slot.npc || !['sit','lean','shoulder','rail'].includes(slot.mode)) continue
      if((style===2 || style===7) && (slot.mode==='lean' || slot.mode==='sit')) continue
      if(working && slot.mode==='sit') continue
      if(slot.vehicle && (!citizen || parking && citizen.walkBack.car!==slot.vehicle)) continue
      const d=gap(p,slot.access)
      if(d>radius) continue
      const stay=Math.min(limit,slot.max,remaining-(working?0:3.8)-d*1.6)
      if(stay<slot.min) continue
      const neighbours=sys.busyNear(slot,cfg.separation)
      if(profile.type==='fearful' && neighbours) continue
      const risk=seatRisk(health,slot)
      if(risk>.43) continue
      const score=d+neighbours*profile.fear/100+(slot.busStop?-.65:0)+5*risk
      if(score>=best || !offRoad(sys.chunks?.index,p,slot.access) || !sys.reachable(p,slot)) continue
      best=score
      chosen=slot
      duration=stay
    }
    if(!chosen) return false
    // Ein Wurf pro Gelegenheit, nicht pro freiem Sitz oder Einzelbild.
    state.next=this.time+cfg.retry
    const bonus=chosen.busStop?cfg.busBonus:remaining<Infinity || citizen?.wait>0?cfg.restBonus:1
    const chance=chosen.chance*bonus*(1.16-profile.fear*.004)*
      (citizen?(.74+state.needs.rest*.52+state.needs.pause*.41)*(1-state.needs.pressure*.56):1)
    if(random()>=chance) return false
    return this.takePlace(state,chosen,lerp(chosen.min,duration,random()),parking?citizen.walkBack:null)
  }

  seatAt(state,place) {
    const {health}=state,p=health.pose
    const object=this.system.objects.get(place)
    if(!object || state.lastSeat>this.time ||
       this.system.chunks && !this.system.chunks.ready(p.x,p.z,1)) return false
    const duration=range(state,DAY.seat)*state.main.stay
    const rank=slot=>gap(p,slot.access)+5*seatRisk(health,slot)
    const slots=object.slots.slice().sort((a,b)=>rank(a)-rank(b))
    for(const slot of slots) {
      if(slot.mode!=='sit' || gap(p,slot.access)>cfg.search ||
         !slot.npc && !place.startsWith('park-') ||
         health.personality.type==='fearful' && this.system.busyNear(slot,cfg.separation)) continue
      if(this.takePlace(state,slot,clamp(duration,slot.min,slot.max))) return true
    }
    return false
  }

  takePlace(state,chosen,duration,park=null,random=state.random) {
    const {health}=state,p=health.pose,sys=this.system
    const risk=seatRisk(health,chosen)
    if(risk>.43) return false
    duration=Math.min(duration,Math.max(chosen.min,duration*(1-.65*risk)))
    const origin={x:p.x,z:p.z,y:p.y??0}
    if(!sys.start(p,chosen,duration)) return false
    state.returnPoint=origin
    state.park=park
    state.wasSeated=false
    p.activity=null
    state.riskIn=state.busIn=state.blocked=0
    state.bus=state.flee=null
    health.cancelRest=()=>{
      if(p.interaction) sys.cancel(p)
      health.cancelRest=null
      state.returnPoint=state.bus=state.park=state.flee=null
      state.next=this.time+cfg.cooldown+cfg.spread*random()
      if(state.wasSeated) {
        state.lastSeat=this.time+cfg.cooldown
        state.restedUntil=this.time+DAY.relaxedStart
      }
    }
    return true
  }

  watchBus(health,state,dt) {
    const p=health.pose
    if((state.busIn-=dt)<=0) {
      state.busIn=cfg.busScan
      state.bus=null
      let best=cfg.busRange
      for(const bus of this.session.buses) {
        const q=bus.position,d=gap(p,q)
        if(d>=best || (p.x-q.x)*Math.sin(bus.yaw)+(p.z-q.z)*Math.cos(bus.yaw)<-6 ||
           !sees(this.session.world,p,q,d,bus.owner??bus,health.targetHeight+.1)) continue
        state.bus=bus
        best=d
      }
    }
    if(!state.bus) return 0
    const q=state.bus.position
    return clamp(angle(Math.atan2(q.x-p.x,q.z-p.z)-p.yaw),-1.05,1.05)
  }

  crowded(p) {
    const {player,driving,people}=this.session
    const close=q=>q!==p && Math.abs((p.y??0)-(q.y??0))<1.5 && gap(p,q)<cfg.crowd
    return !driving && close(player.position) || people.obstacles.some(close)
  }

  advance(health,dt,blocked,citizen) {
    const p=health.pose,action=p.interaction,sys=this.system
    const state=this.states.get(health)
    if(health.active || !health.hp || state.park && state.park!==citizen?.walkBack ||
       sys.chunks && !sys.chunks.ready(p.x,p.z,1)) {
      health.cancelRest()
      return !!state.trip
    }
    if((state.riskIn-=dt)<=0) {
      state.riskIn=cfg.riskScan
      const risk=danger(health,this.session.people.vehicles,this.session.world)
      if(risk?.time<cfg.emergency) {
        // Der bestehende Ausweichschritt benötigt sofort beide Füsse.
        health.cancelRest()
        if(!citizen) return false
        citizen.scanIn=0
        return evade(this.session.people,citizen,this.session,dt)
      }
      if(action && (risk || action.progress===1 &&
         (gap(p,action.slot)>cfg.displacement || this.crowded(p)))) sys.stop(p)
    }
    if(!action) return this.rejoin(health,state,dt,blocked)
    const n=health.notice
    let look=0
    if(n && n.age>=0 && n.age<n.duration) {
      look=n.look
      const fear=health.personality.fear
      if(n.kind!=='horn' && (n.back || gap(n,p)<2.6+fear*.042)) {
        sys.stop(p)
        if(citizen && !state.park && fear>62) state.flee=n
      }
    } else if(action.slot.busStop) {
      look=this.watchBus(health,state,dt)
      // Ein gemeinsamer Erholungshalt hat keinen Anschluss zu erreichen.
      // Das Fahrzeug beobachten und die Gefahrenprüfung oben beibehalten.
      const resting=citizen?.companion && state.plan?.kind==='bench' && state.code[0]!=='P'
      if(!resting && state.bus && action.time>DAY.busMinimum && gap(p,state.bus.position)<DAY.busLeave)
        sys.stop(p)
    }
    const glance=memoryGaze(health)
    if(glance && !state.bus && !n) {
      look=glance.look
      if(!action.stopping && action.progress===1 && glance.spacing>.34 &&
         gap(p,glance)<1.65+2.15*glance.spacing) {
        // Regulär aufstehen, auch falls der Zugang vorübergehend belegt ist.
        // Die Rückkehr bleibt an dieselbe Reservierung und denselben Plan gebunden.
        state.reason=glance.reason+' · Pause verkürzt'
        sys.stop(p)
      }
    }
    action.watchful=damp(action.watchful??0,!n && !state.bus && glance?glance.brace:0,9,dt)
    if(action.phase==='SEATED' && !state.wasSeated) {
      state.wasSeated=true
      this.stats.seats++
      if(state.trip) state.trip.rested=true
    }
    action.glance=damp(action.glance||0,look,9,dt)
    // Beide Verträge bestehen bereits. Nur den zweiten Antritt verzögern.
    if(action.delay>0 && !action.stopping) {
      action.delay-=dt
      p.gait=Math.max(0,p.gait-6*dt)
      return true
    }
    if(!sys.advance(p,dt) && state.flee) health.flee(state.flee)
    return true
  }

  // Erst zurück zum Abzweig, damit die direkte Linie zum nächsten
  // Routenpunkt keine Ecke abschneidet. Ein besetzter Gehweg darf den
  // normalen Ausweichversuch des Fussgängers nicht dauerhaft verhindern.
  rejoin(health,state,dt,blocked) {
    const p=health.pose,q=state.returnPoint,d=gap(p,q)
    if(d<.025 || state.blocked>cfg.rejoinLimit) {
      health.cancelRest()
      return !!state.trip
    }
    const yaw=Math.atan2(q.x-p.x,q.z-p.z)
    const turn=angle(yaw-p.yaw)
    p.gait=Math.max(0,p.gait-5*dt)
    if(Math.abs(turn)>.76) {
      p.yaw+=clamp(turn,-5*dt,5*dt)
      return true
    }
    const pool=this.session.people
    if(!health.move(dt,yaw,Math.min(1.28,d/dt),this.session.world,
      (x,z)=>blocked?.(x,z) || !pool.clear(p,x,z,this.session,true))) state.blocked+=dt
    else {
      p.y=pedestrianFloor(this.session.world,p.x,p.z,p.y)
      state.blocked=0
    }
    return true
  }

  walker(citizen,dt,ready) {
    const {health,pose,walkBack,route,node}=citizen
    const r=health.routine
    pose.gaitStyle=citizen.crossing?'careful':this.time<r.restedUntil?'rested':r.main.gait
    if(health.cancelRest) return this.advance(health,dt,null,citizen)
    const lane=citizen.companion
    if(ready && !citizen.crossing && !citizen.looking && !citizen.glance && !health.notice &&
       !citizen.departure && !r.interrupted) {
      // Nur freiwilliges Gehen unterbrechen. Weder Kundschaft noch Rückweg
      // zum Auto oder die Querung dürfen durch einen Gruss warten müssen.
      const hold=health.socialHold && !r.trip && (!walkBack ||
        !walkBack.returning && gap(pose,walkBack.goal)<.025 && walkBack.pause>0)
      if(hold || lane?.wait) {
        const q=hold?health.socialHold:lane.look
        if(q) pose.yaw+=clamp(angle(Math.atan2(q.x-pose.x,q.z-pose.z)-pose.yaw),-DAY.watchSpeed*dt,DAY.watchSpeed*dt)
        if(walkBack) walkBack.pause-=dt
        pose.gait=Math.max(0,pose.gait-6*dt)
        pose.look=damp(pose.look,0,6,dt)
        pose.activity=null
        r.speed=0
        return true
      }
    }
    // Unterwegs entscheidet die bestehende Navigation weiterhin über
    // jeden Schritt. Nur neue, unabhängige Abstecher warten bis zur Trennung.
    if(lane && !r.trip && !r.interrupted && (!lane.depart || !r.plan)) return false
    if(!walkBack && excursion(this,citizen,dt,ready)) return true
    if(!ready || citizen.crossing || citizen.looking || citizen.evasion || citizen.glance || citizen.departure)
      return false
    if(walkBack) {
      if(walkBack.returning || gap(pose,walkBack.goal)>.025) return false
      if(this.offer(health,'parking',walkBack.pause,citizen)) return true
      return false
    }
    if(!route || route[node]?.cross || route[node-1]?.cross) return false
    if(!r.plan?.place && this.offer(health,'walk',r.plan?r.deadline-this.time:Infinity,citizen)) {
      citizen.stand=citizen.bus=null
      citizen.wait=0
      return true
    }
    return false
  }

  pause(health,role,dt,remaining,blocked) {
    if(health.cancelRest) return this.advance(health,dt,blocked)
    return remaining>0 && this.offer(health,role,remaining)
  }
}
