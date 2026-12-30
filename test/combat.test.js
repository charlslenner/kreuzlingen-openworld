import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { Combat, NpcHealth, NPC_STATE } from '../src/combat.js'
import { CollisionWorld,rectangle } from '../src/collision.js'
import { createNPC, seat } from '../src/npc.js'
import { Player } from '../src/player.js'
import { punchAlignment } from '../src/strike.js'

function setup(...points) {
  const world=new CollisionWorld(),player=new Player()
  player.reset({x:0,z:0,yaw:0})
  const targets=points.map(([x,z,y=0])=>{
    const pose={x,y,z,yaw:0,phase:0,gait:0}
    return new NpcHealth(pose,{...pose})
  })
  const combat=new Combat(world,targets.map(n=>()=>n))
  return {world,player,combat,targets}
}

test('Die Figur dreht sich sofort horizontal, folgt dem Ziel aber nicht',()=>{
  for(const steps of [[1/30],[1/60],[1/120],[.013,.029,.041],[.04,.23]]) {
    for(const change of ['zurück','quer','Drehung','Wand','leicht','Fahrzeug']) {
      const {world,player:p,combat,targets:[n]}=setup([.26,-.9])
      combat.update(.04,p,true,false)
      const a=p.punch.angle
      assert.ok(Math.abs(a-Math.atan2(-.26,.9))<1e-9)
      assert.equal(p.yaw,a)
      assert.equal(p.punch.aim,0)
      assert.ok(punchAlignment(p.punch)>0 && punchAlignment(p.punch)<1)
      if(change==='Drehung') p.yaw=Math.PI/2
      if(change==='Wand') world.box(0,-.5,2,.02,2)
      let hits=0
      for(let t=.04,i=0;t<.7;i++) {
        const dt=steps[i%steps.length]
        if(change==='zurück') n.pose.z-=4*dt
        if(change==='quer') n.pose.x-=4*dt
        if(change==='leicht') n.pose.x+=.3*dt
        combat.update(dt,p,false,change==='Fahrzeug')
        if(combat.struck) hits++
        if(p.punch) assert.equal(p.punch.angle,a)
        t+=dt
      }
      assert.equal(hits,Number(change==='leicht'),change)
      assert.equal(n.hp,100-20*hits)
      assert.equal(p.punch,null)
      assert.equal(p.yaw,change==='Drehung'?Math.PI/2:a)
      assert.equal(p.position.length(),0)
    }
  }
})

test('Wand, Scheibe, Fahrzeug und geschützte Personen geben keine Ausrichtung oder Treffer',()=>{
  for(const obstacle of ['Wand','Glas','Auto','bewusstlos','Sturz','hinten','weit','Höhe']) {
    const {world,player:p,combat,targets:[n]}=setup([.22,-.9])
    if(obstacle==='Wand') world.box(0,-.52,2,.1,3)
    if(obstacle==='Glas') world.box(0,-.48,2,.012,2.25,.94)
    if(obstacle==='Auto') world.add(rectangle(0,-.47,2,.45),1.44,0,{spec:{}})
    if(obstacle==='bewusstlos') n.hp=0
    if(obstacle==='Sturz') n.impulse={}
    if(obstacle==='hinten') n.pose.z=.9
    if(obstacle==='weit') n.pose.z=-2.71
    if(obstacle==='Höhe') n.pose.y=.62
    const hp=n.hp
    combat.update(.24,p,true,false)
    assert.ok(combat.swung && !combat.struck,obstacle)
    assert.equal(p.yaw,0,obstacle)
    assert.equal(combat.opponent,null,obstacle)
    assert.equal(n.hp,hp,obstacle)
  }
})

test('Freie Faustbahn hat Vorrang vor der Variantenfolge und die Zielwahl gewichtet den Winkel',()=>{
  const {world,player,combat,targets:[n]}=setup([0,-.93])
  // Eine schmale Kante verdeckt nur die gestreckte linke Gerade.
  world.box(-.059,-.46,.018,.012,1.8)
  combat.update(.24,player,true,false)
  assert.equal(n.hp,80)
  assert.equal(combat.variant,2)
  for(const reverse of [false,true]) {
    const group=setup([.36,-.77],[-.065,-.91])
    if(reverse) group.combat.targets.reverse()
    group.combat.update(.24,group.player,true,false)
    assert.ok(group.player.yaw>0)
    assert.deepEqual(group.targets.map(t=>t.hp),[100,80])
  }
})

test('A punch connects once, alternates sides, and requires facing and a clear line',()=>{
  const world=new CollisionWorld(), player=new Player()
  player.reset({x:0,z:0,yaw:0})
  const front={x:0,z:-1,yaw:0,phase:0,gait:0}, back={...front,z:1}
  const target=new NpcHealth(front,front), behind=new NpcHealth(back,back)
  const combat=new Combat(world,[()=>target,()=>behind])
  const swing=driving=>{
    combat.update(.04,player,true,driving)
    const side=player.punch?.side
    for(let i=0;i<14;i++) combat.update(.04,player,false,driving)
    return side
  }
  const wall=world.box(0,-.5,2,.02,2)
  const first=swing(false)
  assert.equal(target.hp,100)
  wall()
  assert.equal(swing(false),-first)
  assert.equal(target.hp,80)
  assert.equal(behind.hp,100)
  const vehicle=world.box(0,-.5,2,.5,1.38)
  swing(false)
  assert.equal(target.hp,80)
  vehicle()
  swing(true)
  assert.equal(target.hp,80)
})

test('Die Dame steht vor der Gegenwehr auf, nimmt Abstand und kehrt zum selben Rollator zurück',()=>{
  const world=new CollisionWorld(),scene=new Scene(), player=new Player()
  globalThis.document={createElement:()=>({getContext:()=>({fillRect(){},fillText(){}})})}
  const lady=createNPC(scene,world)
  delete globalThis.document
  const rollator=scene.children[1], origin=rollator.position.clone()
  player.reset({x:seat.x-1.07,z:seat.z+.13,yaw:-Math.PI/2})
  const combat=new Combat(world,[()=>lady.health])
  combat.update(.2,player,true,false)
  assert.equal(lady.health.hp,80)
  for(let i=0;i<61;i++) {
    combat.update(.04,player,false,false)
    lady.update(.04,player.position,()=>true)
    if(lady.health.stand<1 || lady.health.inSeat) assert.equal(player.hp,100)
    else assert.ok(world.clearBox(lady.health.pose.x,lady.health.pose.z,0,.245,.245,1.71))
  }
  assert.equal(player.hp,80)
  assert.equal(lady.health.state,NPC_STATE.FIGHTING)
  assert.equal(lady.health.stand,1)
  assert.ok(lady.health.encounter.attempts>=1)
  assert.ok(lady.health.counter.guard>.9)
  assert.deepEqual(rollator.position,origin)
  for(let i=0;i<4;i++) lady.health.hit(player.position)
  for(let i=0;i<1810;i++) lady.update(.1,player.position,()=>false)
  assert.equal(lady.health.fall,1)
  assert.equal(lady.health.state,NPC_STATE.RESPAWNING)
  player.position.z+=10
  lady.update(.1,player.position,()=>false)
  assert.equal(lady.health.hp,100)
  assert.equal(lady.health.stand,0)
  assert.deepEqual([lady.health.pose.x,lady.health.pose.z],[seat.x,seat.z])
  assert.deepEqual(rollator.position,origin)
})
