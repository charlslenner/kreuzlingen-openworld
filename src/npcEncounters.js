import { observe } from './npcPerception.js'
import { reactToMemory, updateMemoryReaction } from './npcMemoryReaction.js'
import { VehicleRecognition } from './vehicleRecognition.js'
import { observeEvents, signal, stare } from './npcSocialEvents.js'
import { WORLD } from './config.js'

const scan=.1
const distance=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)
const point=({x,y=0,z})=>({x,y,z})
const seated=a=>a?.phase==='SEATED' && !a.stopping
function vehicleOf(h,s) {
  return h.routine?.citizen?.car??(h===s.scooterNPC.health && s.bike.state==='NPC_DRIVING'?s.bike:null)
}

function newSight(id) {
  return {visible:false,recognized:false,last:null,lastAt:-Infinity,confidence:0,focus:0,
    next:(id*17%35)*scan/35,social:0,peer:null,visit:null}
}

// Ein freigegebener Weg zählt erst nach dem Vorbeigehen. Das Wiederholen
// eines Versuchs am gleichen Hindernis ergibt keine zusätzliche Wertung.
function obstruction(h,s,now,v,seen) {
  const c=h.routine?.citizen,p=h.pose,q=s.player.position
  const shop=s.rest.shop
  const task=shop.visits.get(h)??(h===s.employee.health?shop.duty:null)
  const stopped=task?.blocked>0 || c?.blocked>0 || h.routine?.trip?.blocked>0 ||
    p.interaction?.blocked>0
  const front=seen.d<1.18 && Math.abs(seen.bearing)<.68
  if(stopped && front && !h.crossing) {
    v.gate??={...point(q),start:now,dx:Math.sin(p.yaw),dz:Math.cos(p.yaw)}
    v.gate.last=now
    return now-v.gate.start>1.15+h.personality.traits.patience*.92
  }
  const g=v.gate
  if(!g) return false
  if(now-g.last>3.5) v.gate=null
  else if(!v.reward && !v.offence && g.last-g.start>=.1 && !stopped &&
          distance(q,g)>.85 && (p.x-g.x)*g.dx+(p.z-g.z)*g.dz>-.08) {
    v.gate=null
    return 'space'
  }
  return false
}

export class NpcEncounters {
  constructor(session) {
    this.session=session
    this.people=[...session.rest.states.keys()]
    this.vehicles=new VehicleRecognition(session)
    const attack=(h,p,ko)=>this.attack(h,p,ko)
    for(const h of this.people) h.onAttack=attack
    this.reset()
  }

  reset() {
    this.serial=this.time=0
    this.vehicles.reset()
    this.session.world.playerVehicle=null
    for(const h of this.people) {
      h.memory.reset()
      h.memory.sight=newSight(h.personality.index)
      h.socialEvent=null
    }
  }

  record(h,kind,where,data) {
    return h.memory.record({id:'M'+(++this.serial),kind,time:this.time,...point(where),...data})
  }

  // NpcHealth.hit ruft dies erst nach erfolgreicher Kontaktprüfung auf,
  // noch vor dem möglichen Verlust des Bewusstseins. Kein Ton als Auslöser.
  attack(victim,source,knockout) {
    const s=this.session,world=s.world,id='A'+(++this.serial),p=victim.pose
    for(const h of this.people) {
      const direct=h===victim,self=vehicleOf(h,s),q=self?.position??h.pose
      if(!h.hp || h.fall>.55 || h.tripState==='AT_HOME' && !h.active || distance(q,p)>13) continue
      const attacker=observe(h,source,world,{self,range:13,speed:s.player.speed})
      const target=direct || observe(h,p,world,{self,height:victim.targetHeight,range:13})
      const seen=attacker && target
      if(!direct && !seen) {
        if(distance(q,p)<5 && Math.abs((q.y??0)-(p.y??0))<1.8)
          this.record(h,'noise',q,{id,direct:false,confidence:.25,intensity:.38})
        continue
      }
      const identified=seen && attacker.confidence>=(direct?.46:.57)
      const confidence=direct?attacker?.confidence??.6:Math.min(attacker.confidence,target.confidence)
      this.record(h,'attack',p,{id,direct,knockout,person:identified?'player':null,
        victim:victim.personality.index,confidence,intensity:direct?1:Math.max(.32,1-attacker.d/16)})
      if(!direct) signal(h,this.time,'attack','warn',p,victim.targetHeight,'danger',null,id)
      if(identified) {
        const sight=h.memory.sight
        sight.last=point(source)
        sight.lastAt=this.time
        if(sight.visit) sight.visit.offence=true
      }
    }
  }

  update(dt) {
    if(!(dt>0)) return
    const s=this.session,now=this.time+=dt
    s.world.playerVehicle=s.driving && !s.passenger?s.vehicle:null
    this.vehicles.update(now)
    for(const h of this.people) {
      const m=h.memory,a=m.sight
      if(m.reaction) updateMemoryReaction(h,dt,now)
      if(now+1e-8<a.next) continue
      const self=vehicleOf(h,s),p=self?.position??h.pose,q=s.subject.position
      const local=(p.x-q.x)**2+(p.z-q.z)**2<(WORLD.npcRange+4)**2 &&
        (!s.chunks?.ready || s.chunks.ready(p.x,p.z,14))
      const available=!!h.hp && h.fall<.55 && (h.tripState!=='AT_HOME' || h.active)
      const step=local && available?scan:.75
      a.next=Math.max(now+.001,a.next+step)
      m.advance(now)
      if(!local || !available || now>=h.socialEvent?.expires) h.socialEvent=null
      if(local && available) observeEvents(h,s,a,self,now)
      const visible=local && available && !s.driving && !s.player.ride && !s.player.parachute &&
        observe(h,q,s.world,{self,speed:s.player.speed,height:seated(s.player.interaction)?1.14:1.46})
      this.player(h,a,visible,self,available)
      if(local && available && !self && now>=a.social) {
        a.social=now+.65
        this.acquaintance(h,a)
      } else if(!local || !available || self) a.peer=null
    }
  }

