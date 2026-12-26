import { MathUtils } from 'three'
import { COMBAT, MELEE } from './config.js'
import { worldY } from './terrain.js'
import { angle } from './scooterRoute.js'
import { advanceAttack, beginAttack, chooseAttack, guardPose } from './meleeAttack.js'
import { face, freeStep, seek, step } from './meleePath.js'

export const NPC_STATE=Object.freeze({
  NORMAL:'NORMAL', HIT_REACTION:'HIT_REACTION', FIGHTING:'FIGHTING', COUNTERING:'COUNTERING',
  CALMING:'CALMING', FLEEING:'FLEEING', UNCONSCIOUS:'UNCONSCIOUS', RESPAWNING:'RESPAWNING',
  STUMBLING:'STUMBLING'
})
const {HIT_REACTION,FIGHTING,COUNTERING}=NPC_STATE
const {smoothstep,clamp}=MathUtils
const arc=2*Math.PI/MELEE.positions

function nextChoice(e) {
  e.seed=(Math.imul(1664525,e.seed)+1013904223)>>>0
  return e.seed/4294967296
}

// ReactToAttack vergleicht die eigene Angst mit 100 minus Temperament
// des Angreifers. Hier liefern die Aktionen der Spielfigur den Druck.
function withdraw(npc,e,d) {
  const {type,fear,temper,courage,stamina}=npc.personality
  if(npc.hp<=MELEE[type].withdraw) return true
  const attacker=46+Math.min(15,7*(e.received-1))+(e.closing>1.5?4:0)
  const pressure=(COMBAT.health-npc.hp)*.23+Math.min(12,4*e.misses)+
    (e.stuck>.55?9:0)+(e.success<1.5?-9:0)
  const resolve=.24*(temper+courage-100)+.1*(stamina-50)
  const afraid=fear+pressure>100-attacker+resolve
  if(type==='cautious') return afraid && (e.received>1 || e.attempts && d<.77)
  if(type==='aggressive') return npc.hp<=COMBAT.damage && e.success>3 &&
    (e.stuck>.55 || e.misses>=2) && (afraid || e.received>=3)
  return afraid && npc.hp<=60
}

// Einen freien der sechs Anflugwinkel reservieren. Im Zweikampf
// bleibt die direkte Richtung erhalten, ohne die Figur einzurasten.
function position(npc,world,blocked,yaw,d) {
  const e=npc.encounter,q=e.player.position
  e.crowd=0
  if(e.group.active.size===1 || d>MELEE.crowdRadius || !e.visible) { e.slot=-1; return }
  let occupied=0
  for(const other of e.group.active) {
    if(other===npc) continue
    const p=other.pose
    if((q.x-p.x)**2+(q.z-p.z)**2>MELEE.crowdRadius**2) continue
    e.crowd++
    if(other.encounter.slot>=0) occupied|=1<<other.encounter.slot
  }
  if(!e.crowd) { e.slot=-1; return }
  let best=Infinity,slot=-1
  for(let i=0;i<MELEE.positions;i++) {
    if(occupied & 1<<i) continue
    const a=i*arc,s=Math.sin(a),c=Math.cos(a)
    const diff=Math.abs(angle(a-yaw-Math.PI))-(i===e.slot?.35:0)
    if(diff>=best) continue
    const x=q.x+s*MELEE.preferred,z=q.z+c*MELEE.preferred
    if(!npc.clear(world,x,z,blocked)) continue
    best=diff
    slot=i
  }
  e.slot=slot
}

function evade(npc,world,blocked,yaw,back) {
  const e=npc.encounter
  const side=e.choice<.5?-1:1
  for(const turn of (back?[Math.PI,side*2,-side*2]:[side*1.74,-side*1.74,Math.PI])) {
    const dir=yaw+turn
    if(!freeStep(npc,world,blocked,dir,.33)) continue
    e.action=turn===Math.PI?'retreat':'evade'
    e.direction=dir
    e.until=turn===Math.PI?MELEE.retreat:MELEE.evade
    e.nav.path=null
    return true
  }
  return false
}

