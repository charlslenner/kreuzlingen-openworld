import { MathUtils } from 'three'
import { DAY } from './npcRoutineConfig.js'
import { chooseDestination, gap, paceFor, range, record } from './npcRoutine.js'
import { clearPath,probeStep } from './npcNavigation.js'
import { angle } from './scooterRoute.js'
import { sees } from './attention.js'
import { worldY } from './terrain.js'
import { memoryGaze,memoryStep,placeRisk } from './npcMemoryReaction.js'

// Die beiden lokalen Linienbusse drehen in den Kreisel ein. Bei den
// langen Streifen genügt der lineare Blick vor dem ersten Schritt nicht.
// Bis zum nächsten fahrplanmässigen Halt die ganze Kurve abtasten.
export function busGap(buses,p,q) {
  const duration=gap(p,q)/DAY.crossSpeed
  for(const bus of buses) {
    if(!bus.route?.stops || gap(bus.position,p)>DAY.approachRange) continue
    const {route}=bus,remaining=bus.next-bus.distance
    for(let t=0;t<=duration+DAY.busSample;t+=DAY.busSample) {
      const f=Math.min(1,t/duration),x=p.x+(q.x-p.x)*f,z=p.z+(q.z-p.z)*f
      const travel=Math.min(remaining,Math.max(0,t-bus.wait)*route.speed)
      const b=route.pose(bus.distance+travel),dx=x-b.x,dz=z-b.z
      if(dx*dx+dz*dz>81) continue
      const c=Math.cos(b.yaw),s=Math.sin(b.yaw)
      if(Math.abs(dx*c-dz*s)<1.26+DAY.busMargin &&
         Math.abs(dx*s+dz*c)<6+DAY.busMargin) return false
    }
  }
  return true
}

const {clamp,damp}=MathUtils
const face=(p,q,dt)=>{
  const turn=angle(Math.atan2(q.x-p.x,q.z-p.z)-p.yaw)
  p.yaw+=clamp(turn,-DAY.watchSpeed*dt,DAY.watchSpeed*dt)
  p.look=damp(p.look,clamp(turn,-.83,.83),9,dt)
}
function stand(r,dt) {
  const p=r.health.pose
  p.gait=Math.max(0,p.gait-6*dt)
  paceFor(r,dt,0)
}

function done(rest,r,success) {
  const {citizen:c,plan}=r
  if(!plan) return
  record(r,plan,rest.time,success)
  rest.stats[success?'completed':'aborted']++
  if(success && plan.kind==='shop') rest.stats.shops++
  if(success && plan.kind==='shop' && !rest.stats.firstShop) rest.stats.firstShop=rest.time
  if(success && !c.companion && r.code.includes('S') && c.route[c.node-c.direction] &&
     !c.route[c.node]?.cross && !c.route[c.node-1]?.cross && r.random()<DAY.turnaround) c.direction*=-1
  r.plan=r.trip=r.interrupted=c.pose.activity=null
  r.activity='Unterwegs'
  r.decide=rest.time+range(r,DAY.after)
  r.deadline=rest.time+range(r,r.code[0]==='H'?DAY.rushBudget:DAY.walkBudget)
  c.stand=c.bus=null
  c.blocked=c.wait=0
}

export function back(r,success) {
  const t=r.trip
  t.stage='back'
  t.success=success
  t.blocked=t.checked=0
  t.index=Math.min(t.index-1,t.points.length-2)
  r.health.pose.activity=null
  r.activity='Rückweg'
}

function arrival(rest,r) {
  const {trip:t,plan:d,health:h}=r
  t.index=t.points.length-1
  t.elapsed=0
  if(d.kind==='shop') {
    t.stage='shop'
    if(!rest.shop.start(h,r.random,t.variant)) back(r,false)
    else {
      t.variant=rest.shop.visits.get(h).variant
      r.activity='Einkaufen'
      if(!rest.stats.firstEntry) rest.stats.firstEntry=rest.time
    }
    return
  }
  t.stage='observe'
  t.duration=range(r,d.kind==='park'?DAY.park:DAY.short)*r.main.stay*(1-.65*placeRisk(h,h.pose))
  if(d.place) t.duration=Math.min(t.duration,DAY.short[0])
  r.activity=d.kind==='stop'?'Fahrplan anschauen':d.kind==='window'?'Schaufenster anschauen':'Umschauen'
}

