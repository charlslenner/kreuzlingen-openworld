import { WORLD } from './config.js'
import { worldY } from './terrain.js'
import { observe } from './npcPerception.js'
import { reactToMemory } from './npcMemoryReaction.js'
import { driverId,vehicleId } from './vehicleIdentity.js'
import { interesting, trafficSignal, watchVehicle, signal } from './npcSocialEvents.js'
import { SOCIAL_EVENTS as cfg } from './npcMemoryConfig.js'

const radius=18,interval=.1
const distance2=(p,q)=>(p.x-q.x)**2+(p.z-q.z)**2
const place=p=>({x:p.x,y:p.y??0,z:p.z})
const aware=h=>h?.memory && h.hp && h.fall<.55 && (h.tripState!=='AT_HOME' || h.active)
const eyes=(h,self)=>self?.position??h.pose
const ownerOf=(s,v)=>v===s.bike?s.scooterNPC?.health:v.driver?.health

// Kleineres Blickziel als die Karosserie. Ein kurzer Blick auf das Heck,
// ein Helm oder eine schnelle Vorbeifahrt genügen nicht für ein Gesicht.
function face(session,h,self,v,speed) {
  const driver=driverId(session,v)
  if(driver===null || v.rollover || Math.abs(speed)>6.2) return null
  const spec=v.spec
  if(!spec || spec.riderHeight && !spec.electric) return null
  const p=eyes(h,self),q=v.position,s=Math.sin(v.yaw),c=Math.cos(v.yaw)
  const x=p.x-q.x,z=p.z-q.z
  if(x*x+z*z>7**2 || (x*s+z*c)*(spec.electric?-1:1)>.42) return null
  const vx=(v.velocity?.x??0)-(self?.velocity?.x??p.vx??0)
  const vz=(v.velocity?.z??0)-(self?.velocity?.z??p.vz??0)
  if(vx*vx+vz*vz>6.2**2) return null
  const u=spec.seatX??0,w=spec.seatZ??0
  const seat={x:q.x+c*u+s*w,y:q.y,z:q.z-s*u+c*w}
  const sight=observe(h,seat,session.world,{owner:v.owner??v,self,range:10,speed,
    height:spec.electric?1.7:spec.seatY+.68})
  return sight?.confidence>=.55?driver:null
}

// Schnitt der geplanten Querung mit der Spur des Spielers. Ein stehendes
// Auto neben dem Streifen oder auf der Gegenspur zählt nicht als Vortritt.
function stopLine(c,v,started) {
  const p=c.pose,t=c.health.routine?.trip
  const q=t?.checked?t.points[t.index]:c.looking || started?c.route?.[c.node+c.direction]:null
  if(!q) return
  const x=p.x-v.position.x,z=p.z-v.position.z,s=Math.sin(v.yaw),a=Math.cos(v.yaw)
  const u=x*a-z*s,dx=q.x-p.x,dz=q.z-p.z,du=dx*a-dz*s
  const k=-u/du
  if(!(k>=0 && k<=1) || Math.abs(du)<1) return
  const gap=((x+dx*k)*s+(z+dz*k)*a)*(v.spec.riderHeight?1:-1)-v.spec.halfLength
  if(gap>1.35 && gap<15) return {gap,side:Math.sign(u)}
}

// Die einzige Verbindung zum Schadenssystem ist eine Mitteilung aus dem
// echten Kontakt. Alle übrigen Proben lesen den aktuellen Simulationsstand.
export class VehicleRecognition {
  constructor(session) {
    this.session=session
    session.vehicleRecognition=session.world.vehicleMemory=this
    session.people.contacts.observer=this
    this.people=new Map(session.people.people.map(c=>[c.health,c]))
    this.fleet=new Map()
    for(const v of session.vehicles) if(v) this.register(v)
    this.reset()
  }

  register(v) {
    const entry={id:vehicleId(this.session,v),owner:ownerOf(this.session,v)?.personality.index??null,
      tracks:new Map(),offset:this.fleet.size%7*interval/7}
    this.fleet.set(v,entry)
    return entry
  }

