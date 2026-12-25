import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene, Vector3 } from 'three'
import { Car } from '../src/car.js'
import { ChunkManager } from '../src/chunks.js'
import { CollisionWorld } from '../src/collision.js'
import { Combat, NpcHealth, NPC_STATE } from '../src/combat.js'
import { CAR, COMBAT, FLEET_SPECS } from '../src/config.js'
import { footpaths } from '../src/footpaths.js'
import { Pedestrians } from '../src/pedestrians.js'
import { PersonContacts } from '../src/personContacts.js'
import { Traffic } from '../src/traffic.js'
import { createNPC, seat } from '../src/npc.js'
import { createEmployeeNPC, employeeHome } from '../src/employeeNpc.js'
import { ScooterTrip } from '../src/scooterNpc.js'
import { createScooterModels } from '../src/scooterModel.js'
import { station } from '../src/station.js'

function setup(seed=70) {
  const scene=new Scene(),world=new CollisionWorld()
  const fleet=FLEET_SPECS.map(spec=>new Car(spec))
  const traffic=new Traffic(fleet,world,seed)
  const player={position:new Vector3(3.2,0,22.8),yaw:0}
  const session={player,subject:player,driving:false,fleet,car:new Car(),buses:[]}
  const people=new Pedestrians(scene,world,fleet,[],seed)
  return {scene,world,people,traffic,session}
}

test('Zwölf Trottoirwege einschliesslich Querungen und Perron bleiben nach Abschnittswechsel frei',()=>{
  const world=new CollisionWorld(),chunks=new ChunkManager(new Scene(),world)
  let zebras=0
  for(const path of footpaths) for(let i=1;i<path.length;i++) {
    const a=path[i-1],b=path[i]
    if(a.cross) zebras++
    const steps=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/.15)
    for(let j=0;j<=steps;j++) {
      const x=a.x+(b.x-a.x)*j/steps,z=a.z+(b.z-a.z)*j/steps
      chunks.plan({x,z})
      assert.ok(world.clearBox(x,z,0,.26,.26,1.8,null,a.y),'Hindernis bei '+[x,z])
    }
  }
  assert.equal(zebras,6)
  chunks.dispose()
  assert.equal(world.cells.size,0)
})

test('Sichtbare Lenker, Ausstieg und Flucht benutzen dieselbe Person und die drei Instanzpuffer',()=>{
  const {scene,world,session,people}=setup()
  const car=session.fleet[0],driver=car.driver
  assert.equal(people.people.length,30)
  assert.equal(new Set(session.fleet.map(c=>c.driver)).size,10)
  assert.equal(people.walkers.length,20)
  assert.equal(people.targets[driver.id](),null)
  assert.equal(scene.children.length,3)
  const point={x:car.position.x+2.7,y:0,z:car.position.z,side:-1}
  for(let step=0;step<=20;step++) {
    driver.exit={point,progress:step/20}
    people.draw(car.position)
    for(const mesh of scene.children) {
      assert.ok(mesh.isInstancedMesh)
      assert.ok(mesh.count<=mesh.instanceMatrix.count)
      assert.ok(mesh.instanceMatrix.array.every(Number.isFinite))
    }
  }
  car.ai=false
  car.stop()
  assert.ok(driver.leave(point))
  assert.equal(driver.leave(point),false)
  assert.equal(car.driver,null)
  assert.equal(people.targets[driver.id](),driver.health)
  assert.equal(driver.health.state,NPC_STATE.FLEEING)
  for(let i=0;i<180;i++) people.update(1/30,session)
  assert.ok(Math.hypot(driver.pose.x-point.x,driver.pose.z-point.z)>1)
  assert.equal(people.walkers.length,21)
  people.reset()
  assert.equal(people.walkers.length,21)
  const combat=new Combat(world,people.targets)
  session.player.position.set(driver.pose.x,driver.pose.y,driver.pose.z+1)
  combat.update(COMBAT.impact,session.player,true,false)
  assert.equal(driver.health.hp,80)
  people.dispose()
  assert.equal(scene.children.length,0)
})

