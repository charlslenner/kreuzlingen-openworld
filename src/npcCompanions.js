import { MathUtils } from 'three'
import { citizenStyle } from './citizenStyle.js'
import { DAY } from './npcRoutineConfig.js'
import { gap } from './npcRoutine.js'
import { back } from './npcExcursion.js'
import { clearPath, destinations, routeDistance, routeProgress } from './npcNavigation.js'
import { placeRisk } from './npcMemoryReaction.js'
import { worldY } from './terrain.js'

const {clamp,lerp,damp}=MathUtils
// Meter und Sekunden. Auch im Gänsemarsch gelten die einzelnen Wegpunkte.
export const COMPANIONS=Object.freeze({
  join:3.8,offset:.41,scan:.18,probe:[.36,1.15,1.92],margin:.29,fileGap:1.1,
  slow:.52,catchUp:.34,wait:2.35,regroup:1.4,safe:1.48,timeout:12,patience:7,closing:.22,
  lost:18,shopWait:18,budget:8,goalRange:65,noise:.8,pauseChance:.54,
  arrival:.46,seatGap:1.7,reach:3.2,delay:.43,stagger:1.07,clearance:.72,focus:1.4,
  observe:[4.5,8],seat:[11,17],risk:.43
})
const cfg=COMPANIONS
const sample=(random,[a,b])=>lerp(a,b,random())
const available=r=>r?.citizen?.route && !r.citizen.car && !r.citizen.walkBack &&
  !r.citizen.companion && !r.citizen.evasion && !r.citizen.looking && !r.citizen.departure &&
  !r.citizen.crossing && !r.citizen.glance && !r.citizen.exit && !r.interrupted &&
  !r.trip && !r.pause && r.health.hp && !r.health.active && !r.health.cancelRest &&
  !r.health.pose.interaction && !r.health.notice

// Sucht nur im Netz, das beide bereits benutzen. Ein anderer bestehender
// Plan bleibt bestehen und beendet die Begleitung spätestens am Abzweig.
function destination(rest,pair,random,preferred) {
  if(preferred===false) return
  const route=pair[0].citizen.route
  let choice,best=-Infinity
  for(const d of destinations(route)) {
    if(preferred && d.id!==preferred || pair.some(r=>r.plan && r.plan.id!==d.id ||
       r.history.some(e=>e.id===d.id && e.until>rest.time))) continue
    if(d.place && (!rest.system.objects.get(d.place)?.slots.some(q=>rest.system.available(q)) ||
        pair.some(r=>r.lastSeat>rest.time || [2,7].includes(citizenStyle(r.citizen.id))))) continue
    if(d.kind==='shop' && [...rest.states.values()].some(r=>!pair.includes(r) && r.plan?.kind==='shop')) continue
    const distance=Math.max(...pair.map(r=>routeDistance(r.citizen,d)))
    const stay=d.kind==='shop'?DAY.shopping:d.place?cfg.seat[1]:cfg.observe[1]
    if(distance>cfg.goalRange || pair.some(r=>(distance+d.distance)/r.pace+stay+cfg.budget>r.deadline-rest.time ||
        d.path.some(q=>placeRisk(r.health,q)>cfg.risk))) continue
    let value=cfg.noise*random()-distance/cfg.goalRange
    for(const r of pair) value+=Number(r.main.likes.includes(d.kind))+
      (d.place?r.needs.rest+r.needs.pause:d.kind==='shop'?r.needs.shop:r.needs.curiosity)
    if(value>best) {choice=d;best=value}
  }
  if(!choice || !preferred && !pair.some(r=>r.plan) && !pair.every(r=>r.main.likes.includes(choice.kind)) &&
      random()>=cfg.pauseChance) return
  // Bei einer Bank direkt am Weg auf Höhe der Sitzmitte abbiegen.
  // So muss der äussere Gast nicht am inneren Gast vorbeidrängen.
  if(choice.place && choice.path.length===1 && !pair.some(r=>r.plan)) {
    for(const node of [choice.node-1,choice.node+1]) {
      if(!route[node] || route[Math.min(node,choice.node)].cross ||
          pair.some(r=>(node-r.citizen.node)*r.citizen.direction<0)) continue
      const d=gap(route[node],choice.path[0])
      if(d<cfg.offset*2 && d<choice.distance) return {...choice,node,distance:d}
    }
  }
  return choice
}

