import { MathUtils } from 'three'
import { angle } from './scooterRoute.js'

const {clamp,damp,smoothstep}=MathUtils
const unit=x=>clamp(x,0,1)
const occupied=new Set(['take','drink','discard','pay','serve','arrange'])

// Abstand und Anspannung sind getrennt. Ein aufgebrachter Lenker kann
// aufmerksam hinschauen, ohne selbst weit zurückzuweichen.
function concern(relation) {
  return unit(Math.max(relation.fear,relation.danger,.7*relation.distrust,.6*relation.anger)/62)
}

function knownPlayer(memory) {
  const s=memory.sight
  return s?.visible && s.recognized && s.last
}

// Nur für frei wählbare Orte. Bei der Kasse, auf der Fahrbahn und auf dem
// Rückweg gibt es keine zusätzlichen Hindernisse. Alle Höhen ab Gelände.
export function placeRisk(health,q) {
  const m=health.memory
  if(!m) return 0
  const p=knownPlayer(m)
  let risk=m.riskAt(q)
  if(p && Math.abs((p.y??0)-(q.y??0))<1.6) {
    const near=1-smoothstep(Math.hypot(q.x-p.x,q.z-p.z),1.3,4.2)
    risk=Math.max(risk,concern(m.relation)*near)
  }
  return unit(risk*(1.2-.42*health.personality.traits.risk))
}

// Ein Blick ist keine Verfolgung. Nur die Koordinaten der Wahrnehmung
// kopieren. Ein abgelaufener Blick erneuert weder Ereignis noch Beziehung.
export function reactToMemory(health,target,kind,now,vehicleId=null) {
  const {memory:m,personality:{type,traits,index}}=health
  if(!m || !health.hp || health.active || !target) return
  const vehicle=kind==='vehicle',v=vehicle?m.vehicle(vehicleId):null
  if(vehicle && !v) return
  const own=v?.owner===index,rel=m.relation
  const risk=vehicle?unit(v.risk/62):concern(rel)
  const tension=vehicle?risk:Math.max(risk,unit(rel.anger/46))
  const ease=vehicle?0:unit((rel.trust+rel.familiarity*.35)/45)*(1-tension)
  const previous=m.reaction
  if(previous && now<previous.until && tension<previous.tension+.08) return
  const wary=type==='cautious' || type==='fearful'
  const duration=.96+.63*traits.curiosity-.36*ease+
    tension*(type==='aggressive'?2.86:type==='confident'?1.55:2.31)+(own?.55:0)
  const reason=vehicle?(own?'Eigenem Fahrzeug nachschauen':risk>.2?'Fahrzeug im Blick behalten':'Bekanntes Fahrzeug'):
    tension>.2?(wary?'Abstand halten':'Aufmerksam beobachten'):
    ease>.18?'Vertrauter Besuch':'Kurzer Blick'
  m.reaction={kind,vehicleId,reason,x:target.x,z:target.z,start:now,until:now+duration,
    risk,tension,ease,focus:previous?.focus??0,look:previous?.look??0,
    brace:previous?.brace??0,relax:0,spacing:0,
    caution:risk*(1-.61*traits.risk)}
}

// Eine akute Gefahr, das Überqueren, das Bedienen und das Greifen
// beanspruchen Blick und Hände. Die Befristung läuft dabei normal weiter.
export function memoryGaze(h) {
  const r=h?.memory?.reaction
  if(!r || !h.hp || h.active || h.crossing || h.notice?.alarm>.02 ||
    h.pose.blend || occupied.has(h.pose.activity)) return
  const c=h.routine?.citizen
  if(c?.looking || h.routine?.trip?.checked || c?.glance || c?.evasion || c?.departure || c?.exit || c?.bus) return
  return r
}

export function updateMemoryReaction(h,dt,now) {
  const m=h.memory,r=m?.reaction
  if(!r || !(dt>0)) return
  if(!h.hp || h.active || now>=r.until) {
    m.reaction=null
    return
  }
  if(r.kind==='player') {
    const q=knownPlayer(m)
    if(q) {r.x=q.x;r.z=q.z}
  }
  const car=h.routine?.citizen?.car,p=car?.position??h.pose
  const yaw=car?car.yaw+Math.PI:p.yaw
  const dx=r.x-p.x,dz=r.z-p.z
  const t=now-r.start,remaining=r.until-now
  const turn=angle(Math.atan2(dx,dz)-yaw)
  const active=memoryGaze(h)
  // Kurzer Kontrollblick, dann lösen. Ist der Betrachter inzwischen
  // vorbeigegangen, nicht von Anschlag zu Anschlag durchdrehen.
  const glance=1-.73*r.tension*smoothstep(t,.84,1.16)*(1-smoothstep(t,1.21,1.54))
  const weight=active?smoothstep(t,0,.27)*smoothstep(remaining,0,.54)*
    (1-smoothstep(Math.abs(turn),1.57,2.5)):0
  const limit=car?.37:1.14
  r.focus=weight*glance
  r.look=damp(r.look,clamp(turn,-limit,limit)*r.focus,13,dt)
  r.brace=weight*r.tension
  r.relax=weight*r.ease*smoothstep(t,.18,.61)
  r.spacing=active?r.caution*smoothstep(t,0,.36)*smoothstep(remaining,0,.65):0
}

// Korrigieren, solange noch Platz vor der Person ist. Den Vorschlag
// prüfen die normalen Bewegungsfunktionen auf Kollision und Begehbarkeit.
export function memoryStep(h,u,v) {
  const r=memoryGaze(h)
  if(!r?.spacing || h.pose.interaction) return 0
  const x=h.pose.x-r.x,z=h.pose.z-r.z
  const ahead=-x*u-z*v,lateral=x*v-z*u
  if(ahead<.18 || ahead>3.6 || Math.abs(lateral)>1.04) return 0
  return (Math.sign(lateral)||1)*r.spacing*(1-smoothstep(Math.abs(lateral),.27,1.04))*
    (1-smoothstep(ahead,1.65,3.6))
}

// Für die individuellen Skelette. Gelöste Haltung und Zurücklehnen wirken
// gegensinnig. Das Ziel bewegt nur einen kleinen Teil des Oberkörpers.
export function memoryPose(r,body,head) {
  if(!r) return
  body.rotation.y+=.2*r.look
  body.rotation.x+=.04*r.relax-.075*r.brace
  head.rotation.y=clamp(head.rotation.y*(1-r.focus)+.8*r.look,-1.08,1.08)
  head.rotation.x=head.rotation.x*(1-r.focus)+.082*r.brace+.036*r.relax
}