  reset() {
    this.serial=this.now=0
    this.change=null
    this.pending=[]
    for(const entry of this.fleet.values()) {
      entry.tracks.clear()
      entry.horn=false
      entry.check=entry.offset
      entry.taken=null
    }
  }

  next() { return 'Verkehr-'+(++this.serial) }

  local(v) {
    const {subject,chunks}=this.session,q=v.position
    return distance2(subject.position,q)<=(WORLD.medium+radius)**2 &&
      (!chunks?.ready || chunks.ready(q.x,q.z,radius))
  }

  // Das bestehende Personenraster enthält nur Fussgänger. Der Blickpunkt
  // der höchstens zwölf Lenker und des Motorradfahrers folgt ihrem Sitz.
  each(v,visit) {
    const {people,fleet,scooterNPC,bike}=this.session,p=v.position
    for(const h of people.contacts.nearby(p.x,p.z,radius))
      if(aware(h) && distance2(p,h.pose)<=radius**2) visit(h,null)
    for(const car of fleet)
      if(car!==v && aware(car.driver?.health) && distance2(p,car.position)<=radius**2)
        visit(car.driver.health,car)
    if(bike && bike!==v && bike.state==='NPC_DRIVING' && aware(scooterNPC?.health) &&
       distance2(p,bike.position)<=radius**2) visit(scooterNPC.health,bike)
  }

  track(entry,h) {
    let t=entry.tracks.get(h)
    if(!t) {
      t={seen:-Infinity,face:-Infinity,incident:-Infinity,noise:-Infinity}
      entry.tracks.set(h,t)
    }
    if(this.now-t.active>.24) t.stop=null
    t.active=this.now
    return t
  }

  sight(h,self,v,speed) {
    return observe(h,v.position,this.session.world,{owner:v.owner??v,self,range:radius,
      speed,height:v.spec?.riderHeight?.88:v.spec?Math.min(1.1,v.spec.height-.12):1.52})
  }

  // Die Zuordnung wird mit dem Vorfall eingefroren. Auch ein früherer
  // Blick in die Kabine berechtigt bei einem Fahrerwechsel zu keiner Aussage.
  identify(h,self,v,t,speed,view) {
    if(!view || view.confidence<.33) return {vehicle:null,driver:null,confidence:.28}
    const {id,owner}=this.fleet.get(v)
    const known=this.now-t.face<.18 && t.face-t.since>=.28 &&
      face(this.session,h,self,v,speed)===t.driver
    return {vehicle:id,driver:known?t.driver:null,owner:owner===h.personality.index?owner:null,
      confidence:view.confidence}
  }

  // Mehrere Meldungen derselben Annäherung bedienen dieselbe Kennung.
  // Ein Aufprall ersetzt die Beinahe-Kollision. Der Zustand unmittelbar
  // vor dem Treffer bleibt auch bei anschliessender Bewusstlosigkeit gültig.
  incident(h,self,v,speed,hit,caused=true) {
    const entry=this.fleet.get(v)
    if(!entry || !aware(h) || !this.local(v)) return
    const t=this.track(entry,h),same=this.now-t.incident<1.55
    if(same && (t.hit || !hit)) {
      t.incident=this.now
      return
    }
    const view=this.sight(h,self,v,speed)
    if(!hit && !view) return
    t.incident=this.now
    t.hit=hit
    t.stop=null
    if(!same) {
      t.id=this.next()
      t.identified=false
    }
    const event={id:t.id,kind:hit?'collision':'near',direct:true,...place(eyes(h,self)),
      ...this.identify(h,self,v,t,speed,view),victim:h.personality.index,
      intensity:Math.min(1,(hit?.22:.41)+speed/17)}
    if(!caused) event.driver=null
    // Eine unmittelbar vorher erkannte Karosserie bleibt dieselbe, auch
    // wenn die Person im letzten Moment den Kopf vom Aufprall abwendet.
    if(!event.vehicle && t.identified) event.vehicle=entry.id
    if(event.vehicle) {
      t.identified=true
      t.responded=true
      if(view) t.first=t.seen=this.now
    }
    if(hit) event.confidence=Math.max(.65,event.confidence)
    return event
  }