  player(h,a,seen,self,available) {
    const {session:s,time:now}=this,m=h.memory,player=s.player,q=player.position
    const traits=h.personality.traits
    const v=a.visit
    a.visible=!!seen
    a.confidence=seen?.confidence??0
    if(!seen || seen.confidence<.45) {
      a.recognized=false
      a.focus=0
      if(!v) return
      if(!available || h.active || player.punch) v.offence=true
      if(now-a.lastAt>5) {
        if(!v.reward && !v.offence && v.near>=1.2 && v.walked>=1.6 && m.disturbed<v.start &&
            !v.driving && v.closest<4.8)
          this.record(h,'peace',a.last,{person:'player',lastSeen:a.lastAt,confidence:v.quality})
        a.visit=null
      }
      return
    }
    // Zeitliche Integration statt eines einzelnen Bildes am Rand des Blickfelds.
    const familiar=m.relation.fame/100
    const need=.39-.12*traits.attention-.13*familiar
    a.focus+=scan*seen.confidence
    if(!a.recognized && a.focus<need) return
    if(v && now-a.lastAt>.3 && v.gate) v.gate=null
    a.recognized=true
    const previous=a.last
    const continuous=now-a.lastAt<.24
    a.lastAt=now
    a.last=point(q)
    if(!v) {
      if(familiar>0) m.stats.recognized++
      a.visit={start:now,near:0,walked:0,closest:seen.d,quality:seen.confidence,driving:!!self,
        press:0,release:0,together:0,offence:h.active || !!player.punch || now-m.disturbed<3}
      this.record(h,'encounter',q,{person:'player',confidence:seen.confidence})
      reactToMemory(h,a.last,'player',now)
      return
    }
    if(h.active || player.punch || m.disturbed>=v.start) v.offence=true
    if(h.active || self || player.down || player.crash || !player.grounded) return
    if(!continuous) {
      v.press=0
      v.stareSince=null
    }
    stare(h,seen,player,v,now)
    if(seen.d<6) {
      v.near+=scan
      v.closest=Math.min(v.closest,seen.d)
      v.quality=Math.max(v.quality,seen.confidence)
      const movement=continuous?distance(previous,q):0
      if(movement<1.05) v.walked+=movement
    }
    const p=h.pose
    const together=seated(player.interaction) && seated(p.interaction) && seen.d<2.1
    v.together=together && continuous?v.together+scan:0
    const obstructionResult=obstruction(h,s,now,v,seen)
    if(!v.reward && !v.offence && (v.together>=5 || obstructionResult==='space')) {
      const e=this.record(h,v.together>=5?'neighbour':'space',q,{person:'player',confidence:v.quality})
      if(e?.kind==='space') signal(h,now,'space','thanks',q,1.46,'thanks',null,e.id)
      v.reward=true
    }
    const close=seen.d<(h.inSeat?1.24:.93) && Math.abs((p.y??0)-q.y)<.56
    const push=close && !player.interaction && player.moveIntent && !player.punch &&
      ((q.x-p.x)*Math.sin(player.yaw)+(q.z-p.z)*Math.cos(player.yaw))>.76*seen.d
    if(!push && obstructionResult!==true) {
      v.press=0
      if((v.release+=scan)>.48) v.held=false
      if(close && !together && !v.brush && player.speed>1.2) {
        this.record(h,'close',q,{person:'player',confidence:seen.confidence})
        v.brush=true
      }
      return
    }
    v.release=0
    v.press+=scan
    if(v.held || push && v.press<.47+.36*traits.patience-.13*traits.sensitivity) return
    v.held=v.offence=true
    const incident=this.record(h,push?'pressure':'block',q,{person:'player',confidence:seen.confidence})
    if(incident) signal(h,now,incident.kind,incident.repeated?'angry':'refuse',q,1.46,'danger',null,incident.id)
    reactToMemory(h,a.last,'player',now)
  }

  acquaintance(h,a) {
    const {x,z}=h.pose,world=this.session.world
    let nearest=3.8,peer=null,quality=0
    for(const other of this.session.people.contacts.nearby(x,z,nearest)) {
      if(other===h || !other.hp || other.fall>.55) continue
      const view=observe(h,other.pose,world,{range:6,height:other.targetHeight})
      if(view && view.d<nearest && view.confidence>.51) {
        nearest=view.d
        quality=view.confidence
        peer=other
      }
    }
    if(!peer) { a.peer=null;return }
    const id=peer.personality.index
    if(a.peer?.id!==id) a.peer={id}
    else if(!a.peer.recorded) {
      const known=h.memory.contact(id)
      if(this.record(h,'contact',peer.pose,{person:id,confidence:quality}) && known)
        h.memory.stats.recognized++
      a.peer.recorded=true
    }
  }
}
