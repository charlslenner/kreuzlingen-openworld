import test from 'node:test'
import assert from 'node:assert/strict'
import { Bone,Group,Scene } from 'three'
import { kreisel,loewen } from '../src/area.js'
import { Car } from '../src/car.js'
import { ChunkManager } from '../src/chunks.js'
import { CollisionWorld } from '../src/collision.js'
import { Combat,NPC_STATE } from '../src/combat.js'
import { FLEET_SPECS } from '../src/config.js'
import { createEmployeeNPC } from '../src/employeeNpc.js'
import { Interactions } from '../src/interactions.js'
import { InteractionNpc } from '../src/interactionNpc.js'
import { beforeImpact,blendImpact } from '../src/interactionRecovery.js'
import { NPC_INTERACTIONS } from '../src/interactionConfig.js'
import { Pedestrians } from '../src/pedestrians.js'
import { Player } from '../src/player.js'
import { ScooterTrip } from '../src/scooterNpc.js'
import { shopColliders } from '../src/shopLayout.js'

function setup(t,location=kreisel.platform.point(76,1.34),fleet=[]) {
  const world=new CollisionWorld(),scene=new Scene(),chunks=new ChunkManager(scene,world)
  const player=new Player(),[x,z]=location
  player.reset({x,z,y:0,yaw:0})
  const people=new Pedestrians(null,world,fleet)
  const s={world,people,player,subject:player,buses:[],fleet}
  const sys=s.interactions=new Interactions(s,chunks)
  const rest=s.rest=new InteractionNpc(s)
  chunks.plan(player.position)
  function tick(dt) {
    sys.tick(dt)
    rest.update(dt)
    people.update(dt,s,()=>true,chunks)
  }
  t.after(()=>{rest.reset();sys.reset();people.dispose();chunks.dispose()})
  return {sys,rest,world,player,scene,chunks,tick,people,s}
}

function encourage(rest,health) {
  // Nur die Wartezeit bis zur Entscheidung und den Würfel festlegen.
  // Ziele, Kollisionen und Belegung bleiben vollständig im Spiel.
  const state=rest.state(health)
  state.next=0
  state.random=()=>0
}

function onPlatform(person,u,v=1.08) {
  const [x,z]=kreisel.platform.point(u,v)
  Object.assign(person.pose,{x,z,y:.16,vx:0,vz:0})
}

for(const hz of [30,60,120]) test(hz+' Hz · Passantin auf dem Bärenplatz nimmt Platz und folgt danach wieder ihrem Trottoir',t=>{
  const {sys,rest,people,tick}=setup(t)
  const person=people.people[15],{route,health,pose:p}=person
  const profile=health.personality
  onPlatform(person,57.4)
  person.node=8
  encourage(rest,health)
  const phases=new Set()
  let seated=0
  for(let i=0;i<21*hz;i++) {
    tick(1/hz)
    const action=p.interaction
    if(!action) continue
    phases.add(action.phase)
    assert.ok(action.slot.busStop)
    assert.equal(sys.claims.get(action.slot.id).actor,p)
    if(action.phase==='SEATED') {
      seated+=1/hz
      assert.ok(health.targetHeight<1.24)
    }
  }
  assert.deepEqual([...phases],['APPROACHING','ALIGNING','SITTING_DOWN','SEATED','STANDING_UP','LEAVING'])
  assert.ok(Math.abs(seated-9)<.1)
  assert.equal(person.route,route)
  assert.equal(health.personality,profile)
  assert.equal(health.cancelRest,null)
  assert.ok(person.node>8)
  assert.equal(p.y,.16)
  assert.equal(sys.claims.size,0)
})

test('Gleichzeitige Ankunft auf der Bank respektiert Nachbarn, reservierte Zugänge und ängstliche Personen',t=>{
  const {sys,rest,people}=setup(t)
  const [a,b,,c]=people.people
  for(const [person,u] of [[a,62.15],[b,63],[c,63.85]]) {
    onPlatform(person,u)
    encourage(rest,person.health)
  }
  assert.ok(rest.walker(a,.02,true))
  assert.ok(rest.walker(c,.02,true))
  assert.equal(a.pose.interaction.slot.objectId,c.pose.interaction.slot.objectId)
  assert.notEqual(a.pose.interaction.slot.id,c.pose.interaction.slot.id)
  assert.equal(b.health.personality.type,'fearful')
  assert.equal(rest.walker(b,.02,true),false)
  assert.equal(sys.claims.size,2)
  rest.reset()
  assert.equal(sys.claims.size,0)
  assert.ok(!a.pose.interaction && !c.pose.interaction)
})

