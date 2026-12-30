import { MEMORY as cfg, RELATIONSHIPS, experiences } from './npcMemoryConfig.js'
import { indexContacts, relationship } from './npcRelationships.js'

const unit=x=>Math.max(0,Math.min(1,x))
const score=x=>Math.max(0,Math.min(100,x))
const key=x=>typeof x==='string' || Number.isFinite(x)?x:null

function assessment(r) {
  if(r.fear>=72) return 'Stark eingeschüchtert'
  if(r.fear>=38 && r.fear>r.anger) return 'Verängstigt'
  if(r.anger>=32) return 'Verärgert'
  if(r.distrust>=27) return 'Misstrauisch'
  if(Math.max(r.fear,r.anger,r.distrust)>=12) return 'Vorsichtig'
  if(r.trust>=29) return 'Wohlgesinnt'
  if(r.familiarity>=34) return 'Vertraut'
  if(r.fame>=30) return 'Bekannt'
  return r.fame>0?'Bereits gesehen':'Unbekannt'
}

function duration(e,t) {
  const kind=experiences[e.kind]
  const life=!e.direct && kind.witness?kind.witness:e.repeated?kind.repeat:kind.life
  const [min,max]=life<=cfg.short[1]?cfg.short:life<cfg.long[0]?cfg.medium:cfg.long
  const personal=.75+.46*t.recall
  const negative=e.emotion<0?1.05+.35*t.grudge-.36*t.forgiveness+.1*t.sensitivity:1
  const impact=(.7+.3*e.intensity)*(e.knockout?1.55:1)
  const seconds=life*personal*negative*impact*(1+Math.min(4,e.count-1)*.11)
  const severe=life>=cfg.long[0] && (e.knockout || e.count>2 && e.emotion<-.5)
  return Math.max(min,Math.min(severe?cfg.severe:max,seconds))
}

// Bei Platzmangel zuerst verblassende und beiläufige Eindrücke vergessen.
function priority(e) {
  return e.strength*(Math.abs(e.emotion)*4+Math.min(1,(e.expires-e.time)/900)+.1)
}

// Die Episoden sind die einzige Quelle für die Bewertung. Das erneute Lesen
// oder Erkennen verlängert keine einzige Frist. Nur Spielzeit wird übergeben.
export class NpcMemory {
  constructor(personality) {
    this.personality=personality
    this.reset()
  }

  reset() {
    this.now=0
    this.disturbed=-Infinity
    this.sight=this.reaction=null
    this.events=[]
    this.ids=[]
    this.vehicles=new Map()
    this.contacts=new Map()
    this.places=[]
    this.stats={stored:0,duplicates:0,expired:0,evicted:0,upgraded:0,recognized:0}
    this.relation={}
    this.evaluate(true)
  }

  advance(now) {
    if(now<=this.now) return
    this.now=now
    if(!this.events.length) return
    const before=this.events.length
    for(let i=this.events.length-1;i>=0;i--) {
      const e=this.events[i]
      if(now>=e.expires) {
        this.events.splice(i,1)
        this.stats.expired++
      } else e.strength=unit((e.expires-now)/(e.expires-e.fadeAt))
    }
    this.evaluate(before!==this.events.length)
  }

