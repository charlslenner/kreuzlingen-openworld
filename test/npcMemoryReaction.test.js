import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { Scene,Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { kreisel, spawn } from '../src/area.js'
import { Car } from '../src/car.js'
import { ChunkManager } from '../src/chunks.js'
import { CollisionWorld } from '../src/collision.js'
import { NpcHealth } from '../src/combat.js'
import { createEmployeeNPC } from '../src/employeeNpc.js'
import { createFleet } from '../src/fleet.js'
import { InteractionNpc } from '../src/interactionNpc.js'
import { Interactions } from '../src/interactions.js'
import { createNPC,seat } from '../src/npc.js'
import { memoryGaze,memoryStep,placeRisk,reactToMemory,updateMemoryReaction } from '../src/npcMemoryReaction.js'
import { Pedestrians } from '../src/pedestrians.js'
import { personalities } from '../src/personality.js'
import { Player } from '../src/player.js'
import { createScooterModels } from '../src/scooterModel.js'
import { station } from '../src/station.js'
import { terrain } from '../src/terrain.js'
import { Traffic } from '../src/traffic.js'

function remember(h,target,kind='attack') {
  h.memory.record({id:1,kind,time:0,x:40,y:0,z:40,person:'player'})
  h.memory.advance(35)
  h.memory.sight={last:{...target},visible:true,recognized:true}
  reactToMemory(h,target,'player',35)
}

function actor(personality) {
  const p={x:0,y:0,z:0,yaw:0,gait:0}
  return new NpcHealth(p,{...p},{personality})
}

for(const hz of [30,60,120]) test(hz+' Hz · Blick mit zweiter Kontrolle, Abstand und Ende ohne Gegenwehr',()=>{
  const h=actor(personalities.lady),target={x:1,y:0,z:2}
  remember(h,target)
  const r=h.memory.reaction
  const looks=[]
  for(let i=1;i<=5*hz;i++) {
    updateMemoryReaction(h,1/hz,35+i/hz)
    const look=h.memory.reaction?.look??0
    assert.ok(Math.abs(look)<1.16)
    if(i===hz/2) {
      assert.ok(Math.abs(look-Math.atan2(1,2))<.012)
      h.memory.sight.visible=false
      target.x=-5
      h.memory.sight.last.x=-5
    }
    if(i===Math.round(1.2*hz) || i===2*hz) looks.push(look)
  }
  assert.ok(looks[0]<looks[1]*.56 && looks[1]>.4)
  assert.equal(r.x,1)
  assert.equal(h.memory.reaction,null)
  assert.equal(h.encounter,null)
  assert.equal(h.active,false)
  assert.equal(h.memory.events.length,1)
})

test('Vertrauen entspannt die Haltung, Persönlichkeit beeinflusst Abstand und Blickdauer',()=>{
  const target={x:.1,y:0,z:1.47}
  const sample=(personality,kind)=>{
    const h=actor(personality)
    remember(h,target,kind)
    updateMemoryReaction(h,.7,35.7)
    return {step:memoryStep(h,0,1),...memoryGaze(h)}
  }
  const fearful=sample(personalities.citizens[1])
  const angry=sample(personalities.rider)
  const familiar=sample(personalities.lady,'peace')
  assert.ok(fearful.step<angry.step && angry.step<0)
  assert.ok(angry.brace>.8 && angry.until>familiar.until)
  assert.ok(familiar.relax>.1 && familiar.brace===0)
  assert.equal(familiar.step,0)
})

test('Auf dem gleichen Trottoir bei 30, 60 und 120 Hz früher seitlich ausweichen und weitergehen',()=>{
  function pass(hz,kind) {
    const world=new CollisionWorld(),people=new Pedestrians(null,world,[])
    const player={position:{x:.45,y:0,z:1.5}}
    const s={world,people,player,subject:player,buses:[],fleet:[]}
    s.interactions=new Interactions(s)
    s.rest=new InteractionNpc(s)
    const c=people.people[1],h=c.health,p=c.pose
    Object.assign(c,{node:0,direction:1,route:[{x:0,z:0},{x:0,z:5}],wait:0})
    Object.assign(p,{x:0,y:0,z:0,yaw:0,gait:0})
    remember(h,player.position,kind)
    let nearest=Infinity
    for(let i=1;i<=hz*3;i++) {
      updateMemoryReaction(h,1/hz,35+i/hz)
      people.walk(c,1/hz,s,true)
      nearest=Math.min(nearest,Math.hypot(p.x-player.position.x,p.z-player.position.z))
      assert.ok(Math.abs(p.x)<.54)
    }
    assert.ok(p.z>3 && nearest>=.58)
    return nearest
  }
  const samples=[30,60,120].map(hz=>{
    const wary=pass(hz,'attack')
    assert.ok(wary>pass(hz,'peace')+.19)
    return wary
  })
  assert.ok(Math.max(...samples)-Math.min(...samples)<.02)
})

test('Querung, Bezahlung, Greifen, Sturz und aktive Gefahr gehen einem Wiedererkennungsblick vor',()=>{
  const h=actor(personalities.employee),q={x:.2,y:0,z:1.9}
  remember(h,q)
  updateMemoryReaction(h,.5,35.5)
  assert.ok(memoryStep(h,0,1)<0)
  h.crossing=true
  assert.equal(memoryStep(h,0,1),0)
  h.crossing=false
  for(const action of ['pay','serve','arrange','take','drink','discard']) {
    h.pose.activity=action
    assert.ok(!memoryGaze(h))
  }
  h.pose.activity=null
  h.notice={alarm:.5}
  assert.ok(!memoryGaze(h))
  h.hit(q)
  updateMemoryReaction(h,1/30,35.533)
  assert.equal(h.memory.reaction,null)
})

function fixture(t,shop=false) {
  const scene=new Scene(),world=new CollisionWorld(),player=new Player()
  let lady,employee
  if(shop) {
    const ctx=new Proxy({},{get:()=>()=>ctx})
    globalThis.document={createElement:()=>({getContext:()=>ctx})}
    try { station(scene,world);lady=createNPC(scene,world) } finally {delete globalThis.document}
    employee=createEmployeeNPC(scene,world)
    player.reset(spawn)
  } else {
    const [x,z]=kreisel.platform.point(64,1.21)
    player.reset({x,y:.16,z,yaw:0})
  }
  const people=new Pedestrians(null,world,[],shop?[()=>employee.health,()=>lady.health]:[])
  const session={scene,world,people,player,employee,lady,subject:player,buses:[],fleet:[]}
  const chunks=new ChunkManager(scene,world)
  const sys=session.interactions=new Interactions(session,chunks)
  const rest=session.rest=new InteractionNpc(session)
  if(employee) employee.rest=rest
  chunks.plan(player.position)
  t.after(()=>{rest.reset();sys.reset();people.dispose();chunks.dispose()})
  return {...session,sys,rest,chunks}
}

test('Bärenplatz · Nachbarplatz ist frei, aber neben erkanntem Angreifer unerwünscht',t=>{
  const {rest,sys,player,people}=fixture(t),h=people.people[0].health
  const place='baeren-63',slots=sys.objects.get(place).slots
  function point(i) {
    const {x,y,z}=slots[i].access
    return {x,y:y-terrain(x,z),z,yaw:0}
  }
  player.reset(point(0))
  assert.ok(sys.start(player,slots[0]))
  for(let i=0;i<250;i++) sys.advance(player,1/60)
  assert.equal(player.interaction.phase,'SEATED')
  Object.assign(h.pose,point(1))
  assert.ok(rest.seatAt(h.routine,place))
  assert.equal(h.pose.interaction.slot,slots[1])
  h.cancelRest()
  remember(h,player.position)
  assert.equal(rest.seatAt(h.routine,place),false)
  assert.equal(sys.claims.size,1)
  h.memory.sight.visible=false
  assert.ok(rest.seatAt(h.routine,place))
  assert.equal(placeRisk(h,point(1)),0)
  h.cancelRest()
  h.memory.record({id:2,kind:'collision',time:36,...point(1)})
  assert.equal(rest.seatAt(h.routine,place),false)
  assert.equal(placeRisk(h,{...point(1),y:3}),0)
  h.memory.advance(200)
  assert.ok(rest.seatAt(h.routine,place))
})

test('Sitzender Passant #15 schaut auf, richtet sich auf und gibt den Platz regulär frei',t=>{
  const {rest,sys,people}=fixture(t),h=people.people[15].health
  const [x,z]=kreisel.platform.point(57.4,1.08)
  Object.assign(h.pose,{x,z,y:.16})
  assert.ok(rest.seatAt(h.routine,'baeren-58'))
  const dt=1/60
  for(let i=0;i<250 && h.pose.interaction?.phase!=='SEATED';i++) rest.advance(h,dt)
  assert.equal(h.pose.interaction.phase,'SEATED')
  const yaw=h.pose.yaw+.53
  remember(h,{x:h.pose.x+Math.sin(yaw)*2,z:h.pose.z+Math.cos(yaw)*2,y:.16})
  let watch=0,standing=false
  for(let i=1;i<=300 && h.cancelRest;i++) {
    updateMemoryReaction(h,dt,35+i*dt)
    rest.advance(h,dt)
    watch=Math.max(watch,h.pose.interaction?.glance??0)
    if(h.pose.interaction?.phase==='STANDING_UP') standing=true
  }
  assert.ok(watch>.2 && standing)
  assert.ok(!h.cancelRest && !h.active)
  assert.equal(sys.claims.size,0)
})

test('Dame #30 unterbricht die Rauchgeste und wendet sich kurz dem Besucher zu',t=>{
  const {lady,scene}=fixture(t,true),h=lady.health,dt=1/60
  const hand=scene.getObjectByName('Zigarette').parent
  const torso=hand.parent,head=torso.children[0]
  for(let i=0;i<270;i++) lady.update(dt,seat)
  lady.draw(dt,seat)
  const lifted=hand.position.y
  const yaw=seat.yaw+.85
  remember(h,{x:seat.x+Math.sin(yaw)*2,z:seat.z+Math.cos(yaw)*2,y:0})
  for(let i=1;i<=42;i++) {
    updateMemoryReaction(h,dt,35+i*dt)
    lady.update(dt,seat)
    lady.draw(dt,seat)
  }
  assert.ok(head.rotation.y>.52 && head.rotation.y<1)
  assert.ok(torso.rotation.y>.09 && torso.rotation.y<.26)
  assert.ok(hand.position.y<lifted-.2)
  assert.equal(h.pose.x,seat.x)
  assert.equal(h.pose.z,seat.z)
  assert.ok(h.inSeat && !h.active)
  updateMemoryReaction(h,dt,45)
  lady.update(dt,seat)
  lady.draw(dt,seat)
  assert.ok(hand.position.y>lifted-.01)
})

test('Kopf, Brust und Arm aller zwölf Grundfiguren folgen dem Blick über den Detailwechsel',async t=>{
  const scene=new Scene(),people=new Pedestrians(scene,new CollisionWorld(),[])
  t.after(()=>people.dispose())
  const data=await readFile(new URL('../src/models/passanten.glb',import.meta.url))
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  people.model.install(await loader.parseAsync(Uint8Array.from(data).buffer,''))
  const sample=people.people.slice(0,12)
  for(const {health:h} of sample) {
    Object.assign(h.pose,{x:0,y:0,z:0,yaw:0,gait:0})
    remember(h,{x:1,y:0,z:1})
    updateMemoryReaction(h,.5,35.5)
  }
  const memories=sample.map(c=>c.health.memory)
  for(const z of [2,23,47,3]) {
    people.time+=.1
    people.draw(new Vector3(0,0,z))
    for(const {id,health} of sample) {
      const mesh=scene.getObjectByName('Passant '+id)
      assert.equal(health.memory,memories[id])
      if(z===47) { assert.ok(!mesh);continue }
      const rig=mesh.skeleton
      assert.ok(rig.getBoneByName('Head').rotation.y>.52)
      assert.ok(rig.getBoneByName('Chest').rotation.y>.12)
      assert.ok(rig.getBoneByName('ElbowR').rotation.x<-.43)
    }
  }
})

test('Motorradfahrer #32 schaut seiner Maschine nach, am Lenker hat die Fahrt Vorrang',()=>{
  const h=actor(personalities.rider),p=h.pose
  Object.assign(p,{blend:0,idle:0,phase:0,swing:0,steer:0})
  const models=createScooterModels(new Scene())
  models.scooter.visible=false
  const torso=models.rider.children.find(g=>g.isGroup),head=torso.children[0]
  const bike={position:new Vector3(-2,0,2),yaw:0,contact:0,bank:0,speed:0,pitch:0,lean:0}
  h.memory.record({id:1,kind:'takeover',vehicle:'Sportmotorrad',owner:32,x:0,z:1})
  reactToMemory(h,bike.position,'vehicle',5,'Sportmotorrad')
  updateMemoryReaction(h,.5,5.5)
  models.draw(bike,p,h)
  assert.ok(head.rotation.y<-.52 && torso.rotation.y<-.1)
  assert.equal(h.memory.relation.danger,0)
  p.blend=1
  models.draw(bike,p,h)
  assert.ok(!memoryGaze(h))
  assert.equal(head.rotation.y,0)
  assert.ok(!h.active)
})

test('Wiedererkennung im Shop bewahrt Bedienung, Warteschlange und Rundgang',t=>{
  const {employee,sys,rest,player,people}=fixture(t,true)
  const {shop}=rest,guest=people.people[0].health,staff=employee.health
  const dt=1/30
  Object.assign(guest.pose,{x:0,z:4.9,y:0})
  assert.ok(shop.start(guest,()=>.3,'bag'))
  let requested=false,served=false,resumed=false
  for(let i=1;i<2600;i++) {
    sys.tick(dt)
    rest.update(dt)
    if(shop.queue.length && !requested) {
      for(const h of [staff,guest]) remember(h,{x:-6.13,y:0,z:-3})
      requested=i
    }
    if(requested) for(const h of [staff,guest]) updateMemoryReaction(h,dt,35+(i-requested)*dt)
    employee.update(dt,player.position,player.position,()=>true)
    shop.advance(guest,dt)
    if(staff.pose.activity==='serve') {
      served=true
      assert.ok(!memoryGaze(staff))
    }
    if(served && shop.duty.stage==='Rundgang') resumed=true
    if(!shop.visits.size && resumed) break
  }
  assert.ok(requested && served && resumed)
  assert.equal(shop.stats.completed,1)
  assert.equal(shop.queue.length,0)
  assert.equal(sys.users.has(guest.pose),false)
})

test('Lenker #20 hält nur zum wiedererkannten Wagen mehr Folgeabstand',()=>{
  function speed(id) {
    const world=new CollisionWorld(),fleet=createFleet().slice(0,1),traffic=new Traffic(fleet,world,1)
    const people=new Pedestrians(null,world,fleet),h=fleet[0].driver.health
    const car=new Car(),s={world,people,vehicle:car,subject:car,car,buses:[]}
    s.interactions=new Interactions(s)
    s.rest=new InteractionNpc(s)
    const nav=traffic.drivers[0],q=nav.at(18)
    car.position.set(q.x,fleet[0].position.y,q.z)
    car.yaw=q.yaw
    car.speed=7
    car.velocity.set(-7*Math.sin(q.yaw),0,-7*Math.cos(q.yaw))
    fleet[0].speed=10
    nav.velocity()
    if(id) {
      h.memory.record({kind:'near',id:1,vehicle:id,...car.position})
      reactToMemory(h,car.position,'vehicle',0,id)
      updateMemoryReaction(h,.5,.5)
    }
    traffic.update(1/30,s)
    assert.equal(nav.relocations,0)
    assert.equal(h.personality.index,20)
    return nav.limit
  }
  const normal=speed()
  assert.equal(speed('Huracán'),normal)
  assert.ok(speed('Mustang')<normal-1)
})
