import assert from 'node:assert/strict'
import test from 'node:test'
import { CollisionWorld } from '../src/collision.js'
import { NpcHealth } from '../src/combat.js'
import { personalities } from '../src/personality.js'
import { createRoutine } from '../src/npcRoutine.js'
import { PersonContacts } from '../src/personContacts.js'
import { NpcSocial } from '../src/npcSocial.js'
import { freeHand,spaceFor,visible,canGreet } from '../src/npcSocialRules.js'
import { socialLines } from '../src/npcDebug.js'
import { Player } from '../src/player.js'
import { footpaths } from '../src/footpaths.js'

function scene(hz=60) {
  const player=new Player()
  player.reset({x:2,z:12,yaw:0})
  const world=new CollisionWorld(),contacts=new PersonContacts()
  const s={player,world,subject:player,follow:{yaw:0},people:{contacts,people:[],vehicles:[]},
    rest:{time:0,shop:{queue:{slots:[]},duty:{remaining:12},visits:new Map()}},
    employee:{},scooterNPC:{},interactions:{},buses:[]}
  function person(id,x,z,yaw=0) {
    const p={x,z,y:0,yaw,gait:0},h=new NpcHealth(p,{...p},{personality:personalities.citizens[id]})
    h.memory.sight={visible:false,recognized:false}
    const c={pose:p,health:h,route:[],node:0,direction:1}
    h.routine=createRoutine(h,0,733,c)
    h.routine.needs.pressure=.1
    return h
  }
  const a=person(0,2,10),b=person(1,4,10,-Math.PI/2),c=person(9,3,8.6)
  const people=[a,b,c]
  s.memories={time:0,people}
  const social=s.social=new NpcSocial(s)
  const run=(seconds,press=false)=>{
    for(let i=0;i<Math.round(seconds*hz);i++) {
      s.rest.time=s.memories.time+=1/hz
      for(const h of people) h.memory.advance(s.memories.time)
      contacts.index(people)
      social.update(1/hz,press && !i)
    }
  }
  for(const h of people) h.social.scan=Infinity
  contacts.index(people)
  const know=(group=people)=>{
    for(const h of group) for(const peer of group) if(h!==peer)
      h.memory.social({id:'Anfang',person:peer.personality.index,greeted:true,activity:true})
  }
  function pair() {
    player.position.set(0,0,14)
    a.pose.yaw=Math.PI/2
    know()
    social.random=()=>.01
    return social.start(a,b)
  }
  return {s,player,a,b,c,world,social,run,know,pair}
}

for(const hz of [30,60,120]) {
  test(hz+' Hz · G, kurze Antwort, Pause, Sperre und Reset',()=>{
    const {social,a,run,player,s}=scene(hz)
    social.random=()=>.1
    run(.2)
    assert.equal(social.target,a)
    run(.4,true)
    assert.equal(player.socialPose.gesture,'raise')
    const t=social.time,p=player.socialPose.progress
    social.update(0,true)
    assert.equal(social.time,t)
    assert.equal(player.socialPose.progress,p)
    run(.38,true)
    assert.equal(a.socialPose.gesture,'nod')
    assert.equal(a.social.meeting,player.social.meeting)
    run(2)
    assert.equal(social.stats.answered,1)
    assert.equal(a.memory.relation.greetings,1)
    assert.ok(a.memory.relation.trust>0)
    assert.equal(player.punch,null)
    run(24,true)
    // Sperre gilt pro Paar. Eine andere Person bleibt ansprechbar.
    assert.notEqual(social.target,a)
    assert.ok(social.target && social.target!==a)
    assert.equal(social.stats.started,1)
    assert.match(socialLines(a,s.memories.time).join(' '),/Sympathie/)
    social.reset()
    assert.equal(a.social.locks.size,0)
    assert.equal(player.socialPose,null)
    assert.equal(social.active.size,0)
  })
  test(hz+' Hz · Rollenwechsel, dritter Gast, individueller Abschied, weitergehen',()=>{
    const {social,a,b,c,run,pair}=scene(hz)
    const e=pair()
    assert.equal(social.start(c,b),null)
    run(2.5)
    assert.equal(e.stage,'talk')
    assert.equal(e.speaker,a)
    assert.equal(a.socialHold,b.pose)
    run(1.6)
    assert.equal(e.speaker,b)
    assert.equal(c.social.meeting,e)
    assert.equal(social.active.size,1)
    run(4.3)
    assert.equal(c.social.meeting,null)
    assert.equal(a.social.meeting,e)
    run(4)
    assert.equal(social.active.size,0)
    assert.equal(a.memory.relationship(1).greetings,2)
    for(const h of [a,b,c]) {
      assert.equal(h.socialHold,null)
      assert.equal(h.socialPose,null)
    }
  })
  test(hz+' Hz · bekannter Besucher darf antworten oder weitergehen',()=>{
    for(const respond of [false,true]) {
      const {a,social,player,run}=scene(hz)
      a.memory.social({id:'früher',person:'player',greeted:true})
      a.memory.sight.recognized=true
      a.social.scan=0
      social.random=()=>0
      run(.6)
      assert.equal(social.target,a)
      assert.equal(player.socialPose,null)
      run(.6,respond)
      assert.equal(!!player.socialPose,respond)
      run(4)
      assert.equal(social.stats.answered,Number(respond))
      assert.equal(social.active.size,0)
    }
  })
}

