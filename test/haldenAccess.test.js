import { createHalden } from '../src/halden.js'
import { terrain } from '../src/terrain.js'
import { CollisionWorld } from '../src/collision.js'
import { HALDEN,haldenLocal,haldenWorld } from '../src/haldenSite.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { Group,Vector3 } from 'three'
import { flood, point } from './houseAccess.js'
import { landings as levels } from '../src/haldenLevels.js'
test('Haldenstrasse 7 · Türen von beiden Seiten bedienen und alle Wohnungen und Nebenräume erreichen',()=>{
  const world=new CollisionWorld()
  const house=createHalden(new Group(),world,()=>({ready:Promise.resolve(),update(){},dispose(){}}))
  const player={grounded:true,position:new Vector3(),velocity:new Vector3(),yaw:0}
  const session={player,subject:player,vehicles:[],input:{}}
  function visit(p) {
    const [x,z]=haldenWorld(p.x,p.z)
    player.position.set(x,p.y+HALDEN.y-terrain(x,z),z)
    player.yaw=p.yaw+HALDEN.yaw
    house.update(0,session)
  }
  visit({x:15,y:0,z:-7.5,yaw:0})
  const boxes=()=>new Set([...world.cells.values()].flat())
  const leaves=new Set([...boxes()].map(b=>b.owner).filter(Boolean))
  assert.equal(leaves.size,48)
  const errors=[]
  for(const door of leaves) for(const side of [-1,1]) {
    visit(point(door,door.width/2,side*.55))
    const a=house.action
    if(!a || a.label!==door.name+' öffnen') errors.push([door.name,door.x,door.y,side,a?.label])
  }
  assert.deepEqual(errors,[])

  // Dieselbe E-Aktion wie am Bildschirm auslösen. Jeweils ausserhalb des
  // Schwenkbereichs warten, damit der Personenschutz freigibt.
  for(const door of leaves) {
    for(const side of [-1,1]) {
      visit(point(door,door.width/2,side*.55))
      if(house.action?.label===door.name+' öffnen') {
        house.interact()
        break
      }
    }
    visit({x:15,y:0,z:-7.5,yaw:0})
    house.update(2,session)
    if(door.amount!==1) errors.push([door.name,door.x,door.z,door.amount])
  }
  assert.deepEqual(errors,[])
  const obstacles=[...boxes()].map(({p,top,base})=>({p:p.map(([x,z])=>haldenLocal(x,z)),top,base}))
  for(const y of levels) {
    const accessible=flood(obstacles,y,{
      left:-8,top:-15,stride:940,rows:490,startAt:y>5?[18.83,-8.79]:[15.6,-7.42],
      exclude:(x,z,y)=>x>15.15 && x<16.65 && z< -5 && z> -6.6 ||
        x>13.65 && x<18.15 && z< -8.2 && z> -9.5 ||
        y>=0 && (x< -4.14 || x>31.71 || z>3 || z< -9.9)
    })
    for(const door of leaves) {
      if(Math.abs(door.y-y)>.1) continue
      let pass=false
      for(let u=.32;u<door.width-.3;u+=.035) {
        if([-.34,0,.34].every(v=>{
          const p=point(door,u,v)
          return accessible(p.x,p.z)
        })) { pass=true;break }
      }
      if(!pass) errors.push([y,door.name,door.x,door.z])
    }
  }
  assert.deepEqual(errors,[])
  house.dispose()
  assert.equal(world.cells.size,0)
})
