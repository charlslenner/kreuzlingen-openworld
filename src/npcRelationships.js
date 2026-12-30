import { MEMORY, RELATIONSHIPS as cfg, experiences } from './npcMemoryConfig.js'

const score=x=>Math.max(0,Math.min(100,x))
const unknown=Object.freeze({state:'Unbekannt',fame:0,familiarity:0,trust:0,sympathy:0,
  fear:0,anger:0,distrust:0,uncertainty:100,dislike:0,encounters:0,greetings:0,
  activities:0,positive:0,negative:0,lastGreeting:-Infinity,lastEncounter:-Infinity})

// Die beiden Spaziergänger kennen sich schon beim Spielstart. Auch dieser
// Eintrag belegt einen Platz im persönlichen Kontaktindex.
function companion(id) {
  return id===4?5:id===5?4:null
}

function subject(e) {
  const id=experiences[e.kind].driving?e.driver:e.person
  return Number.isInteger(id) && id>=0?id:null
}

// Der Index verweist weiterhin auf das jüngste Erlebnis. Ein wichtiger
// früherer Vorfall schützt den Eintrag auch nach einem flüchtigen Blick.
export function indexContacts({personality,contacts,events}) {
  contacts.clear()
  const friend=companion(personality.index)
  if(friend!==null) contacts.set(friend,{kind:'companion',person:friend,count:1,time:0})
  for(const e of events) {
    const id=subject(e)
    if(id===null || id===personality.index) continue
    const previous=contacts.get(id)
    if(!previous || previous.kind==='companion') contacts.set(id,e)
    const entry=contacts.get(id)
    const value=e.strength*(1+Math.abs(e.emotion)*8+(e.activity?2:0))
    entry.importance=previous===entry?Math.max(entry.importance,value):value
  }
  while(contacts.size>MEMORY.contacts) {
    let weakest
    for(const [id,e] of contacts) {
      if(id===friend) continue
      const w=contacts.get(weakest)
      if(!w || e.importance<w.importance || e.importance===w.importance && e.time<w.time) weakest=id
    }
    contacts.delete(weakest)
  }
}

function level(r) {
  if(r.dislike>=38) return 'Abgeneigt'
  if(r.distrust>=20) return 'Misstrauisch'
  if(r.dislike>=8) return 'Distanziert'
  if(r.trust>=cfg.friendTrust && r.sympathy>=cfg.friendSympathy) return 'Befreundet'
  if(r.familiarity>=cfg.familiar && r.trust>=cfg.familiarTrust) return 'Vertraut'
  if(r.sympathy>=cfg.like) return 'Sympathisch'
  if(r.fame>=cfg.known) return 'Bekannt'
  if(r.encounters>1 || r.greetings) return 'Flüchtig bekannt'
  return r.fame>0?'Bereits gesehen':'Unbekannt'
}

// Nur für tatsächlich geprüfte Kandidaten berechnen. Keine zweite
// Ereignisliste, keine Referenz auf das Gegenüber oder dessen Wissen.
export function relationship(memory,id) {
  if(id==='player') return memory.relation
  if(!memory.contacts.has(id)) return unknown
  const {traits:t,index}=memory.personality
  const r={...unknown}
  if(companion(index)===id) {
    Object.assign(r,{fame:85,familiarity:64,sympathy:55+10*t.sociability,
      trust:41+9*t.helpfulness,encounters:1,lastEncounter:0})
  }
  let last=Infinity
  for(const e of memory.events) {
    if(subject(e)!==id) continue
    const w=e.confidence*e.strength
    r.lastEncounter=Math.max(r.lastEncounter,e.time)
    if(e.kind==='contact' && last-e.time<cfg.sightGap) continue
    r.encounters++
    last=e.time
    if(e.greeted) {
      r.lastGreeting=Math.max(r.lastGreeting,e.time)
      r.greetings++
    }
    if(e.activity) r.activities++
    r.fame+=w*(e.activity?51:e.greeted?37:23)
    r.familiarity+=w*(e.activity?29:e.greeted?16:6)
    if(e.emotion>0) {
      const bond=w*e.strength*(e.activity?1.6:1)
      r.positive++
      r.sympathy+=bond*(11+12*t.sociability)
      r.trust+=bond*(6+6*t.helpfulness)
    } else if(e.emotion<0) {
      const harm=-e.emotion*w*e.strength*100
      r.negative++
      r.dislike+=harm*(.8+.48*t.grudge-.24*t.forgiveness)
      r.distrust+=harm*(.6+.5*t.grudge)
      r.fear+=harm*(.22+.72*t.sensitivity)
      r.anger+=harm*(.86+.34*t.grudge-.55*t.patience)
    }
  }
  r.sympathy=score(r.sympathy-r.dislike)
  r.trust=score(r.trust-r.distrust)
  r.fame=score(r.fame)
  r.familiarity=score(r.familiarity)
  r.dislike=score(r.dislike)
  r.distrust=score(r.distrust)
  r.fear=score(r.fear)
  r.anger=score(r.anger)
  r.uncertainty=score(100-r.fame*.65-r.trust*.62+r.distrust*.4)
  r.state=level(r)
  return r
}