  record(event) {
    const {kind,time=this.now}=event,profile=experiences[kind],id=key(event.id)
    if(id===null || !profile || !Number.isFinite(time) || time<this.now-1e-6) return
    this.advance(time)
    const vehicle=key(event.vehicle),driver=key(event.driver),person=key(event.person)
    const old=this.events.find(e=>e.id===id)
    const upgrade=old?.kind==='near' && kind==='collision'
    // Die Kennung eines zusammenhängenden Kontakts bleibt beim Aufprall
    // gleich. Die Sicht auf den Fahrer wird für diesen Zeitpunkt neu geprüft.
    if(!upgrade && (old || this.ids.includes(id))) {
      this.stats.duplicates++
      return
    }
    const direct=event.direct!==false
    const previous=this.events.find(e=>e.kind===kind && e.direct===direct &&
      (vehicle!==null?e.vehicle===vehicle:e.vehicle===null && e.person===person))
    const gap=time-(previous?.time??-Infinity)
    // Nur sichtlich zugeordnete Handlungen betreffen den Spieler. Weder
    // Besitzer noch ein späterer Ausstieg identifizieren frühere Fahrer.
    const player=profile.driving?driver==='player':person==='player' || driver==='player'
    if(gap<(profile.gap??0) || player && profile.effect>0 &&
        this.events.some(e=>e.player && e.emotion>0 && time-e.time<cfg.positiveGap)) {
      this.stats.duplicates++
      return
    }
    const confidence=unit(event.confidence??1),intensity=unit(event.intensity??1)
    // Zwei nahe Hupsignale desselben Fahrzeugs dürfen einem neu erkannten
    // Lenker nicht die frühere Störung anlasten.
    const repeated=!!profile.repeat && gap<=cfg.repeatWindow && (kind!=='horn' ||
      vehicle!==null && previous.driver===driver && previous.intensity>=.5 && intensity>=.5)
    const count=previous && (!profile.repeat || repeated)?previous.count+1:1
    const value=repeated?profile.repeated:profile.effect
    const emotion=value*(.35+.65*intensity)*(direct?1:.5)
    const e={id,kind,time,person,driver,vehicle,player,direct,confidence,intensity,
      victim:key(event.victim),owner:key(event.owner),knockout:!!event.knockout,
      x:key(event.x),y:key(event.y)??0,z:key(event.z),lastSeen:event.lastSeen??time,
      emotion,count,repeated,strength:1,relief:1}
    if(kind==='social' || kind==='greeting') {
      e.greeted=kind==='greeting' || !!event.greeted
      e.activity=kind==='social' && !!event.activity
    }
    const t=this.personality.traits,life=duration(e,t)
    e.fadeAt=time+Math.min(4,life*.08)
    e.expires=time+life
    if(upgrade) {
      this.events.splice(this.events.indexOf(old),1)
      this.stats.upgraded++
    } else {
      if(this.ids.length>=cfg.ids) this.ids.shift()
      this.ids.push(id)
    }
    this.events.unshift(e)
    if(this.events.length>cfg.events) {
      let weakest=this.events.length-1
      for(let i=weakest-1;i>=0;i--) {
        if(priority(this.events[i])<priority(this.events[weakest])) weakest=i
      }
      this.stats.evicted++
      if(this.events.splice(weakest,1)[0]===e) return
    }
    if(!upgrade) this.stats.stored++
    if(player && emotion<0) this.disturbed=time
    // Nur ein wirklich abgeschlossener, späterer friedlicher Kontakt kann
    // verzeihen helfen. Sachverhalt und Fahrzeugrisiko bleiben dabei erhalten.
    if(player && emotion>0 && kind!=='greeting') {
      const relief=emotion*confidence*(.3+t.forgiveness)
      for(const past of this.events) {
        if(past.player && past.emotion<0 && past.time<time) past.relief*=1-relief
      }
    }
    this.evaluate(true)
    return e
  }

