import { MathUtils } from 'three'
import { citizenStyle } from './citizenStyle.js'
import { randomSequence } from './geometry.js'
import { NPC_INTERACTIONS } from './interactionConfig.js'
import { DAY, habits, profiles } from './npcRoutineConfig.js'
import { destinations, routeDistance } from './npcNavigation.js'
import { placeRisk } from './npcMemoryReaction.js'

const {clamp,lerp}=MathUtils
export const range=(r,[a,b])=>lerp(a,b,r.random())
export const gap=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)
const unit=n=>clamp(n,0,1)

export function periodAt(seconds) {
  const hour=DAY.startHour+(seconds%DAY.seconds)*DAY.hours/DAY.seconds
  return DAY.periods.findLast(p=>p.hour<=hour)
}

export function createRoutine(health,now,seed,citizen) {
  const id=health.personality.index,code=habits[id]
  const random=randomSequence(Math.imul(id+1,2654435761)^Math.imul(seed,2246822519))
  const main=profiles[code[0]],other=profiles[code[1]]
  const pace=lerp(main.pace,other.pace,.19)+random()*.12-.06
  const role=['Dame','Mitarbeiter','Motorradfahrer'][id-30]??(id<20?'Passant':'Lenker')
  const r={id,health,citizen,role,code,main,other,random,pace,
    origin:{...health.home},homeNode:citizen?.node,history:[],completed:0,
    next:now+random()*NPC_INTERACTIONS.scan,
    plan:null,trip:null,interrupted:null,reason:'Ausgangsbereich',speed:0,activity:'Unterwegs',
    needs:{rest:random()*.47,thirst:.24+random()*.61,shop:code[0]==='E'?.96:random()*.62,
      move:random()*.5,curiosity:random(),pressure:0,pause:random()*.6},
    get location(){return citizen?.car?.position??health.pose},
    get vehicle(){return citizen?.car??citizen?.walkBack?.car},
    get name(){return main.name+' · '+other.name}
  }
  r.decide=now+range(r,DAY.first)
  r.observe=now+range(r,DAY.glance)
  r.deadline=now+range(r,code[0]==='H'?DAY.rushBudget:DAY.walkBudget)
  return r
}

export function updateNeeds(r,dt,now) {
  const {health:h,citizen:c,needs:n,code}=r,p=h.pose,a=p.interaction,cfg=DAY.needs
  const driving=!!c?.car
  const resting=driving || h.inSeat || a?.progress===1
  const walking=!resting && p.gait>.15
  const rush=code[0]==='H'?.7:code[0]==='P'?.43:.1
  n.rest=unit(n.rest+dt*(resting?-cfg.recover*(driving?.12:1):walking?cfg.fatigue*r.pace:0))
  n.thirst=unit(n.thirst+dt*cfg.thirst*(walking?1.4:1))
  n.shop=unit(n.shop+dt*cfg.shopping*(code.includes('E')?1.55:1))
  n.move=unit(n.move+dt*cfg.movement*(walking?-1:1))
  n.curiosity=unit(n.curiosity+dt*cfg.curiosity*(code.includes('N')?1.6:1))
  n.pause=unit(n.pause+dt*cfg.pause*(walking?1:-2))
  n.pressure=unit(rush+Math.max(0,1-(r.deadline-now)*cfg.hurry))
  if(!r.plan && now>=r.deadline) r.deadline=now+range(r,code[0]==='H'?DAY.rushBudget:DAY.walkBudget)
}

export function record(r,goal,time,success) {
  if(r.history.length===DAY.history) r.history.shift()
  const {kind,id}=goal
  r.history.push({kind,id,time,success,until:time+range(r,kind==='shop'?DAY.shopRepeat:DAY.repeat)})
  if(!success) return
  r.completed++
  const n=r.needs
  if(kind==='shop') n.shop=0
  if(['window','park','view','stop'].includes(kind)) n.curiosity*=.16
  n.pause*=.24
  if(r.code.includes('K') && !r.favourite && (goal.place || kind==='shop')) r.favourite=id
}