function tangent(c) {
  const p=c.route[c.node],q=c.route[c.node+c.direction]
  if(!q || !p) return
  const d=gap(p,q)
  if(d) return {x:(q.x-p.x)/d,z:(q.z-p.z)/d}
}

export function beginWalk(session,a,b,random,preferred) {
  const pair=[a.routine,b.routine],rest=session.rest
  if(!rest || a===b || !pair.every(available) || gap(a.pose,b.pose)>cfg.join ||
      pair.some(r=>r.deadline-rest.time<cfg.budget)) return null
  const [c,d]=pair.map(r=>r.citizen)
  const axis=tangent(c)
  if(!axis || c.route!==d.route || c.direction!==d.direction || Math.abs(c.node-d.node)>2 ||
     !Number.isFinite(routeProgress(c)-routeProgress(d))) return null
  const goal=destination(rest,pair,random,preferred)
  if(preferred && !goal) return null
  const sign=Math.sign((a.pose.x-b.pose.x)*axis.z-(a.pose.z-b.pose.z)*axis.x)||1
  const lanes=pair.map(({citizen:c,pace},i)=>{
    const side=i?-sign:sign
    c.stand=c.bus=null
    return c.companion={side,pace,offset:side*cfg.offset,wait:false,depart:false}
  })
  return {session,pair,lanes,random,goal:goal?.label??'Gemeinsamer Fussweg',destination:goal,
    direction:c.direction,distance:gap(c.pose,d.pose),seated:false,scan:0,single:false,
    lead:0,unseen:0,apart:0,age:0,focus:null,limit:cfg.timeout+cfg.patience*
      Math.min(a.personality.traits.patience,b.personality.traits.patience)}
}

// Treffen sich Bekannte aus entgegengesetzten Richtungen, darf ein
// Spaziergänger ohne Ziel den Hinweg des anderen ein Stück mitgehen.
// Auf derselben Kante bleibt sein Ort exakt erhalten. Durch den Tausch
// von Anfang und Ende folgt die Navigation dem tatsächlichen Rückweg.
export function joinWalk(session,a,b,random) {
  const c=a.routine.citizen,d=b.routine.citizen
  if(!c?.route || c.route!==d?.route) return null
  if(c.direction===d.direction) return beginWalk(session,a,b,random)
  for(const r of [a.routine,b.routine]) {
    if(!available(r) || r.plan || !/[SGN]/.test(r.code[0]) || r.needs.pressure>.45) continue
    const q=r.citizen,next=q.node+q.direction
    if(!q.route[next] || !q.route[q.node] || q.route[Math.min(q.node,next)].cross ||
       q.route[next].stop || q.route[q.node].stop) continue
    const start=q.node
    q.node=next
    q.direction*=-1
    const walk=beginWalk(session,a,b,random)
    if(walk) return walk
    q.node=start
    q.direction*=-1
  }
  return null
}

// Hindernisse auf den beiden Wunschspuren früh erkennen. Diese Abfrage
// darf nur das Tempo und den seitlichen Wunschabstand beeinflussen.
function narrow(w,c,u) {
  const {session:s}=w,p=c.pose,a=c.route[c.node]
  const across=(p.x-a.x)*u.z-(p.z-a.z)*u.x
  for(const ahead of cfg.probe) {
    const offset=c.companion.side*cfg.offset-across
    const x=p.x+u.x*ahead+u.z*offset,z=p.z+u.z*ahead-u.x*offset
    if(!s.world.clearBox(x,z,0,cfg.margin,cfg.margin,1.8,null,p.y)) return true
    for(const q of s.people.obstacles)
      if(q!==p && q!==w.pair[0].health.pose && q!==w.pair[1].health.pose &&
         Math.abs(p.y-q.y)<1.5 && (x-q.x)**2+(z-q.z)**2<(2*cfg.margin)**2) return true
  }
  return false
}

function safeWait(c) {
  if(c.crossing || c.looking || c.evasion || c.health.routine.trip?.checked) return false
  const a=c.route[c.node]
  return !(a?.cross || c.route[c.node-1]?.cross) || gap(c.pose,a)>cfg.safe
}