function perceive(npc,e,combat,dt,d,dx,dz,y) {
  const p=npc.pose,q=e.player.position
  const yaw=Math.atan2(dx,dz)
  e.sample+=dt
  e.observe-=dt
  if(e.observe<=0) {
    e.observe=MELEE.observe
    combat.origin.set(p.x,worldY(p)+1.32,p.z)
    e.visible=Math.abs(angle(yaw-p.yaw))<1.77 && combat.clearLine(dx,y-1.32,dz)
    if(e.visible) {
      e.nav.low=d<2.8 && !combat.waistClear(npc,dx,dz,y)
      // Nur die beobachtete Bewegung der Spielfigur werten. Der eigene
      // Schritt auf sie zu darf keine vermeintliche Bedrohung auslösen.
      e.closing=clamp(((e.x-q.x)*dx+(e.z-q.z)*dz)/(e.sample*(d||1)),-6,6)
      e.sample=0
      e.x=q.x
      e.z=q.z
      e.blind=0
    }
  }
  if(!e.visible && e.action!=='orient') e.blind+=dt
  // Nur die letzte sichtbare Position verfolgen. Ein plötzlich vor
  // der Faust auftauchendes Hindernis prüft counterContact nochmals.
  return e.visible?yaw:Math.atan2(e.x-p.x,e.z-p.z)
}

export class Melee {
  active=new Set()

  constructor(combat) { this.combat=combat }

  reset() {
    this.stop()
    this.respite=this.separation=this.pairTime=0
  }

  stop() {
    for(const npc of this.active) npc.endFight(true)
  }

  update(dt,protectedPlayer) {
    this.respite=Math.max(0,this.respite-dt)
    this.separation=Math.max(0,this.separation-dt)
    this.pairTime=this.active.size?Math.max(0,this.pairTime-dt):0
    for(const npc of this.active) {
      if(protectedPlayer || npc.encounter.target()!==npc || npc.crossing) npc.endFight(true)
    }
  }

  contact() {
    this.respite=MELEE.respite
    // Auch den letzten Treffer vor dem Dazukommen der zweiten Person
    // zählen. Im Gedränge nach zwei raschen Treffern Zeit lassen.
    if(this.active.size>1 && this.pairTime>0) {
      this.separation=MELEE.pairGap
      this.pairTime=0
    } else this.pairTime=MELEE.pairGap
  }

  // Nur Combat.testContact eröffnet ein Ziel. Ein erneuter Treffer
  // erneuert den Kontakt, aber weder den Ausgangsort noch die Gesamtuhr.
  react(npc,player,target) {
    const {personality:profile,pose:p}=npc,q=player.position
    if(profile.type==='fearful') {
      npc.flinchTime=Math.min(profile.reaction,npc.flinchTime)
      return
    }
    let e=npc.encounter
    if(!e) {
      this.active.add(npc)
      e=npc.encounter={group:this,player,target,homeX:p.x,homeZ:p.z,x:q.x,z:q.z,
        elapsed:0,success:Infinity,attempts:0,received:0,misses:0,combo:0,
        sample:0,closing:0,hand:npc.seated?1:profile.index%2,
        seed:Math.floor(1e5*(profile.index+Math.abs(p.x*.17+p.z*.31))),last:-1,
        slot:-1,crowd:0,until:0,stuck:0}
    }
    e.received++
    e.x=q.x
    e.z=q.z
    e.sample=e.closing=0
    e.action='orient'
    e.contact=e.blind=e.observe=e.think=0
    e.nav={}
    e.choice=nextChoice(e)
    e.visible=false
    e.reaction=e.received===1?profile.reaction:Math.max(.26,profile.reaction*.72)
    npc.state=HIT_REACTION
    npc.counter=guardPose()
    npc.notice=null
  }