  pass(h,v,speed,self=null) {
    const event=this.incident(h,self,v,speed,false)
    if(event) this.pending.push({h,event,v})
  }

  contact(h,v,speed) {
    if(speed<.14) return
    const event=this.incident(h,null,v,speed,true)
    if(!event) return
    const hp=h.hp
    return ()=>{
      event.knockout=!h.hp
      event.intensity=Math.min(1,event.intensity+(hp-h.hp)/100)
      this.pending.push({h,event,v})
      if(speed>=2.6) this.witness(v,h.pose,speed,h)
    }
  }

  pair(a,b,speed,fromA,fromB) {
    for(const [self,v,toward] of [[a,b,fromB],[b,a,fromA]]) {
      const h=self.driver?.health??(self===this.session.bike && self.state==='NPC_DRIVING'?
        this.session.scooterNPC?.health:null)
      if(!h) continue
      // Bewegung vor der Impulsverteilung. Wird ein stehender Wagen
      // weggeschoben, ist dessen Lenker kein erkennbarer Verursacher.
      const event=this.incident(h,self,v,speed,true,toward>.15)
      if(event) this.pending.push({h,event,v})
    }
  }

  witness(v,q,speed,victim) {
    const entry=this.fleet.get(v),id=this.next()
    this.each(v,(h,self)=>{
      if(h===victim || distance2(q,eyes(h,self))>13**2) return
      const view=this.sight(h,self,v,speed)
      if(!view || !observe(h,q,this.session.world,{self,range:13})) return
      const t=this.track(entry,h)
      this.pending.push({h,v,event:{id,kind:'collision',direct:false,...place(q),
        ...this.identify(h,self,v,t,speed,view),intensity:Math.min(1,speed/12)}})
    })
  }

  horn(v,entry) {
    const id=this.next()
    this.each(v,(h,self)=>{
      const p=eyes(h,self),q=v.position,d=distance2(p,q)
      if(d>(self?17:12)**2 || Math.abs(worldY(p)-worldY(q))>2.4) return
      const view=this.sight(h,self,v,v.speed),t=this.track(entry,h)
      if(view?.confidence>=.33 && !h.memory.vehicle(entry.id)) {
        t.first=t.seen=this.now
        t.responded=true
      }
      const event=h.memory.record({id,kind:'horn',time:this.now,...place(view?q:p),intensity:d<=5**2?1:.18,
        ...this.identify(h,self,v,t,v.speed,view)})
      trafficSignal(h,v,event)
    })
  }

  crossing(c,v,t,speed,view) {
    const now=this.now,h=c.health,q=v.position
    if(h.active || now-t.incident<4 || driverId(this.session,v)!=='player') {
      t.stop=null
      return
    }
    // Bei der Freigabe wechselt looking im selben Schritt zu crossing.
    // Die letzte beobachtete Annäherung gilt noch am Anfang des Streifens.
    const started=c.crossing && t.stop && now-t.stop.time<4.5 && !t.stop.point
    const line=(!c.crossing || started) && view && stopLine(c,v,started)
    if(line && speed>=1.6 && v.speed>0 && line.gap>2.5)
      t.stop={time:now,side:line.side}
    const stop=t.stop
    if(!stop) return
    if(now-stop.time>14 || stop.point && (speed>.46 || distance2(stop.point,q)>.28**2)) {
      t.stop=null
      return
    }
    if(!stop.point && line && speed<.22 && now-stop.time<4.5 && line.gap<8) {
      stop.point=place(q)
      stop.at=now
    }
    if(!stop.point) return
    if(view && (!c.crossing || !stop.proof)) stop.proof=this.identify(h,null,v,t,speed,view)
    if(!c.crossing || !stop.proof?.vehicle || now-stop.at<.45) return
    const u=(h.pose.x-q.x)*Math.cos(v.yaw)-(h.pose.z-q.z)*Math.sin(v.yaw)
    if(stop.side*u>=-v.spec.halfWidth-.2) return
    const event=h.memory.record({id:this.next(),kind:'yield',time:now,...place(h.pose),...stop.proof,
      lastSeen:t.seen,intensity:.87})
    trafficSignal(h,v,event)
    t.stop=null
  }

