import test from 'node:test'
import assert from 'node:assert/strict'
import { NpcHealth } from '../src/combat.js'
import { personalities } from '../src/personality.js'
import { NpcMemory } from '../src/npcMemory.js'
import { MEMORY } from '../src/npcMemoryConfig.js'
import { memoryLines } from '../src/npcDebug.js'

const {citizens,lady,employee,rider}=personalities
const origin={x:3,y:.2,z:-4}
function report(m,kind,id=1,time=0,details={}) {
  return m.record({...origin,id,kind,time,person:'player',...details})
}

test('35 getrennte Gedächtnisse und unveränderliche, individuelle Eigenschaften',()=>{
  const profiles=[...citizens,lady,employee,rider]
  const people=profiles.map(personality=>new NpcHealth({...origin},origin,{personality}))
  assert.equal(new Set(people.map(h=>h.memory)).size,35)
  assert.deepEqual(profiles.map(p=>p.index).sort((a,b)=>a-b),Array.from({length:35},(_,i)=>i))
  assert.equal(new Set(profiles.map(p=>JSON.stringify(p.traits))).size,35)
  for(const h of people) {
    const t=h.personality.traits
    assert.ok(Object.isFrozen(t))
    assert.equal(Object.keys(t).length,10)
    assert.ok(Object.values(t).every(v=>v>=0 && v<=1))
    assert.equal(h.memory.personality,h.personality)
  }
  report(people[0].memory,'attack')
  for(const h of people.slice(1)) assert.equal(h.memory.relation.state,'Unbekannt')
})

test('Körperliche Erholung, Pause und Spielreset sind voneinander unabhängig',()=>{
  const h=new NpcHealth({...origin},origin,{personality:employee})
  const m=h.memory,history=[{id:73,time:1}]
  h.routine={history}
  report(m,'attack',7,5,{knockout:true})
  m.sight={last:{...origin}}
  m.reaction={reason:'Aufpassen'}
  h.hp=0
  h.reset()
  assert.equal(h.memory,m)
  assert.ok(h.hp>0 && m.events[0].knockout && m.relation.danger>0)
  m.advance(183)
  const before=structuredClone(m.relation)
  for(let i=0;i<100;i++) m.advance(183)
  assert.deepEqual(m.relation,before)
  assert.equal(m.events[0].time,5)
  m.reset()
  assert.deepEqual(m,new NpcMemory(employee))
  assert.deepEqual(h.routine.history,[{id:73,time:1}])
  assert.ok(report(m,'encounter',7))
})

test('Bekanntheit steigt auch ohne Vertrauen und ohne Erneuerung des Angriffs',()=>{
  const m=new NpcMemory(lady)
  report(m,'encounter')
  assert.equal(m.relation.state,'Bereits gesehen')
  const attack=report(m,'attack',2,10)
  const {expires}=attack
  const fear=m.relation.fear
  for(let i=3;i<10;i++) report(m,'encounter',i,20*i)
  assert.equal(m.relation.trust,0)
  assert.equal(m.relation.fame,100)
  assert.equal(attack.expires,expires)
  assert.ok(m.relation.fear<fear)
  assert.equal(m.disturbed,10)
})

test('Kleine Störungen, Wiederholungen und schwerwiegende Erlebnisse klingen verschieden ab',()=>{
  for(const kind of ['horn','block','pressure']) {
    const m=new NpcMemory(lady)
    const details=kind==='horn'?{vehicle:'Mustang',driver:'player'}:{}
    const first=report(m,kind,1,0,details)
    const anger=m.relation.anger
    assert.ok(first.expires<=30 && anger<12)
    assert.equal(m.riskAt(origin),0)
    const again=report(m,kind,2,1,details)
    assert.equal(again.count,2)
    assert.ok(again.expires>60 && again.expires<=301)
    assert.ok(m.relation.anger>anger*2)
    m.advance(31)
    assert.equal(m.stats.expired,1)
    assert.ok(m.relation.anger>0)
    m.advance(302)
    assert.equal(m.relation.anger,0)
    assert.equal(m.stats.expired,2)
  }
  const m=new NpcMemory(lady)
  report(m,'close')
  assert.equal(m.relation.danger,0)
  const hit=report(m,'attack',2,20)
  const ko=report(m,'attack',3,21,{knockout:true})
  assert.ok(ko.expires>hit.expires && hit.expires>320)
  m.advance(hit.expires-1)
  assert.ok(hit.strength>0 && hit.strength<.01)
  m.advance(ko.expires)
  assert.equal(m.events.length,0)
})