test('Unbekannte und verärgerte Personen können den Gruss ignorieren',()=>{
  for(const attack of [false,true]) {
    const {social,a,run}=scene()
    if(attack) a.memory.record({id:'Angriff',person:'player',kind:'attack'})
    social.random=()=>.99
    run(1.1,true)
    assert.ok(['refuse','away','look'].includes(a.socialPose.gesture))
    run(3)
    assert.equal(social.stats.answered,0)
    assert.equal(a.memory.relation.greetings,0)
    assert.equal(a.memory.relation.trust,0)
    assert.equal(!!a.memory.relation.fear,attack)
  }
})

test('Wand, Fahrzeug, Etagen, abgewandtes Gesicht und kleine Kamerabewegungen',()=>{
  const {s,social,a,b,player,world,run}=scene()
  const remove=world.box(2,11,1,.15,3)
  assert.equal(visible(s,a,player),false)
  remove()
  world.playerVehicle={spec:{halfLength:.5,halfWidth:.88,height:1.9},position:{x:2,y:0,z:11},yaw:0}
  assert.equal(visible(s,a,player),false)
  world.playerVehicle=null
  a.pose.y=3
  assert.equal(visible(s,a,player),false)
  a.pose.y=0
  b.pose.yaw=0
  b.pose.x=2.24
  run(.2)
  assert.equal(social.target,a)
  s.follow.yaw=-.14
  run(.2)
  assert.equal(social.target,a)
  a.pose.yaw=Math.PI
  run(.2)
  assert.equal(social.target,b)
})

test('Sitzend, Hand am Gegenstand, Übergang, Kampf und Fahrzeug',()=>{
  const {s,a,player,run}=scene()
  player.interaction={phase:'SEATED',mode:'sit'}
  a.pose.prop='bag'
  assert.equal(freeHand(s,a),'left')
  a.pose.activity='serve'
  assert.equal(freeHand(s,a),'none')
  run(.3,true)
  assert.equal(player.socialPose.seated,true)
  player.interaction.stopping=true
  run(.1)
  assert.equal(a.social.meeting,null)
  player.interaction=null
  for(const key of ['jumped','swimming','hurt','guard','punch','approach','ride','parachute']) {
    player[key]=1
    assert.equal(!!canGreet(s),false,key)
    player[key]=0
  }
  s.driving=true
  assert.equal(!!canGreet(s),false)
})

for(const reason of ['Schlag','bewusstlos','Hupe','Abschnitt','Sichtverlust','Arbeit']) {
  test('Gemeinsamer Abbruch · '+reason,()=>{
    const {a,b,s,social,world,pair,run}=scene()
    pair()
    run(2.4)
    assert.ok(a.socialHold && b.socialHold)
    if(reason==='Schlag') b.state='HIT_REACTION'
    if(reason==='bewusstlos') b.hp=0
    if(reason==='Hupe') a.notice={age:0,duration:1}
    if(reason==='Abschnitt') s.interactions.chunks={ready:()=>false}
    if(reason==='Sichtverlust') world.box(3,10,.1,1,3)
    if(reason==='Arbeit') { s.employee.health=b;s.rest.shop.queue.length=1 }
    run(.3)
    assert.equal(social.active.size,0)
    assert.equal(social.stats.interrupted,1)
    for(const h of [a,b]) assert.ok(!h.socialPose && !h.socialHold && !h.social.meeting)
  })
}
test('Sperrflächen, Zeitbudget und Abstand bestimmen den Gesprächsort',()=>{
  const {s,a,b}=scene()
  assert.ok(spaceFor(s,[a,b]))
  b.pose.x=2.52
  assert.equal(spaceFor(s,[a,b]),false)
  b.pose.x=4
  a.routine.citizen.route=[{cross:true}]
  assert.equal(spaceFor(s,[a,b]),false)
  a.routine.citizen.route=[]
  a.routine.deadline=.2
  assert.equal(spaceFor(s,[a,b]),false)
})

test('Auch zwei weitere Bekannte bilden aus dem Gruss ein Gehpaar auf demselben Weg',()=>{
  const {s,social,a,b,player,run,know}=scene()
  const route=footpaths[1],node=40,q=route[node]
  player.position.set(q.x+3,q.y,q.z+4)
  s.rest.system={objects:new Map()}
  s.rest.states=new Map([[a,a.routine],[b,b.routine]])
  for(const [i,h] of [a,b].entries()) {
    Object.assign(h.routine.citizen,{route,node,direction:-1})
    Object.assign(h.pose,{x:q.x,y:q.y,z:q.z+(i?.7:-.7),yaw:i?Math.PI:0})
  }
  s.people.obstacles=[a.pose,b.pose]
  know([a,b])
  a.social.scan=0
  social.random=()=>.05
  run(3)
  assert.equal(social.stats.answered,1)
  assert.equal(a.social.meeting.stage,'talk')
  run(4)
  assert.equal(a.social.meeting.stage,'walk')
  assert.ok(a.routine.citizen.companion && b.routine.citizen.companion)
  social.reset()
  for(const h of [a,b]) assert.ok(!h.routine.citizen.companion && !h.social.meeting)
})

test('Sitzende Gesprächspartner respektieren die Restdauer und das Aufstehen',()=>{
  const {a,b,pair,s,run}=scene()
  pair()
  a.pose.interaction={mode:'sit',phase:'SEATED',slot:{y:.53},progress:1,duration:12,time:2}
  assert.ok(spaceFor(s,[a,b]))
  run(2.5)
  assert.equal(a.social.meeting.stage,'talk')
  a.pose.interaction.stopping=true
  run(.1)
  assert.equal(b.socialHold,null)
  assert.equal(a.social.meeting,null)
})
