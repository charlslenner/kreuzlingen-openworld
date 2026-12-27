import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3, Scene, PerspectiveCamera, CatmullRomCurve3, Mesh, MeshBasicMaterial, Texture } from 'three'
import { terrain } from '../src/terrain.js'
import { project, roads } from '../src/area.js'
import { roadHeight, frame, length, spans, entry, exit, soffit, replacedRoads } from '../src/underpass.js'
import { rings, ringRoads } from '../src/bahnhofStreet.js'
import { CollisionWorld, contains } from '../src/collision.js'
import { ChunkManager } from '../src/chunks.js'
import { groundGeometry } from '../src/groundTiles.js'
import { createIndex } from '../src/spatial.js'
import { FollowCamera } from '../src/camera.js'
import { Session } from '../src/session.js'
import { Scooter, VEHICLE_STATE } from '../src/scooter.js'
import { CAR, SCOOTER, WORLD } from '../src/config.js'

const index=createIndex()
function setup() {
  const world=new CollisionWorld()
  const chunks=new ChunkManager(new Scene(),world,{index,makeGround:cell=>
    new Mesh(groundGeometry(cell),new MeshBasicMaterial({map:new Texture({width:1,height:1})}))})
  const follow=new FollowCamera(new PerspectiveCamera(),world)
  const bike=new Scooter(world,{x:8,z:7,yaw:0},{})
  const session=new Session(world,follow,{setMode(){}},bike)
  return {session,world,chunks,follow}
}

test('Nur der westliche Ast sinkt ab, die Bahn bleibt oben',()=>{
  assert.equal(replacedRoads.size,26)
  assert.equal(ringRoads.size,51)
  assert.ok(exit-entry<36 && exit-entry>20)
  for(const road of roads.filter(r=>r.kind==='rail')) {
    const [[x,z],[u,v]]=road.p
    for(let i=0;i<=100;i++) assert.equal(roadHeight(x+(u-x)*i/100,z+(v-z)*i/100),0)
  }
  for(const p of [[-77.85,-413.78],[-41,-378],[-25,-340],[-14,-319],[32,-293]])
    assert.equal(roadHeight(...project(p)),0)
  for(let s=0;s<length;s+=.25) {
    const f=frame(s)
    for(const d of [-3.9,0,3.9]) {
      const h=roadHeight(...f.point(d),f.y)
      assert.ok(Math.abs(h-f.y)<.016,'Höhe bei '+s)
    }
  }
})

test('Bodenausschnitt durch alle Kacheln, keine Abdeckung ausser dem Deck',()=>{
  const triangles=[]
  for(const cell of index.cells.values()) if(cell.trench) {
    const g=groundGeometry(cell),p=g.attributes.position
    for(let i=0;i<g.index.count;i+=3) triangles.push([0,1,2].map(j=>{
      const k=g.index.getX(i+j)
      return [cell.left+WORLD.chunk/2+p.getX(k),cell.top+WORLD.chunk/2-p.getY(k)]
    }))
    g.dispose()
  }
  for(const {a,b,trench} of spans) if(trench) {
    const f=frame((a.s+b.s)/2)
    for(const d of [-4.5,0,4.5]) assert.ok(!triangles.some(t=>contains(t,...f.point(d))))
    for(const d of [-5.1,5.1]) {
      const [x,z]=f.point(d)
      if(index.cell(Math.floor(x/WORLD.chunk),Math.floor(z/WORLD.chunk)).trench)
        assert.ok(triangles.some(t=>contains(t,x,z)))
    }
  }
})

test('Wände, Brücke, Kollisionen und Kamera überstehen das Entladen',()=>{
  const {chunks,world}=setup()
  const f=frame((entry+exit)/2)
  for(let n=0;n<2;n++) {
    chunks.plan(f)
    const {x,z,y}=f
    assert.ok(world.clearBox(x,z,0,1,2,3.24,null,y))
    assert.ok(!world.clearBox(x,z,0,1,2,5.3,null,y))
    assert.ok(world.clearBox(x,z,0,.3,.3,1.8))
    assert.ok(!world.clearBox(...f.point(4.66),0,.3,.3,1.8,null,y))
    const head=new Vector3(x,y+1.7,z)
    assert.ok(world.cameraDistance(head,new Vector3(0,1,0),7)<soffit-head.y)
    const pos=new Vector3(x,soffit-1.78,z), v=new Vector3(0,3,0)
    world.resolve(pos,soffit-1.85,v)
    assert.equal(v.y,0)
    assert.ok(pos.y+1.82<=soffit+1e-6)
    chunks.pump(Infinity)
    chunks.plan({x:500,z:200})
    assert.equal(world.nearby(f).length,0)
  }
  chunks.dispose()
})

