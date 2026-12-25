import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene, Vector3 } from 'three'
import { CollisionWorld } from '../src/collision.js'
import { Combat } from '../src/combat.js'
import { createEmployeeNPC } from '../src/employeeNpc.js'
import { createNPC } from '../src/npc.js'
import { Player } from '../src/player.js'
import { createScooterModels } from '../src/scooterModel.js'
import { ScooterTrip } from '../src/scooterNpc.js'
import { closes, fist, opens } from '../src/strike.js'
import { worldY } from '../src/terrain.js'

function setup() {
  const scene=new Scene(),world=new CollisionWorld()
  let lady
  globalThis.document={createElement:()=>({getContext:()=>({fillRect(){},fillText(){}})})}
  try { lady=createNPC(scene,world) } finally { delete globalThis.document }
  const [root,rollator]=scene.children
  const employee=createEmployeeNPC(scene,world)
  const body=scene.getObjectByName('Tamoil-Mitarbeiter')
  const trip=new ScooterTrip(world),models=createScooterModels(scene)
  trip.walkTo('WALK_TO_SHOP',trip.trip.shopWalk)
  Object.assign(employee.health.pose,{x:-3.35,z:2.29,yaw:1})
  Object.assign(trip.health.pose,{x:.15,z:3.65,yaw:-1})
  // An den Mittelpunkten der modellierten Hände messen. Die Ärmel der
  // Dame und des Mitarbeiters tragen die Hand direkt im selben Netz.
  const actors=[
    [employee.health,p=>employee.draw(p),
      s=>body.getObjectByName('Unterarm '+s).localToWorld(new Vector3(0,-.291,.006))],
    [trip.health,()=>models.draw(trip.bike,trip.rider,trip.health),
      s=>models.rider.getObjectByName('Hand '+s).getWorldPosition(new Vector3())],
    [lady.health,(p,dt)=>lady.draw(dt,p),s=>s===1?
      root.getObjectByName('Hand 1').localToWorld(new Vector3(.03,0,0)):
      root.getObjectByName('Unterarm -1').localToWorld(new Vector3(.082,.002,.262))]
  ]
  return {world,actors,rollator,cigarette:root.getObjectByName('Zigarette')}
}

test('Mitarbeiter, Fahrer und Dame treffen mit der sichtbaren Faust und decken mit der anderen',()=>{
  const up=new Vector3(0,1,0)
  for(const hz of [30,60,120]) for(const hp of [100,80]) {
    const {world,actors,rollator,cigarette}=setup(),origin=rollator.position.clone()
    for(const [npc,draw,hand] of actors) {
      const p=npc.pose,player=new Player(),combat=new Combat(world,[()=>npc])
      player.reset({x:p.x+.9*Math.sin(p.yaw),z:p.z+.9*Math.cos(p.yaw),yaw:p.yaw})
      npc.hp=hp
      let contact=0
      for(let i=0;i<hz*1.5;i++) {
        combat.update(1/hz,player,i===0,false)
        npc.update(1/hz,player.position,world,()=>true)
        draw(player.position,1/hz)
        const a=npc.counter
        if(npc.seated) assert.equal(cigarette.visible,!a)
        if(!a || a.age<opens(a.id) || a.age>closes(a.id)) continue
        contact++
        assert.equal(npc.stand,1)
        for(const side of [-1,1]) {
          const id=side<0?0:1
          const q=fist(new Vector3(),id===a.id?a.age:0,id,a.hit,a.reach)
          q.z=-q.z
          q.applyAxisAngle(up,p.yaw).add(new Vector3(p.x,worldY(p),p.z))
          const error=q.distanceTo(hand(side))
          assert.ok(error<.02,'Handabstand '+error+' m bei '+hz+' Hz')
        }
      }
      assert.ok(contact>0)
      assert.equal(player.hp,80)
      assert.deepEqual(rollator.position,origin)
    }
  }
})
