import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene,Vector3 } from 'three'
import { CollisionWorld } from '../src/collision.js'
import { createEmployeeNPC } from '../src/employeeNpc.js'
import { createNPC,seat } from '../src/npc.js'
import { createScooterModels } from '../src/scooterModel.js'
import { ScooterTrip } from '../src/scooterNpc.js'
import { station } from '../src/station.js'
import { terrain } from '../src/terrain.js'

function setup() {
  const world=new CollisionWorld(),scene=new Scene()
  const ctx=new Proxy({},{get:()=>()=>ctx})
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  try {
    station(new Scene(),world)
    const lady=createNPC(scene,world)
    const employee=createEmployeeNPC(scene,world)
    return {scene,world,lady,employee}
  } finally { delete globalThis.document }
}

// An den tatsächlich gezeichneten Dreiecken messen. Die Hüllbox eines
// gedrehten Arms wäre grösser und das verdeckte Visier gehört nicht dazu.
function measure(root,observer) {
  root.updateMatrixWorld(true)
  const q=new Vector3()
  let low=Infinity,back=-Infinity,gap=Infinity
  root.traverseVisible(part=>{
    assert.ok(part.matrixWorld.elements.every(Number.isFinite),part.name)
    if(!part.isMesh || part.material.transparent) return
    const position=part.geometry.attributes.position
    for(let i=0;i<position.count;i++) {
      q.fromBufferAttribute(position,i).applyMatrix4(part.matrixWorld)
      low=Math.min(low,q.y-terrain(q.x,q.z))
      back=Math.max(back,q.z)
      gap=Math.min(gap,Math.hypot(q.x-observer.x,q.z-observer.z))
    }
  })
  return {low,back,gap}
}

test('Der Mitarbeiter bleibt vor der Glasscheibe, fängt sich und sinkt auf den Shopboden',()=>{
  const {scene,world,employee}=setup()
  const root=scene.getObjectByName('Tamoil-Mitarbeiter'),torso=root.children[0]
  const [head,thigh,arm]=torso.children.filter(o=>o.isGroup)
  const shin=thigh.children.find(o=>o.isGroup),elbow=arm.children.find(o=>o.isGroup)
  const {health}=employee,p=health.pose
  const player=new Vector3(-8.1,0,-1.252)
  Object.assign(p,{x:player.x,z:-.352,yaw:Math.PI})
  assert.ok(world.clearBox(p.x,p.z,0,.25,.25,1.74))
  assert.ok(!world.clearBox(p.x,p.z+.01,0,.25,.25,1.74))
  for(const id of [0,1,2,3,4]) {
    assert.ok(health.hit(player,id))
    let bend=0,nod=0,block=0
    for(let frame=0;frame<(health.hp?18:32);frame++) {
      employee.update(1/30,player,player,()=>true,()=>health.hp>0)
      employee.draw(player)
      const {low,back,gap}=measure(root,player)
      assert.ok(low>-.016 && low<.019,'Bodenabstand '+low)
      assert.ok(back<-.1,'Scheibe '+back)
      assert.ok(gap>.23,'Spielerabstand '+gap)
      bend=Math.max(bend,shin.rotation.x)
      nod=Math.max(nod,-head.rotation.x)
      block=Math.max(block,-elbow.rotation.x)
    }
    assert.ok(bend>.49 && nod>.1 && block>.38,[id,bend,nod,block].join(' '))
    assert.equal(p.z,-.352)
  }
  assert.equal(health.fall,1)
  assert.equal(health.reaction,null)
  const rest=head.matrixWorld.clone()
  employee.update(.5,player,player,()=>true)
  employee.draw(player)
  root.updateMatrixWorld(true)
  assert.deepEqual(rest,head.matrixWorld)
})