test('Kreisel und beide Spuren bleiben über die ganze Fahrzeugfläche frei',()=>{
  const {chunks,world}=setup()
  const check=(x,z,yaw,y)=>{
    chunks.plan({x,z})
    assert.ok(world.clearBox(x,z,yaw,CAR.halfWidth+.05,CAR.halfLength+.05,CAR.height,null,y),[x,z])
  }
  for(const {x,z,axis} of rings) for(let a=0;a<6.28;a+=.02)
    check(x+axis*Math.cos(a),z-axis*Math.sin(a),a,0)
  for(let s=0;s<length;s+=.25) {
    const f=frame(s)
    for(const d of [-1.95,1.95]) check(...f.point(d),Math.atan2(f.dx,f.dz),f.y)
  }
  chunks.dispose()
})

for(const mode of ['Auto','Motorrad']) test(mode+' parkiert auf der Rampe und unter der Bahn',()=>{
  const {chunks,world,session}=setup()
  for(const s of [60,140,205]) {
    const f=frame(s),vehicle=mode==='Auto'?session.car:session.bike
    chunks.plan(f)
    if(mode==='Auto') session.removeParked()
    else vehicle.setState(VEHICLE_STATE.PARKED,VEHICLE_STATE.PLAYER_DRIVING)
    vehicle.position.set(f.x,f.y,f.z)
    vehicle.yaw=Math.atan2(f.dx,f.dz)
    session.vehicle=vehicle
    assert.ok(session.interact())
    for(let i=0;i<70 && session.transition;i++) session.update(.05,chunks)
    assert.ok(!session.transition)
    assert.ok(Math.abs(session.player.position.y-f.y)<.02)
    assert.ok(!world.clearBox(f.x,f.z,0,.3,.3,1,null,f.y))
    if(s===140) {
      session.player.position.y=0
      assert.equal(session.entry(),null)
      session.player.position.y=f.y
    }
    assert.equal(session.entry(),vehicle)
    assert.ok(session.interact())
    for(let i=0;i<70 && session.transition;i++) session.update(.05,chunks)
    assert.ok(!session.transition)
    session.reset()
  }
  chunks.dispose()
})

test('Sprung unter dem Deck, Fussweg darüber und seitlicher Aufprall bei Nenntempo',()=>{
  const {chunks,session,world}=setup()
  const {player,car}=session
  const f=frame(142)
  chunks.plan(f)
  for(const y of [f.y,0]) {
    player.reset({...f,y,yaw:0})
    const input={jump:true,axes:()=>({forward:0,right:0})}
    for(let i=0;i<60;i++) {
      player.update(1/60,input,0,world)
      assert.ok(player.position.y>=y && player.position.y<y+1.3)
      if(i===20) assert.ok(player.position.y>y+1)
    }
    assert.equal(player.position.y,y)
    assert.ok(player.grounded)
  }
  car.position.set(f.x,f.y,f.z)
  car.yaw=Math.atan2(f.dz,-f.dx)
  car.speed=CAR.topSpeed
  for(let i=0;i<3 && car.speed;i++) car.update(.06,{gas:true,steer:0},world,chunks)
  assert.equal(car.speed,0)
  assert.ok(car.position.distanceTo(player.position)>5)
  assert.ok(Math.hypot(f.x-car.position.x,f.z-car.position.z)<2.45)
  assert.equal(car.position.y,f.y)
  chunks.dispose()
})

test('Steile Fahrzeugkamera zieht vor dem Portal ein und kehrt sanft zurück',()=>{
  const {chunks,session,follow,world}=setup()
  const car=session.car
  const begin=frame(80)
  car.position.set(begin.x,begin.y,begin.z)
  follow.reset(car)
  follow.switchMode(true)
  follow.looking=true
  follow.pitch=follow.targetPitch=1.05
  for(let s=80;s<240;s+=.25) {
    const f=frame(s)
    chunks.plan(f)
    car.position.set(f.x,f.y,f.z)
    follow.yaw=follow.targetYaw=Math.atan2(-f.dx,-f.dz)
    const prev=follow.distance
    follow.update(1/60,car,false,true)
    const q=follow.camera.position
    const localY=q.y-terrain(q.x,q.z)
    assert.ok(!world.nearby(q).some(o=>o.base<localY && localY<o.top && contains(o.p,q.x,q.z)))
    if(s>=entry && s<=exit) assert.ok(localY<soffit-.1 && follow.distance<5)
    assert.ok(follow.distance-prev<.35)
  }
  assert.ok(follow.distance>6.25)
  chunks.dispose()
})

