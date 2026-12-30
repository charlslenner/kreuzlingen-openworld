import { WORLD } from './config.js'
import { SOCIAL as cfg } from './npcSocialConfig.js'
import { worldY } from './terrain.js'
import { widths } from './markings.js'
import { observe } from './npcPerception.js'
import { gap } from './npcRoutine.js'

export const idOf=h=>h.personality?.index??'player'
export const position=h=>h.routine?.citizen?.car?.position??h.pose??h.position
export const seated=h=>h.inSeat || position(h).interaction?.phase==='SEATED' || h.interaction?.phase==='SEATED'
const working=new Set(['take','pay','serve','arrange','drink','discard','inspect','watch','arms'])
export const busy=h=>working.has(h.pose?.activity) || h.pose?.reach || h.routine?.needs.pressure>cfg.occupiedPressure
export const traffic=h=>h.crossing || h.routine?.citizen?.looking || h.routine?.trip?.checked
export const hostile=r=>Math.max(r.distrust,r.fear,r.anger,r.dislike??0,r.danger??0)>=cfg.negative
export const guarded=r=>Math.max(r.distrust,r.fear,r.anger)>=cfg.wary
export const closeFriend=r=>r.trust>=cfg.trusted || r.familiarity>=34
export const known=r=>r.fame>=cfg.warm || r.greetings>0
export const eyeHeight=h=>h.inSeat?1.22:seated(h)?(h.targetHeight??1.08)+.16:h.personality?1.54:1.64
export function gazeAt(h) {
  const p=position(h)
  return {x:p.x,y:worldY(p)+eyeHeight(h),z:p.z}
}

export function canGreet(s) {
  const p=s.player,a=p.interaction
  return !s.driving && !s.transition && !s.house?.riding && p.hp && p.grounded && !p.down && !p.hurt &&
    !p.punch && !p.guard && !p.approach && !p.crash && !p.ride && !p.righting && !p.swimming && !p.parachute &&
    !p.jumped && p.speed<=cfg.busySpeed && (!a || a.phase==='SEATED' && !a.stopping)
}

// Bei Spaziergängen behält der Weg die Kontrolle über die Querung und
// über alle Phasen einer Sitzbewegung. In dieser Zeit ruhen die Gesten.
export function unavailable(s,h,walk=false) {
  if(h===s.player) return canGreet(s)?null:'Spieler beschäftigt'
  const {citizen:c,interrupted}=h.routine,p=h.pose
  if(!h.hp || h.active || h.fall || h.impulse || h.disabled || interrupted) return 'Gefahr oder Verletzung'
  if(c?.car || c?.exit || c?.departure || p.blend || h===s.scooterNPC.health && s.scooterNPC.target!==h) return 'Fahrzeugwechsel'
  if(h.notice && h.notice.age<h.notice.duration || c?.evasion || h.socialEvent?.priority==='danger' &&
      h.socialEvent.expires>s.memories.time) return 'Warnung oder Ausweichen'
  if(!walk && (traffic(h) || c?.glance || c?.bus)) return 'Verkehr beachten'
  if(!walk && (p.activity==='drink' || p.interaction && (!seated(h) || p.interaction.stopping))) return 'Platz oder Gegenstand'
  if(h.memory.sight?.visit?.held && h.memory.sight.visible) return 'Bedrängt'
  return null
}

export function facing(h,other) {
  const p=position(h),q=position(other),d=gap(p,q)||1
  const yaw=h.pose?p.yaw:h.yaw+Math.PI
  return (Math.sin(yaw)*(q.x-p.x)+Math.cos(yaw)*(q.z-p.z))/d
}

