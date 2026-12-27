import {test} from 'node:test'
import assert from 'node:assert/strict'
import { CollisionWorld } from '../src/collision.js'
import { Session } from '../src/session.js'
import { helipad, inAirspace } from '../src/helicopter.js'
import { terrain,worldY } from '../src/terrain.js'
import { FLIGHT } from '../src/config.js'
import { BERNEGG,local } from '../src/berneggSite.js'
import { berneggColliders } from '../src/bernegg.js'
import { floorHeight } from '../src/roadSurface.js'
import { centre,spawn } from '../src/area.js'
import { createIndex } from '../src/spatial.js'
import { registerObstacles } from '../src/neighbourhood.js'

function game(hz=60) {
  const world=new CollisionWorld()
  berneggColliders(world)
  let command
  const controls={setMode(d,s,p,air){this.mode=air??'foot'},
    axes:()=>({forward:0,right:0}),flight:()=>command}
  const session=new Session(world,{reset(){},switchMode(){},movementYaw:()=>0},controls)
  const {helicopter:heli,player}=session
  const move=(seconds,forward=0,turn=0,lift=0,chunks)=>{
    command={forward,turn,lift}
    for(let i=0;i<Math.round(seconds*hz);i++) session.update(1/hz,chunks)
  }
  function board(side=1) {
    const {position:p,yaw}=heli,c=Math.cos(yaw),s=Math.sin(yaw)
    const x=p.x+side*1.8*c+.6*s,z=p.z-side*1.8*s+.6*c
    player.reset({x,z,y:floorHeight(x,z),yaw})
    assert.equal(session.entry(),heli)
    assert.ok(session.interact())
    assert.equal(session.vehicle,heli)
    assert.equal(player.ride.helicopter,heli)
    assert.equal(controls.mode,'pilot')
    session.syncRider()
    assert.equal(player.ride.helicopter,heli)
  }
  return {session,heli,player,world,controls,move,board}
}

test('Ein MH-6M steht über der H-Markierung und ist von beiden Türen aus erreichbar',()=>{
  const {session,heli,world,board,player,move}=game()
  const p=heli.position
  const [x,y]=local(p.x,p.z)
  assert.ok(Math.hypot(x-25,y-27)<1e-6)
  assert.equal(worldY(p),BERNEGG.y+.024)
  const index=createIndex()
  for(let i=12;i<=14;i++) for(let j=0;j<3;j++) registerObstacles(index.cell(i,j),world)
  for(const side of [1,-1]) {
    assert.ok(!world.clearBox(p.x,p.z,0,.25,.25,1.8))
    board(side)
    assert.ok(session.interact())
    assert.ok(!session.driving && player.grounded && !player.ride)
    assert.equal(heli.state,'parked')
    assert.equal(world.nearby(p).filter(o=>o.owner===heli).length,2)
  }
  board()
  move(1.5,0,0,1)
  assert.ok(heli.altitude>1 && heli.altitude<FLIGHT.jumpHeight)
  assert.equal(session.interact(),false)
  assert.ok(!world.nearby(p).some(o=>o.owner===heli))
  move(2,0,0,-1)
  assert.ok(heli.grounded && session.interact())
  move(3)
  assert.ok(!heli.active)
})

function fly(hz,turn) {
  const {session,player,controls,move,board,heli}=game(hz)
  board()
  move(5,0,0,1)
  move(2,1,0,1)
  move(1,1,.42)
  assert.ok(heli.speed>30 && heli.altitude>40)
  const before=heli.position.clone()
  assert.ok(session.interact())
  assert.ok(!session.driving && !player.ride && player.parachute && !player.grounded)
  assert.equal(heli.state,'return')
  assert.equal(controls.mode,'parachute')
  move(.5)
  assert.equal(player.parachute.open,0)
  assert.ok(worldY(heli.position)>player.worldY+4)
  move(1.7,0,turn)
  assert.equal(player.parachute.open,1)
  const after=player.position.clone()
  move(20)
  assert.equal(heli.state,'parked')
  assert.equal(controls.mode,'foot')
  assert.equal(player.parachute,null)
  assert.ok(player.grounded && !player.ride)
  assert.equal(heli.yaw,helipad.yaw)
  assert.equal(worldY(heli.position),helipad.h)
  assert.ok(heli.position.distanceTo(before)>50)
  return {before,after,land:player.position}
}

test('Flug, Öffnen, Kurve, Landung und selbstständiger Rückflug bei 30, 60 und 120 Hz',()=>{
  const a=fly(30,1),b=fly(60,1),c=fly(120,1),left=fly(60,-1)
  for(const key of ['before','after','land']) {
    assert.ok(a[key].distanceTo(b[key])<.15)
    assert.ok(b[key].distanceTo(c[key])<.15)
  }
  assert.ok(b.land.distanceTo(left.land)>15)
})