  sample(h,self,v,entry,speed) {
    if(speed<.2 && !v.driver && v!==this.session.vehicle && !entry.taken &&
       !h.memory.vehicle(entry.id) && (self || !interesting(entry.id))) return
    const m=h.memory,now=this.now,view=this.sight(h,self,v,speed)
    const p=eyes(h,self),q=v.position
    const loud=v.spec?.riderHeight && !v.spec.electric && speed>9 && distance2(p,q)<5**2 &&
      Math.abs(worldY(p)-worldY(q))<2.4 && (p.x-q.x)*v.velocity.x+(p.z-q.z)*v.velocity.z<0
    if(!view && !loud && !entry.tracks.has(h)) return
    const t=this.track(entry,h),c=this.people.get(h)
    if(view && view.confidence>=.33) {
      if(now-t.seen>.22) t.first=now
      if(now-t.seen>4) t.responded=false
      t.seen=now
      const driver=face(this.session,h,self,v,speed)
      if(driver!==null) {
        if(t.driver!==driver || now-t.face>.18) t.since=now
        t.driver=driver
        t.face=now
      }
      if(!t.responded && now-t.first>=.25) {
        const known=m.vehicle(entry.id)
        const own=entry.owner===h.personality.index && entry.taken && distance2(entry.taken,q)>2**2
        if(!known && own) m.record({id:this.next(),time:now,kind:'ownVehicle',...place(q),
          vehicle:entry.id,owner:entry.owner,confidence:view.confidence})
        if(known || own) {
          m.stats.recognized++
          reactToMemory(h,q,'vehicle',now,entry.id)
        }
        if(!self && !(now<t.watchAt) && watchVehicle(h,v,entry.id,now,speed,view))
          t.watchAt=now+cfg.vehicleGap
        t.responded=true
      }
      // Nur einem sichtbar freigemachten Weg zunicken. Ein zufällig
      // stehender Wagen neben der Spur erfüllt diese Bedingung nicht.
      if(self && c?.car && v===this.session.vehicle && Math.abs(self.speed)<cfg.driverSpeed &&
          view.d<8 && now-t.incident>4 && driverId(this.session,v)==='player') {
        const nav=this.session.traffic?.drivers.find(d=>d.car===self)
        if(nav?.blocker===v && speed>.3 && speed<3) t.blocking=place(q)
        else if(nav && nav.blocker!==v && t.blocking && speed<.2 && distance2(t.blocking,q)>.9**2) {
          t.blocking=null
          signal(h,now,'driver','nod',q,1.12,'thanks',entry.id)
        }
      }
      const r=m.reaction
      if(r?.kind==='vehicle' && r.vehicleId===entry.id) {
        r.x=q.x
        r.z=q.z
      }
      if(self && self.braking && c?.car && this.session.traffic?.drivers.some(nav=>
          nav.car===self && nav.blocker===v) && view.d<9 && speed>3.3) {
        const dx=q.x-p.x,dz=q.z-p.z
        const across=dx*Math.cos(self.yaw)-dz*Math.sin(self.yaw)
        const lateral=v.velocity.x*Math.cos(self.yaw)-v.velocity.z*Math.sin(self.yaw)
        if(across*lateral<0 && Math.abs(lateral)>1.4) this.pass(h,v,speed,self)
      }
      if(!self && v.braking && t.speed>=3.3 && t.speed-speed>6*(now-t.sample)) {
        const x=p.x-q.x,z=p.z-q.z,s=Math.sin(v.yaw),a=Math.cos(v.yaw)
        if(v.spec && Math.abs(x*a-z*s)<v.spec.halfWidth+.31 &&
           Math.abs(x*s+z*a)<v.spec.halfLength+1.35) this.pass(h,v,t.speed)
      }
      t.speed=speed
      t.sample=now
    }
    if(!self && c && v===this.session.vehicle && v.spec && !this.session.transition)
      this.crossing(c,v,t,speed,view)
    else t.stop=null
    if(loud && now-t.noise>12 && now-t.incident>2) {
      t.noise=now
      m.record({id:this.next(),kind:'noise',time:now,...place(view?q:p),confidence:view?.confidence??.22,
        vehicle:view?.confidence>.4?entry.id:null,intensity:.4})
    }
  }

