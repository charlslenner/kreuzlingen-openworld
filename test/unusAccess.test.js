import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, Vector3 } from 'three'
import { createUnus } from '../src/unus.js'
import { UNUS,unusLocal,unusWorld } from '../src/unusSite.js'
import { flats,landings } from '../src/unusPlan.js'
import { stairAngle } from '../src/unusLevels.js'
import { CollisionWorld } from '../src/collision.js'
import { terrain,worldY } from '../src/terrain.js'
import { flood,point } from './houseAccess.js'

function setup(t) {
  const world=new CollisionWorld()
  const house=createUnus(new Group(),world,()=>({ready:Promise.resolve(),update(){},dispose(){}}))
  const player={grounded:true,position:new Vector3(),yaw:0}
  const session={subject:player,player,vehicles:[],input:{}}
  function visit({x,z,y,yaw=0}) {
    const [u,v]=unusWorld(x,z)
    player.position.set(u,UNUS.y+y-terrain(u,v),v)
    player.yaw=UNUS.yaw+yaw
    house.update(0,session)
  }
  visit({x:21.9,z:-13.45,y:.32})
  t.after(()=>{house.dispose();assert.equal(world.cells.size,0)})
  const boxes=()=>new Set([...world.cells.values()].flat())
  return {world,house,session,visit,boxes}
}

test('Schützenstrasse 34 · vom Lift zu allen 60 Wohnungen, Bädern, Balkonen und in die Waschküche',t=>{
  const {house,session,visit,boxes}=setup(t)
  const doors=new Set([...boxes()].map(b=>b.owner).filter(Boolean))
  for(const door of doors) {
    visit(point(door,door.width/2,.65))
    assert.equal(house.action?.label,door.name+' öffnen')
    house.interact()
    visit({x:21.9,z:-13.45,y:.32})
    house.update(2,session)
    assert.equal(door.amount,1,door.name)
  }
  const obstacles=[...boxes()].map(({p,top,base})=>({p:p.map(q=>unusLocal(...q)),top,base}))
  const errors=[]
  for(const y of landings) {
    const accessible=flood(obstacles,y,{
      left:-10,top:-41,stride:1140,rows:885,startAt:[21.90,-13.45],
      exclude:(x,z)=>x>=22.77 && x<24.94 && z< -12.43 && z> -14.50 ||
        x>15.43 && x<20.12 && z< -13.04 && z> -14.34 ||
        y>0 && (x<0 || x>44.62 || z< -37.06 || z< -11.5 && (x<13.54 || x>34.90))
    })
    if(y<0) {
      for(const p of [[18.45,-19.9],[-8.5,-15.3],[41,-24],[-5,-7]]) assert.ok(accessible(...p),p.join())
    }
    for(const flat of flats) if(flat.y===y) {
      for(const [a,b] of [[.32,2.955],[1.22,1.53],[flat.depth-.48,2.99],[flat.front+.35,2.99]]) {
        const [x,t]=flat.point(a,b)
        if(!accessible(x,-t)) errors.push([flat.id,a,b])
      }
    }
  }
  assert.deepEqual(errors,[])
})

test('Schützenstrasse 34 · alle Treppenläufe in beiden Richtungen mit Bodenkontakt',t=>{
  const {world}=setup(t)
  function walk(path,from,to) {
    let h=from
    for(const [u,v] of path) {
      const [x,z]=unusWorld(u,-v)
      const y=h+UNUS.y-terrain(x,z)
      const p={x,z,y:y-.01}
      const grounded=world.resolve(p,y,{y:-.1},true)
      const next=worldY(p)-UNUS.y
      assert.ok(grounded && Math.abs(h-next)<.24 && Math.hypot(x-p.x,z-p.z)<.001,[u,v,h,next,p.x-x,p.z-z].join())
      h=next
    }
    assert.ok(Math.abs(h-to)<.01,[from,to,h].join())
  }
  for(let i=0;i<3;i++) {
    const path=Array.from({length:63},(_,k)=>[14.80+.10*k,13.68])
    walk(path,landings[i],landings[i+1])
    walk(path.reverse(),landings[i+1],landings[i])
  }
  for(let i=1;i<3;i++) {
    const path=Array.from({length:101},(_,k)=>{
      const a=Math.PI+stairAngle-.15+(2*(Math.PI-stairAngle)+.30)*k/100
      return [28.22+1.16*Math.cos(a),35.99+1.16*Math.sin(a)]
    })
    walk(path,landings[i],landings[i+1])
    walk(path.reverse(),landings[i+1],landings[i])
  }
})