  evaluate(reindex) {
    const {traits:t,fear,temper}=this.personality
    let fame=0,familiarity=0,trust=0,distrust=0,fright=0,anger=0,danger=0,attention=0
    this.places.length=0
    if(reindex) indexContacts(this)
    let encounters=0,greetings=0,positive=0,negativeCount=0,greetingTrust=0
    let lastEncounter=-Infinity,lastGreeting=-Infinity
    for(const v of this.vehicles.values()) v.count=0
    for(const e of this.events) {
      const profile=experiences[e.kind]
      const weight=e.confidence*e.strength
      const response=weight*e.strength*e.emotion*100
      if(profile.area && e.x!==null && e.z!==null && (!profile.repeat || e.repeated) && this.now-e.time<cfg.areaTime &&
          this.places.length<cfg.places) this.places.push(e)
      if(e.vehicle!==null && (reindex || this.vehicles.has(e.vehicle))) {
        let v=this.vehicles.get(e.vehicle)
        if(!v || !v.count) {
          v??={id:e.vehicle}
          v.count=v.risk=v.trust=0
          v.driver=e.driver
          v.owner=e.owner
          v.last=e.lastSeen
          this.vehicles.set(e.vehicle,v)
        }
        v.count++
        v.owner??=e.owner
        v.risk=score(v.risk+Math.max(0,-response))
        v.trust=score(v.trust+Math.max(0,response))
      }
      if(!e.player) continue
      const meeting=e.kind==='encounter'
      if(meeting) encounters++
      if(meeting || e.greeted) lastEncounter=Math.max(lastEncounter,e.time)
      if(e.greeted) {
        greetings++
        lastGreeting=Math.max(lastGreeting,e.time)
      }
      fame+=weight*(meeting?21:6+25*Math.abs(e.emotion))
      familiarity+=weight*(meeting?12:3)
      attention+=weight*e.strength*(10+65*Math.abs(e.emotion)*e.relief)
      if(response>0) {
        const benefit=response*(.55+.5*t.sociability+.36*t.helpfulness)
        if(e.greeted) greetingTrust+=benefit
        else trust+=benefit
        positive++
      }
      if(response>=0) continue
      negativeCount++
      const negative=-response*e.relief
      const irritation=!!profile.repeat
      distrust+=negative*(.64+.32*t.grudge)
      danger+=negative*(irritation?.48:.88)
      fright+=negative*(.24+fear*.01+t.sensitivity*.17)*(irritation?.52:1)
      anger+=negative*(.34+temper*.009)*(irritation?1.25-.54*t.patience:.76)
    }
    for(const [id,v] of this.vehicles) if(!v.count) this.vehicles.delete(id)
    while(this.vehicles.size>cfg.vehicles) {
      let weakest
      for(const v of this.vehicles.values()) {
        if(!weakest || v.risk+v.trust<weakest.risk+weakest.trust ||
           v.risk+v.trust===weakest.risk+weakest.trust && v.last<weakest.last) weakest=v
      }
      this.vehicles.delete(weakest.id)
    }
    const r=this.relation
    r.fame=score(fame)
    r.familiarity=score(familiarity)
    r.trust=score(trust+Math.min(RELATIONSHIPS.greetingTrust,greetingTrust))*100/(100+distrust*2)
    r.distrust=score(distrust)
    r.fear=score(fright)
    r.anger=score(anger)
    r.danger=score(danger)
    r.attention=score(attention)
    r.state=assessment(r)
    r.encounters=Math.max(encounters,greetings)
    r.greetings=greetings
    r.activities=0
    r.positive=positive
    r.negative=negativeCount
    r.lastEncounter=lastEncounter
    r.lastGreeting=lastGreeting
    r.sympathy=score(r.trust*1.45-r.anger)
    r.dislike=score(Math.max(anger,distrust))
    r.uncertainty=score(100-r.fame*.65-r.trust*.62+r.distrust*.4)
  }

  vehicle(id) { return this.vehicles.get(id)??null }
  contact(id) { return this.contacts.get(id)??null }
  relationship(id) { return relationship(this,id) }

  // Eine Gruppenbegegnung besitzt eine Kennung, aber bis zu zwei
  // tatsächlich wahrgenommene Gegenüber. Schweigen ist kein Fehlverhalten.
  social({id,person,time=this.now,greeted=false,activity=false,negative=false}) {
    if(key(id)===null || person===this.personality.index || !greeted && !activity && !negative) return
    const player=person==='player',visit=this.sight?.visit
    if(player) {
      if(!greeted || negative || visit?.reward || visit?.offence) return
    } else if(!Number.isInteger(person) || person<0) return
    const kind=player?'greeting':negative?'friction':'social'
    const event=this.record({id:'S/'+person+'/'+id,person,time,kind,greeted,activity})
    if(event && player && visit) visit.reward=true
    return event
  }

  riskAt(q) {
    let risk=0
    for(const e of this.places) {
      if(Math.abs((q.y??0)-e.y)>cfg.floor) continue
      const distance=Math.hypot(e.x-q.x,e.z-q.z)
      if(distance>=cfg.radius) continue
      const age=1-(this.now-e.time)/cfg.areaTime
      const severity=experiences[e.kind].area*(.58+.42*e.intensity)*(e.direct?1:.5)
      risk=Math.max(risk,severity*e.strength*age*(1-distance/cfg.radius))
    }
    return risk
  }
}