function formation(w,dt,visible) {
  const [a,b]=w.pair,c=a.citizen,d=b.citizen
  if(visible) {
    w.lead=routeProgress(c)-routeProgress(d)
    if((w.scan-=dt)<=0) {
      w.scan=cfg.scan
      const left=narrow(w,c,tangent(c)),right=narrow(w,d,tangent(d))
      const single=left || right
      if(single && !w.single) w.front=Math.abs(w.lead)>.45 || left===right?
        (w.lead>=0?1:-1):left?-1:1
      w.center=left===right?0:(left?d:c).companion.side*cfg.offset
      w.single=single
    }
  }
  const target=w.single?w.front*cfg.fileGap:0
  const mean=(a.pace+b.pace)/2
  for(let i=0;i<2;i++) {
    const r=w.pair[i],c=r.citizen,lane=w.lanes[i]
    const lead=i?-w.lead:w.lead
    const steering=visible?(i?1:-1)*(w.lead-target):0
    lane.pace=lerp(mean,r.pace,.24)+clamp(steering*.78,-cfg.slow,cfg.catchUp)
    lane.offset=damp(lane.offset,!visible?0:w.single?w.center:lane.side*cfg.offset,6,dt)
    // Nach einer Querung zuerst auf das Trottoir hinausgehen. Bei
    // Sichtverlust zählt nur die letzte gesehene Reihenfolge.
    if((lead>cfg.wait || !visible && (lead>0 || !i && !lead) && w.unseen>1 || lane.wait && lead>cfg.regroup) &&
       safeWait(c) && !c.wait) {
      lane.wait=true
      lane.look=visible?w.pair[1-i].health.pose:null
    } else lane.wait=false
  }
}

// An der Verzweigung bekommt jede Person ihren eigenen letzten Wegpunkt.
// Die Rückkehr läuft anschliessend über genau dieselben geprüften Segmente.
function depart(w) {
  const {destination:d,pair,session:s}=w
  if(d.kind==='shop' && [...s.rest.states.values()].some(r=>!pair.includes(r) && r.plan?.kind==='shop')) return false
  const origin=pair[0].citizen.route[d.node],end=d.path.at(-1)
  const slots=s.rest.system.objects.get(d.place)?.slots
  const right=slots?.length>1?slots.at(-1):d.look??origin
  const left=slots?.length>1?slots[0]:end
  const yaw=slots?.length===1?slots[0].yaw+Math.PI/2:
    Math.atan2(right.x-left.x,right.z-left.z)+(slots?.length>1?0:Math.PI/2)
  const dx=Math.sin(yaw)*cfg.arrival,dz=Math.cos(yaw)*cfg.arrival
  const [a,b]=pair.map(r=>r.health.pose)
  const side=Math.sign((a.x-b.x)*dx+(a.z-b.z)*dz)||1
  const plans=pair.map((r,i)=>{
    if(d.kind==='shop') return d
    const sign=slots?.length===1?(i?-2:0):i?-side:side
    const to={x:end.x+dx*sign,z:end.z+dz*sign,y:end.y}
    return {...d,path:[...d.path.slice(0,-1),to]}
  })
  for(const [i,plan] of plans.entries()) {
    const p=pair[i].health.pose
    const start={x:p.x,y:p.y,z:p.z}
    if(!clearPath(s.world,s.rest.system.chunks,[start],{...plan,node:0}) ||
        !s.rest.system.path(p,p,{...origin,y:worldY(origin)},false)) return false
    w.lanes[i].start=start
  }
  for(const [i,r] of pair.entries()) {
    if(!r.plan) s.rest.stats.started++
    r.plan=plans[i]
    r.citizen.node=d.node
    r.reason='Gemeinsames Ziel · '+d.label
    w.lanes[i].depart=true
    w.lanes[i].wait=false
  }
  w.focus=d.look && {...d.look,y:worldY(d.look)+cfg.focus}
  w.departed=true
  return true
}

