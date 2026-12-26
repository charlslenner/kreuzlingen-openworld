import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Group } from 'three'
import { CollisionWorld } from '../src/collision.js'
import { Player } from '../src/player.js'
import { terrain } from '../src/terrain.js'
import { createDoldenhof } from '../src/doldenhof.js'
import { doldenWorld, doldenLocal, DOLDEN } from '../src/doldenSite.js'
import { landings } from '../src/doldenLevels.js'

function setup(u,v,h) {
  const world=new CollisionWorld(),player=new Player()
  let forward=0,yaw=DOLDEN.yaw+Math.PI
  const input={axes:()=>({right:0,forward})}
  const session={player,subject:player,vehicles:[],input}
  const scene=new Group()
  const house=createDoldenhof(scene,world,()=>({ready:Promise.resolve(),update(){},dispose(){}}))
  const [x,z]=doldenWorld(u,v)
  player.reset({x,z,y:DOLDEN.y+h-terrain(x,z),yaw})
  const pos=()=>[...doldenLocal(player.position.x,player.position.z),player.worldY-DOLDEN.y]
  function step(n=1) {
    for(let i=0;i<n;i++) {
      house.update(1/60,session)
      if(!house.riding) player.update(1/60,input,yaw,world)
    }
  }
  function walk(a,b) {
    for(let i=0;i<250;i++) {
      const [x,z]=pos(),dx=a-x,dz=b-z,d=Math.hypot(dx,dz)
      if(d<.048) { forward=0;step(17);return }
      yaw=DOLDEN.yaw+Math.atan2(-dx,-dz)
      forward=Math.min(1,d*4)
      step()
    }
    assert.fail('Weg zu '+[a,b]+' versperrt bei '+pos()+' · '+house.action?.label)
  }
  function level(i) {
    assert.ok(Math.abs(pos()[2]-landings[i])<.06,'Ebene '+i+' bei '+pos())
    assert.ok(player.grounded)
  }
  step(2)
  return {house,world,player,input,walk,step,level,pos}
}

test('Ein Ortswechsel gibt alle Hauskollisionen frei und bewahrt die Türstellung bis zum Neustart',()=>{
  const {house,world,player,step}=setup(.94,-7.54,-.02)
  const entry=player.position.clone()
  assert.ok(house.interact())
  step(42)
  for(let i=0;i<2;i++) {
    player.position.set(0,0,0)
    step()
    assert.equal(world.cells.size,0)
    if(i) house.reset()
    player.position.copy(entry)
    step()
    assert.equal(house.action?.label,i?'Haustür öffnen':'Haustür schliessen')
  }
  house.dispose()
})

test('Freiestrasse 4 · von draussen durch die Haustür, alle vier Treppen hinauf und hinunter',()=>{
  const {house,world,walk,level,step}=setup(.94,-9.5,-.15)
  walk(.94,-7.54)
  assert.ok(house.interact(),'Haustür öffnen')
  step(55)
  walk(.94,-4.8)
  level(1)
  const path=[[1.42,-4.8],[2.81,-4.8],[3.75,-4.78],[4,-4.41],[4,-3.84],[3.75,-3.47],[2.85,-3.47],[1.42,-3.47]]
  const climb=up=>{ for(const [x,z] of (up?path:path.slice().reverse())) walk(x,z) }
  for(let i=2;i<=4;i++) { climb(true);level(i) }
  for(let i=3;i>=0;i--) { climb(false);level(i) }
  climb(true)
  level(1)
  house.dispose()
  assert.equal(world.cells.size,0)
})

test('Lift rufen, einsteigen, alle Haltestellen anfahren und die Kabine verlassen',()=>{
  const {house,player,input,walk,level,step}=setup(1.22,-1.63,-3.27)
  assert.equal(house.action?.label,'Einstellhalle öffnen')
  player.yaw=DOLDEN.yaw-Math.PI/2
  step()
  assert.equal(house.action?.label,'Lift rufen')
  house.interact()
  step(320)
  walk(2.88,-1.63)
  for(const i of [4,3,1,2,0]) {
    input.liftFloor=i
    step()
    assert.ok(house.riding)
    step(530)
    assert.equal(house.panel,i)
    level(i)
    walk(1.22,-1.63)
    assert.equal(house.panel,null)
    walk(2.88,-1.63)
  }
  house.dispose()
})
