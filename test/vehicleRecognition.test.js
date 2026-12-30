import test from 'node:test'
import assert from 'node:assert/strict'
import { CollisionWorld } from '../src/collision.js'
import { Session } from '../src/session.js'
import { Pedestrians } from '../src/pedestrians.js'
import { createFleet } from '../src/fleet.js'
import { Scooter } from '../src/scooter.js'
import { alignVehicle } from '../src/roadSurface.js'
import { NpcHealth } from '../src/combat.js'
import { personalities } from '../src/personality.js'
import { driverId,vehicleId } from '../src/vehicleIdentity.js'
import { VehicleRecognition } from '../src/vehicleRecognition.js'
import { resolveTrafficContacts } from '../src/vehicleContacts.js'

function scene(hz=60) {
  const world=new CollisionWorld(),bike=new Scooter(world,{x:50,z:50,yaw:0})
  const s=new Session(world,{reset(){},switchMode(){}},{setMode(){},drive:()=>({})},bike)
  const rider=new NpcHealth({x:0,z:4,y:0,yaw:0},{},{personality:personalities.rider})
  rider.tripState='AT_HOME'
  s.scooterNPC={health:rider}
  s.fleet=createFleet()
  s.people=new Pedestrians(null,world,s.fleet,[()=>rider.tripState==='AT_HOME'?null:rider])
  s.vehicles=[s.car,s.bike,...s.garage,...s.kicks,...s.fleet]
  const vr=new VehicleRecognition(s)
  const c=s.people.people[1],h=c.health,m=h.memory,v=s.car
  for(const person of s.people.people) {
    Object.assign(person.pose,{x:180+person.id,z:0,y:0,yaw:0})
    person.wait=99
  }
  for(const [i,car] of s.fleet.entries()) car.position.set(110+i*7,0,10)
  Object.assign(c.pose,{x:0,z:0})
  v.removeFootprint?.()
  v.position.set(0,0,4)
  v.yaw=0
  v.state='PLAYER_CONTROLLED'
  s.vehicle=v
  let frame=0
  function run(seconds,move=()=>{},physics=false) {
    for(let i=0;i<Math.round(seconds*hz);i++) {
      move(i/hz)
      world.playerVehicle=s.vehicle
      if(physics) s.people.update(1/hz,s)
      else {
        s.people.refresh()
        s.people.contacts.index(s.people.bodies)
        s.people.vehicles=s.vehicles.map(car=>({car,speed:Math.abs(car.speed)}))
      }
      vr.update(++frame/hz)
    }
  }
  return {s,c,h,m,v,vr,run,rider,world}
}

test('Alle 25 Strassenfahrzeuge behalten ihre Identität auch bei vertauschter Reihenfolge',()=>{
  const {s}=scene()
  s.buses=[{},{},{}]
  const all=[...s.vehicles,...s.buses]
  const ids=all.map(v=>vehicleId(s,v))
  assert.equal(new Set(ids).size,25)
  assert.ok(ids.every(Boolean))
  s.kicks.reverse()
  s.buses.reverse()
  s.fleet.reverse()
  assert.deepEqual(all.map(v=>vehicleId(s,v)),ids)
  assert.deepEqual(s.fleet.slice(0,2).map(v=>driverId(s,v)),[34,33])
})

test('Der Busfahrgast, der Spieler im Türbereich und der aufsteigende Motorradfahrer lenken nicht',()=>{
  const {s,v,rider}=scene()
  assert.equal(driverId(s,v),'player')
  for(const exiting of [false,true]) {
    s.transition={exiting}
    assert.equal(driverId(s,v),null)
  }
  s.transition=null
  s.buses=[s.vehicle={}]
  assert.ok(s.driving && s.passenger)
  assert.equal(driverId(s,s.vehicle),null)
  s.vehicle=null
  s.bike.state='NPC_DRIVING'
  rider.tripState='MOUNT_HOMEWARD'
  assert.equal(driverId(s,s.bike),null)
  rider.tripState='DRIVE_TO_TAMOIL'
  assert.equal(driverId(s,s.bike),32)
  s.bike.state='PARKED'
  assert.equal(driverId(s,s.bike),null)
})