// Ausschliesslich Plätze desselben Möbels. Auch den Anmarsch des
// zweiten Gasts prüfen, bevor der erste eine Bewegung beginnen darf.
function sit(w) {
  const {pair:[a,b],session:{rest},destination:d,random}=w
  const sys=rest.system,slots=sys.objects.get(d.place)?.slots
  if(!slots) return false
  const duration=sample(random,cfg.seat)
  // Eine einzelne Mauerkante hat keinen zweiten Platz. Eine Person
  // bleibt neben dem Zugang stehen und hält den Rückweg frei.
  if(slots.length===1) {
    const q=slots[0]
    for(const [guest,other] of [[a,b],[b,a]]) {
      const p=other.health.pose
      if(Math.min(gap(p,q.access),gap(p,q))<cfg.clearance || gap(guest.health.pose,q.access)>cfg.reach ||
         !rest.takePlace(guest,q,clamp(duration,q.min,q.max),null,random)) continue
      guest.trip.stage='seated'
      guest.activity='Sitzpause'
      other.plan={...other.plan,look:q}
      w.singleSeat=true
      w.mixed={guest,other}
      return true
    }
    return false
  }
  const choices=[]
  for(const [i,q] of slots.entries()) for(const k of [i-1,i+1]) {
    const other=slots[k]
    if(!other || gap(q,other)>cfg.seatGap) continue
    const da=gap(a.health.pose,q.access),db=gap(b.health.pose,other.access)
    if(Math.max(da,db)>cfg.reach || !sys.reachable(a.health.pose,q) || !sys.reachable(b.health.pose,other)) continue
    choices.push({q,other,score:da+db})
  }
  const selected=choices.sort((x,y)=>x.score-y.score)[0]
  if(!selected) return false
  for(const [i,q] of [selected.q,selected.other].entries()) {
    const r=w.pair[i]
    if(!rest.takePlace(r,q,clamp(duration+i*cfg.stagger,q.min,q.max),null,random)) {
      if(i) a.health.cancelRest()
      return false
    }
    r.health.pose.interaction.delay=i*cfg.delay
  }
  for(const r of w.pair) {
    r.trip.stage='seated'
    r.activity='Sitzpause'
  }
  return true
}

function lost(w,reason) {
  w.reason=reason
  return 'lost'
}

function remaining(t,p) {
  const dir=t.stage==='out'?1:-1
  let length=0
  for(let i=t.index;t.points[i];i+=dir) {
    length+=gap(p,t.points[i])
    p=t.points[i]
  }
  return length
}

function activity(w,dt,visible) {
  const [a,b]=w.pair,u=a.trip,v=b.trip
  if(!u && !v) {
    if(!w.started) return !a.plan || !b.plan?lost(w,'Zugang blockiert'):'approach'
    w.departed=false
    w.destination=w.focus=null
    for(const lane of w.lanes) lane.depart=lane.wait=false
    w.goal='Gemeinsamer Fussweg'
    return 'walk'
  }
  w.started=true
  if(visible && u && u.stage===v?.stage && (u.stage==='out' || u.stage==='back')) {
    // Sobald die Anmarschwege zusammenlaufen, den schnelleren Gast
    // leicht bremsen. Auf Querungen greift weiterhin die Vortrittsprüfung.
    const lead=remaining(v,b.health.pose)-remaining(u,a.health.pose)
    const mean=(a.pace+b.pace)/2
    const shift=clamp((Math.abs(lead)-cfg.fileGap)*.55,0,cfg.catchUp)*Math.sign(lead)
    w.lanes[0].pace=mean-shift
    w.lanes[1].pace=mean+shift
  }
  if(u?.stage==='shop' || v?.stage==='shop') {
    // Niemals im Durchgang oder an der Kasse warten. Erst an der
    // vorherigen Abzweigung draussen kurz nach der Begleitung schauen.
    w.apart=w.unseen=0
    const i=u?.stage==='shop'?1:0
    const t=w.pair[i].trip
    if(t?.stage==='back' && t.index===t.points.length-3) {
      w.lanes[i].wait=true
      w.lanes[i].look=t.points.at(-1)
      w.shopWait=(w.shopWait??0)+dt
      if(w.shopWait>cfg.shopWait) return lost(w,'Einkauf dauert länger')
    }
    return 'shop'
  }
  for(const lane of w.lanes) lane.wait=false
  if(w.mixed) {
    const {guest,other}=w.mixed,seat=guest.health.pose.interaction
    if(seat?.phase==='SEATED' && !seat.stopping) return 'observe'
    if(!seat || seat.stopping) {
      back(other,guest.trip?.rested)
      w.mixed=null
    }
    return 'approach'
  }
  if(u?.stage==='observe' && v?.stage==='observe') {
    if(w.destination.place) {
      if(!sit(w)) {
        back(a,false);back(b,false)
        return lost(w,'Keine zwei erreichbaren Plätze')
      }
      return 'approach'
    }
    w.watch??=sample(w.random,cfg.observe)
    if((w.watch-=dt)<=0) {back(a,true);back(b,true)}
    return 'observe'
  }
  if(u?.stage==='seated' || v?.stage==='seated') {
    const p=a.health.pose.interaction,q=b.health.pose.interaction
    if(p?.phase==='SEATED' && q?.phase==='SEATED' && !p.stopping && !q.stopping) {
      w.seated=true
      return 'sit'
    }
    if(!w.seated && !w.singleSeat && (!p || !q || p.stopping || q.stopping)) return lost(w,'Sitzpause unterbrochen')
  }
  if(u?.success===false || v?.success===false) return lost(w,'Zugang blockiert')
  return 'approach'
}