test('Die Dame reagiert im Sitzen und der Fahrer zu Fuss, ohne die Fahrzeuge zu bewegen',()=>{
  const {scene,world,lady}=setup()
  const [root,rollator]=scene.children,torso=root.children[0]
  const player=new Vector3(seat.x-.95,0,seat.z)
  const hand=torso.children[1],rest=hand.position.y
  const origin=rollator.position.clone()
  assert.ok(lady.health.hit(player))
  for(let i=0;i<12;i++) {
    lady.update(1/60,player,()=>true)
    lady.draw(1/60,player)
    assert.equal(lady.health.stand,0)
    assert.equal(lady.health.pose.gait,0)
    if(i===5) assert.ok(torso.rotation.x<-.1 && torso.children[0].rotation.x<-.1)
  }
  assert.ok(hand.position.y>rest+.15)
  for(let i=0;i<90;i++) {
    lady.update(1/60,player,()=>true)
    lady.draw(1/60,player)
  }
  assert.equal(lady.health.stand,1)
  assert.deepEqual(rollator.position,origin)
  const trip=new ScooterTrip(world),models=createScooterModels(scene)
  trip.walkTo('WALK_TO_SHOP',trip.trip.shopWalk)
  Object.assign(trip.rider,{x:3.1,z:22.1,yaw:0,gait:1})
  player.set(3.1,0,23)
  const bike=trip.bike.position.clone()
  assert.equal(trip.target,trip.health)
  const upper=models.rider.children.find(o=>o.isGroup)
  const palm=models.rider.getObjectByName('Hand 1')
  for(const hp of [100,20]) {
    trip.health.hp=hp
    assert.ok(trip.health.hit(player,0))
    for(let i=0;i<60;i++) {
      trip.health.update(1/60,player,world,()=>true)
      models.draw(trip.bike,trip.rider,trip.health)
      const {low}=measure(models.rider,player)
      assert.ok(low>-.018 && low<.04,'Schuh oder Rücken '+low)
      if(i===5 && hp===100) {
        assert.ok(upper.rotation.x<-.16 && upper.children[0].rotation.x<-.12)
        assert.ok(palm.position.y>.96)
      }
    }
  }
  assert.deepEqual(trip.bike.position,bike)
  assert.equal(trip.health.fall,1)
})

test('Nach dem Abfangen bleibt bei gleicher Gangphase die normale Laufpose erhalten',()=>{
  const {scene,employee,world}=setup()
  const root=scene.getObjectByName('Tamoil-Mitarbeiter')
  const h=employee.health,p=h.pose,player=new Vector3(3.1,0,23)
  const walk=()=>{
    Object.assign(p,{x:3.1,z:22.1,gait:1,phase:.73,yaw:0})
    employee.draw(player)
    root.updateMatrixWorld(true)
    const pose=[]
    root.traverse(part=>pose.push(...part.matrixWorld.elements))
    return pose
  }
  const original=walk()
  for(let id=0;id<6;id++) {
    h.reset()
    h.hit(player,id)
    for(let i=0;i<60;i++) {
      h.update(1/60,player,world,()=>true)
      employee.draw(player)
    }
    assert.equal(h.reaction,null)
    assert.deepEqual(walk(),original)
  }
})

test('Mit 20 HP am Pylon fällt die Dame seitlich neben den unveränderten Rollator',()=>{
  const {scene,lady}=setup()
  const [root,rollator]=scene.children,origin=rollator.position.clone()
  const player=new Vector3(seat.x-1,0,seat.z)
  const h=lady.health
  h.hp=20
  assert.ok(h.hit(player,2))
  let previous=0
  const local=new Vector3()
  for(let frame=0;frame<40;frame++) {
    lady.update(1/40,player,()=>true)
    lady.draw(1/40,player)
    const {low,gap}=measure(root,player)
    assert.ok(Math.abs(low)<.023,'Bodenkontakt '+low)
    assert.ok(gap>.27)
    const side=rollator.worldToLocal(root.children[0].getWorldPosition(local)).x
    assert.ok(Math.abs(side-previous)<.09,'Seitliche Bewegung '+side)
    previous=side
  }
  assert.equal(h.fall,1)
  assert.equal(h.stand,0)
  assert.equal(h.reaction,null)
  assert.deepEqual(rollator.position,origin)
  assert.ok(Math.abs(previous)>.8)
  root.traverseVisible(part=>{
    if(!part.isMesh || part.material.transparent) return
    const attr=part.geometry.attributes.position
    for(let i=0;i<attr.count;i++) {
      local.fromBufferAttribute(attr,i).applyMatrix4(part.matrixWorld)
      assert.ok(Math.abs(rollator.worldToLocal(local).x)>.41)
    }
  })
})