function parked() {
  const {people,session,world}=setup()
  const car=session.fleet[0],driver=car.driver
  car.ai=false
  car.stop()
  car.state='PARKED'
  car.position.set(0,0,14)
  car.yaw=0
  car.syncFootprint(world)
  const point={x:car.spec.halfWidth+.71,z:14,y:0,side:1}
  const goal={x:5.8,z:14,y:0}
  assert.ok(driver.beginWalk(point,goal))
  const tick=()=>people.update(.05,session)
  return {car,driver,point,goal,people,session,tick}
}

test('Kurzer Parkhalt – Lenker wartet am Ziel und kehrt erst bei freiem Zugang zum selben Sitz zurück',()=>{
  const {car,driver,point,goal,people,session,tick}=parked()
  assert.equal(car.driver,null)
  assert.equal(car.returningDriver,driver)
  assert.equal(people.walkers.length,21)
  assert.equal(driver.board(car),false)
  assert.equal(driver.beginWalk(point,goal),false)
  for(let i=0;i<120;i++) tick()
  assert.ok(Math.abs(driver.pose.x-goal.x)<.025)
  session.player.position.set(3,0,14)
  let pause=0
  for(let i=0;i<480;i++) {
    tick()
    if(Math.abs(driver.pose.x-goal.x)<.025) pause+=.05
  }
  assert.ok(pause>8 && pause<19)
  assert.ok(driver.pose.x>3.5)
  assert.equal(driver.readyToBoard(point),false)
  session.player.position.set(3,0,22)
  for(let i=0;i<100;i++) tick()
  assert.ok(driver.readyToBoard(point))
  assert.equal(driver.readyToBoard({...point,side:-1}),false)
  assert.equal(driver.board(session.fleet[1]),false)
  assert.ok(driver.board(car))
  assert.equal(driver.board(car),false)
  assert.equal(car.driver,driver)
  assert.equal(car.returningDriver,null)
  assert.equal(driver.exit.progress,1)
  assert.equal(people.walkers.length,20)
  assert.equal(people.targets[driver.id](),null)
  people.dispose()
})

test('Übernahme, Versetzen und Treffer lösen die Rückkehr zum parkierten Auto auf',()=>{
  for(const cause of ['Übernahme','Verschiebung','Nahkampf','Anfahren']) {
    const {car,driver,people,tick}=parked()
    for(let i=0;i<50;i++) tick()
    if(cause==='Übernahme') car.state='BOARDING'
    if(cause==='Verschiebung') car.position.x+=.3
    if(cause==='Nahkampf') driver.health.hit({x:2,z:14})
    if(cause==='Anfahren') driver.health.vehicleHit(5,1,0,.2,car,car.position)
    tick()
    assert.equal(car.returningDriver,null,cause)
    assert.equal(car.driver,null)
    assert.equal(driver.board(car),false)
    assert.equal(people.targets[driver.id](),driver.health)
    assert.equal(people.walkers.filter(item=>item===driver.pose).length,1)
    people.dispose()
  }
})

test('Vor dem Fussgängerstreifen in beide Richtungen schauen und den Gegenverkehr abwarten',()=>{
  const {people,session}=setup()
  const citizen=people.people[0],p=citizen.pose
  citizen.node=citizen.route.findIndex(a=>a.cross)
  citizen.direction=1
  Object.assign(p,citizen.route[citizen.node])
  const car=session.car
  car.position.set(p.x-15,p.y,p.z-3)
  car.yaw=-Math.PI/2
  car.speed=9
  session.fleet=[]
  const before=p.z,look=new Set()
  for(let i=0;i<55;i++) {
    people.update(1/30,session)
    look.add(Math.sign(p.look))
  }
  assert.equal(citizen.crossing,undefined)
  assert.ok(look.has(-1)&&look.has(1))
  assert.equal(p.z,before)
  car.position.x+=30
  for(let i=0;i<60;i++) people.update(1/30,session)
  assert.ok(citizen.crossing)
  assert.ok(p.z<before-2)
})

