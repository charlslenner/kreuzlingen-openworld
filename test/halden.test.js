import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Group } from 'three'
import { CollisionWorld } from '../src/collision.js'
import { Player } from '../src/player.js'
import { terrain } from '../src/terrain.js'
import { createHalden } from '../src/halden.js'
import { haldenWorld, haldenLocal, HALDEN } from '../src/haldenSite.js'
import { landings } from '../src/haldenLevels.js'

function setup(u,v,h) {
  const world=new CollisionWorld(),player=new Player()
  let forward=0,yaw=HALDEN.yaw-Math.PI/2
  const input={axes:()=>({right:0,forward})}
  const session={player,subject:player,vehicles:[],input}
  const scene=new Group()
  const house=createHalden(scene,world,()=>({ready:Promise.resolve(),update(){},dispose(){}}))
  const [x,z]=haldenWorld(u,v)
  player.reset({x,z,y:HALDEN.y+h-terrain(x,z),yaw})
  const pos=()=>[...haldenLocal(player.position.x,player.position.z),player.worldY-HALDEN.y]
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
      yaw=HALDEN.yaw+Math.atan2(-dx,-dz)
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

test('Haldenstrasse 7 · durch den Hauseingang, über alle drei Treppen und wieder zurück',()=>{
  const {house,walk,level,step}=setup(10.7,-9,-.04)
  walk(11.68,-9)
  assert.ok(house.interact(),'Haustür öffnen')
  step(55)
  walk(13,-8.84)
  level(1)
  walk(18.84,-8.84)
  level(2)
  const pass=[[18.84,-7.48],[13.04,-7.48],[13.04,-8.84]]
  for(const p of pass) walk(...p)
  walk(18.84,-8.84)
  level(3)
  for(let i=2;i>=0;i--) {
    walk(i?13.04:12.2,-8.84)
    level(i)
    if(i) {
      for(const p of pass.slice().reverse()) walk(...p)
      walk(18.84,-8.84)
    }
  }
  walk(18.84,-8.84)
  level(1)
  house.dispose()
})

test('Haldenstrasse 7 · Lift über vier Geschosse, seitlicher Ausstieg und Rückfahrt',()=>{
  const {house,world,walk,level,step,input}=setup(15.74,-7.46,0)
  walk(15.74,-5.84)
  for(const i of [3,0,2,1]) {
    input.liftFloor=i
    step()
    assert.ok(house.riding)
    step(520)
    level(i)
    assert.equal(house.panel,i)
    if(i===3) walk(17.45,-5.84)
    else walk(15.74,-7.46)
    assert.equal(house.panel,null)
    walk(15.74,-5.84)
  }
  house.dispose()
  assert.equal(world.cells.size,0)
})

test('Aus der Tiefgarage durch den Veloraum zum gerufenen Lift, Zustand bei Rückkehr',()=>{
  const {house,world,walk,player,step,level,input}=setup(9.96,-3.6,-3.5)
  walk(10.19,-5.42)
  walk(10.19,-7.59)
  walk(10.68,-7.59)
  assert.equal(house.action?.label,'Brandschutz öffnen')
  assert.ok(house.interact())
  step(36)
  assert.equal(house.action?.label,'Schwenkbereich freigeben')
  walk(9.88,-7.59)
  step(36)
  walk(12.11,-7.59)
  walk(15.74,-7.48)
  player.yaw=HALDEN.yaw+Math.PI
  step()
  assert.equal(house.action?.label,'Lift rufen')
  house.interact()
  step(250)
  walk(15.74,-5.86)
  assert.equal(house.panel,0)
  const cabin=player.position.clone()
  player.position.set(0,0,0)
  step()
  assert.equal(world.cells.size,0)
  player.position.copy(cabin)
  step()
  assert.equal(house.panel,0)
  input.liftFloor=1
  step(270)
  level(1)
  walk(15.74,-7.46)
  house.dispose()
})
