import test from 'node:test'
import assert from 'node:assert/strict'
import { Combat, NpcHealth, NPC_STATE } from '../src/combat.js'
import { CollisionWorld } from '../src/collision.js'
import { COMBAT, IMPACT } from '../src/config.js'
import { Player } from '../src/player.js'
import { personalities } from '../src/personality.js'

const visible=()=>true
const frames=[[1/30],[1/60],[1/120],[.013,.028,.007,.043,.017],[.05,.23,1/60]]
const viewer={x:0,y:0,z:0}
function target(x=0,z=-.9,yaw=0,personality) {
  const pose={x,z,yaw,y:0,gait:0,phase:0}
  return new NpcHealth(pose,{...pose},{personality})
}
function corner(w) {
  w.box(0,-1.17,1,.04,2)
  for(const side of [-1,1]) w.box(side*.27,-.9,.04,.8,2)
}

test('Alle fünf Kontakte in der Nische sind sichtbar, auch mit bereits freigegebener Flucht',()=>{
  for(const steps of frames) {
    const world=new CollisionWorld(),player=new Player(),npc=target(0,-.9,0,personalities.citizens[1])
    player.reset({x:0,z:0,yaw:0})
    corner(world)
    const fight=new Combat(world,[()=>npc])
    const sounds=[]
    npc.onSound=kind=>sounds.push(kind)
    let pool
    for(let i=1;i<=5;i++) {
      let count=0,torso=0,nod=0,knee=0,guard=0
      for(let t=0,j=0;t<.6-1e-9;j++) {
        const dt=Math.min(steps[j%steps.length],.6-t)
        fight.update(dt,player,!j,false)
        npc.update(dt,player.position,world,visible)
        t+=dt
        assert.equal(npc.pose.x,0)
        assert.equal(npc.pose.z,-.9)
        const r=npc.reaction
        if(fight.struck) {
          count++
          assert.ok(r.age<=dt+1e-9 && r.weight>0)
          assert.ok(Math.abs(r.lean)+Math.abs(r.tilt)+r.brace>.025)
          if(i===3 || i===4) {
            assert.equal(npc.flinchTime,0)
            assert.equal(npc.escapeIn,0)
            assert.equal(npc.state,NPC_STATE.FLEEING)
          }
        }
        if(!count) continue
        pool??=r.pool
        assert.equal(r.pool,pool)
        assert.ok(r.velocity.every(v=>Number.isFinite(v) && Math.abs(v)<=11))
        assert.ok(Math.abs(r.twist)<=.55 && Math.abs(r.head)<=.64)
        assert.ok(Math.abs(r.lean)<=.39 && Math.abs(r.pitch)<=.29)
        torso=Math.max(torso,Math.abs(r.lean)+Math.abs(r.tilt))
        nod=Math.max(nod,Math.abs(r.pitch))
        knee=Math.max(knee,r.kneeL,r.kneeR)
        guard=Math.max(guard,r.guard)
      }
      assert.equal(count,1)
      assert.equal(npc.hp,100-i*20)
      assert.ok(torso>.06 && nod>.025 && knee>.1,`${steps}, Kontakt ${i}: ${torso}, ${nod}, ${knee}`)
      if(i<5) assert.ok(guard>.7)
    }
    assert.equal(npc.state,NPC_STATE.UNCONSCIOUS)
    npc.update(.8,viewer,world,visible)
    assert.equal(npc.fall,1)
    assert.equal(pool.size,0)
    assert.equal(npc.reaction,null)
    assert.equal(sounds.filter(s=>s==='ground').length,1)
    npc.update(COMBAT.respawn-npc.time+.01,viewer,world,visible)
    assert.equal(npc.state,NPC_STATE.RESPAWNING)
    // Die Nische ist exakt körperbreit. Erst wenn der Ausgangsort
    // wirklich frei ist, darf die Person zurückkehren.
    npc.update(.02,{x:10,z:10},new CollisionWorld(),()=>false)
    assert.equal(npc.hp,100)
    assert.equal(npc.state,NPC_STATE.NORMAL)
    assert.equal(npc.fall,0)
    assert.equal(npc.punchFall,false)
  }
})

test('Geraden, Haken, sitzende Haltung und Richtung im lokalen Bezug der Person',()=>{
  const w=new CollisionWorld()
  function react(yaw,id,offset=0) {
    const n=target(0,-.9,yaw)
    n.hit(viewer,id,offset)
    n.update(.1,viewer,w,visible)
    return n
  }
  const front=react(0,0),back=react(Math.PI,0)
  assert.ok(front.reaction.pitch<-.1 && front.reaction.lean<-.18)
  assert.ok(back.reaction.pitch>.1 && back.reaction.lean>.18)
  const left=react(0,2),right=react(0,3)
  assert.ok(left.pose.x>0 && right.pose.x<0)
  assert.ok(left.reaction.twist>.25 && right.reaction.twist<-.25)
  assert.ok(left.reaction.head>.2 && right.reaction.head<-.2)
  assert.ok(left.reaction.shoulderL<left.reaction.shoulderR)
  assert.ok(right.reaction.shoulderL>right.reaction.shoulderR)
  for(const n of [front,back,left,right]) n.reset()
  assert.ok(react(0,0,.18).reaction.twist>react(0,0,-.18).reaction.twist)
  assert.ok(react(Math.PI/2,0).reaction.tilt<-.14)
  const seat=target()
  seat.seated=true
  seat.reset()
  seat.hit(viewer,2)
  seat.update(.18,viewer,w,visible)
  assert.equal(seat.stand,0)
  assert.equal(seat.pose.z,-.9)
  assert.equal(seat.pose.gait,0)
  assert.equal(seat.reaction.kneeL,0)
  assert.ok(seat.reaction.twist>.08)
})