function seat(t) {
  const setupData=setup(t)
  const {rest,people,tick}=setupData
  const person=people.people[15],p=person.pose
  onPlatform(person,63)
  encourage(rest,person.health)
  for(let i=0;i<200 && p.interaction?.phase!=='SEATED';i++) tick(1/60)
  assert.equal(p.interaction?.phase,'SEATED')
  const {slot}=p.interaction,yaw=slot.yaw+Math.PI
  const at=(d,u=0)=>({x:p.x+d*Math.sin(yaw)+u*Math.cos(yaw),
    z:p.z+d*Math.cos(yaw)-u*Math.sin(yaw),y:.16,yaw})
  return {...setupData,person,p,at}
}

test('Sitzender Zeuge schaut zur Hupe, reagiert auf eine Schlägerei und beginnt keinen Kampf',t=>{
  const {sys,people,person,p,tick,at}=seat(t)
  people.alert('horn',at(1.8,1.35),1)
  for(let i=0;i<22;i++) tick(1/30)
  assert.ok(Math.abs(p.interaction.glance)>.15)
  assert.equal(p.interaction.phase,'SEATED')
  for(let i=0;i<110;i++) tick(1/30)
  people.alert('punch',at(1.6),1)
  for(let i=0;i<90;i++) tick(1/30)
  assert.equal(sys.claims.size,0)
  assert.equal(person.health.encounter,null)
  assert.equal(person.health.hp,100)
})

for(const hp of [100,20]) test('Ein Fausttreffer erreicht den sitzenden Oberkörper bei '+hp+' HP und gibt den Platz sofort frei',t=>{
  const {sys,people,person,p,player,world,tick,at}=seat(t)
  const health=person.health,combat=new Combat(world,people.targets,people)
  player.reset(at(.93))
  health.hp=hp
  for(let i=0;i<30 && health.hp===hp;i++) {
    combat.update(1/60,player,!i,false)
    tick(1/60)
  }
  assert.equal(health.hp,hp-20)
  assert.equal(health.state,hp===20?NPC_STATE.UNCONSCIOUS:NPC_STATE.HIT_REACTION)
  assert.equal(sys.claims.size,0)
  assert.equal(health.cancelRest,null)
  assert.equal(p.interaction,null)
  assert.equal(p.y,.16)
})

test('Ein Fahrzeugkontakt löst die Belegung und lässt die bestehende Körperreaktion laufen',t=>{
  const {sys,person,p,at}=seat(t)
  const health=person.health
  assert.ok(health.vehicleHit(5,1,0,.2,null,at(.8)))
  assert.equal(sys.claims.size,0)
  assert.equal(p.interaction,null)
  assert.ok(health.impulse)
  assert.ok(health.hp<100)
})

test('Bei einem herannahenden Auto reagiert die Person bereits vor dem Kontakt',t=>{
  const {s,sys,person,p,at,tick}=seat(t)
  const car=s.car=new Car(FLEET_SPECS[0]),approach=at(5.9)
  car.position.copy(approach)
  car.yaw=approach.yaw
  car.speed=7
  for(let i=0;i<6 && p.interaction;i++) tick(1/60)
  assert.equal(p.interaction,null)
  assert.equal(sys.claims.size,0)
  assert.equal(person.health.hp,100)
  assert.equal(person.glance?.car,car)
})

test('Bei Verdrängung den blockierten Ausgang abwarten und den Sitz danach freigeben',t=>{
  const {sys,person,p,player,at,tick}=seat(t)
  player.reset(at(.38))
  for(let i=0;i<15;i++) tick(1/30)
  assert.equal(p.interaction.phase,'STANDING_UP')
  assert.ok(p.interaction.blocked>0)
  player.reset(at(2.4))
  for(let i=0;i<75;i++) tick(1/30)
  assert.equal(sys.claims.size,0)
  assert.equal(person.health.hp,100)
})

test('Durch die Rückwand der Haltestelle wird die sitzende Person nicht getroffen',t=>{
  const {sys,people,person,player,world,tick,at}=seat(t)
  const combat=new Combat(world,people.targets,people)
  const behind=at(-.95)
  player.reset({...behind,yaw:behind.yaw+Math.PI})
  for(let i=0;i<30;i++) {
    combat.update(1/60,player,!i,false)
    tick(1/60)
  }
  assert.equal(person.health.hp,100)
  assert.equal(sys.claims.size,1)
})