for(const hz of [30,60,120]) {
  test(hz+' Hz · Fussgänger prüft den Streifen und geht nach dem Halt selbstständig los',()=>{
    const {c,v,m,run}=scene(hz)
    c.route=[{x:-3,y:0,z:0,cross:true},{x:4,y:0,z:0}]
    c.node=0
    c.wait=0
    c.direction=1
    c.pose.x=-3
    c.pose.yaw=Math.PI/2
    run(6,t=>{
      v.speed=Math.max(0,4.5-3*t)
      v.position.z=4+1.5*Math.max(0,1.5-t)**2
    },true)
    assert.equal(c.node,1)
    assert.equal(m.events.length,1)
    assert.equal(m.events[0].kind,'yield')
    assert.equal(m.events[0].vehicle,'Mustang')
  })

  test(hz+' Hz · Einmalige schnelle Vorbeifahrt, Wiedererkennung nur des Mustangs',()=>{
    const {s,v,m,h,run}=scene(hz)
    v.speed=15
    v.position.x=v.spec.halfWidth+.58
    run(1,t=>{v.position.z=7-15*t},true)
    assert.equal(m.events.length,1)
    assert.equal(m.events[0].kind,'near')
    assert.equal(m.events[0].vehicle,'Mustang')
    assert.equal(m.events[0].driver,null)
    assert.equal(m.relation.fame,0)
    assert.ok(m.vehicle('Mustang').risk>20)
    assert.equal(h.hp,100)
    v.speed=0
    v.position.z=-30
    run(5)
    s.vehicle=s.huracan
    s.vehicle.position.set(0,0,4)
    run(.75)
    assert.equal(m.reaction,null)
    s.vehicle=v
    s.huracan.position.set(0,0,30)
    v.position.set(1,0,5)
    run(.6)
    assert.equal(m.reaction?.vehicleId,'Mustang')
    assert.equal(m.stats.recognized,1)
    assert.equal(m.events.length,1)
  })

  test(hz+' Hz · Gefahr, Ausweichbewegung und nachfolgender Kontakt ergeben nur einen Vorfall',()=>{
    const {s,v,vr,h,m,run}=scene(hz)
    v.speed=13
    run(.1,()=>{},true)
    vr.pass(h,v,13)
    run(.55,t=>{v.position.z=4-13*t},true)
    assert.equal(m.events.length,1)
    assert.equal(m.events[0].kind,'collision')
    assert.equal(m.events[0].vehicle,'Mustang')
    assert.equal(m.events[0].knockout,true)
    assert.equal(m.stats.upgraded,1)
    assert.equal(h.hp,0)
    s.vehicle=v
    v.horn=.1
    run(1)
    assert.equal(m.events.length,1)
    h.reset()
    assert.equal(m.events[0].kind,'collision')
  })

  test(hz+' Hz · Gewährter Vortritt erst nach beobachteter Annäherung, Halt und Passage',()=>{
    for(const action of ['warten','parkieren','weiterfahren','anhalten']) {
      const {c,v,m,run}=scene(hz)
      c.route=[{x:-3,z:0,cross:true},{x:4,z:0}]
      c.node=0
      c.direction=1
      c.looking=.2
      c.pose.x=-3
      c.pose.yaw=.35
      run(1,t=>{
        v.speed=action==='parkieren'?0:5-5*t
        v.position.z=action==='parkieren'?4:6.5-5*t+2.5*t*t
      })
      v.speed=0
      v.position.z=4
      run(1)
      assert.equal(m.events.length,0)
      if(action!=='warten') {
        c.crossing=true
        c.looking=0
        run(4,t=>{
          c.pose.x=-3+1.5*t
          if(action==='weiterfahren') v.speed=1
        })
      }
      if(action!=='anhalten') assert.equal(m.events.length,0,action)
      else {
        assert.equal(m.events.length,1)
        assert.equal(m.events[0].kind,'yield')
        assert.equal(m.events[0].driver,'player')
        assert.ok(m.relation.trust>3)
      }
    }
  })
}

test('Ohne Sicht keine Fahrerzuordnung, wiederholte nah sichtbare Hupen erzeugen Ärger',()=>{
  for(const obstacle of ['Wand','Rücken','freier Blick']) {
    const {world,c,v,m,run}=scene()
    if(obstacle==='Wand') world.box(0,2,6,.2,3)
    if(obstacle==='Rücken') c.pose.yaw=Math.PI
    run(1)
    for(let n=1;n<=3;n++) {
      v.horn=.16
      run(.2)
      v.horn=0
      run(.6)
      assert.equal(m.events.length,n)
      if(obstacle==='freier Blick') {
        assert.equal(m.events[0].driver,'player')
        assert.equal(m.events[0].repeated,n>1)
      } else {
        assert.equal(m.events[0].vehicle,null)
        assert.equal(m.events[0].driver,null)
        assert.equal(m.events[0].repeated,false)
        assert.equal(m.events[0].z,c.pose.z)
      }
    }
    assert.equal(m.relation.anger>10,obstacle==='freier Blick')
  }
})