test('Über einem Dach zählen der Abstand zum Dach und der erste Bodenkontakt',()=>{
  const {session,player,heli,world,move,board}=game()
  board()
  move(4,0,0,1)
  move(1)
  const {x,y,z}=heli.position
  // Das Dach versperrt zunächst beide Ausstiegsseiten.
  const release=world.box(x,z,12,12,y-5)
  assert.equal(session.interact(),false)
  release()
  const roof=y-14
  world.box(x,z,60,60,roof)
  assert.ok(session.interact())
  move(.8,-1)
  assert.ok(player.parachute.open>.45)
  assert.ok(Math.abs(player.position.y-player.parachute.altitude-roof)<.001)
  move(5,-1)
  assert.equal(player.parachute,null)
  assert.ok(player.grounded)
  assert.ok(Math.abs(player.position.y-roof)<.001)
})

test('Nach einer manuellen Landung bleibt der Helikopter am neuen Ort zugänglich',()=>{
  const {session,heli,move,board,world}=game()
  const index=createIndex()
  for(let i=10;i<=14;i++) for(let j=0;j<=3;j++) registerObstacles(index.cell(i,j),world)
  board()
  move(4,0,0,1)
  move(6,1)
  move(4)
  move(12,0,0,-1)
  assert.ok(heli.grounded)
  const p=heli.position.clone()
  assert.ok(Math.hypot(p.x-helipad.x,p.z-helipad.z)>45)
  assert.ok(session.interact())
  move(8)
  assert.ok(!heli.active && heli.position.equals(p))
  assert.equal(session.entry(),heli)
  assert.ok(session.interact())
  move(3,0,0,1)
  assert.ok(heli.altitude>10)
})

test('Über dem steilen Hang bei Bernegg bleibt das Heck frei und erneutes Steigen möglich',()=>{
  const {heli,move,board}=game()
  board()
  move(4,0,0,1)
  move(2,1)
  move(4)
  move(12,0,0,-1)
  assert.ok(heli.landingBlocked && !heli.grounded && heli.altitude>0)
  move(2,0,0,1)
  assert.ok(!heli.landingBlocked && heli.altitude>10)
})

test('Gesperrter Rückkehrplatz bleibt frei, nach Freigabe wieder einsteigen und zurücksetzen',()=>{
  const {session,heli,world,player,board,move}=game()
  board()
  move(4,0,0,1)
  assert.ok(session.interact())
  assert.ok(session.interact())
  move(.75)
  assert.ok(player.parachute.open>.4)
  const release=world.box(helipad.x,helipad.z,1.8,4,1.7)
  move(18)
  assert.equal(heli.state,'return')
  assert.ok(heli.altitude>=9)
  release()
  move(6)
  assert.equal(heli.state,'parked')
  board()
  move(5,1,0,1)
  assert.ok(session.interact())
  session.reset()
  assert.equal(heli,session.helicopter)
  assert.ok(!heli.active && !player.ride && !player.parachute && !session.driving)
  assert.equal(player.position.x,spawn.x)
  assert.equal(world.nearby(heli.position).filter(o=>o.owner===heli).length,2)
})

test('Höhenhaltung, Kollisionsabdeckung, Hindernis und Spielgrenze',()=>{
  const {board,move,heli,world}=game()
  board()
  move(2,1,0,1,{ready:()=>false})
  assert.equal(heli.altitude,0)
  move(2,0,0,1)
  move(2)
  const h=worldY(heli.position)
  const {x,z}=heli.position,s=Math.sin(heli.yaw),c=Math.cos(heli.yaw)
  world.box(x+s*20,z+c*20,8,8,51)
  move(3,1)
  assert.ok(Math.hypot(heli.position.x-x,heli.position.z-z)<16)
  move(14,0,0,1)
  assert.ok(Math.abs(heli.altitude-FLIGHT.ceiling)<.01)
  move(2,0,0,-1)
  move(1)
  assert.ok(worldY(heli.position)>h+50)
  const high=worldY(heli.position)
  move(5,1)
  assert.ok(Math.abs(high-worldY(heli.position))<.01)
  move(55,1)
  assert.ok(inAirspace(heli.position.x,heli.position.z,FLIGHT.radius))
  assert.ok(Math.hypot(heli.position.x-centre[0],heli.position.z-centre[1])>500)
  assert.equal(heli.speed,0)
  assert.ok(Number.isFinite(terrain(heli.position.x,heli.position.z)))
})