test('Sofortige Freigabe nach einem Treffer blendet Körper und Gelenke sichtbar aus dem Sitzen',()=>{
  const root=new Group(),leg=new Bone()
  root.add(leg)
  const health={pose:{interaction:{progress:1,mode:'sit'}}}
  leg.rotation.x=-1.2
  beforeImpact(root,health)
  health.pose.interaction=null
  health.reaction={age:0}
  for(const t of [0,.5,1]) {
    health.reaction.age=t*NPC_INTERACTIONS.impactBlend
    const source=beforeImpact(root,health)
    root.position.z=.6
    leg.rotation.x=0
    blendImpact(source,health)
    assert.ok(Math.abs(root.position.z-.6*t)<1e-5)
    assert.ok(Math.abs(leg.rotation.x+1.2*(1-t))<1e-5)
  }
  assert.equal(beforeImpact(root,health),undefined)
})

test('In der Querung, bei blockiertem Zugang oder ohne geladene Kollision bleibt der Weg vorrangig',t=>{
  const {rest,world,chunks,people,sys}=setup(t)
  const person=people.people[15]
  onPlatform(person,63)
  encourage(rest,person.health)
  person.crossing=true
  assert.equal(rest.walker(person,.03,true),false)
  person.crossing=false
  assert.equal(rest.walker(person,.03,false),false)
  const p=person.pose
  const unblock=world.box(p.x,p.z,1,1,3)
  assert.equal(rest.walker(person,.03,true),false)
  unblock()
  chunks.plan({x:0,z:0})
  encourage(rest,person.health)
  assert.equal(rest.walker(person,.03,true),false)
  assert.equal(sys.claims.size,0)
})

test('Einkauf und Dienst bleiben nach kurzer Ruhe mit der ursprünglichen Person verbunden',t=>{
  const {rest,world,player,scene,chunks,sys}=setup(t,[2,8])
  shopColliders(world)
  const employee=createEmployeeNPC(scene,world,{random:()=>.5})
  employee.rest=rest
  const trip=new ScooterTrip(world,{random:()=>.5})
  trip.rest=rest
  trip.enter('INSIDE_SHOP',20)
  Object.assign(trip.rider,{x:0,z:-5.6,y:0})
  for(const n of [employee,trip]) encourage(rest,n.health)
  let employeeRest=false,riderRest=false,resumed=false
  const dt=1/30
  for(let i=0;i<30*40;i++) {
    sys.tick(dt)
    rest.update(dt)
    employee.update(dt,player.position,player.position,()=>true,null,chunks)
    trip.update(dt,player.position,null,player.position,()=>true,null,chunks)
    const p=employee.health.pose
    if(p.interaction?.phase==='LEANING') employeeRest=true
    if(employeeRest && !p.interaction && p.z>2) resumed=true
    if(trip.rider.interaction?.phase==='LEANING') riderRest=true
    if(trip.state!=='INSIDE_SHOP') {
      assert.ok(i*dt>=19.9)
      assert.ok(!trip.rider.interaction)
    }
  }
  assert.ok(employeeRest && resumed)
  assert.ok(riderRest)
  assert.notEqual(trip.state,'INSIDE_SHOP')
})

function park(t) {
  const car=new Car(FLEET_SPECS[0])
  const {rest,world,tick,sys}=setup(t,loewen.at(375,-10),[car])
  function point(s,d) {
    const [x,z]=loewen.at(s,d)
    return {x,y:0,z}
  }
  const a=point(368.75,-5.73),b=point(369.75,-5.73)
  car.position.set(a.x,0,a.z)
  car.yaw=Math.atan2(a.x-b.x,a.z-b.z)
  car.ai=false
  car.stop()
  car.state='PARKED'
  car.syncFootprint(world)
  const driver=car.driver
  const door={...point(368.75,-7.42),side:1}
  assert.ok(driver.beginWalk(door,point(365.35,-7.65)))
  driver.walkBack.pause=19
  encourage(rest,driver.health)
  for(let i=0;i<10*30 && driver.pose.interaction?.phase!=='LEANING';i++) tick(1/30)
  assert.equal(driver.pose.interaction?.phase,'LEANING')
  assert.equal(driver.pose.interaction.slot.vehicle,car)
  assert.equal(car.returningDriver,driver)
  return {tick,sys,driver,car,door}
}

test('Lenker lehnt sich beim Parkhalt auf der Trottoirseite ans eigene Auto und steigt wieder ein',t=>{
  const {tick,driver,car,door}=park(t)
  for(let i=0;i<30*30 && !driver.readyToBoard(door);i++) tick(1/30)
  assert.ok(driver.board(car))
  assert.equal(car.driver,driver)
})

test('Wird das Auto bewegt, endet das Anlehnen und die bisherige Person bleibt zu Fuss',t=>{
  const {tick,driver,car,sys}=park(t)
  car.position.x+=.6
  tick(1/30)
  assert.equal(driver.pose.interaction,null)
  assert.equal(driver.health.cancelRest,null)
  assert.equal(sys.claims.size,0)
  assert.equal(car.returningDriver,null)
  assert.ok(!car.driver)
})