// Für den ersten Kontakt müssen beide Gesichter erkennbar sein. Nach
// dem Anhalten darf der Blick kurz abschweifen, die Sichtlinie bleibt nötig.
export function visible(s,h,other,range=cfg.passRange) {
  const p=position(h),q=position(other),d=gap(p,q)
  if(d<.1 || d>range || Math.abs(worldY(p)-worldY(q))>cfg.height) return false
  // Derselbe Strahl wie bei der Wahrnehmung, auch für das aktuell selbst
  // gefahrene Auto, dessen Hülle im Kollisionsraster zeitweise fehlt.
  const viewer=h===s.player?other:h,peer=viewer===h?other:h
  return !!observe(viewer,position(peer),s.world,{range,height:eyeHeight(peer),peripheral:true})
}

export function recognize(s,h,other) {
  const seen=observe(h,position(other),s.world,{range:cfg.range*1.65,height:eyeHeight(other)})
  return seen && seen.confidence>=cfg.recognition
}

export function chooseTarget(s,last,available) {
  const a=s.player,p=a.position,yaw=s.follow.yaw??a.yaw
  let best=null,value=-Infinity
  for(const h of s.people.contacts.nearby(p.x,p.z,cfg.playerRange)) {
    const q=h.pose,d=gap(p,q)
    if(d>cfg.playerRange || d<cfg.nearest || !available(h) || unavailable(s,h)) continue
    const front=facing(a,h),camera=(-(q.x-p.x)*Math.sin(yaw)-(q.z-p.z)*Math.cos(yaw))/d
    if(front<(seated(a)?-.28:.12) || camera<-.22 && front<.72 || facing(h,a)<-.52) continue
    if(!visible(s,h,a)) continue
    const gaze=h.memory.sight
    const score=.86*front+.58*camera-.16*d+.15*Number(!!gaze?.recognized)+
      .14*facing(h,a)+(last===h?cfg.keepTarget:0)-.055*(q.gait??0)
    if(score>value) { value=score;best=h }
  }
  return best
}

// Der freie Arm darf weder in eine Scheibe noch in den Nachbarn greifen.
// Sichtstrahlen hier ohne Glasfreigabe. Die Zigarette bleibt links.
export function freeHand(s,h) {
  const p=position(h),yaw=h.pose?p.yaw:h.yaw+Math.PI
  if(busy(h) || h.routine?.citizen?.car || h.pose?.helmet) return 'none'
  const left=idOf(h)!==30,right=!p.prop
  const eye={x:p.x,y:worldY(p)+eyeHeight(h)-.15,z:p.z}
  const sin=Math.sin(yaw),cos=Math.cos(yaw)
  function free(side) {
    const x=sin*.8+cos*.6*side,z=cos*.8-sin*.6*side
    if(s.world.sight(eye,{x,y:0,z},cfg.reach)<cfg.reach-.03) return false
    const tx=p.x+.49*x,tz=p.z+.49*z
    for(const b of s.people.contacts.nearby(tx,tz,cfg.neighbour))
      if(b!==h && (b.pose.x-tx)**2+(b.pose.z-tz)**2<cfg.neighbour**2) return false
    return h===s.player || (s.player.position.x-tx)**2+(s.player.position.z-tz)**2>.15
  }
  // Blick nach +Z, anatomisch rechte Seite zeigt nach -X.
  const l=left && free(1),r=right && free(-1)
  return l?r?'both':'left':r?'right':'none'
}

export function willing(h,r) {
  const t=h.personality.traits,n=h.routine.needs
  if(hostile(r)) return 0
  return (known(r)?cfg.chance.known:cfg.chance.stranger)+.39*t.sociability+.13*t.curiosity+
    .1*t.helpfulness+.06*t.attention+.06*t.patience-.22*n.pressure-.12*Number(!!busy(h))+
    Math.min(.24,(r.sympathy+r.trust)/185)-(guarded(r)?.38:0)-
    (!known(r) && h.personality.type==='fearful'?.26:0)
}

