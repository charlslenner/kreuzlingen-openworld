import { SOCIAL_EVENTS as cfg } from './npcMemoryConfig.js'
import { observe } from './npcPerception.js'
import { worldY } from './terrain.js'
import { vehicleId } from './vehicleIdentity.js'

const rank={attention:1,thanks:2,danger:3}
const special=new Set(['Mustang','Huracán','V-Rod','Sportmotorrad'])
const square=(p,q)=>(p.x-q.x)**2+(p.z-q.z)**2
const target=(p,height)=>({x:p.x,y:worldY(p)+height,z:p.z})
const carHeight=v=>v.spec.riderHeight?.88:Math.min(1.11,v.spec.height-.12)
const seatedDriver=h=>h.routine?.citizen?.car

// Nur eine offene Reaktion. Koordinaten und Kennungen, keine Objekte
// der Welt, des Fahrzeugs oder der Person im Hinweis behalten.
export function signal(h,now,kind,gesture,q,height,priority='attention',vehicle=null,id=null) {
  if(!h.hp || h.active || h.fall>.55) return
  const a=h.memory.sight,previous=h.socialEvent
  if(previous && now<previous.expires && rank[previous.priority]>rank[priority]) return
  if(priority==='attention' && now<a?.attentionAt && kind!=='checkout') return
  const car=seatedDriver(h)
  if(car && Math.abs(car.speed)>cfg.driverSpeed) return
  if(a) a.attentionAt=now+cfg.attentionGap
  h.socialEvent={id:id??kind+'/'+h.personality.index+'/'+now,kind,priority,vehicle,
    gesture:car && gesture!=='look'?'nod':gesture,expires:now+cfg.life[priority],
    target:target(q,height),height,observer:h.personality.index}
  return h.socialEvent
}

function helicopterView(h,s) {
  const v=s.helicopter,q=v?.position
  if(!q || v.grounded || v.altitude>cfg.aircraftHeight || Math.abs(v.speed)>cfg.aircraftSpeed ||
      square(h.pose,q)>cfg.aircraftRange**2 || worldY(q)-worldY(h.pose)>cfg.aircraftHeight ||
      s.chunks?.ready && !s.chunks.ready(q.x,q.z,2)) return
  return observe(h,q,s.world,{airborne:true,owner:v,range:cfg.aircraftRange,speed:v.speed,height:1.1})
}

// Auch nach dem Hinweis eines Begleiters braucht jede Person eigene
// Sicht. Erst dann den Blickpunkt nachführen. Kein Gedächtniseintrag.
export function eventVisible(s,h,event) {
  const self=seatedDriver(h)
  const same=event.observer===h.personality.index
  if(self && Math.abs(self.speed)>cfg.driverSpeed) return false
  const {vehicle,height}=event
  let q,owner
  if(vehicle==='MH-6M') {
    if(self || !helicopterView(h,s)) return false
    q=s.helicopter.position
  } else {
    // Nach dem Blick zurück darf die bereits begonnene Dankbewegung
    // beim Abdrehen auf dem Trottoir auslaufen. Dabei nur den zuletzt
    // bestätigten Punkt verwenden und die Sichtlinie weiter prüfen.
    const finish=same && event.acknowledged
    if(vehicle) {
      const v=s.vehicles.find(v=>vehicleId(s,v)===vehicle)
      if(!v || v===self) return false
      q=v.position
      owner=v.owner??v
    }
    if(!vehicle || finish) {
      const {x,y,z}=event.target
      q={x,y:y-worldY({x,z})-height,z}
    }
    if(!observe(h,q,s.world,{self,owner,height,range:cfg.vehicleRange,returnLook:same,peripheral:finish})) return false
    if(same && event.kind==='yield') event.acknowledged=true
  }
  event.target=target(q,height)
  return true
}

export function interesting(id) {
  return special.has(id)
}

// Die stabile Sichtzeit stammt von der Fahrzeugerkennung. Ein geparkter
// Wagen darf auffallen, ohne als gefährlicher Verkehr gewertet zu werden.
export function watchVehicle(h,v,id,now,speed,view) {
  if(!interesting(id) || h.crossing || view.d>cfg.vehicleRange || speed>cfg.vehicleSpeed ||
      h.memory.vehicle(id)?.risk>10) return
  const {curiosity,attention}=h.personality.traits
  if(curiosity+.17*attention<cfg.minCuriosity) return
  const gesture=speed<5 && curiosity>cfg.pointCuriosity?'point':'look'
  return signal(h,now,'vehicle',gesture,v.position,carHeight(v),'attention',id)
}