test('Beobachter, Hörende und Opfer haben unterschiedliche Gewissheit und Ortsangst',()=>{
  const impact=(kind,details)=>{
    const m=new NpcMemory(lady)
    report(m,kind,1,0,details)
    return m
  }
  const direct=impact('attack'),seen=impact('attack',{direct:false,confidence:.85})
  const heard=impact('noise',{direct:false,person:null})
  const unseen=impact('attack',{person:null})
  assert.ok(direct.relation.fear>seen.relation.fear && seen.relation.fear>0)
  assert.ok(seen.events[0].expires<direct.events[0].expires)
  assert.equal(heard.relation.fame,0)
  assert.equal(unseen.relation.distrust,0)
  assert.equal(unseen.riskAt(origin),1)
  assert.equal(heard.riskAt(origin),0)
  assert.ok(seen.riskAt(origin)<direct.riskAt(origin))
  assert.equal(direct.riskAt({...origin,y:3}),0)
  assert.equal(direct.riskAt({...origin,z:7}),0)
  direct.advance(MEMORY.areaTime)
  assert.equal(direct.riskAt(origin),0)
  assert.ok(direct.relation.fear>0)
})

test('Erkannter Ausstieg erklärt keine früheren Unfälle und überschreibt keinen Fahrer',()=>{
  const m=new NpcMemory(employee)
  const incident={vehicle:'TG 1',person:null,driver:0,owner:0}
  const first=report(m,'collision',1,0,incident)
  assert.equal(m.vehicle('TG 1').driver,0)
  assert.equal(m.relation.fame,0)
  report(m,'near',2,3,{...incident,vehicle:'TG 2',driver:null})
  const risk=m.vehicle('TG 1').risk
  assert.equal(m.vehicle('TG 2').driver,null)
  assert.ok(risk>m.vehicle('TG 2').risk)
  report(m,'exit',3,6,{vehicle:'TG 1',driver:'player'})
  assert.equal(m.vehicle('TG 1').owner,0)
  assert.equal(m.vehicle('TG 1').driver,'player')
  assert.equal(first.driver,0)
  assert.equal(m.relation.danger,0)
  report(m,'horn',4,7,{vehicle:'TG 1',driver:null})
  assert.equal(m.vehicle('TG 1').driver,null)
  assert.equal(m.relation.anger,0)
  const e=report(m,'takeover',5,8,{vehicle:'TG 2',driver:'player',owner:33})
  assert.equal(e.owner,33)
  assert.ok(m.relation.anger>0)
})

test('Eine durchgehende Gefahr zählt einmal, der Aufprall ersetzt den Beinaheunfall',()=>{
  const m=new NpcMemory(employee),v={vehicle:'Mustang',driver:'player'}
  report(m,'near',7,0,v)
  for(let i=0;i<120;i++) assert.equal(report(m,'near',7,i/120,v),undefined)
  report(m,'collision',7,1,v)
  assert.equal(m.stats.duplicates,120)
  assert.equal(m.stats.stored,1)
  assert.equal(m.stats.upgraded,1)
  assert.equal(m.events.length,1)
  assert.equal(m.vehicle(v.vehicle).count,1)
  const isolated=new NpcMemory(employee)
  report(isolated,'collision',7,1,v)
  assert.deepEqual(m.relation,isolated.relation)
  assert.equal(report(m,'near',7,1.1,v),undefined)
  assert.equal(report(m,'collision',7,1.4,v),undefined)
})

test('Gewährter Vortritt bleibt bei fehlender Fahrerkenntnis eine Fahrzeugerinnerung',()=>{
  const m=new NpcMemory(lady)
  report(m,'yield',1,0,{vehicle:'Mustang',driver:null})
  assert.ok(m.vehicle('Mustang').trust>0)
  assert.equal(m.relation.trust,0)
  assert.equal(m.relation.fame,0)
  report(m,'yield',2,17,{vehicle:'Mustang',driver:'player'})
  assert.ok(m.relation.trust>0)
  assert.equal(m.vehicle('Huracán'),null)
})

test('Entfernte Hupen und frühere Lenker verschärfen die Bewertung des neuen Lenkers nicht',()=>{
  const m=new NpcMemory(lady)
  const car={vehicle:'TG 1',driver:'player'}
  report(m,'horn',1,0,{...car,driver:0})
  assert.equal(report(m,'horn',2,1,car).repeated,false)
  assert.equal(report(m,'horn',3,2,{...car,intensity:.18}).repeated,false)
  assert.equal(report(m,'horn',4,3,car).repeated,false)
  assert.equal(report(m,'horn',5,4,car).repeated,true)
})