  // Einsteigen beginnt schon beim Anlaufen. Erst die vollendete Übernahme
  // bzw. der erfolgreiche Ausstieg bestätigt die Beobachtungen an der Tür.
  boarding() {
    const {vehicle:v,transition:t,player,world}=this.session,now=this.now
    if(this.change && this.change.transition!==t) {
      const {car,exiting,entry,witnesses,forced}=this.change
      this.change=null
      if(exiting?!v:v===car && driverId(this.session,car)==='player') {
        if(!exiting) entry.taken=place(car.position)
        const id=this.next()
        if(forced && !witnesses.has(forced)) witnesses.set(forced,{})
        for(const [h,proof] of witnesses) {
          if(!aware(h)) continue
          const own=h.personality.index===entry.owner
          const identified=proof.last-proof.first>=.15
          if(h!==forced && (!identified || !exiting && !own && !forced)) continue
          h.memory.record({id,kind:exiting?'exit':'takeover',time:now,...place(car.position),
            lastSeen:proof.last,vehicle:entry.id,owner:own?entry.owner:null,
            person:identified?'player':null,driver:identified?'player':null,
            confidence:proof.confidence??.96,direct:own&&!exiting,intensity:own?1:.6})
        }
      }
    }
    if(!t || !v || !this.local(v)) return
    const entry=this.fleet.get(v)
    if(!entry || !t.exiting && (entry.owner===null || entry.taken)) return
    const change=this.change??={car:v,entry,transition:t,exiting:t.exiting,
      forced:t.running?v.driver?.health:null,witnesses:new Map(),check:now}
    if(now<change.check || t.time<(t.approach??0) || player.ride?.blend>.68) return
    change.check=now+.06
    const point=player.ride??player.position
    const see=(h,self)=>{
      const view=observe(h,point,world,{self,range:9})
      if(!view || view.confidence<.52 || self!==v && !this.sight(h,self,v,0)) return
      const proof=change.witnesses.get(h)??{first:now}
      if(!proof.last || now-proof.last<=.17 || proof.last-proof.first<.15) {
        if(now-proof.last>.17) proof.first=now
        proof.last=now
        proof.confidence=view.confidence
        change.witnesses.set(h,proof)
      }
    }
    this.each(v,see)
    if(aware(v.driver?.health)) see(v.driver.health,v)
  }

  update(now) {
    this.now=now
    this.boarding()
    const {people}=this.session
    for(const {car:v,speed} of people.vehicles) {
      const entry=this.fleet.get(v)??this.register(v)
      if(entry.taken && v===this.session.bike && v.state==='NPC_DRIVING') entry.taken=null
      if(v.horn>0 && !entry.horn && this.local(v)) this.horn(v,entry)
      entry.horn=v.horn>0
      if(now<entry.check) continue
      entry.check+=Math.max(1,Math.floor((now-entry.check)/interval)+1)*interval
      for(const [h,t] of entry.tracks) if(now-t.active>7) entry.tracks.delete(h)
      if(!this.local(v)) continue
      this.each(v,(h,self)=>this.sample(h,self,v,entry,speed))
    }
    for(const {h,event,v} of this.pending) {
      event.time=now
      trafficSignal(h,v,h.memory.record(event))
    }
    this.pending.length=0
  }
}
