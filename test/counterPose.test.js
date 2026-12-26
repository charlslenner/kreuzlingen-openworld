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
import { attacks, closes, fist, opens } from '../src/strike.js'
import { MELEE } from '../src/config.js'
import { legPoint } from '../src/legStrike.js'
import { counterHand } from '../src/counterPose.js'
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
  return {world,actors,rollator,cigarette:root.getObjectByName('Zigarette'),rider:models.rider}
}

test('Mitarbeiter, Fahrer und Dame treffen mit der sichtbaren Faust und decken mit der anderen',()=>{
  const up=new Vector3(0,1,0)
  for(const hz of [30,60,120]) for(const hp of [100,80]) {
    const {world,actors,rollator,cigarette}=setup(),origin=rollator.position.clone()
    for(const [npc,draw,hand] of actors) {
      const p=npc.pose,player=new Player(),combat=new Combat(world,[()=>npc])
      player.reset({x:p.x+.9*Math.sin(p.yaw),z:p.z+.9*Math.cos(p.yaw),yaw:p.yaw})
      npc.hp=hp
      let contact=0,success=0
      npc.onSound=kind=>{if(kind==='counter') success++}
      for(let i=0;i<hz*(npc.seated?2.7:1.5);i++) {
        combat.update(1/hz,player,i===0,false)
        npc.update(1/hz,player.position,world,()=>true)
        draw(player.position,1/hz)
        const a=npc.counter
        if(npc.seated) assert.equal(cigarette.visible,!a)
        if(!a || a.age<opens(a.id) || a.age>closes(a.id)) continue
        contact++
        assert.equal(npc.stand,1)
        for(const side of [-1,1]) {
          const q=counterHand(new Vector3(),a,side)
          if(a.id<6 && side===a.side) {
            const impact=fist(new Vector3(),a.age,a.id,a.hit,a.reach)
            impact.z*=-1
            assert.ok(impact.distanceTo(q)<.001)
          } else assert.ok(q.y>1.4 && q.z>.21)
          q.applyAxisAngle(up,p.yaw).add(new Vector3(p.x,worldY(p),p.z))
          const error=q.distanceTo(hand(side))
          assert.ok(error<.02,npc.personality.type+' '+a.id+' Handabstand '+error+' m bei '+hz+' Hz')
        }
      }
      assert.ok(contact>0,[hz,hp,npc.personality.index,npc.state,npc.encounter?.action,p.x,p.z,npc.exitSide].join(' '))
      assert.ok(success>0)
      assert.equal(player.hp,100-20*success)
      assert.deepEqual(rollator.position,origin)
    }
  }
})

for(const hz of [30,60,120]) {
  test(hz+' Hz · Kniestoss und Schuhballen des Fahrers folgen der Kontaktbahn beider Seiten',()=>{
    const {actors,rider}=setup(),[n,draw]=actors[1]
    const p=n.pose,up=new Vector3(0,1,0)
    for(const id of [6,7]) for(const side of [-1,1]) {
      const shoe=rider.getObjectByName('Schuh '+side)
      const shin=rider.getObjectByName('Unterschenkel '+side)
      const support=rider.getObjectByName('Schuh '+(-side))
      const reach=id===6?MELEE.kneeReach:MELEE.kickReach
      let contacts=0,plant
      for(let i=0;i/hz<=attacks[id].peak+attacks[id].settle;i++) {
        const age=i/hz
        n.counter={id,age,side,reach,guard:1}
        draw()
        const ankle=shoe.getWorldPosition(new Vector3())
        const actual=id===6?shin.getWorldPosition(new Vector3()).multiplyScalar(2).sub(ankle):
          shoe.localToWorld(new Vector3(0,-.045,.141))
        const fixed=support.getWorldPosition(new Vector3())
        plant??=fixed
        assert.ok(Math.abs(fixed.y-worldY(p)-.069)<.005)
        assert.ok(fixed.distanceTo(plant)<.001,'Standfuss rutscht')
        if(age<opens(id) || age>closes(id)) continue
        contacts++
        const goal=legPoint(new Vector3(),age,id,side,reach)
        goal.z*=-1
        goal.applyAxisAngle(up,p.yaw).add(new Vector3(p.x,worldY(p),p.z))
        assert.ok(actual.distanceTo(goal)<.002)
      }
      assert.ok(contacts>0)
    }
  })

  test(hz+' Hz · Zum freien Rand des Rollators treten und rückwärts zum selben Sitz zurück',()=>{
    for(const side of [-1,1]) {
      const {world,actors,rollator,cigarette}=setup()
      const [n,draw]=actors[2],p=n.pose,home=n.home,origin=rollator.position.clone()
      const c=Math.cos(home.yaw),s=Math.sin(home.yaw)
      const player=new Player(),combat=new Combat(world,[()=>n])
      player.reset({x:home.x+s*1.07,z:home.z+c*1.07,yaw:home.yaw})
      const blocked=(x,z)=>side*(c*(x-home.x)-s*(z-home.z))<-.6
      let outside=false
      for(let i=0;i<13*hz;i++) {
        const {x,z}=p
        combat.update(1/hz,player,i===0,false)
        n.update(1/hz,player.position,world,()=>true,blocked)
        draw(player.position,1/hz)
        assert.ok(Math.hypot(x-p.x,z-p.z)<1.85/hz+.002)
        if(n.encounter && !n.inSeat) {
          assert.equal(n.exitSide,side)
          assert.equal(n.stand,1)
          assert.ok(world.clearBox(p.x,p.z,0,.249,.249,1.72))
          outside=true
        }
        if(!outside) assert.equal(player.hp,100)
        if(i===3*hz) player.position.x-=7
        if(outside && !n.active) break
      }
      assert.ok(outside && player.hp<100)
      assert.equal(n.active,false)
      assert.equal(n.stand,0)
      assert.equal(n.exitSide,0)
      assert.equal(cigarette.visible,true)
      assert.deepEqual([p.x,p.z,p.yaw],[home.x,home.z,home.yaw])
      assert.deepEqual(rollator.position,origin)
    }
  })

  test(hz+' Hz · Bei zwei versperrten Seiten bleibt die Dame im Sitz und trifft niemanden',()=>{
    const {world,actors}=setup(),[n]=actors[2]
    const {x,z,yaw}=n.pose
    const player=new Player(),combat=new Combat(world,[()=>n])
    player.reset({x:x-1.07,z:z+.13,yaw:-Math.PI/2})
    for(let i=0;i<6*hz;i++) {
      combat.update(1/hz,player,!i,false)
      n.update(1/hz,player.position,world,()=>true,(a,b)=>Math.hypot(x-a,z-b)>.54)
      assert.equal(n.stand,0)
      assert.equal(player.hp,100)
    }
    assert.equal(n.hp,80)
    assert.equal(n.active,false)
    assert.deepEqual([n.pose.x,n.pose.z,n.pose.yaw],[x,z,yaw])
  })
}