test('Kontaktfläche erfasst auch einen vollständigen Durchgang zwischen zwei Bildern nur einmal',()=>{
  const contacts=new PersonContacts(),world=new CollisionWorld()
  const pose={x:0,z:0,y:0,yaw:0,phase:0,gait:0}
  const health=new NpcHealth(pose,{...pose}),car=new Car()
  let hits=0
  const step=z=>{
    car.position.set(.5,0,z)
    car.yaw=0
    contacts.index([health])
    contacts.trace(car,CAR,.25,world,()=>hits++)
  }
  step(3.1)
  step(-3.1)
  step(-3.2)
  assert.equal(hits,1)
  assert.equal(health.state,NPC_STATE.UNCONSCIOUS)
  world.box(0,-2,12,.018,4)
  let high=0,flail=0
  for(let i=0;i<90;i++) {
    health.update(1/60,{x:0,z:4},world,()=>false)
    assert.ok(pose.z> -1.8)
    assert.ok(health.lift>=0)
    high=Math.max(high,health.lift)
    flail=Math.max(flail,health.flail)
  }
  assert.ok(high>.33 && high<.56)
  assert.ok(flail>.35)
  assert.equal(health.lift,0)
  assert.equal(health.fall,1)
  health.update(COMBAT.respawn,{x:0,z:4},world,()=>false)
  health.update(.02,{x:0,z:4},world,()=>false)
  assert.equal(health.hp,100)
  assert.equal(health.state,NPC_STATE.NORMAL)
})

test('Beim Rangieren ausweichen, mittleren Stoss abfangen, nach dem Sturz wieder aufstehen',()=>{
  for(const speed of [1.3,5.5]) {
    const pose={x:0,z:0,y:0,yaw:0,phase:0,gait:0}
    const health=new NpcHealth(pose,{...pose}),world=new CollisionWorld()
    assert.ok(health.vehicleHit(speed,1,0,.45,{}, {x:-2,z:0}))
    assert.equal(health.vehicleHit(speed,1,0,.45,{}, {x:-2,z:0}),false)
    assert.equal(health.hp,speed<2?100:60)
    let max=0,moved=0
    for(let i=0;i<135;i++) {
      health.update(1/60,{x:0,z:4},world,()=>false)
      max=Math.max(max,health.fall)
      moved=Math.max(moved,pose.x)
    }
    assert.ok(moved>.15)
    assert.equal(max,speed<2?0:1)
    assert.equal(health.fall,0)
    assert.equal(health.lift,0)
    assert.ok(health.hp>0)
  }
})