export function response(h,r,random) {
  if(hostile(r)) return r.anger>cfg.negative?'refuse':'away'
  if(guarded(r)) return random()<cfg.chance.reject?'away':'nod'
  if(busy(h)) return 'nod'
  if(closeFriend(r)) return 'wave'
  if(known(r)) return random()<cfg.chance.raise?'raise':'nod'
  if(h.inSeat) return 'nod'
  const t=h.personality.traits
  return random()<cfg.chance.answer+.31*t.sociability-.09*t.sensitivity?'nod':'look'
}

export function greeting(h,r,d) {
  if(busy(h) || d<cfg.nodRange || guarded(r)) return 'nod'
  if(closeFriend(r) || d>cfg.waveRange) return 'wave'
  return h.personality && !known(r)?'nod':'raise'
}

function pavement(index,p) {
  if(!index) return true
  for(const {kind,p:[[ax,az],[bx,bz]]} of index.cell(Math.floor(p.x/WORLD.chunk),Math.floor(p.z/WORLD.chunk)).roads) {
    if(!(widths[kind]>=3)) continue
    const dx=bx-ax,dz=bz-az,u=p.x-ax,v=p.z-az
    const t=Math.max(0,Math.min(1,(u*dx+v*dz)/(dx*dx+dz*dz||1)))
    if(Math.hypot(u-t*dx,v-t*dz)<widths[kind]*.45) return false
  }
  return true
}

export function spareTime(s,h) {
  const r=h.routine,c=r.citizen,a=h.pose.interaction,shop=s.rest.shop
  if(busy(h) || shop.visits.has(h) || r.interrupted) return 0
  if(h.inSeat) return cfg.long[1]
  if(seated(h)) return a.duration-a.time
  if(h===s.employee.health) return shop.duty.requested || shop.queue.length?0:shop.duty.remaining
  if(h===s.scooterNPC.health) return h.pose.gait>.1?0:cfg.brief[0]
  if(c?.walkBack) return !c.walkBack.returning && gap(h.pose,c.walkBack.goal)<.03?c.walkBack.pause:0
  if(!c?.route || r.trip || c.blocked>.6) return 0
  return r.deadline-s.rest.time-(r.plan?8:0)
}

// Das Paar nähert sich auf seinen bereits geprüften Wegen. Sobald die
// vorhandenen Standorte passen, werden genau diese Punkte gehalten.
export function spaceFor(s,group) {
  const chunks=s.interactions.chunks
  for(const h of group) {
    const p=h.pose,c=h.routine.citizen
    if(spareTime(s,h)<cfg.brief[0] || Math.abs(p.x)<cfg.doorWidth && Math.abs(p.z)<cfg.doorDepth ||
       chunks && !chunks.ready(p.x,p.z,1)) return false
    if(!seated(h)) {
      if(c?.route?.[c.node]?.cross || c?.route?.[c.node+c.direction]?.cross ||
         !pavement(chunks?.index,p) || !s.world.clearBox(p.x,p.z,p.yaw,.29,.29,1.76,null,p.y)) return false
      if(s.rest.shop.queue.slots.some(q=>gap(p,q)<cfg.queueGap)) return false
      for(const b of s.buses) if(gap(p,b.position)<cfg.busGap) return false
    }
    if(gap(s.player.position,p)<cfg.space) return false
    for(const b of s.people.contacts.nearby(p.x,p.z,cfg.otherGap))
      if(!group.includes(b) && gap(p,b.pose)<cfg.otherGap) return false
    for(const b of group) if(b!==h) {
      const d=gap(p,b.pose)
      const min=seated(h)&&seated(b)?cfg.seatedGap:cfg.minimum+(h.personality.type==='fearful'?.19:0)
      if(d<min || d>cfg.thirdRange || Math.abs(worldY(p)-worldY(b.pose))>cfg.stepHeight) return false
    }
  }
  if(group.length===3) {
    const [a,b,c]=group.map(h=>h.pose)
    if(Math.abs((b.x-a.x)*(c.z-a.z)-(c.x-a.x)*(b.z-a.z))<.76) return false
  }
  return true
}