// Rundfahrt mit echten Steuerimpulsen, ohne die Position unterwegs zu setzen.
function driveLoop({session,follow,chunks},mode) {
  const points=[[-259.7,-12],[-256.35,9],[-255.65,17],[-258,23],[-264,29],[-266,36],[-264.8,43],[-262.4,49]]
  for(let s=6;s<length-4;s+=3) points.push(frame(s).point(1.96))
  points.push([-336,286],[-342,281],[-349,279],[-356,282],[-360,290],
    [-357,298],[-349,303],[-342,301],[-337,295])
  for(let s=length-5;s>4;s-=3) points.push(frame(s).point(-1.96))
  points.push([-253,50],[-245,48],[-239,41],[-238,34],[-242,27],[-248,22],[-250,17],[-255.8,-12])
  const curve=new CatmullRomCurve3(points.map(([x,z])=>new Vector3(x,0,z)))
  curve.arcLengthDivisions=3000
  const path=curve.getSpacedPoints(Math.ceil(curve.getLength()*4))
  const walking=mode==='Figur',bike=mode==='Motorrad'
  const subject=walking?session.player:bike?session.bike:session.car
  if(!walking) {
    if(bike) subject.setState(VEHICLE_STATE.PARKED,VEHICLE_STATE.PLAYER_DRIVING)
    else session.removeParked()
    session.vehicle=subject
  }
  const p=subject.position
  p.copy(path[0])
  subject.yaw=Math.atan2(path[0].x-path[5].x,path[0].z-path[5].z)+(bike?Math.PI:0)
  follow.reset(subject)
  follow.switchMode(!walking,bike)
  let i=0,passes=0,below=false
  const dt=1/30
  for(let step=0;step<6500 && i<path.length-3;step++) {
    const gap=q=>Math.hypot(q.x-p.x,q.z-p.z)
    while(i+1<path.length && gap(path[i+1])<gap(path[i])) i++
    const target=path[Math.min(i+(walking?7:16),path.length-1)]
    const yaw=Math.atan2(p.x-target.x,p.z-target.z)
    chunks.plan(p,subject.velocity)
    const old=p.y
    if(walking) {
      subject.update(dt,{axes:()=>({right:0,forward:1,running:true})},yaw,session.world)
      assert.ok(subject.grounded,'Bodenkontakt bei '+i)
    } else {
      const delta=yaw-(subject.cameraYaw??subject.yaw)
      const wheelbase=bike?SCOOTER.wheelbase:CAR.wheelbase
      const lock=bike ? .64/(1+(subject.speed/5.8)**2) : .56/(1+(subject.speed/10)**2)
      const steer=-Math.atan(2*wheelbase*Math.sin(delta)/gap(target))/lock
      const controls={gas:subject.speed<6,steer:Math.max(-1,Math.min(1,steer))}
      if(bike) subject.update(dt,controls,chunks)
      else subject.update(dt,controls,session.world,chunks)
      assert.ok(subject.speed>0,'Hindernis bei '+[p.x,p.z])
    }
    assert.ok(Math.abs(p.y-old)<.035,'Höhensprung bei '+i)
    assert.ok(gap(path[i])<1.65,'Abweichung bei '+i)
    follow.update(dt,subject,false,!walking)
    const q=follow.camera.position
    const localY=q.y-terrain(q.x,q.z)
    assert.ok(localY>roadHeight(q.x,q.z,localY),'Kamera im Boden bei '+i)
    if(p.y< -5.89 && !below) { passes++; below=true }
    if(p.y> -1) below=false
  }
  assert.equal(i>=path.length-3,true,'Strecke bei '+i+' abgebrochen')
  assert.equal(passes,2)
  assert.equal(p.y,0)
}

for(const mode of ['Figur','Auto','Motorrad']) test(mode+' von der Bahnhofstrasse um beide Kreisel und zurück',()=>{
  const game=setup()
  driveLoop(game,mode)
  game.chunks.dispose()
})