export function advanceWalk(w,dt,visible) {
  if(!w || w.ended) return 'done'
  if(!(dt>0)) return w.status??'walk'
  w.age+=dt
  const {session:s,pair,lanes,destination:d}=w
  for(const [i,r] of pair.entries()) {
    const {health:h,citizen:c}=r
    if(c.companion!==lanes[i] || !h.hp || h.active || h.notice || c.evasion ||
       c.car || c.walkBack || r.interrupted) return lost(w,'Unterbrechung')
    if(s.rest.system.chunks && !s.rest.system.chunks.ready(c.pose.x,c.pose.z,1))
      return lost(w,'Abschnitt entladen')
    if(c.direction!==w.direction || !c.route?.[c.node+c.direction] || s.rest.time>=r.deadline ||
       !w.departed && r.plan?.node===c.node && r.plan!==d) return 'done'
  }
  const before=w.distance
  if(visible) w.distance=gap(pair[0].health.pose,pair[1].health.pose)
  w.unseen=visible?0:w.unseen+dt
  // Die zweite Person ist sichtbar am Aufschliessen. Eine lange Querung
  // darf die Begleitung nicht unmittelbar vor der Wiedervereinigung lösen.
  w.apart=visible && w.distance<cfg.wait?0:
    visible && before-w.distance>cfg.closing*dt?Math.max(0,w.apart-dt):w.apart+dt
  if(!pair.some(r=>r.trip?.stage==='shop') && (w.unseen>cfg.lost || w.apart>w.limit))
    return lost(w,'Anschluss verloren')
  if(w.departed) return w.status=activity(w,dt,visible)
  formation(w,dt,visible)
  if(d) {
    if(pair.some(r=>(d.node-r.citizen.node)*w.direction<0)) return 'done'
    const here=pair.map(r=>r.citizen.node===d.node)
    // An einer Engstelle muss die hintere Person nicht denselben, bereits
    // besetzten Wegpunkt betreten. Ihr Abzweig wird vom echten Stand geprüft.
    if(visible && here.some(Boolean) && pair.every((r,i)=>{
      const c=r.citizen
      return here[i] || c.node+c.direction===d.node && !c.crossing && !c.looking &&
        !c.route[Math.min(c.node,d.node)].cross && gap(c.pose,c.route[d.node])<cfg.fileGap
    })) {
      if(!depart(w)) return lost(w,'Ziel nicht erreichbar')
      return w.status='approach'
    }
    for(let i=0;i<2;i++) if(here[i] && safeWait(pair[i].citizen)) lanes[i].wait=true
  }
  return w.status=lanes.some(l=>l.wait)?'wait':'walk'
}

export function endWalk(w) {
  if(!w || w.ended) return
  w.ended=true
  for(const [i,r] of w.pair.entries()) {
    const c=r.citizen
    if(c.companion!==w.lanes[i]) continue
    c.companion=null
    if(r.trip?.stage==='seated') w.session.rest.system.stop(c.pose)
    else if(r.trip?.stage==='observe') back(r,false)
  }
}
