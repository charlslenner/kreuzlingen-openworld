import { createDoldenhof } from '../src/doldenhof.js'
import { terrain } from '../src/terrain.js'
import { CollisionWorld } from '../src/collision.js'
import { DOLDEN,doldenLocal,doldenWorld } from '../src/doldenSite.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { Group,Vector3 } from 'three'
import { flood, point } from './houseAccess.js'
import { levels } from '../src/doldenLevels.js'
test('Die Spielfigur kann alle Durchgänge auslösen und passieren',()=>{
  const world=new CollisionWorld()
  const house=createDoldenhof(new Group(),world,()=>({ready:Promise.resolve(),update(){},dispose(){}}))
  const player={grounded:true,position:new Vector3(),velocity:new Vector3(),yaw:0}
  const session={player,subject:player,vehicles:[],input:{}}
  function visit(p) {
    const [x,z]=doldenWorld(p.x,p.z)
    player.position.set(x,p.y+DOLDEN.y-terrain(x,z),z)
    player.yaw=p.yaw+DOLDEN.yaw
    house.update(0,session)
  }
  visit({x:1,y:0,z:-3,yaw:0})
  const boxes=()=>new Set([...world.cells.values()].flat())
  const leaves=new Set([...boxes()].map(b=>b.owner).filter(Boolean))
  assert.equal(leaves.size,123)
  const errors=[]
  for(const door of leaves) for(const side of [-1,1]) {
    visit(point(door,door.name==='Garagentor' ? .5 : door.width/2,side*.55))
    const a=house.action
    if(!a || a.label!==door.name+' öffnen') errors.push([door.name,door.x,door.y,side,a?.label])
  }
  assert.deepEqual(errors,[])

  // Dieselbe E-Aktion wie am Bildschirm auslösen. Jeweils ausserhalb des
  // Schwenkbereichs warten, damit der Personenschutz freigibt.
  // Die Schlupftür ist der einzige in eine zweite Tür integrierte
  // Durchgang. Zuerst einzeln prüfen und vor dem Rolltor zurücksetzen.
  const slip=[...leaves].find(door=>door.name==='Schlupftür')
  const order=[...leaves].filter(door=>door!==slip)
  for(const door of [slip,...order]) {
    for(const side of [-1,1]) {
      visit(point(door,door.name==='Garagentor' ? .5 : door.width/2,side*.55))
      if(house.action?.label===door.name+' öffnen') {
        house.interact()
        break
      }
    }
    visit({x:1,y:0,z:-3,yaw:0})
    house.update(2,session)
    if(door.amount!==1) errors.push([door.name,door.x,door.z,door.amount])
    if(door===slip) house.reset()
  }
  assert.deepEqual(errors,[])
  const obstacles=[...boxes()].map(({p,top,base})=>({p:p.map(([x,z])=>doldenLocal(x,z)),top,base}))
  for(const y of levels) {
    const accessible=flood(obstacles,y,{
      left:-24,top:-11,stride:850,rows:450,startAt:[1,-2.5],
      exclude:(x,z,y)=>y>=0 && (Math.abs(x)>13.4||z< -7.23||z>7.9) ||
        x>1.94 && x<4.57 && z< -1.06 && z> -5.39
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