test('Nur abgeschlossene, zeitlich getrennte positive Gesten helfen beim Verzeihen',()=>{
  const a=new NpcMemory(lady),b=new NpcMemory(lady)
  for(const m of [a,b]) report(m,'attack')
  const good=report(a,'peace',2,50,{lastSeen:44})
  assert.equal(good.lastSeen,44)
  assert.ok(a.relation.fear>40 && a.relation.trust>0)
  const trust=a.relation.trust
  for(let i=1;i<=100;i++) report(a,'peace',i+2,50+i*.01)
  assert.ok(Math.abs(a.relation.trust-trust)<.1)
  assert.equal(a.stats.duplicates,100)
  report(a,'space',103,78)
  report(a,'neighbour',104,122)
  b.advance(122)
  assert.ok(a.relation.distrust<b.relation.distrust*.8)
  assert.ok(a.relation.trust>trust)
  assert.equal(a.disturbed,0)
})

test('Persönlicher Ärger, Angst und Nachtragen unterscheiden sich bei gleicher Erfahrung',()=>{
  const timid=new NpcMemory(citizens[1]),angry=new NpcMemory(rider)
  for(const m of [timid,angry]) {
    report(m,'attack')
    report(m,'peace',2,59)
  }
  assert.ok(timid.relation.fear>angry.relation.fear)
  assert.ok(timid.relation.anger<angry.relation.anger)
  assert.ok(timid.events[1].relief<angry.events[1].relief)
  assert.ok(timid.events[1].expires<angry.events[1].expires)
})

test('Obergrenzen, Identitäten, Verdrängung und Ablauf ohne Referenzen auf Figuren',()=>{
  const m=new NpcMemory(lady)
  const attack=report(m,'attack',0)
  for(let id=1;id<=25;id++) report(m,'contact',id,id,{person:id})
  assert.equal(m.contact(25).person,25)
  assert.equal(m.contacts.size,MEMORY.contacts)
  for(let id=26;id<100;id++) report(m,'near',id,id,{vehicle:'TG '+id,person:null})
  assert.equal(m.vehicles.size,MEMORY.vehicles)
  assert.equal(m.places.length,MEMORY.places)
  for(let id=100;id<750;id++) report(m,'noise',id,100+id/500,{person:null})
  assert.ok(m.stats.evicted>0)
  assert.ok(m.events.includes(attack))
  assert.equal(m.events.length,MEMORY.events)
  assert.equal(m.ids.length,MEMORY.ids)
  assert.equal(report(m,'attack',0,110),undefined)
  assert.equal(report(m,'attack',{},111),undefined)
  m.advance(5000)
  assert.deepEqual([m.contacts.size,m.vehicles.size,m.events.length,m.places.length],[0,0,0,0])
  const e=report(m,'contact',900,5000,{person:0,driver:{},vehicle:{},model:{}})
  assert.equal(e.person,0)
  assert.equal(e.driver,null)
  assert.equal(e.vehicle,null)
  assert.equal(e.model,undefined)
})

test('Gleiche Ereignisse und Spielzeit ergeben dieselben Werte bei 30, 60 und 120 Hz',()=>{
  function simulate(hz) {
    const m=new NpcMemory(lady)
    for(let i=0;i<=70*hz;i++) {
      m.advance(i/hz)
      if(i===1*hz) report(m,'encounter',1,1)
      if(i===3*hz) report(m,'pressure',2,3)
      if(i===6*hz) report(m,'pressure',3,6)
      if(i===29*hz) report(m,'attack',4,29)
      if(i===60*hz) report(m,'space',5,60)
    }
    return m
  }
  const ref=simulate(30)
  for(const hz of [60,120]) assert.deepEqual(simulate(hz),ref)
})

test('Entwicklungsansicht nennt Sicht, letzte Position, Fahrzeug, Grund und Verlauf',()=>{
  const m=new NpcMemory(employee)
  m.sight={visible:true,recognized:true,confidence:.9,last:{...origin}}
  m.reaction={reason:'Abstand halten'}
  report(m,'collision',1,0,{vehicle:'Mustang',driver:'player',direct:false})
  const lines=memoryLines(m).join(' ')
  for(const word of ['3.0 / 0.2 / -4.0','Mustang','beobachtet','Abstand halten','90 %','Spieler'])
    assert.ok(lines.includes(word))
})