export function trafficSignal(h,v,e) {
  if(!e?.vehicle || !v) return
  const {kind,time,id,vehicle}=e
  const {temper,traits:t}=h.personality
  const gesture=kind==='yield'?'thanks':kind==='horn'?e.repeated?'angry':t.sociability>.58?'raise':'look':
    !e.direct?'warn':temper>50?'angry':'shake'
  return signal(h,time,kind,gesture,v.position,v.spec?carHeight(v):1.37,
    kind==='yield'?'thanks':'danger',vehicle,id)
}

export function stare(h,seen,player,visit,now) {
  const p=h.pose,q=player.position
  if(visit.stared || player.interaction || player.moveIntent || seen.d>cfg.stareRange ||
      (q.x-p.x)*Math.sin(player.yaw)+(q.z-p.z)*Math.cos(player.yaw)<.92*seen.d) {
    visit.stareSince=null
    return
  }
  visit.stareSince??=now
  if(now-visit.stareSince<cfg.stareTime+h.personality.traits.patience) return
  visit.stared=true
  const r=h.memory.relation
  const gesture=r.anger>10?'shake':r.trust>12?'nod':h.personality.traits.sensitivity>.56?'away':'look'
  signal(h,now,'stare',gesture,q,1.48)
}

// Bei einem freiwillig freigemachten Engpass müssen beide Personen
// sichtbar bleiben und der Wartende tatsächlich vorankommen.
function passage(h,a,p,q,peer,world,now) {
  const c=h.routine?.citizen
  if(!c || c.crossing || c.looking) return
  const gate=a.passage
  if(gate && now-gate.at>cfg.giveWayTime) a.passage=null
  if(a.passage) {
    if(gate.id!==peer.personality.index || c.blocked || square(p,q)>2.5**2) return
    const lateral=Math.abs((q.x-gate.x)*gate.dz-(q.z-gate.z)*gate.dx)
    const passed=(p.x-gate.x)*gate.dx+(p.z-gate.z)*gate.dz
    if(lateral>.54 && passed>-.1 && observe(h,q,world,{height:peer.targetHeight,returnLook:true})) {
      a.passage=null
      signal(h,now,'space','thanks',q,peer.targetHeight,'thanks')
    }
  } else if(c.blocked>.1 && square(p,q)<cfg.giveWayRange**2) {
    const dx=Math.sin(p.yaw),dz=Math.cos(p.yaw)
    if((q.x-p.x)*dx+(q.z-p.z)*dz>.43 && observe(h,q,world,{height:peer.targetHeight}))
      a.passage={id:peer.personality.index,x:q.x,z:q.z,at:now,dx,dz}
  }
}

function driver(h,s,a,car,now) {
  if(Math.abs(car.speed)>cfg.driverSpeed || car.driver?.exit || car.rollover || now<a.driverAt) return
  const {x,z}=car.position
  for(const peer of s.people.contacts.nearby(x,z,cfg.driverRange)) {
    if(!peer.hp || peer.active || !h.memory.contact(peer.personality.index)) continue
    const r=h.memory.relationship(peer.personality.index)
    if(!observe(h,peer.pose,s.world,{range:cfg.driverRange,self:car,height:peer.targetHeight})) continue
    signal(h,now,'driver',r.trust>=cfg.driverTrust?'nod':'look',peer.pose,peer.targetHeight)
    a.driverAt=now+cfg.driverGap
    break
  }
}

export function observeEvents(h,s,a,self,now) {
  if(h.active || now<a.eventAt) return
  a.eventAt=now+cfg.interval
  if(self) {
    if(self!==s.bike) driver(h,s,a,self,now)
    return
  }
  if(h.crossing) return
  const p=h.pose
  const visit=s.rest.shop.visits.get(h)
  if(visit?.paid && !visit.farewell && visit.stage==='Kasse verlassen') {
    visit.farewell=true
    const employee=s.employee.health
    if(observe(employee,p,s.world,{height:h.targetHeight,range:3}))
      signal(employee,now,'checkout','bye',p,h.targetHeight)
  }
  if(!(now<a.airAt) && helicopterView(h,s)) {
    a.airAt=now+cfg.vehicleGap
    signal(h,now,'helicopter',h.personality.traits.curiosity>.51?'point':'look',
      s.helicopter.position,1.1,'attention','MH-6M')
  }
  for(const other of s.people.contacts.nearby(p.x,p.z,cfg.fallRange)) {
    if(other===h) continue
    if(other.fall>.31 && other.time<1.7 && !(now<a.fallAt) &&
        observe(h,other.pose,s.world,{range:cfg.fallRange,height:.59})) {
      a.fallAt=now+cfg.attentionGap
      signal(h,now,'fall','lean',other.pose,.59,'danger')
    } else if(!other.active && other.hp && (a.passage || h.routine?.citizen?.blocked>.1))
      passage(h,a,p,other.pose,other,s.world,now)
  }
}
