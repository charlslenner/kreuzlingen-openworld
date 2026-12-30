import test from 'node:test'
import assert from 'node:assert/strict'
import { NpcHealth } from '../src/combat.js'
import { personalities } from '../src/personality.js'
import { NpcEncounters } from '../src/npcEncounters.js'
import { observe } from '../src/npcPerception.js'
import { eventVisible } from '../src/npcSocialEvents.js'
import { CollisionWorld } from '../src/collision.js'
import { Session } from '../src/session.js'
import { PersonContacts } from '../src/personContacts.js'
import { Scooter } from '../src/scooter.js'
import { worldY } from '../src/terrain.js'
import { createFleet } from '../src/fleet.js'

function health(personality,x=0,z=0,yaw=0) {
  const p={x,y:0,z,yaw}
  const h=new NpcHealth(p,{...p},{personality})
  h.routine={citizen:{pose:p,health:h}}
  return h
}

function scene(hz=60,peerProfile=personalities.citizens[7]) {
  const world=new CollisionWorld(),bike=new Scooter(world,{x:40,z:40,yaw:0})
  const s=new Session(world,{reset(){}},{setMode(){}},bike)
  const h=health(personalities.citizens[10]),peer=health(peerProfile,-4,24)
  const rider=health(personalities.rider,40,40),employee=health(personalities.employee,30,40)
  rider.tripState='AT_HOME'
  const npcs=[h,peer,employee,rider]
  s.scooterNPC={health:rider}
  s.employee={health:employee}
  s.people={people:npcs.map(h=>h.routine.citizen),contacts:new PersonContacts()}
  s.vehicles=[s.car,s.huracan,s.vrod,bike]
  s.rest={states:new Map(npcs.map(h=>[h,h.routine])),shop:{visits:new Map()}}
  s.player.reset({x:3,z:-7,yaw:0})
  for(const [i,v] of s.vehicles.entries()) {
    v.removeFootprint?.()
    v.position.set(80+i*10,0,40)
    v.yaw=0
  }
  s.memories=new NpcEncounters(s)
  function run(duration,step) {
    for(let i=0;i<Math.round(duration*hz);i++) {
      step?.(i/hz)
      s.people.vehicles=s.vehicles.map(car=>({car,speed:Math.abs(car.speed)}))
      s.people.contacts.index(npcs.filter(h=>!h.routine.citizen.car && h!==rider))
      s.memories.update(1/hz)
    }
  }
  return {h,peer,employee,s,run,world,m:h.memory,c:h.routine.citizen}
}

for(const hz of [30,60,120]) {
  test(hz+' Hz · Dank erst nach echter Freigabe, derselbe Vortritt genau einmal',()=>{
    const {s,h,c,m,run}=scene(hz)
    const v=s.vehicle=s.car
    v.state='PLAYER_CONTROLLED'
    c.route=[{x:-3,z:0,cross:true},{x:4,z:0}]
    c.node=0
    c.direction=1
    c.looking=.2
    Object.assign(h.pose,{x:-3,yaw:.35})
    run(1,t=>{
      v.speed=5-5*t
      v.position.set(0,0,6.5-5*t+2.5*t*t)
    })
    v.speed=0
    run(1)
    assert.ok(!m.events.length && h.socialEvent?.kind!=='yield')
    c.crossing=h.crossing=true
    c.looking=0
    run(4,t=>{h.pose.x=-3+1.5*t})
    c.crossing=h.crossing=false
    run(.2)
    assert.equal(m.events.length,1)
    assert.equal(h.socialEvent.kind,'yield')
    assert.equal(h.socialEvent.id,m.events[0].id)
    assert.equal(h.socialEvent.gesture,'thanks')
    assert.ok(eventVisible(s,h,h.socialEvent))
    const seen={...h.socialEvent.target}
    h.pose.yaw=Math.atan2(h.pose.x-v.position.x,h.pose.z-v.position.z)
    v.position.z+=.5
    assert.ok(eventVisible(s,h,h.socialEvent))
    assert.deepEqual(h.socialEvent.target,seen)
    const until=h.socialEvent.expires
    s.memories.update(0)
    assert.equal(h.socialEvent.expires,until)
    run(5)
    assert.equal(h.socialEvent,null)
    assert.equal(m.events.length,1)
  })

  test(hz+' Hz · Tiefflug hat eine eigene Sichtlinie, ein Begleiter braucht eigene Sicht',()=>{
    const {s,world,h,m,run,peer}=scene(hz)
    const heli=s.helicopter
    Object.assign(heli,{grounded:false,speed:5,altitude:9})
    heli.position.set(0,9,8)
    assert.equal(observe(h,heli.position,world),null)
    const roof=world.box(0,2,5,3,5)
    run(.9)
    assert.equal(h.socialEvent,null)
    roof()
    run(.8)
    const event=h.socialEvent
    assert.equal(event.vehicle,'MH-6M')
    assert.equal(event.gesture,'point')
    assert.ok(event.target.y>worldY(h.pose)+8)
    assert.equal(eventVisible(s,peer,event),false)
    Object.assign(peer.pose,{x:1,z:0})
    heli.position.z=7
    assert.ok(eventVisible(s,peer,event))
    assert.equal(event.target.z,7)
    heli.position.y=heli.altitude=42
    assert.equal(eventVisible(s,h,event),false)
    h.socialEvent=null
    run(4)
    assert.equal(h.socialEvent,null)
    assert.equal(m.relation.fame,0)
    assert.equal(m.vehicle('MH-6M'),null)
  })
}

