import test from 'node:test'
import assert from 'node:assert/strict'
import { Group } from 'three'
import { CollisionWorld } from '../src/collision.js'
import { Player } from '../src/player.js'
import { terrain } from '../src/terrain.js'
import { createUnus } from '../src/unus.js'
import { UNUS, unusLocal, unusWorld } from '../src/unusSite.js'
import { landings } from '../src/unusPlan.js'
import { point } from './houseAccess.js'

function setup() {
  const world=new CollisionWorld(),player=new Player()
  const house=createUnus(new Group(),world,()=>({ready:Promise.resolve(),update(){},dispose(){}}))
  const input={axes:()=>({forward:0,right:0})}
  const session={player,subject:player,input,vehicles:[]}
  function visit({x,z,y,yaw}) {
    const [u,v]=unusWorld(x,z)
    player.reset({x:u,z:v,y:UNUS.y+y-terrain(u,v),yaw:UNUS.yaw+yaw})
    house.update(0,session)
  }
  const tick=dt=>house.update(dt,session)
  return {house,world,player,input,visit,tick}
}

test('Schützenstrasse 34 · Türen beidseitig bedienen, Nummern und Personenschutz',()=>{
  const {world,house,visit,tick}=setup()
  visit({x:20,z:-10.5,y:landings[1],yaw:0})
  const doors=new Set([...world.cells.values()].flat().map(b=>b.owner).filter(Boolean))
  assert.equal(doors.size,187)
  const rooms=[...doors].filter(d=>d.name.startsWith('Wohnung '))
  assert.equal(rooms.length,60)
  for(const name of ['Balkontür','Bad']) assert.equal([...doors].filter(d=>d.name===name).length,60)
  for(const door of doors) for(const side of [-1,1]) {
    visit(point(door,door.width/2,side*.55))
    assert.equal(house.action?.label,door.name+' öffnen','Tür bei '+[door.x,door.z,door.y,side])
  }
  for(const [i,prefix] of ['', '10', '20'].entries()) {
    const labels=rooms.filter(d=>d.y===landings[i+1]).map(d=>d.name)
    for(let n=1;n<=20;n++) assert.ok(labels.includes('Wohnung '+prefix+n))
  }
  const door=rooms.find(d=>d.name==='Wohnung 2020')
  const approach=point(door,door.width/2,.55)
  visit(approach)
  house.interact()
  tick(1)
  assert.equal(door.amount,1)
  visit(point(door,door.width/2,.095))
  house.interact()
  tick(1)
  assert.equal(house.action?.label,'Durchgang freigeben')
  assert.ok(door.amount>0)
  visit(approach)
  tick(1)
  assert.equal(door.amount,0)
  house.interact()
  tick(1)
  visit({x:550,z:0,y:0,yaw:0})
  assert.equal(world.cells.size,0)
  visit(approach)
  assert.equal(house.action?.label,'Wohnung 2020 schliessen')
  house.reset()
  tick(0)
  assert.equal(house.action?.label,'Wohnung 2020 öffnen')
  house.dispose()
  assert.equal(world.cells.size,0)
})

test('Schützenstrasse 34 · Lift rufen, alle Halte wählen und jeweils aussteigen',()=>{
  const {house,world,visit,input,player,tick}=setup()
  const yaw=UNUS.yaw-Math.PI/2
  const x=()=>unusLocal(player.position.x,player.position.z)[0]
  function walk(forward,frames) {
    input.axes=()=>({forward,right:0})
    for(let i=0;i<frames;i++) {
      tick(1/60)
      if(!house.riding) player.update(1/60,input,yaw,world)
    }
  }
  visit({x:22,z:-13.455,y:landings[0],yaw:-Math.PI/2})
  walk(1,30)
  assert.ok(x()<22.51,'Zugang zum leeren Schacht gesperrt')
  assert.equal(house.action?.label,'Lift rufen')
  assert.ok(house.interact())
  walk(1,75)
  assert.ok(x()<22.51,'Sperre bleibt während der Fahrt bestehen')
  walk(0,200)
  walk(1,25)
  walk(0,16)
  assert.equal(house.panel,0)
  for(const i of [3,1,2,0]) {
    const start=x()
    input.liftFloor=i
    walk(1,40)
    assert.ok(house.riding)
    assert.equal(house.panel,null)
    assert.equal(x(),start)
    walk(0,410)
    assert.equal(house.panel,i)
    assert.ok(Math.abs(player.worldY-UNUS.y-landings[i])<.01)
    walk(-1,31)
    walk(0,16)
    assert.ok(x()<22.5)
    assert.equal(house.panel,null)
    walk(1,31)
    walk(0,16)
    assert.equal(house.panel,i)
  }
  house.dispose()
  assert.equal(world.cells.size,0)
})
