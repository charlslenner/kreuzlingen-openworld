import assert from 'node:assert/strict'
import test from 'node:test'
import { NpcMemory } from '../src/npcMemory.js'
import { MEMORY, RELATIONSHIPS } from '../src/npcMemoryConfig.js'
import { personalities } from '../src/personality.js'

const memory=id=>new NpcMemory(personalities.citizens[id])
const greet=(m,id,person,time,activity=false)=>m.social({id,person,time,greeted:true,activity})

test('Einseitiger Blick, gegenseitiger Gruss und private Einschätzung ohne Spielerwertung',()=>{
  const a=memory(0),b=memory(1)
  const player={...a.relation}
  a.record({kind:'contact',id:1,person:1,time:1})
  assert.equal(a.relationship(1).state,'Bereits gesehen')
  assert.equal(a.relationship(1).trust,0)
  assert.equal(b.relationship(0).state,'Unbekannt')
  assert.equal(b.contact(0),null)
  for(const [m,peer] of [[a,1],[b,0]]) {
    assert.ok(greet(m,2,peer,3))
    assert.equal(greet(m,2,peer,3.5),undefined)
    const r=m.relationship(peer)
    assert.equal(r.encounters,1)
    assert.equal(r.greetings,1)
    assert.equal(r.lastGreeting,3)
    assert.equal(r.activities,0)
    assert.deepEqual(m.relation,player)
  }
  assert.equal(a.relationship(1).state,'Sympathisch')
  assert.equal(b.relationship(0).state,'Bekannt')
  assert.notEqual(a.relationship(1).trust,b.relationship(0).trust)
  assert.equal(a.social({id:3,person:1,greeted:false}),undefined)
  assert.equal(a.social({id:3,person:0,greeted:true}),undefined)
  assert.equal(a.relationship(1).negative,0)
})

test('Dreiergruppe mit einer Kennung, zweimaliger Partnerwechsel und verblassender Vertrautheit',()=>{
  const m=memory(3)
  for(let n=1;n<=4;n++) {
    for(const peer of [4,5]) greet(m,n,peer,n*80,true)
    assert.equal(m.relationship(4).encounters,n)
    assert.equal(m.relationship(5).activities,n)
    assert.equal(m.relationship(5).positive,n)
    assert.equal(m.relationship(5).lastEncounter,n*80)
  }
  const best=m.relationship(4)
  assert.equal(best.state,'Befreundet')
  m.advance(870)
  assert.ok(m.relationship(4).trust<best.trust)
  assert.ok(m.relationship(5).sympathy<best.sympathy)
  m.advance(3000)
  assert.equal(m.relationship(5).state,'Unbekannt')
  assert.equal(m.contact(4),null)
})

test('Bekannte, alte Spazierpartner und wichtige negative Kontakte bleiben bei vielen Sichtkontakten erhalten',()=>{
  const a=memory(4),b=memory(5)
  assert.equal(a.relationship(5).state,'Befreundet')
  assert.equal(b.relationship(4).state,'Befreundet')
  greet(a,1,0,0,true)
  a.record({id:2,kind:'collision',driver:33,vehicle:'TG 1',time:1})
  a.record({id:3,kind:'collision',driver:null,vehicle:'TG 2',owner:34,time:2})
  assert.equal(a.relationship(33).state,'Abgeneigt')
  assert.equal(a.relationship(34).state,'Unbekannt')
  assert.equal(a.relation.danger,0)
  for(let person=6;person<32;person++)
    a.record({id:person,kind:'contact',time:person,person})
  assert.equal(a.contacts.size,MEMORY.contacts)
  assert.ok(a.contact(0) && a.contact(5) && a.contact(33))
  assert.ok(a.events.length<=MEMORY.events)
  a.reset()
  assert.equal(a.relationship(5).state,'Befreundet')
  assert.equal(a.relationship(33).state,'Unbekannt')
})

test('Ablehnung wird nur bei einem ausdrücklich negativen Erlebnis gewertet',()=>{
  const m=memory(1)
  m.social({id:1,person:30,time:0,greeted:false})
  assert.equal(m.relationship(30).state,'Unbekannt')
  m.social({id:2,person:30,time:1,negative:true})
  assert.equal(m.relationship(30).state,'Distanziert')
  m.social({id:3,person:30,time:40,negative:true})
  assert.ok(m.relationship(30).distrust>15)
  assert.ok(m.relationship(30).anger>0)
  assert.equal(m.relationship(30).negative,2)
  assert.equal(m.relationship(30).greetings,0)
})

test('G darf weder denselben Besuch mehrfach belohnen noch einen Angriff tilgen',()=>{
  const m=new NpcMemory(personalities.lady)
  const attack=m.record({id:1,kind:'attack',person:'player',time:0})
  m.sight={visit:{offence:true}}
  assert.equal(greet(m,2,'player',5),undefined)
  m.sight.visit={}
  assert.ok(greet(m,3,'player',10))
  assert.equal(m.relationship('player'),m.relation)
  assert.equal(m.sight.visit.reward,true)
  assert.equal(m.relation.greetings,1)
  assert.ok(m.relation.trust>0 && m.relation.danger>60)
  assert.equal(attack.relief,1)
  for(let i=4;i<104;i++) greet(m,i,'player',10+i)
  assert.equal(m.relation.greetings,1)
  for(let i=104;i<208;i++) {
    m.sight.visit={}
    greet(m,i,'player',10+i)
  }
  assert.equal(m.relation.greetings,3)
  assert.ok(m.events.includes(attack))
  assert.equal(attack.relief,1)
  m.reset()
  for(let i=0;i<20;i++) greet(m,i,'player',i*80)
  assert.ok(m.relation.trust>0 && m.relation.trust<=RELATIONSHIPS.greetingTrust)
})

test('Gleiche bekannte Personen und Werte bei 30, 60 und 120 Hz',()=>{
  function simulate(hz) {
    const m=memory(8)
    for(let i=0;i<=100*hz;i++) {
      const t=i/hz
      m.advance(t)
      if(t===0 || t===58) greet(m,t,9,t,true)
      if(t===20) m.social({id:2,person:7,time:t,negative:true})
      if(t===44) greet(m,3,'player',t)
    }
    return [m.relationship(9),m.relationship(7),m.relationship('player')]
  }
  assert.deepEqual(simulate(30),simulate(60))
  assert.deepEqual(simulate(30),simulate(120))
})