test('Unvollständige oder weit entfernte Kollisionsdaten erlauben keine Sicht durch fehlende Wände',()=>{
  for(const hidden of ['zu weit','nicht geladen']) {
    const {s,v,vr,h,m,run}=scene()
    if(hidden==='zu weit') {
      s.vehicle=null
      s.player.position.z=500
    } else s.chunks={ready:()=>false}
    run(.7)
    v.horn=.16
    vr.pass(h,v,8)
    run(.2)
    assert.equal(m.events.length,0)
  }
})

test('Bisherige Fahrten bleiben beim früheren Lenker, auch bei Wechsel am selben Wagen',()=>{
  const {s,v,m,run}=scene()
  const car=s.fleet[0]
  v.position.z=30
  car.position.set(0,0,4)
  car.yaw=0
  run(.8)
  car.horn=.16
  run(.2)
  car.horn=0
  const event=m.events[0]
  assert.equal(event.driver,20)
  car.driver.leave({x:-2,y:0,z:.3,side:-1})
  s.vehicle=car
  car.state='PLAYER_CONTROLLED'
  run(.8)
  car.horn=.16
  run(.2)
  assert.equal(m.events[0].driver,'player')
  assert.equal(m.events[0].repeated,false)
  assert.equal(event.driver,20)
  assert.equal(event.player,false)
})

test('Ein schneller Gegenverkehr sieht das Fahrzeug, aber nicht sicher den Lenker',()=>{
  const {s,v,run}=scene()
  const car=s.fleet[0],h=car.driver.health
  car.position.set(0,0,-.5)
  car.yaw=Math.PI
  car.velocity.set(0,0,9)
  run(.6)
  v.horn=.16
  run(.2)
  assert.equal(h.memory.events[0].vehicle,'Mustang')
  assert.equal(h.memory.events[0].driver,null)
})

test('Erst die abgeschlossene Übernahme zählt, sichtbarer Ausstieg ist ein eigenes Erlebnis',()=>{
  for(const cancelled of [true,false]) {
    const {s,v,run,world,c,m}=scene()
    const car=s.fleet[0],owner=car.driver.health
    v.position.z=40
    s.vehicle=null
    car.position.set(0,0,0)
    car.yaw=0
    car.ai=true
    car.state='FOLLOWING'
    alignVehicle(car,car.spec)
    car.syncFootprint(world)
    s.player.reset({x:-1.6,z:.12,yaw:0})
    c.pose.x=-4
    c.pose.yaw=Math.PI/2
    assert.ok(s.interact())
    run(.4,()=>s.update(1/60))
    assert.equal(m.events.length,0)
    if(cancelled) s.cancelTransition()
    run(3,()=>{if(s.transition) s.update(1/60)})
    assert.equal(owner.memory.events.length,cancelled?0:1)
    if(cancelled) continue
    const transfer=owner.memory.events[0]
    assert.equal(transfer.kind,'takeover')
    assert.equal(transfer.vehicle,vehicleId(s,car))
    assert.equal(transfer.owner,20)
    assert.equal(transfer.direct,true)
    assert.equal(transfer.person,'player')
    assert.equal(m.events[0].kind,'takeover')
    assert.equal(m.events[0].direct,false)
    assert.equal(m.events[0].owner,null)
    assert.ok(s.interact())
    run(2.4,()=>{if(s.transition) s.update(1/60)})
    assert.equal(m.events[0].kind,'exit')
    assert.equal(m.events[0].driver,'player')
    assert.equal(m.events.length,2)
  }
})

test('Ein abwesender Motorradbesitzer erkennt die Maschine später ohne Wissen über den Fahrer',()=>{
  const {s,v,rider,run}=scene()
  v.position.z=50
  s.vehicle=s.bike
  s.bike.state='PLAYER_DRIVING'
  s.transition={time:.4,point:{side:-1},exiting:false}
  run(.5)
  s.transition=null
  run(.5)
  assert.equal(rider.memory.events.length,0)
  s.bike.position.set(0,0,8)
  rider.tripState='WALK_TO_SHOP'
  run(1)
  assert.equal(rider.memory.events.length,1)
  assert.equal(rider.memory.events[0].kind,'ownVehicle')
  assert.equal(rider.memory.events[0].vehicle,'Sportmotorrad')
  assert.equal(rider.memory.relation.fame,0)
})

