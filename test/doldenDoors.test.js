import test from 'node:test'
import assert from 'node:assert/strict'
import { Group } from 'three'
import { contains } from '../src/collision.js'
import { createDoldenDoors } from '../src/doldenDoors.js'

function house(visible) {
  const obstacles=new Set(),leaves=new Set(),root=new Group()
  const doors=createDoldenDoors(root,(p,top,base,owner)=>{
    const box={p,top,base,owner}
    if(owner) leaves.add(owner)
    obstacles.add(box)
    return ()=>obstacles.delete(box)
  },visible)
  return {obstacles,leaves,root,doors}
}

test('Haupttür reagiert auf Blick und Sichtlinie, stoppt vor der Figur und wird beim Reset wieder dicht',()=>{
  let clear=false
  const {doors,leaves,obstacles,root}=house(()=>clear)
  const main=[...leaves].find(o=>o.name==='Haustür')
  const outside={x:.7,y:0,z:-7.54,yaw:Math.PI}
  assert.equal(doors.action(outside),null)
  clear=true
  assert.equal(doors.action({...outside,yaw:0}),null)
  const action=doors.action(outside)
  assert.equal(action.label,'Haustür öffnen')
  const count=obstacles.size
  action.run()
  const blockedAt={...outside,z:-6.70}
  doors.update(1,blockedAt)
  assert.ok(main.amount>0 && main.amount<1)
  const stuck=main.amount
  doors.update(.5,blockedAt)
  assert.equal(main.amount,stuck)
  assert.match(doors.action(blockedAt).label,/Schwenkbereich/)
  doors.update(1,outside)
  assert.equal(main.amount,1)
  const isClosed=()=>[...obstacles].some(o=>o.owner===main && contains(o.p,.7,-6.157))
  assert.equal(isClosed(),false)
  const close=doors.action({x:.7,y:0,z:-5.32,yaw:0})
  assert.equal(close.label,'Haustür schliessen')
  close.run()
  doors.update(1,outside)
  assert.equal(isClosed(),true)
  action.run()
  doors.update(.25,outside)
  doors.reset()
  assert.equal(isClosed(),true)
  assert.equal(obstacles.size,count)
  doors.dispose()
  assert.equal(root.children.length,0)
  assert.equal(obstacles.size,0)
})

test('Die Schlupftür bleibt einzeln nutzbar. Der Garagenantrieb wartet auf freie Durchfahrt',()=>{
  const {doors,leaves,obstacles}=house()
  const gate=[...leaves].find(o=>o.name==='Garagentor')
  const slip=[...leaves].find(o=>o.name==='Schlupftür')
  const player={x:9.88,y:-3.32,z:-6.96,yaw:Math.PI}
  assert.equal(doors.action({...player,x:10.98}).label,'Garagentor öffnen')
  const pass=doors.action(player)
  assert.equal(pass.label,'Schlupftür öffnen')
  pass.run()
  doors.update(.5,player)
  assert.equal(slip.amount,1)
  assert.equal(gate.amount,0)
  const car={x:10.26,y:-2.1,z:-16,yaw:Math.PI,width:1.9,length:4.4}
  doors.update(.2,null,[{...car,y:0}])
  assert.equal(slip.amount,1)
  doors.update(.15,null,[car])
  assert.equal(gate.amount,0)
  assert.ok(slip.amount>0 && slip.amount<1)
  for(let i=0;i<120;i++) doors.update(1/60,null,[car])
  assert.equal(slip.amount,0)
  assert.equal(gate.amount,1)
  assert.equal([...obstacles].some(o=>o.owner===gate||o.owner===slip),false)
  doors.update(5,{...player,z:-5.57})
  assert.equal(gate.amount,1)
  doors.update(5,null)
  assert.equal(gate.amount,0)
  doors.update(1.5,null,[{...car,z:-2,y:-3.32}])
  assert.equal(gate.amount,1)
  doors.dispose()
})
