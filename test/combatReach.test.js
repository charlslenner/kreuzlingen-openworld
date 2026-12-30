import test from 'node:test'
import assert from 'node:assert/strict'
import { Player } from '../src/player.js'
import { Combat, NpcHealth } from '../src/combat.js'
import { CollisionWorld } from '../src/collision.js'
import { terrain } from '../src/terrain.js'
import { MELEE_TARGET } from '../src/config.js'

const frames=[[1/30],[1/60],[1/120],[.013,.028,.007,.043,.017],[.05,.23,1/60]]
const distances=[.55,.65,.75,.85,.95,1,1.04,1.06,1.07,1.08,1.10,1.15,1.20,1.25,1.30,1.55]

function series(x,z,steps,{seated=false,first=-1,count=5,blocked=false}={}) {
  const world=new CollisionWorld(),player=new Player()
  player.reset({x:0,z:0,yaw:0})
  const pose={x,z,y:terrain(0,0)-terrain(x,z),yaw:0,phase:0,gait:0}
  const npc=new NpcHealth(pose,{...pose},{seated})
  // Nur die Reichweite am ruhenden Modell messen. Die bewegten Schritte
  // mit Player.update werden in combatMotion und meleeTarget geprüft.
  const combat=new Combat(world,[()=>npc],null,{...MELEE_TARGET,maxLunge:0})
  combat.side=-first
  // In der Nische laufen Rückstoss und Flucht gegen die drei Wände.
  // In der reinen Winkelmessung bleiben Position und Sitzhöhe konstant.
  if(blocked) {
    world.box(0,z-.27,1,.04,2)
    for(const side of [-1,1]) world.box(side*.27,z,.04,.8,2)
  }
  const hits=[]
  for(let i=0;i<count;i++) {
    let contacts=0
    for(let t=0,j=0;t<.6-1e-9;j++) {
      const dt=Math.min(steps[j%steps.length],.6-t)
      combat.update(dt,player,j===0,false)
      if(j===0) {
        assert.ok(combat.swung)
        assert.equal(combat.side,i%2?-first:first)
      }
      if(combat.struck) contacts++
      if(blocked) npc.update(dt,player.position,world,()=>true)
      t+=dt
    }
    assert.ok(contacts<=1)
    hits.push(contacts)
  }
  assert.equal(npc.hp,100-20*hits.reduce((a,b)=>a+b))
  assert.equal(pose.x,x)
  assert.equal(pose.z,z)
  return hits
}

test('Fünf Angriffe in einer engen Nische nutzen mit beiden Händen die erreichbaren Bahnen',()=>{
  for(const steps of frames) for(const first of [-1,1]) {
    for(const d of distances) {
      const hits=series(0,-d,steps,{blocked:true,first})
      // Bei 1,15 und 1,20 m reicht mittig nur die rechte Hand.
      const expected=hits.map((_,i)=>Number(d<=1.10 || d<=1.20 && (i%2?-first:first)===1))
      assert.deepEqual(hits,expected,`${d} m, erste Hand ${first}, Zeitschritte ${steps}`)
    }
  }
})

test('Leicht seitliche Ziele sind bei der ersten Faust und in der Serie spiegelbildlich erreichbar',()=>{
  for(const steps of frames) for(const first of [-1,1]) for(const seated of [false,true]) {
    for(const x of [-.26,0,.26]) {
      const hits=series(x,-.90,steps,{first,seated})
      assert.deepEqual(hits,[1,1,1,1,1],`x=${x}, erste Hand ${first}, sitzend ${seated}, Zeitschritte ${steps}`)
    }
  }
})

test('Distanz und Winkel begrenzen Treffer bei sitzenden und stehenden Personen unabhängig von der Bildrate',()=>{
  for(const d of distances) for(const angle of [0,-10,10,-15,15,-20,20,-30,30,-45,45,180]) {
    const a=angle*Math.PI/180,x=d*Math.sin(a),z=-d*Math.cos(a)
    for(const first of [-1,1]) for(const seated of [false,true]) {
      const msg=`${d} m, ${angle}°, erste Hand ${first}, sitzend ${seated}`
      const hits=frames.map(steps=>series(x,z,steps,{seated,first,count:1})[0])
      assert.ok(hits.every(h=>h===hits[0]),msg)
      if(d>=1.25 || angle===180) assert.equal(hits[0],0,msg)
      if(d<=1.10 && Math.abs(angle)<=30) assert.equal(hits[0],1,msg)
      // Nach der vollständigen Drehung gilt an der Reichweitengrenze
      // derselbe seitliche Knöchelversatz wie bei einem Ziel in der Mitte.
      if(d===1.15 && Math.abs(angle)<=30) assert.equal(hits[0],Number(first===1),msg)
    }
  }
})