test('Ein echter Fahrzeugimpuls betrifft den sitzenden Lenker, ohne den Spieler zu erraten',()=>{
  const {world,s,v,run}=scene()
  const car=s.fleet[0],h=car.driver.health
  car.position.set(0,0,0)
  car.yaw=Math.PI
  car.speed=0
  v.position.set(0,0,v.spec.halfLength+car.spec.halfLength-.05)
  v.speed=8
  v.velocity.set(0,0,-8)
  assert.ok(resolveTrafficContacts([car,v],world)>0)
  run(.1)
  assert.equal(h.memory.events.length,1)
  assert.equal(h.memory.events[0].kind,'collision')
  assert.equal(h.memory.events[0].vehicle,'Mustang')
  assert.equal(h.memory.events[0].driver,null)
  assert.equal(h.hp,100)
})

test('Der Abgedrängte reagiert auf den einscherenden Wagen, nicht aufs gewohnte Folgen',()=>{
  const {s,v,run}=scene()
  const car=s.fleet[0],h=car.driver.health
  car.position.set(0,0,-2)
  car.yaw=Math.PI
  car.braking=true
  s.traffic={drivers:[{car,blocker:v}]}
  v.position.set(1.8,0,4)
  v.yaw=Math.PI
  v.speed=5
  v.velocity.set(0,0,5)
  run(.5)
  assert.equal(h.memory.events.length,0)
  v.velocity.set(-3,0,4)
  run(.4)
  assert.equal(h.memory.events.length,1)
  assert.equal(h.memory.events[0].kind,'near')
  assert.equal(h.memory.events[0].vehicle,'Mustang')
})

test('Mitfahrt im Postauto und Geräusch einer verdeckten Maschine bleiben ohne Schuldzuweisung',()=>{
  const {s,vr,m,v,run}=scene()
  v.position.z=40
  const bus={position:{x:0,y:0,z:8},speed:6}
  s.buses=[s.vehicle=bus]
  s.vehicles.push(bus)
  run(.5)
  vr.pass(s.people.people[1].health,bus,6)
  run(.3)
  assert.equal(m.events[0].vehicle,'Postauto 923')
  assert.equal(m.events[0].driver,null)
  const bike=s.vehicle=s.bike
  bike.position.set(0,0,-3)
  bike.state='PLAYER_DRIVING'
  bike.velocity.set(0,0,-13)
  bike.speed=13
  run(.6)
  assert.equal(m.events.length,2)
  assert.equal(m.events[0].kind,'noise')
  assert.equal(m.events[0].vehicle,null)
  assert.equal(m.relation.fame,0)
})

test('Der sichtbare Motorradwechsel zählt genau einmal bis zur Rücknahme durch den Besitzer',()=>{
  const {s,v,rider,run}=scene()
  rider.tripState='WALK_TO_SHOP'
  v.position.z=50
  s.bike.position.set(1,0,6)
  s.player.position.set(.35,0,6)
  for(let i=0;i<2;i++) {
    s.vehicle=s.bike
    s.bike.state='PLAYER_DRIVING'
    s.transition={time:.35,point:{side:-1},exiting:false}
    run(.45)
    s.transition=null
    run(.3)
    s.vehicle=null
    s.bike.state='PARKED'
    run(.2)
  }
  const [e]=rider.memory.events
  assert.equal(rider.memory.events.length,1)
  assert.equal(e.kind,'takeover')
  assert.equal(e.owner,32)
  assert.equal(e.person,'player')
})

test('Eine Sichtlücke unmittelbar vor dem Aufprall verliert die erkannte Karosserie nicht',()=>{
  const {v,h,m,vr,run}=scene()
  vr.pass(h,v,9)
  run(.1)
  h.pose.yaw=Math.PI
  vr.contact(h,v,9)()
  run(.1)
  assert.equal(m.events.length,1)
  assert.equal(m.events[0].kind,'collision')
  assert.equal(m.events[0].vehicle,'Mustang')
  assert.equal(m.events[0].driver,null)
})