// Der Knotenindex auf dem Hauptweg bleibt während des gesamten Abstechers
// stehen. Hin- und Rückweg durchlaufen dieselben geprüften Segmente.
function walk(rest,r,dt,ready) {
  const {trip:t,citizen:c,plan}=r,p=c.pose
  const {system:sys,session:s}=rest,pool=s.people
  const dir=t.stage==='out'?1:-1,q=t.points[t.index]
  if(!q) {
    if(dir===1) arrival(rest,r)
    else done(rest,r,t.success)
    return
  }
  const d=gap(p,q)
  if(d<DAY.tolerance) {
    c.crossing=false
    t.index+=dir
    t.blocked=t.checked=t.tryCross=0
    return
  }
  const crossing=t.points[Math.min(t.index,t.index-dir)]?.cross
  const yaw=Math.atan2(q.x-p.x,q.z-p.z),turn=angle(yaw-p.yaw)
  const rate=DAY.turn*r.pace/1.3
  p.yaw+=clamp(turn,-dt*rate,dt*rate)
  if(crossing && !c.crossing) {
    t.checked+=dt
    p.look=.9*Math.sin(t.checked*5)
    if(t.checked<DAY.crossingCheck || t.checked<t.tryCross ||
       !pool.canCross(p,q) || !busGap(s.buses,p,q)) {
      if(t.checked>=DAY.crossingCheck && !(t.checked<t.tryCross)) t.tryCross=t.checked+DAY.retry
      stand(r,dt)
      if(t.checked>DAY.abandonAfter*3 && dir===1) back(r,false)
      return
    }
    t.tryCross=0
    c.crossing=true
  }
  p.look=damp(p.look,0,6,dt)
  if(Math.abs(turn)>1.08 && !c.crossing) { stand(r,dt);return }
  const speed=c.crossing?(c.hurryUntil>pool.time?DAY.hurrySpeed:DAY.crossSpeed):paceFor(r,dt,c.companion?.pace??r.pace,
    t.index===0 || t.index===t.points.length-1?d:Infinity)
  const step=Math.min(d,speed*dt)
  const attempt=(offset)=>{
    const x=p.x+Math.sin(yaw+offset)*step,z=p.z+Math.cos(yaw+offset)*step
    if(!pool.clear(p,x,z,s,true)) return false
    const a=t.points[t.index-dir]
    if(offset && a) {
      const lateral=Math.abs((x-a.x)*(q.z-a.z)-(z-a.z)*(q.x-a.x))
      if(lateral>DAY.detour*gap(a,q)) return false
    }
    let y=p.y
    if(ready) {
      const n=Math.ceil(step/DAY.step)
      let prev=p
      for(let i=1;i<=n;i++) {
        prev=probeStep(s.world,prev,p.x+(x-p.x)*i/n,p.z+(z-p.z)*i/n)
        if(!prev) return false
      }
      y=prev.y
    } else if(q.y!=null) y+=(q.y-y)*step/d
    p.x=x;p.z=z;p.y=y
    return true
  }
  const side=c.id%2?1:-1
  const avoid=ready && !crossing && !c.crossing && d>.46 && memoryStep(c.health,(q.x-p.x)/d,(q.z-p.z)/d)
  if(avoid && attempt(.77*avoid) || attempt(0) || t.blocked>=DAY.avoidAfter && !c.crossing &&
     (attempt(side*.86) || attempt(-side*.86) || attempt(side*1.53) || attempt(-side*1.53))) {
    p.gait=Math.min(1,p.gait+dt*9)
    if(!t.blocked || d<t.closest-DAY.tolerance) {
      t.blocked=0
      t.closest=d
    } else t.blocked+=dt
  } else {
    if(!t.blocked) t.closest=d
    t.blocked+=dt
    stand(r,dt)
  }
  if(t.blocked>DAY.abandonAfter && !c.crossing) {
    if(dir===1) {
      r.reason='Zugang blockiert · '+plan.label
      rest.stats.failed++
      back(r,false)
    } else {
      // Nur einen Zwischenpunkt überspringen, wenn die kurze Verbindung
      // in demselben Gang liegt und das nächste Stück wieder frei ist.
      const b=t.points[t.index-1]
      if(ready && b && !b.cross && !q.cross && gap(p,b)<DAY.nearbyMin &&
         sys.path(p,p,{...b,y:worldY(b)})) t.index--
      t.blocked=0
      t.retries++
    }
  }
}

function observe(rest,r,dt,ready) {
  const {health:h,trip:t,citizen:c,plan:d}=r,p=h.pose
  stand(r,dt)
  if(d.look) face(p,d.look,dt)
  else if(!c.bus) p.look=.62*Math.sin(t.elapsed+r.id)
  if(d.kind==='stop') rest.session.people.watchBus(c,rest.session,dt)
  if(c.companion?.depart) {
    // Der gemeinsame Entscheid über benachbarte Plätze folgt erst, wenn
    // beide Zugänge erreicht sind. Jede Person behält ihren eigenen Rückweg.
    p.activity=null
    return
  }
  t.elapsed+=dt*(1+1.6*(memoryGaze(h)?.spacing??0))
  p.activity=d.kind==='stop'?'watch':r.code[0]==='H'?'impatient':d.kind==='park'?'relax':'inspect'
  p.progress=Math.min(1,t.elapsed/t.duration)
  if(t.elapsed<t.duration) return
  p.activity=null
  if(ready && d.place && rest.seatAt(r,d.place)) {
    r.activity='Sitzpause'
    t.stage='seated'
    return
  }
  back(r,true)
}