test('Unfall am Pylon und Vorplatz – Rollator, Kasse und Motorrad bleiben beim Respawn zugeordnet',()=>{
  const actors=new Scene(),world=new CollisionWorld()
  const ctx=new Proxy({},{get:()=>()=>ctx})
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  let lady
  try {
    station(new Scene(),world)
    lady=createNPC(actors,world)
  } finally { delete globalThis.document }
  const rollator=actors.children[1],origin=rollator.position.clone()
  const employee=createEmployeeNPC(actors,world)
  const trip=new ScooterTrip(world),models=createScooterModels(actors)
  const bikeStart=trip.bike.position.clone()
  const car=new Car(),observer=new Vector3(5,0,17)
  const session={subject:car,driving:true,fleet:[],buses:[],car,bike:trip.bike}
  const people=new Pedestrians(null,world,[],[()=>lady.health,()=>employee.health,()=>trip.target])
  const chunks=new ChunkManager(actors,world)
  chunks.plan(observer)
  const hidden=()=>false
  for(const [health,x,z,draw] of [
    [lady.health,seat.x,seat.z,()=>lady.draw(.025,observer)],
    [employee.health,-3.35,2.29,()=>employee.draw(observer)],
    [trip.health,.15,3.65,()=>models.draw(trip.bike,trip.rider,trip.health)]
  ]) {
    if(health===trip.health) trip.walkTo('WALK_TO_SHOP',trip.trip.shopWalk)
    Object.assign(health.pose,{x,z})
    car.stop()
    car.position.set(x-7.3,0,z)
    car.yaw=-Math.PI/2
    car.speed=16
    people.reset()
    people.update(.025,session,hidden,chunks)
    let hits=0
    people.onSound=kind=>{ if(kind==='impact') hits++ }
    for(let i=0;i<24 && health.hp;i++) {
      car.update(.025,{},world,chunks)
      people.update(.025,session,hidden,chunks)
    }
    assert.equal(hits,1,'Aufprall bei '+[x,z,car.position.x,health.hp])
    assert.equal(health.state,NPC_STATE.UNCONSCIOUS)
    for(let i=0;i<60;i++) {
      health.update(.025,observer,world,hidden)
      draw()
      actors.updateMatrixWorld()
      actors.traverse(mesh=>assert.ok(mesh.matrixWorld.elements.every(Number.isFinite),mesh.name))
    }
    assert.equal(health.lift,0)
    assert.equal(health.fall,1)
    assert.ok(Math.hypot(health.pose.x-x,health.pose.z-z)<5)
    health.update(COMBAT.respawn-1.6,observer,world,hidden)
    assert.equal(health.state,NPC_STATE.UNCONSCIOUS)
    health.update(.2,observer,world,hidden)
    assert.equal(health.state,NPC_STATE.RESPAWNING)
    health.update(.025,observer,world,hidden)
    assert.equal(health.state,NPC_STATE.NORMAL)
    assert.equal(health.hp,COMBAT.health)
    assert.deepEqual([health.pose.x,health.pose.z],[health.home.x,health.home.z])
  }
  assert.deepEqual(rollator.position,origin)
  assert.equal(lady.health.stand,0)
  assert.equal(employee.health.pose.x,employeeHome.x)
  assert.equal(trip.state,'AT_HOME')
  assert.deepEqual(trip.bike.position,bikeStart)
  assert.equal(trip.target,null)
  chunks.dispose()
})

test('Gemischter Verkehr bleibt über Ortswechsel persistent und hält vor querenden Personen',()=>{
  for(const seed of [11,77]) {
    const {people,session,traffic,world}=setup(seed)
    const initial=people.people.slice()
    const lengths=new Float32Array(20)
    const chunks=new ChunkManager(new Scene(),world)
    let crossings=0
    for(let i=0;i<2400;i++) {
      if(i%400===0) {
        const p=people.people[[0,9,11,15,17,18][i/400]].pose
        session.player.position.set(p.x,p.y,p.z+4)
        chunks.plan(session.player.position)
      }
      traffic.update(.05,session,people.obstacles,chunks,()=>false)
      people.update(.05,session,()=>false,chunks)
      for(const actor of people.people) {
        assert.equal(initial[actor.id],actor)
        if(actor.car) {
          assert.equal(actor.car.driver,actor)
          continue
        }
        const {x,y,z,vx,vz}=actor.pose
        assert.ok(Number.isFinite(x+y+z+vx+vz))
        if(actor.crossing) crossings++
        lengths[actor.id]+=.05*Math.hypot(vx,vz)
      }
    }
    assert.ok(crossings>30)
    assert.ok(lengths.every(n=>n>40),String(lengths))
    assert.equal(people.contacts.previous.size,20)
    assert.equal(people.contacts.cars.size,11)
    assert.equal(new Set(people.walkers).size,20)
    chunks.dispose()
    people.dispose()
  }
})