test('Der Impuls bremst ab und legt bei allen Schrittweiten denselben kollisionsgeprüften Weg zurück',()=>{
  for(const steps of frames) for(const [id,profile] of IMPACT.profiles.entries()) {
    const n=target(),world=new CollisionWorld()
    n.hit(viewer,id)
    const distance=()=>Math.hypot(n.pose.x,n.pose.z+.9)
    for(let t=0,j=0;t<.5-1e-9;j++) {
      const dt=Math.min(steps[j%steps.length],.5-t)
      n.update(dt,viewer,world,visible)
      t+=dt
      const {takeLoad}=IMPACT
      const elapsed=t<takeLoad?t*t/(2*takeLoad):t-takeLoad*.5
      const path=1-Math.max(0,1-elapsed/(profile.duration-takeLoad*.5))**2
      assert.ok(Math.abs(distance()-profile.distance*(1+.29*.08)*path)<1e-8)
    }
    n.reset()
  }
  for(const obstacle of ['Glas','Regal','Fahrzeug','Person']) {
    const n=target(),world=new CollisionWorld()
    let probes=0
    if(obstacle!=='Person') world.box(0,-1.23,2,.01,obstacle==='Fahrzeug'?1.6:2,obstacle==='Glas'?.72:0)
    n.hit(viewer,5)
    const blocked=(x,z)=>{probes++;return obstacle==='Person' && z<-.97}
    n.update(.23,viewer,world,visible,blocked)
    assert.ok(n.pose.z>=-.98 && n.pose.z<-.9)
    assert.ok(n.reaction.blocked && n.reaction.guard>.8)
    const end=n.pose.z,checks=probes
    for(let i=0;i<16;i++) n.update(.016,viewer,world,visible,blocked)
    assert.equal(n.pose.z,end)
    assert.equal(probes,checks)
  }
})

test('Ein laufender NPC fängt sich, behält Schwung und flieht weiter',()=>{
  const w=new CollisionWorld(),n=target()
  n.flee(viewer)
  Object.assign(n.pose,{gait:1,yaw:Math.PI,vx:1,vz:-2.5})
  n.hit(viewer,1)
  assert.equal(n.state,NPC_STATE.FLEEING)
  assert.ok(n.reaction.dx>0)
  n.update(.1,viewer,w,visible)
  const r=n.reaction
  const angle=r.lean*r.weight,velocity=r.velocity[0]
  assert.ok(angle>.1)
  n.hit(viewer,1)
  assert.equal(n.reaction,r)
  assert.equal(r.lean,angle)
  assert.notEqual(r.velocity[0],velocity)
  const pool=r.pool
  for(let i=0;i<60;i++) n.update(1/60,viewer,w,visible)
  assert.equal(n.state,NPC_STATE.FLEEING)
  assert.ok(n.pose.z< -2.5)
  assert.equal(n.reaction,null)
  assert.equal(pool.size,0)
  assert.equal(n.recoil,0)
})

test('Standbein und Ausgleichsschritt wechseln die Last, ein zweiter NPC stoppt den Weg',()=>{
  const world=new CollisionWorld(),n=target()
  n.hit(viewer,0)
  n.update(.1,viewer,world,visible)
  const r=n.reaction
  assert.ok(r.travel>.06)
  assert.ok(r.liftL>.035 && !r.liftR)
  assert.ok(Math.abs(r.travel+r.stepR)<.001)
  n.update(.14,viewer,world,visible)
  assert.ok(r.liftR>.035 && r.liftL<.001)
  n.update(.23,viewer,world,visible)
  assert.ok(Math.abs(r.stepL)+Math.abs(r.stepR)<.001)
  const front=target(),other=target(0,-1.46),p=new Player()
  p.reset({x:0,z:0,yaw:0})
  const fight=new Combat(world,[()=>front,()=>other])
  fight.update(.19,p,true,false)
  for(let i=0;i<30;i++) front.update(1/60,p.position,world,visible)
  assert.equal(other.hp,100)
  assert.ok(front.reaction.blocked)
  assert.ok(front.pose.z-other.pose.z>=.5)
})

test('Vier Federplätze, sichtbare Ersatzreaktion, Freigabe bei Reset und Vorrang der Fahrzeugbewegung',()=>{
  const w=new CollisionWorld(),all=Array.from({length:7},(_,i)=>target(i))
  const fight=new Combat(w,all.map(n=>()=>n))
  for(let i=0;i<50;i++) {
    for(const n of all) {
      n.reset()
      n.hit(viewer,i%6)
      n.update(.09,viewer,w,visible)
      assert.ok(Math.abs(n.reaction.lean)+Math.abs(n.reaction.tilt)>.05)
    }
    const pool=all[0].reaction.pool
    assert.equal(pool.size,4)
    assert.equal(all.filter(n=>n.reaction.simple).length,3)
    all[0].resume()
    all[1].update(.02,{x:60,z:0},w,visible)
    assert.equal(pool.size,2)
    fight.reset()
    assert.equal(pool.size,0)
    assert.ok(all.every(n=>!n.reaction && n.hp===80))
  }
  for(const speed of [.4,6,11]) {
    const n=target()
    n.hit(viewer,3)
    n.update(.06,viewer,w,visible)
    assert.ok(n.vehicleHit(speed,0,-1,.4,{},viewer))
    const impact=n.impulse,health=n.hp
    assert.equal(impact.down,speed>2.6)
    assert.ok(!n.reaction.punch && !n.hit(viewer,0))
    assert.equal(n.hp,health)
    for(let i=0;i<130;i++) n.update(1/60,viewer,w,visible)
    assert.equal(n.impulse,null)
    assert.equal(n.reaction,null)
    assert.equal(n.fall,health?0:1)
  }
})