test('Auffällige Fahrzeuge auch parkiert genau einmal betrachten, verdeckte Fahrzeuge ignorieren',()=>{
  for(const [name,id] of [['car','Mustang'],['huracan','Huracán'],['vrod','V-Rod'],['bike','Sportmotorrad']]) {
    const {s,world,h,m,run}=scene()
    const v=s[name]
    v.position.set(0,0,5)
    const wall=world.box(0,3,8,.2,3)
    run(.75)
    assert.equal(h.socialEvent,null)
    wall()
    run(.8)
    assert.equal(h.socialEvent?.vehicle,id)
    assert.equal(h.socialEvent.gesture,'point')
    assert.ok(eventVisible(s,h,h.socialEvent))
    v.position.x=1
    assert.ok(eventVisible(s,h,h.socialEvent))
    assert.equal(h.socialEvent.target.x,1)
    assert.equal(m.relation.fame,0)
    assert.equal(m.events.length,0)
    h.socialEvent=null
    run(35)
    assert.equal(h.socialEvent,null)
    assert.equal(m.events.length,0)
  }
})

test('Eine unmittelbare Gefahr verdrängt Neugier, nach dem zweiten Hupen folgt Ärger',()=>{
  const {s,h,m,run}=scene()
  const v=s.vehicle=s.car
  v.state='PLAYER_CONTROLLED'
  v.position.set(0,0,4)
  run(1)
  assert.equal(h.socialEvent.priority,'attention')
  for(let i=0;i<2;i++) {
    v.horn=.2
    run(.2)
    v.horn=0
    run(.6)
    assert.equal(h.socialEvent.priority,'danger')
    assert.equal(h.socialEvent.id,m.events[0].id)
  }
  assert.equal(h.socialEvent.gesture,'angry')
  assert.equal(m.events.length,2)
  s.memories.reset()
  assert.equal(h.socialEvent,null)
  assert.equal(m.events.length,0)
})

test('Ein Kunde wird erst nach abgeschlossener Bezahlung verabschiedet',()=>{
  const {s,h,employee,run}=scene()
  Object.assign(employee.pose,{x:0,z:-1.3})
  const visit={paid:false,stage:'Anstehen'}
  s.rest.shop.visits.set(h,visit)
  run(1)
  assert.equal(employee.socialEvent,null)
  Object.assign(visit,{paid:true,stage:'Kasse verlassen'})
  run(.5)
  assert.equal(employee.socialEvent.gesture,'bye')
  assert.ok(eventVisible(s,employee,employee.socialEvent))
  employee.socialEvent=null
  run(2)
  assert.equal(employee.socialEvent,null)
})

test('Lenker erkennt einen Bekannten im Stand, bei der Abfahrt endet der Blick',()=>{
  const {s,h,peer,run,m,c}=scene()
  const v=c.car=s.car
  v.driver=c
  v.position.set(0,0,4)
  Object.assign(peer.pose,{x:.2,z:0})
  m.social({id:1,person:peer.personality.index,time:0,greeted:true})
  run(.7)
  assert.equal(h.socialEvent.gesture,'nod')
  assert.ok(eventVisible(s,h,h.socialEvent))
  v.speed=1
  assert.equal(eventVisible(s,h,h.socialEvent),false)
})

test('Nur zuverlässig erkannte TG-Lenker erhalten nach einer Gefahr eine persönliche Wertung',()=>{
  for(const identified of [false,true]) {
    const {s,h,peer,run,m}=scene(60,personalities.citizens[20])
    const car=createFleet()[0]
    s.fleet=[car]
    s.vehicles.push(car)
    car.driver=peer.routine.citizen
    car.driver.car=car
    car.yaw=0
    car.speed=identified?5:12
    car.velocity.set(0,0,-car.speed)
    run(.9,t=>car.position.set(0,0,3+(.9-t)*car.speed))
    s.vehicleRecognition.pass(h,car,car.speed)
    run(.1)
    const e=m.events[0]
    assert.equal(e.kind,'near')
    assert.ok(m.vehicle(e.vehicle).risk>0)
    assert.equal(e.driver,identified?20:null)
    assert.equal(m.relationship(20).negative,identified?1:0)
    assert.equal(m.relationship(20).distrust>0,identified)
    assert.equal(m.relationship(20).fear>0,identified)
    assert.equal(m.relation.distrust,0)
    assert.equal(peer.memory.relationship(10).negative,0)
    assert.equal(h.active,false)
  }
})

test('Freigegebener Engpass, besorgter Blick nach Sturz und unverändertes Wissen',()=>{
  const {h,peer,run,c,m}=scene()
  Object.assign(peer.pose,{x:0,z:1})
  c.blocked=.35
  run(.5)
  assert.equal(h.socialEvent,null)
  c.blocked=0
  peer.pose.x=.7
  h.pose.z=1
  run(.5)
  assert.equal(h.socialEvent.gesture,'thanks')
  peer.pose.z=3
  peer.fall=.6
  run(.5)
  assert.equal(h.socialEvent.kind,'fall')
  assert.equal(h.socialEvent.gesture,'lean')
  assert.equal(m.relation.danger,0)
  assert.equal(h.active,false)
})