function interest(kind,n) {
  switch(kind) {
    case 'shop': return n.thirst*1.7+n.shop*2.4
    case 'bench': case 'cafe': return n.rest*2.1+n.pause-n.move
    case 'stop': return n.pressure+n.rest
    case 'park': return n.move+n.curiosity+n.pause
    default: return n.curiosity*1.7
  }
}

// Nur eine Vorauswahl auf dem eigenen Weg. Genaue Kollisionsprüfung
// und Platzwahl am Abzweig bzw. Mobiliar, nie Reservierungen auf Vorrat.
export function chooseDestination(rest,r) {
  const {time,system,period}=rest
  const {citizen:c,needs:n,code}=r
  if(!c?.route || c.crossing || c.evasion || c.health.notice || c.health.active) return
  let best=DAY.minimumScore,choice
  const budget=r.deadline-time,style=citizenStyle(c.id)
  for(const dest of destinations(c.route)) {
    const {kind,place,node,id}=dest
    if(r.history.some(t=>time<t.until && (id===t.id || kind==='shop' && t.kind==='shop'))) continue
    const d=routeDistance(c,dest)
    if(!Number.isFinite(d) || d>DAY.range || (d+dest.distance)/r.pace+
       (kind==='shop'?DAY.shopping:place?DAY.seat[0]:DAY.short[0])>budget) continue
    if(period===DAY.periods.at(-1) && Math.abs(node-r.homeNode)>Math.abs(c.node-r.homeNode)+2) continue
    if(place && (style===2 || style===7)) continue
    let crowd=0
    if(place) {
      const object=system.objects.get(place)
      if(!object?.slots.some(slot=>system.available(slot))) continue
      crowd=system.busyNear(object.slots[0],NPC_INTERACTIONS.separation)
    }
    for(const other of rest.states.values()) {
      if(other===r || !other.plan) continue
      if(other.plan.id===id || kind==='shop' && other.plan.kind===kind) crowd++
    }
    if(kind==='shop' && crowd>=DAY.maxCustomers) continue
    const likes=r.main.likes.includes(kind),habit=r.favourite===id
    // Auch einen Vorfall auf dem Hinweg berücksichtigen. Für den
    // notwendigen Rückweg oder eine Querung gilt diese Abwägung nie.
    let risk=0
    if(r.health.memory) for(const q of dest.path)
      risk=Math.max(risk,placeRisk(r.health,q))
    const score=(likes?2.25:0)+(r.other.likes.includes(kind)?1:0)+interest(kind,n)+
      (period.prefer.includes(kind)?1:0)+(habit?DAY.routineBonus:0)+
      (kind==='shop' && code[0]==='E'?2.5:0)+r.random()*DAY.noise-
      crowd*(.6+r.health.personality.fear*.008)-d/DAY.range-
      dest.distance*(code[0]==='G'?.06:.018)-n.pressure*(kind==='stop'?.15:1.5)-risk*8
    if(score>best) {
      best=score
      choice=dest
    }
  }
  if(choice) {
    r.reason=period.name+' · '+(choice.id===r.favourite?'Lieblingsort':
      r.main.likes.includes(choice.kind)?r.main.name:r.other.likes.includes(choice.kind)?r.other.name:
      choice.kind==='shop'?'Durst oder Einkauf':choice.place?'Pause':'Neugier')
  }
  return choice
}

export function paceFor(r,dt,goal,remaining=Infinity) {
  const cfg=DAY
  const target=Math.min(goal,Math.sqrt(2*cfg.brake*remaining))
  const scale=r.pace/1.3
  r.speed+=clamp(target-r.speed,-dt*cfg.brake*scale,dt*cfg.accel*scale)
  return r.speed
}