function resume(rest,r) {
  const {trip:t,interrupted,health}=r
  r.interrupted=null
  if(!t) return
  if(t.stage==='shop') {
    // Nach der körperlichen Rückkehr kann auch im Laden neu geplant
    // werden. Nie eine gerade Linie von einem Regal zur Strasse nehmen.
    rest.shop.cancel(health)
    if(rest.time-interrupted.time>DAY.maxResume) t.variant='browse'
    arrival(rest,r)
  } else if(t.stage!=='back' && (rest.time-interrupted.time>DAY.maxResume ||
      r.plan.place && !rest.system.objects.get(r.plan.place)?.slots.some(s=>rest.system.available(s)))) back(r,false)
  r.reason='Ziel nach Störung neu geprüft'
}

export function interruptRoutine(rest,r) {
  if(!r || !r.citizen) return
  const {health:h,citizen:c}=r
  c.pose.activity=null
  r.pause=null
  if(!r.plan) return
  if(!h.hp) {
    rest.shop.cancel(h)
    done(rest,r,false)
    return
  }
  if(!r.interrupted) r.interrupted={kind:h.state,time:rest.time}
}

function lookAround(rest,r,dt) {
  const c=r.citizen,p=c.pose
  if(r.pause) {
    const a=r.pause
    stand(r,dt)
    if(a.look) face(p,a.look,dt)
    p.progress=(a.elapsed+=dt*(1+2*(memoryGaze(c.health)?.spacing??0)))/a.duration
    p.activity=a.look?'inspect':r.code.includes('H')?'watch':'relax'
    if(p.progress>=1) {
      r.pause=p.activity=null
      r.needs.pause*=.4
      r.needs.curiosity*=.68
    }
    return true
  }
  if(rest.time<r.observe || c.wait>0 || c.stand || r.plan?.node===c.node) return false
  r.observe=rest.time+range(r,DAY.glance)*(r.code.includes('N')?.6:1)
  if(placeRisk(c.health,p)>.33) return false
  if(c.route[c.node]?.cross || c.route[c.node-1]?.cross ||
     c.route[c.node+c.direction]?.cross || rest.session.people.obstacles.some(q=>q!==p && gap(p,q)<DAY.nearbyMin)) return false
  const {session:s}=rest
  let look
  if(r.code.includes('N')) {
    for(const v of [s.bike,s.car,...s.buses]) {
      const q=v?.position
      if(q && gap(p,q)<DAY.glanceRadius && sees(s.world,p,q,gap(p,q),v.owner??v)) {look=q;break}
    }
  }
  if(!look && r.random()>DAY.sideChance*(1-r.needs.pressure)*(r.needs.pause+.4)) return false
  r.pause={elapsed:0,duration:range(r,DAY.sidePause),look}
  return true
}

export function excursion(rest,c,dt,ready) {
  const r=c.health.routine,p=c.pose
  if(r.interrupted) resume(rest,r)
  if(r.trip) {
    const t=r.trip
    const n=c.health.notice
    if(n && n.age>=0 && n.age<n.pause && !c.crossing && t.stage!=='shop') {
      stand(r,dt)
      return true
    }
    if(t.stage==='shop') {
      const visit=rest.shop.visits.get(c.health)
      if(!rest.shop.advance(c.health,dt)) {
        back(r,visit && !visit.aborted && gap(p,t.points.at(-1))<1)
      }
    } else if(t.stage==='observe') observe(rest,r,dt,ready)
    else if(t.stage==='seated') back(r,t.rested)
    else walk(rest,r,dt,ready)
    return true
  }
  if(!c.route || c.crossing || c.looking || c.departure || c.glance || c.health.notice) return false
  if(r.plan && ((r.plan.node-c.node)*c.direction<0 || rest.time>=r.deadline)) done(rest,r,false)
  if(!ready || gap(p,rest.session.subject.position)>DAY.range) return false
  if(!r.plan && rest.time>=r.decide) {
    r.plan=chooseDestination(rest,r)
    r.decide=rest.time+range(r,DAY.decide)
    if(r.plan) {
      rest.stats.started++
      r.activity='Unterwegs'
    }
  }
  const d=r.plan
  if(!d || d.node!==c.node) return lookAround(rest,r,dt)
  if(!clearPath(rest.session.world,rest.system.chunks,c.route,d)) {
    r.reason='Zugang versperrt · '+d.label
    rest.stats.failed++
    done(rest,r,false)
    return false
  }
  c.stand=c.bus=r.pause=p.activity=null
  c.wait=0
  const start=c.companion?.start??c.route[c.node]
  const points=[start,...d.path]
  r.trip={stage:'out',points,index:gap(p,start)>.12?0:1,blocked:0,retries:0,checked:0,tryCross:0}
  return true
}