  advance(npc,dt,blocked) {
    const {encounter:e,pose:p,counter:a,personality:profile}=npc
    const {player}=e,q=player.position,combat=this.combat,{world}=combat
    const spec=MELEE[profile.type],cautious=profile.type==='cautious'
    const dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz)
    e.elapsed+=dt
    e.contact+=dt
    e.success+=dt
    npc.remember()
    if(!npc.hp || player.down || player.ride || player.crash || player.righting ||
       npc.crossing || e.target()!==npc || e.elapsed>MELEE.objective ||
       e.contact>spec.contact || d>spec.pursue+1 ||
       Math.hypot(q.x-e.homeX,q.z-e.homeZ)>spec.pursue+1 ||
       Math.hypot(p.x-e.homeX,p.z-e.homeZ)>=spec.pursue-.001) {
      npc.endFight(true)
      return
    }
    const y=worldY(q)+1.34-worldY(p)
    if(a.age>=0) {
      advanceAttack(npc,combat,dt,blocked)
      if(npc.encounter && a.age<0) {
        npc.state=FIGHTING
        e.misses=a.hit?0:e.misses+1
        e.observe=0
      }
      return
    }
    const yaw=perceive(npc,e,combat,dt,d,dx,dz,y)
    if(e.blind>spec.blind || e.stuck>MELEE.blocked) { npc.endFight(true); return }
    if(npc.seated && npc.sinceHit>.29) npc.stand=Math.min(1,npc.stand+dt*3.1)
    a.guard=smoothstep(npc.sinceHit,.15,.15+MELEE.guardRise)*smoothstep(npc.stand,.58,1)*
      (1-.72*smoothstep(d,1.25,2.7))
    if(npc.inSeat && npc.passSeat?.(dt,world,blocked,q)) return
    if(npc.stand<1 || npc.sinceHit<.15) return
    if(!e.nav.low && d<=MELEE.preferred+.035) e.nav.path=null
    const turning=!e.nav.path?.length && (d<=2 || e.action==='orient')
    if(turning) face(p,yaw,spec.turn,dt)
    if(npc.sinceHit<e.reaction) return
    npc.state=FIGHTING
    if(e.action==='orient') {
      if(withdraw(npc,e,d)) { npc.flee(q); return }
      e.action='guard'
      e.until=cautious?.23:.055
    }
    e.until-=dt
    e.think-=dt
    const facing=Math.abs(angle(yaw-p.yaw))<MELEE.turning
    if(e.until<=0 && e.action==='recover' && facing && d<1.1 && !e.combo &&
      (cautious || e.choice>.36 || e.misses)) evade(npc,world,blocked,yaw,cautious || e.choice>.82)
    if(e.think<=0) {
      e.choice=nextChoice(e)
      e.think=MELEE.think*(.85+.3*e.choice)
      position(npc,world,blocked,yaw,d)
      if(withdraw(npc,e,d)) { npc.flee(q); return }
      const swing=player.punch
      const danger=e.visible && d<1.26 && facing && swing && swing.age>MELEE.reactToSwing && swing.age<.31 &&
        (Math.sin(player.yaw)*dx+Math.cos(player.yaw)*dz)>.69*d
      if(e.until<=0 && danger && e.choice<(cautious?.57:.27) && !e.combo)
        evade(npc,world,blocked,yaw,cautious)
    }
    if(e.until>0) {
      if(e.action==='evade' || e.action==='retreat') {
        const speed=e.action==='retreat'?MELEE.sidestep:MELEE.evadeSpeed
        if(!step(npc,world,blocked,e.direction,speed*dt,dt)) e.until=0
      }
      return
    }
    if(cautious && e.attempts>=(profile.stamina>=40?2:1)) {
      e.action='watch'
      if(d>1.6 || e.contact>1.34) npc.endFight(true)
      return
    }
    let x=e.visible?q.x:e.x,z=e.visible?q.z:e.z,stop=MELEE.preferred
    const flank=e.visible && e.crowd && (e.slot<0 || Math.abs(angle(e.slot*arc-yaw-Math.PI))>arc*.59)
    if(flank && e.slot>=0) {
      x+=Math.sin(e.slot*arc)*.99
      z+=Math.cos(e.slot*arc)*.99
      stop=.19
    }
    const ready=e.visible && !e.nav.low && facing && !flank && Math.abs(y-1.34)<.27
    if(ready && a.guard===1 && d<1.21 && npc.attackIn<=1e-7 && this.separation<=0) {
      combat.origin.set(p.x,worldY(p)+1.32,p.z)
      if(combat.clearLine(dx,y-1.32,dz) && !combat.screened(npc,dx,dz,y)) {
        const attack=chooseAttack(npc,combat,d,y,blocked)
        if(attack) {
          beginAttack(npc,attack,y)
          npc.state=COUNTERING
          this.separation=MELEE.separation
          return
        }
      } else if(!npc.attackIn) {
        evade(npc,world,blocked,yaw,false)
        return
      }
    }
    const hold=cautious && npc.attackIn>.16?1.21:MELEE.preferred+.035
    if((e.nav.low || !e.visible || d>hold || flank) && (!flank || e.slot>=0)) {
      e.action=d>1.56?'pursue':'approach'
      const speed=d>1.85?spec.speed:Math.min(spec.speed,MELEE.approach)
      const moved=seek(npc,e.nav,world,blocked,x,z,speed,dt,stop,turning)
      e.stuck=moved?0:e.stuck+dt
    } else {
      e.stuck=0
      e.action='guard'
    }
  }
}
