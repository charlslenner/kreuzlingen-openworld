import { MathUtils, Vector3 } from 'three'
import { worldY } from './terrain.js'
import { COMBAT, IMPACT, MELEE, MELEE_TARGET } from './config.js'
import { attackable, findMeleeTarget, targetVisible } from './meleeTarget.js'
import { personalities } from './personality.js'
import { NpcMemory } from './npcMemory.js'
import { Melee, NPC_STATE } from './melee.js'
import { touchesBody } from './meleeAttack.js'
import { followTrail, step as meleeStep } from './meleePath.js'
import { angle } from './scooterRoute.js'
import { pedestrianFloor } from './pedestrianSafety.js'
import { animateReaction, beginReaction, punchReaction, stopReaction } from './bodyReaction.js'
import { attacks, choosePunch, closes, fist, opens, punches, punchReach, visualPunchAge } from './strike.js'
import { legPoint } from './legStrike.js'
export { punchWeight } from './strike.js'

export { NPC_STATE }
const {NORMAL,HIT_REACTION,CALMING,FLEEING,UNCONSCIOUS,RESPAWNING,STUMBLING}=NPC_STATE
const escapeAngles=[0,.52,-.52,1.05,-1.05,1.57,-1.57,2.2,-2.2]
const fallAngles=[0,.4,-.4,.8,-.8,1.18,-1.18,Math.PI/2,-Math.PI/2,2,-2,2.45,-2.45,Math.PI]
const {clamp,smoothstep}=MathUtils

// Zuerst nehmen die Schultern das Gewicht auf. Den Impuls über die
// ersten 40 ms aufbauen, damit die Faust im Kontaktbild am Körper bleibt.
function pushProgress(time,duration) {
  const ramp=IMPACT.takeLoad
  const elapsed=time<ramp?time*time/(2*ramp):time-ramp*.5
  return Math.min(1,elapsed/(duration-ramp*.5))
}

export class NpcHealth {
  constructor(pose,home,{ignore=null,seated=false,personality=personalities.employee,
    onRespawn=()=>Object.assign(pose,home)}={}) {
    Object.assign(this,{pose,home,ignore,seated,onRespawn,personality})
    // reset() wird auch bei der körperlichen Erholung aufgerufen.
    this.memory=new NpcMemory(personality)
    this.reset()
  }

  reset() {
    this.cancelRest?.()
    this.cancelShopping?.()
    this.resume()
    this.hp=COMBAT.health
    this.time=this.fall=this.recoil=0
    this.stand=this.seated?0:1
    this.trail=[]
    this.returning=false
    this.escapeYaw=null
    this.impactYaw=this.impulse=this.threat=null
    this.punchFall=this.crumple=false
    this.fallShift=this.fallSide=0
    this.tumble=this.lift=this.flail=0
    this.sinceHit=Infinity
    this.attackIn=0
    this.flinchTime=this.balance=this.escapeIn=0
    this.notice=null
  }

  // Bei einem leichten Stoss kann der Rückweg kürzer dauern als die
  // Gelenkreaktion. Beim Wechsel in den Alltag den Platz sofort freigeben.
  resume() {
    this.endFight()
    this.inSeat=this.seated
    this.exitSide=0
    if(this.trail) this.trail.length=0
    this.neighbours=null
    this.returnRoute=null
    this.returning=false
    stopReaction(this)
    this.state=NORMAL
  }

  endFight(calm=false) {
    this.encounter?.group.active.delete(this)
    this.encounter=null
    if(calm && this.hp) {
      this.state=CALMING
      this.time=0
      this.fadingGuard=this.counter?.guard??0
      if(this.counter && !this.counter.hit) this.counter.age=-1
    } else this.counter=null
  }

  remember() {
    if(this.inSeat) return
    const p=this.pose,last=this.trail.at(-1)
    if(!last || Math.hypot(p.x-last[0],p.z-last[1])>.29)
      this.trail.push([p.x,p.z,p.yaw])
  }

  interrupt() {
    if(!this.encounter) return
    // Angriff und dessen alte Kontaktbahn verwerfen, die Schlagpause
    // und die Entscheidung über die weitere Gegenwehr behalten.
    this.encounter.combo=0
    this.encounter.action='orient'
    this.encounter.until=0
    this.counter=null
  }

  get targetHeight() {
    const action=this.pose.interaction
    // Das Visier folgt dem Oberkörper. «seated» bleibt der feste
    // Rollatorsitz mit eigenem Ausstieg und eigener Rückkehr.
    if(action?.mode==='sit') {
      const torso=clamp(action.slot.y-worldY(this.pose)+.7,1.05,1.3)
      return MathUtils.lerp(1.34,torso,action.progress)
    }
    return this.seated ? 1.19+.16*this.stand : 1.34
  }
  get active() { return this.state!==NORMAL }

  hit(player,variant=0,offset=0,yaw,contactHeight=0,source=this.encounter) {
    if(this.hp===0 || this.impulse) return false
    this.onAttack?.(this,player,this.hp<=COMBAT.damage)
    this.cancelRest?.()
    this.cancelShopping?.()
    this.interrupt()
    this.counter=null
    if(!this.active) this.trail=[[this.pose.x,this.pose.z,this.pose.yaw]]
    // Ein Nachsetzen darf die erste Schrecksekunde nicht erneut starten.
    const chain=this.sinceHit<IMPACT.series
    const fleeing=this.state===FLEEING && !this.returning
    if(fleeing) this.escapeIn=0
    else if(!chain) this.escapeIn=COMBAT.breakAway
    const recent=1-smoothstep(this.sinceHit,.52,IMPACT.series)
    this.sinceHit=0
    const variety=Math.abs(Math.sin(13.1*this.home.x+7.3*this.home.z))
    this.flinchTime=Math.min(this.escapeIn,COMBAT.orient+variety*.105)
    this.hp=Math.max(0,this.hp-COMBAT.damage)
    if(!this.hp) this.endFight()
    this.state=!this.hp?UNCONSCIOUS:this.flinchTime?HIT_REACTION:FLEEING
    this.time=0
    this.returning=false
    this.returnRoute=null
    if(!fleeing) this.escapeYaw=null
    this.threat=null
    const p=this.pose,profile=IMPACT.profiles[variant]
    // Gleiche Achse wie die geprüfte Faustbahn. Der Haken kommt von
    // aussen zur Mitte. Beim Laufen bleibt ein Teil des Schwungs erhalten.
    yaw??=Math.atan2(player.x-p.x,player.z-p.z)
    const s=Math.sin(yaw),c=Math.cos(yaw),hand=variant%2?1:-1
    const gait=p.gait||0
    const vx=p.vx??Math.sin(p.yaw)*gait*(fleeing?2.8:1)
    const vz=p.vz??Math.cos(p.yaw)*gait*(fleeing?2.8:1)
    const speed=Math.min(3,Math.hypot(vx,vz))
    const lateral=-hand*profile.lateral
    const x=-s+c*lateral+.105*clamp(vx,-3,3)
    const z=-c-s*lateral+.105*clamp(vz,-3,3)
    const length=Math.hypot(x,z)
    const spin=lateral*1.25+offset*1.6+.055*(c*vx-s*vz)
    const load=clamp(.4*(1-this.hp/COMBAT.health)+.32*recent+.15*speed+.18*this.balance,0,1)
    const energy=profile.power*(1+.17*load+.38*clamp(contactHeight,-.17,.19))
    this.stumble=!!attacks[variant].hook || variant===7 || load>.43 || speed>1.6
    const r=punchReaction(this,variant,x/length,z/length,spin,energy,load)
    r.dx=x/length
    r.dz=z/length
    r.distance=Math.min(IMPACT.maxDistance,profile.distance*(1+.29*load))
    this.punchFall=!this.hp
    if(this.punchFall) this.impactYaw=null
    else if(source && !this.crossing) source.group.react(this,source.player,source.target)
    else this.endFight()
    return true
  }

  flee(from) {
    if(!this.hp) return
    this.cancelRest?.()
    this.cancelShopping?.()
    this.endFight()
    const p=this.pose
    if(!this.active) this.trail=[[p.x,p.z,p.yaw]]
    this.state=FLEEING
    this.time=0
    this.returning=false
    this.returnRoute=null
    this.escapeYaw=null
    this.threat={x:from.x,z:from.z}
  }

  // Ein Kontakt wird bis zur räumlichen Trennung am Fahrzeug verriegelt.
  // Die Zeit bis zum Respawn läuft ab dem Aufprall einschliesslich Flug.
  vehicleHit(speed,dx,dz,spin,owner,source) {
    if(!this.hp || this.impulse || speed<.14) return false
    this.flee(source)
    this.inSeat=false
    this.exitSide=0
    const down=speed>=2.6
    const damage=speed>=10?COMBAT.health:down?COMBAT.damage*(1+Math.floor(speed/4)):0
    this.hp=Math.max(0,this.hp-damage)
    this.state=this.hp?STUMBLING:UNCONSCIOUS
    this.stand=1
    this.impactYaw=Math.atan2(-dx,-dz)
    beginReaction(this,dx,dz,spin,MathUtils.clamp(speed*.22,.55,1.6),spin<0?1:2)
    this.impulse={
      dx,dz,spin,owner,down,elapsed:0,
      speed:Math.min(6.2,.94+speed*.46),
      vertical:MathUtils.clamp((speed-4)*.255,0,3.7)
    }
    return true
  }

  updateImpulse(dt,world,blocked) {
    const p=this.pose,impact=this.impulse
    const {dx,dz,down,owner,spin}=impact
    // Kleine Teilschritte halten die Flugbahn auch an dünnen Zäunen frei.
    // Das treffende Fahrzeug darf das Wegbewegen nicht selbst verhindern.
    const remaining=Math.min(dt,Math.max(0,1.6-impact.elapsed))
    const steps=Math.ceil(remaining*60),h=remaining/(steps||1)
    for(let i=0;i<steps;i++) {
      const step=h*impact.speed
      impact.vertical-=h*12.8
      this.lift=Math.max(0,this.lift+impact.vertical*h)
      if(!step) continue
      const x=p.x+dx*step,z=p.z+dz*step
      const y=pedestrianFloor(world,x,z,p.y)
      const atSeat=this.seated && Math.hypot(x-this.home.x,z-this.home.z)<1.15
      if(Math.abs(y-(p.y??0))<.35 &&
         world.clearBox(x,z,0,.24,.24,1.75,atSeat?this.ignore:owner,y)) {
        p.x=x
        p.z=z
        if('y' in p) p.y=y
        p.phase+=step*5
        impact.speed=Math.max(0,impact.speed-h*(this.lift>0?1.75:down?8:5))
      } else impact.speed=0
    }
    const t=impact.elapsed+=dt
    const recover=down?1.1:0
    const finish=down?1.89:.46
    if(down && !impact.landed && t>.29 && !this.lift) {
      impact.landed=true
      this.onSound?.('ground',p,.8)
    }
    if(down && this.hp && t>recover && !impact.rising) {
      if(!this.clear(world,p.x,p.z,blocked)) {
        // Erst aufstehen, wenn der Wagen weg ist oder die Figur auf eine
        // freie Seite rutschen kann. Keine Verschiebung durch eine Wand.
        for(const offset of escapeAngles) {
          const a=this.impactYaw+offset
          const step=Math.min(.17,dt*1.8)
          const x=p.x+step*Math.sin(a),z=p.z+step*Math.cos(a)
          if(!world.clearBox(x,z,0,.23,.23,.5,owner,p.y??0)) continue
          if(!this.clear(world,p.x+.65*Math.sin(a),p.z+.65*Math.cos(a),blocked)) continue
          p.x=x
          p.z=z
          break
        }
        impact.elapsed=recover
        return
      }
      this.onSound?.('rise',p,.6)
      impact.rising=true
    }
    const standing=this.hp?MathUtils.smoothstep(t,recover,finish):0
    this.fall=down?MathUtils.smoothstep(t,0,.39)*(1-standing):0
    this.recoil=Math.sin(Math.PI*Math.min(1,t/(down?.48:.46)))*.87
    this.tumble=spin*Math.sin(Math.PI*Math.min(1,t/.73))*.62
    this.flail=(.6+.4*Math.sin(14*t))*this.recoil
    p.gait=down?0:1-standing
    if(t<(this.hp?finish:1.1)) return
    this.impulse=null
    this.tumble=this.lift=this.flail=this.recoil=0
    if(!this.hp) return
    this.impactYaw=null
    this.state=FLEEING
    this.time=down?1:6
    this.returning=!down
  }

  clear(world,x,z,blocked,y=this.pose.y??0) {
    // Die Dame beginnt innerhalb des eigenen Rollators.
    const atSeat=this.seated && (this.inSeat || this.impulse || this.state===RESPAWNING || !this.exitSide && this.returning) &&
      Math.hypot(x-this.home.x,z-this.home.z)<.94
    return !blocked?.(x,z) && !this.crowded(x,z) &&
      world.clearBox(x,z,0,MELEE.radius,MELEE.radius,1.74,atSeat?this.ignore:null,y)
  }

  // Die drei individuellen Personen haben verschiedene Wegprüfungen.
  // Beim Abfangen zählen auch Passanten und ausgestiegene Lenker.
  crowded(x,z) {
    const others=this.neighbours??this.reaction?.targets
    if(!others) return false
    for(const get of others) {
      const other=get()
      if(!other || other===this) continue
      const p=other.pose
      const d=(x-p.x)**2+(z-p.z)**2
      if(Math.abs((p.y??0)-(this.pose.y??0))<1.5 && d<.5**2 &&
         d<=(this.pose.x-p.x)**2+(this.pose.z-p.z)**2) return true
    }
    return false
  }

  move(dt,yaw,speed,world,blocked) {
    if(this.active) {
      if(!meleeStep(this,world,blocked,yaw,speed*dt,dt)) return false
      this.pose.yaw+=clamp(angle(yaw-this.pose.yaw),-10*dt,10*dt)
      return true
    }
    const p=this.pose,step=dt*speed
    const x=p.x+Math.sin(yaw)*step,z=p.z+Math.cos(yaw)*step
    if(!this.clear(world,x,z,blocked)) return false
    p.x=x
    p.z=z
    p.yaw+=MathUtils.clamp(angle(yaw-p.yaw),-10*dt,10*dt)
    p.phase=(p.phase+step*5.4)%(2*Math.PI)
    p.gait=Math.min(1,p.gait+dt*8)
    return true
  }

  // Weg aus dem Integral eines abklingenden Impulses. Die räumliche
  // Reaktion läuft auch nach der Fluchtfreigabe, ohne das Ziel zu drehen.
  pushBack(dt,world,blocked,canMove) {
    const r=this.reaction,p=this.pose
    const duration=IMPACT.profiles[r.variant].duration
    const from=pushProgress(this.sinceHit,duration)
    const to=pushProgress(this.sinceHit+dt,duration)
    this.recoil=to<1?Math.sin(Math.PI*Math.sqrt(to)):0
    if(!this.hp || !canMove || r.seated || this.inSeat || from>=1) return
    if(!r.blocked && to>from) {
      const distance=r.distance*((1-from)**2-(1-to)**2)
      const steps=Math.max(1,Math.ceil(distance/.035))
      const step=distance/steps
      for(let i=0;i<steps;i++) {
        const x=p.x+step*r.dx,z=p.z+step*r.dz
        const y=pedestrianFloor(world,x,z,p.y)
        if(Math.abs(y-(p.y??0))>.24 || !this.clear(world,x,z,blocked)) {
          r.blocked=true
          break
        }
        p.x=x
        p.z=z
        if('y' in p) p.y=y
        r.travel+=step
        p.phase=(p.phase+step*5.4)%(2*Math.PI)
      }
    }
    if(r.blocked) this.balance=1
    if(this.stumble && this.sinceHit<.215 && this.sinceHit+dt>=.215)
      this.onSound?.('stumble',p,.65)
  }

  // Einmal beim letzten Kontakt den Platz für Kopf und Füsse abtasten.
  // Eine Längsverschiebung des Beckens ermöglicht das Fallen entlang
  // einer Scheibe, ohne die kollisionsgeführte Position zu versetzen.
  planFall(world,blocked,player) {
    const p=this.pose,r=this.reaction
    const direction=Math.atan2(r.dx,r.dz)
    const occupied=(x,z)=>(x-player.x)**2+(z-player.z)**2<.5**2 || blocked?.(x,z) || this.crowded(x,z)
    // Bei einer späteren Begegnung kann die Dame bereits mit wenigen
    // Lebenspunkten wieder sitzen. Neben dem Sitz Platz für den Körper
    // suchen, ohne den Rollator zu bewegen oder beim Ablegen zu ignorieren.
    if(r.seated) {
      const c=Math.cos(p.yaw),s=Math.sin(p.yaw)
      const sign=c*r.dx-s*r.dz<0?-1:1
      for(const side of [sign*.86,-sign*.86]) {
        const x=p.x+c*side,z=p.z-s*side
        if(occupied(x,z) || occupied(x-.48*s,z-.48*c) || occupied(x+.48*s,z+.48*c)) continue
        if(!world.clearBox(x,z,p.yaw,.41,.78,1,null,p.y??0)) continue
        if(!world.clearBox(p.x+c*side*.5,p.z-s*side*.5,p.yaw,.45,.5,1.4,this.ignore,p.y??0)) continue
        this.crumple=r.blocked=true
        this.impactYaw=p.yaw
        this.fallSide=side
        return
      }
    }
    const reach=(yaw,sign)=>{
      const dx=Math.sin(yaw)*sign,dz=Math.cos(yaw)*sign
      let free=0
      for(let i=1;i<=16;i++) {
        const d=(i-.5)*.125,x=p.x+dx*d,z=p.z+dz*d
        const y=pedestrianFloor(world,x,z,p.y)
        if(Math.abs(y-(p.y??0))>.19 || occupied(x,z) ||
           !world.clearBox(x,z,yaw,.205,.064,.58,null,y)) break
        free=i*.125
      }
      return free
    }
    let best=Infinity
    for(const offset of fallAngles) {
      const yaw=direction+offset
      const head=reach(yaw,1),feet=reach(yaw,-1)
      const compact=head+feet<2
      const span=compact?.69:1
      const shift=head+feet<2*span?(head-feet)*.5:clamp(0,span-feet,head-span)
      const cost=Math.abs(offset)+Math.abs(shift)*.8+(compact?4:0)+Math.max(0,2*span-head-feet)*6
      if(cost>=best) continue
      best=cost
      this.impactYaw=yaw+Math.PI
      this.fallShift=shift
      this.crumple=compact
      if(!cost) break
    }
    // Genügend Breite für die Ellbogen lassen, insbesondere wenn die
    // Längsachse an einer Wand verläuft. Nur zur geprüften Seite rücken.
    const yaw=this.impactYaw,c=Math.cos(yaw),s=Math.sin(yaw)
    const x=p.x-s*this.fallShift,z=p.z-c*this.fallShift
    for(const side of [0,.16,-.16]) {
      const u=x+c*side,v=z-s*side
      if(!world.clearBox(u,v,yaw,.39,this.crumple?.53:.77,.55,null,p.y??0)) continue
      if(occupied(u,v)) continue
      this.fallSide=side
      break
    }
    r.blocked=Math.abs(angle(yaw-direction-Math.PI))>.5 || this.crumple || this.fallShift<-.1
  }

  update(dt,player,world,visible,blocked,canMove=true) {
    if(this.attackIn>0) this.attackIn=Math.max(0,this.attackIn-dt)
    if(!this.active) return
    if(this.reaction?.punch) {
      if(this.punchFall && this.impactYaw===null) this.planFall(world,blocked,player)
      this.pushBack(dt,world,blocked,canMove)
    }
    animateReaction(this,world,dt,player,visible)
    const p=this.pose
    this.time+=dt
    this.sinceHit+=dt
    if(this.escapeIn>0) this.escapeIn=Math.max(0,this.escapeIn-dt)
    this.balance=Math.max(0,this.balance-dt*3.5)
    p.gait=Math.max(0,p.gait-dt*5)
    if(this.impulse) {
      this.updateImpulse(dt,world,blocked)
      if(this.impulse || this.hp) return
    }
    if(this.state===UNCONSCIOUS) {
      if(this.punchFall) {
        const {fallStart,ground,settle}=IMPACT
        if(this.time-dt<ground && this.time>=ground) this.onSound?.('ground',p,.65)
        const tail=clamp((this.time-ground)/(settle-ground),0,1)
        this.fall=smoothstep(this.time,fallStart,ground)-.026*Math.sin(Math.PI*tail)*(1-tail)
      } else {
        if(this.time-dt<.49 && this.time>=.49) this.onSound?.('ground',p,.65)
        this.fall=smoothstep(this.time,0,.62)
        this.recoil=0
      }
      if(this.time>=COMBAT.respawn) this.state=RESPAWNING
      return
    }
    if(this.state===RESPAWNING) {
      const close=Math.hypot(player.x-this.home.x,player.z-this.home.z)<1.3
      if(!close && this.clear(world,this.home.x,this.home.z,blocked) &&
        ((!visible(p) && !visible(this.home)) || this.time>COMBAT.respawn+15)) {
        this.onRespawn()
        this.reset()
      }
      return
    }
    if(this.encounter && !canMove) this.endFight(true)
    if(this.encounter) {
      this.encounter.group.advance(this,dt,blocked)
      return
    }
    if(this.state===CALMING && !this.returning) {
      if(this.counter) {
        if(this.counter.age>=0) this.counter.age+=dt
        this.counter.guard=this.fadingGuard*(1-smoothstep(this.time,.045,MELEE.guardDrop))
        if(!this.counter.guard) this.counter=null
      }
      if(this.time<MELEE.calm) return
      this.returning=true
    }
    if(!canMove) return
    if(this.state===HIT_REACTION) {
      if(this.seated && this.time>.36) this.stand=Math.min(1,this.stand+dt*2.7)
      if(this.time>=this.flinchTime) {
        this.time=0
        this.state=FLEEING
      }
      return
    }
    if(this.returning) return followTrail(this,dt,world,blocked,player)
    this.stand=Math.min(1,this.stand+dt*2.7)
    if(this.inSeat && this.passSeat?.(dt,world,blocked,player)) {
      if(this.time>=MELEE.flee) this.returning=true
      return
    }
    if(this.stand<.85) return
    this.remember()
    if(this.time>=MELEE.flee) {
      this.returning=true
      return
    }
    const catchStep=this.reaction?.punch?smoothstep(this.sinceHit,0,.24):1
    const pace=this.threat?2.8:2.8*(.29+.71*smoothstep(this.time,0,.195))*(.26+.74*catchStep)
    const threat=this.threat??player
    const away=Math.atan2(p.x-threat.x,p.z-threat.z)
    if(this.escapeYaw!==null && Math.abs(angle(this.escapeYaw-away))<1.65 &&
       this.move(dt,this.escapeYaw,pace,world,blocked)) return
    this.escapeYaw=null
    for(const offset of escapeAngles) {
      const yaw=away+offset
      if(!this.clear(world,p.x+.25*Math.sin(yaw),p.z+.25*Math.cos(yaw),blocked)) continue
      if(this.move(dt,yaw,pace,world,blocked)) { this.escapeYaw=yaw; break }
    }
  }
}

export class Combat {
  origin=new Vector3()
  waist=new Vector3()
  direction=new Vector3()
  start=new Vector3()
  end=new Vector3()
  line=new Vector3()
  local=new Vector3()
  lastGap=new Vector3()
  relative=new Vector3()

  constructor(world,targets,people=null,settings=MELEE_TARGET) {
    this.world=world
    this.targets=targets
    this.people=people
    this.settings=settings
    this.candidates=[]
    this.lock={}
    this.melee=new Melee(this)
    this.reset()
  }

  reset() {
    this.melee.reset()
    // «Zurück zur Tankstelle» behält Personen, HP und Fahrzeugbewegungen,
    // gibt aber die für diesen Kampf belegten Federplätze sofort frei.
    if(this.strike) for(const get of this.targets) {
      const npc=get()
      if(npc?.reaction?.punch) stopReaction(npc)
    }
    this.clearSequence()
  }

  nearby(position,radius) {
    return this.people?.nearbyTargets(position,radius,this.candidates)??this.targets
  }

  cancelBuffer() {
    this.buffer=false
    if(this.approach) this.approach.cancelled=true
  }

  get struck() { return this.struckNpc!==null }

  clearSequence() {
    if(this.approach) this.approach.player.approach=null
    this.approach=this.lock.get=null
    this.swung=false
    this.struckNpc=null
    this.age=this.cooldown=COMBAT.cooldown
    this.side=1
    this.variant=-1
    this.opponent=null
    this.spent=true
    this.buffer=false
    this.hits=0
    this.guardTime=Infinity
    this.recent=[-1,-1]
    this.used=[0,0]
    this.cycle=[0,0]
    this.strike={age:0,side:1,id:0,hit:false,hitAge:null,aim:0,travel:0,step:0}
  }

  // Eine Bahn für Vorschau und Kontakt. Nach der Spitze bleibt die Faust
  // bis zum Fensterschluss am selben Punkt.
  segment(id,reach,from,to,side=this.side) {
    if(attacks[id].leg) {
      legPoint(this.start,from,id,side,reach)
      legPoint(this.end,to,id,side,reach)
    } else {
      fist(this.start,from,id,false,reach)
      fist(this.end,to,id,false,reach)
    }
    this.line.subVectors(this.end,this.start)
  }

  clearLine(x,y,z) {
    const d=this.direction.set(x,y,z),length=d.length()
    return this.world.sight(this.origin,d.normalize(),length)>=length-1e-5
  }

  // Über eine Motorhaube wäre der Blick frei. Auch die Verbindung
  // auf Hüfthöhe muss offen sein. Die Dame sitzt im eigenen Rollator.
  waistClear(target,dx,dz,y,point=null) {
    const lo=this.waist
    if(point) lo.set(point.x,worldY(point)+.77,point.z)
    else { lo.copy(this.origin); lo.y-=.55 }
    // An einer Bank steckt die Hüfte im gemeinsamen Kollisionskörper
    // von Sitz und Lehne. Vom eigenen Gürtel zum freien Oberkörper prüfen.
    // Es wird weder die Bank noch eine Scheibe aus dem Strahl entfernt.
    const action=target.pose.interaction
    const rise=action?.mode==='sit'?.55*smoothstep(action.progress,.1,.65):0
    const d=this.direction.set(dx,y-1.32+rise,dz),length=d.length()
    return this.world.sight(lo,d.normalize(),length,target.ignore)>=length-1e-5
  }

  // Ein querender Körper kann beim Öffnen des Fensters schon hinter
  // dem Knöchel liegen. Deshalb auch die Verbindung zum Ziel prüfen.
  screened(target,dx,dz,y,nearby=this.targets) {
    const {x,z}=this.origin,lengthSq=dx*dx+dz*dz
    if(!lengthSq || !this.waistClear(target,dx,dz,y)) return true
    for(const get of nearby) {
      const other=get()
      if(!other?.hp || other===target || other.fall>.6 || !other.pose || other.disabled) continue
      const p=other.pose,u=p.x-x,v=p.z-z
      const t=(u*dx+v*dz)/lengthSq
      if(t<=0 || t>=1 || (u-t*dx)**2+(v-t*dz)**2>.22**2) continue
      const height=this.origin.y+t*(y-1.32)-worldY(p)
      if(height>.3 && height<other.targetHeight+.35) return true
    }
    return false
  }

  reachable(hand,distance,dx,dz,y,yaw) {
    const s=Math.sin(yaw),c=Math.cos(yaw)
    const across=c*dx-s*dz,forward=-s*dx-c*dz
    let mask=0
    for(let id=hand;id<punches.length;id+=2) {
      this.segment(id,punchReach(id,distance),opens(id),punches[id].peak)
      if(this.contact(id,across,forward,y,s,c)!==null) mask|=1<<(id>>1)
    }
    return mask
  }

  // Breite für das Standbein sowie den Weg des angewinkelten Knies
  // freihalten. Auch ein niedriger Tisch sperrt die Beinbahn.
  legRoom(p,dx,dz) {
    return this.world.clearBox(p.x+dx*.5,p.z+dz*.5,Math.atan2(dx,dz),
      COMBAT.legClearance,Math.hypot(dx,dz)*.5+.14,1.56,null,(p.y??0)+.07)
  }

  contact(id,across,forward,y,s,c,from=1,to=1) {
    // Die Faust berührt Brust oder Gesicht, Knie und Schuh den Bauch.
    const height=attacks[id].leg?clamp(this.end.y,y-.46,y-.18):clamp(this.end.y,y-.17,y+.19)
    const delta=this.local.set(across,height,-forward).sub(this.start)
    // Relativbahn während des überstrichenen Fensterteils. Bewegungen
    // erst nach Fensterschluss können so keinen Kontakt mehr auslösen.
    const relative=this.relative.copy(this.line)
    if(from<1) {
      const x=this.lastGap.x-across,z=this.lastGap.z+forward
      delta.x+=x*(1-from)
      delta.z+=z*(1-from)
      relative.x+=x*(to-from)
      relative.z+=z*(to-from)
    }
    const t=clamp(delta.dot(relative)/(relative.lengthSq()||1),0,1)
    const radius=id===6?COMBAT.kneeRadius:id===7?COMBAT.footRadius:COMBAT.fistRadius
    if(delta.addScaledVector(relative,-t).lengthSq()>radius*radius) return null
    const x=this.start.x+t*this.line.x,z=this.start.z+t*this.line.z
    this.touchY=this.start.y+t*this.line.y
    if(!this.clearLine(c*x+s*z,this.touchY-1.32,c*z-s*x)) return null
    return x-across
  }

  // Ein Tastendruck legt Richtung, Ziel und den maximalen Weg einmal fest.
  // Das Ausholen beginnt erst, wenn der Standfuss wieder aufgesetzt hat.
  prepare(player) {
    const {settings:cfg,lock,strike}=this
    const remembered=this.guardTime<cfg.targetMemory?this.opponent:null
    findMeleeTarget(this,player,remembered,lock)
    if(!lock.get || lock.get!==remembered || !strike.hit) this.hits=0
    this.opponent=strike.target=lock.get
    strike.angle=lock.angle
    strike.sector=lock.sector
    strike.entry=strike.lunge=0
    player.yaw+=lock.angle
    strike.dx=-Math.sin(player.yaw)
    strike.dz=-Math.cos(player.yaw)
    lock.planted=player.grounded && !player.jumped && !player.moveIntent && player.speed<cfg.maxPlantSpeed
    lock.wide=!!lock.get && lock.distance>cfg.punchRange
    if(!lock.get || !lock.planted) return
    const entry=clamp(lock.distance-cfg.attackRange,0,cfg.maxStepDistance)
    // Eine Gerade hat bereits einen eigenen kurzen Standbeinschritt.
    const stop=lock.wide?cfg.plantDistance:cfg.punchPlant+(this.side<0?COMBAT.longStep:COMBAT.step)
    const lunge=clamp(lock.distance-entry-stop,0,cfg.maxLunge)
    if(entry+lunge<1e-7) return
    this.approach=player.approach={
      player,cfg,entry,distance:entry+lunge,stop,travel:0,
      dx:strike.dx,dz:strike.dz,target:lock.get,initialDistance:lock.distance,
      timeLeft:entry/cfg.stepSpeed+lunge/cfg.lungeSpeed+cfg.stepGrace
    }
    player.punch=null
  }

  advanceApproach(dt,player) {
    const a=this.approach,p=player.position,npc=a.target()
    a.timeLeft-=dt
    if(a.cancelled || !a.done && a.timeLeft<0 || player.approach!==a || !attackable(npc) ||
        !targetVisible(this,p,npc,npc.pose.x-p.x,npc.pose.z-p.z,this.nearby(p,a.cfg.searchRadius))) {
      this.clearSequence()
      player.guard=0
      return false
    }
    player.guard=Math.min(1,(player.guard||0)+dt*10)
    if(!a.done) return false
    this.strike.entry=Math.min(a.travel,a.entry)
    this.strike.lunge=a.travel-this.strike.entry
    this.approach=player.approach=null
    return true
  }

  legChoice(player,npc,d,dx,dz,y) {
    const {lock,settings:cfg}=this
    if(!lock.planted || npc.seated && npc.stand<.95 || Math.abs(y-1.34)>.14) return -1
    const fighting=this.hits || npc.encounter?.player===player
    const knee=fighting && d<cfg.closeRange && d>=cfg.kneeMin && d<cfg.kneeMax && this.variant!==6
    if(!knee && !lock.wide || !this.legRoom(player.position,dx,dz)) return -1
    const id=knee?6:7,s=Math.sin(player.yaw),c=Math.cos(player.yaw)
    this.segment(id,attacks[id].reach,opens(id),attacks[id].peak)
    return this.contact(id,c*dx-s*dz,-s*dx-c*dz,y,s,c)===null?-1:id
  }

  select(player) {
    const p=player.position,s=Math.sin(player.yaw),c=Math.cos(player.yaw)
    const hand=this.side>0?1:0
    const floor=worldY(p),npc=this.opponent?.()
    const {across,planted,wide}=this.lock
    this.origin.set(p.x,floor+1.32,p.z)
    let distance=Infinity,low=false,options=7,step=0,leg=-1
    if(npc) {
      const q=npc.pose,dx=q.x-p.x,dz=q.z-p.z
      const d=Math.hypot(dx,dz)
      distance=d
      const y=worldY(q)+npc.targetHeight-floor
      low=npc.targetHeight<1.26
      const radial=((q.vx||0)*dx+(q.vz||0)*dz)/(d||1)
      leg=this.legChoice(player,npc,d,dx,dz,y)
      if(leg<0) {
        if(planted && Math.abs(y-1.32)<.24 && d>COMBAT.stanceDistance && radial<1.8 &&
            this.world.clearBox(p.x,p.z,player.yaw,.266,.265,1.72,null,p.y)) {
          const budget=hand?COMBAT.longStep:COMBAT.step
          step=clamp(d-COMBAT.stanceDistance+radial*.08,0,budget)
        }
        let mask=this.reachable(hand,d,dx,dz,y,player.yaw)
        if(!mask && step) {
          const scale=1-step/d
          mask=this.reachable(hand,d-step,dx*scale,dz*scale,y,player.yaw)
          mask&=step>COMBAT.step?4:1
        }
        // Auch ohne freie Bahn darf die Figur ins Leere schlagen.
        options=mask || 1
      }
    }
    // Nur erreichbare Varianten der aktuellen Hand abwechseln. Ohne
    // passendes Gegenüber bleiben alle drei für einen freien Schlag offen.
    const forward=player.velocity? -s*player.velocity.x-c*player.velocity.z : 0
    let id=leg
    if(id<0) {
      id=choosePunch(this.side,this.recent[hand],distance,across,forward,low,player.turnLean)
      // Beim sichtbaren Seitenschritt einen kurzen Haken wählen.
      // Die Faust wird dem ausweichenden Körper nicht nachgeführt.
      if(distance<this.settings.closeRange && !this.hits) {
        if(!hand) id=4
        else if(npc.pose.gait && Math.abs(npc.counter?.across)>this.settings.lateralHook) id=3
      }
      if(wide) id=hand?5:0
      if(this.hits && (this.variant===4 || this.variant===6) && distance<.91) id=hand+2
      let available=options & ~this.used[hand]
      if(!available) {
        available=options
        this.used[hand]=0
        this.cycle[hand]=(this.cycle[hand]+1+hand)%3
      }
      if(!this.used[hand]) id=(id+2*this.cycle[hand])%6
      while(!(available & 1<<(id>>1))) id=(id+2)%6
      this.used[hand]|=1<<(id>>1)
      this.recent[hand]=id>>1
    }
    const strike=this.strike
    strike.startGuard=player.guard??0
    strike.leg=leg>=0
    strike.reach=strike.leg?attacks[id].reach:punchReach(id,distance)
    strike.aim=0
    strike.initialDistance=distance
    strike.travel=0
    strike.step=strike.leg?0:Math.min(step,punches[id].hook || id===4?COMBAT.shortStep:id===5?COMBAT.longStep:COMBAT.step)
    strike.stepEnd=opens(id)
    return id
  }

  update(dt,player,requested,driving) {
    this.swung=false
    this.struckNpc=null
    const {range}=COMBAT
    player.hurt=Math.max(0,(player.hurt||0)-dt)
    if(player.down) {
      player.down=Math.max(0,player.down-dt)
      if(!player.down) player.hp=COMBAT.health
      requested=false
    }
    const protectedPlayer=driving || player.crash || player.ride || player.righting || player.swimming
    this.melee.update(dt,protectedPlayer || player.down)
    if(protectedPlayer || player.down) {
      if(this.variant!==-1 || this.buffer || this.approach) this.clearSequence()
      player.punch=null
      player.guard=0
      return
    }
    if(this.opponent && !this.approach) {
      const target=this.opponent(),q=target?.pose
      if(!attackable(target) || (q.x-player.position.x)**2+(q.z-player.position.z)**2>this.settings.searchRadius**2) {
        this.opponent=this.strike.target=null
        this.hits=0
        this.cancelBuffer()
      }
    }
    // Ein Platz für die nächste Eingabeflanke. Ein langes Bild darf
    // die vorgemerkte Eingabe nicht zwischen zwei Updates verschlucken.
    if(!this.approach && requested && this.age>=this.cooldown-COMBAT.bufferWindow) this.buffer=true
    if(this.approach || this.buffer && this.age>=this.cooldown-1e-7) {
      this.buffer=false
      if(this.approach) {
        if(!this.advanceApproach(dt,player)) return
      } else {
        this.prepare(player)
        if(this.approach) {
          player.guard=Math.min(1,(player.guard||0)+dt*10)
          return
        }
      }
      this.swung=true
      this.spent=false
      this.side=-this.side
      this.variant=this.select(player)
      this.cooldown=this.variant===7?COMBAT.kickCooldown:COMBAT.cooldown
      this.power=attacks[this.variant].leg?IMPACT.profiles[this.variant].power:
        punches[this.variant].hook?1.12:this.variant===4?.8:1
      this.age=this.guardTime=0
      this.strike.hit=false
      this.strike.hitAge=null
    }
    const cooldown=this.cooldown
    const previous=this.age
    this.age=Math.min(cooldown,this.age+dt)
    const id=this.variant
    this.guardTime+=dt
    if(this.guardTime>=this.settings.targetMemory) {
      this.opponent=this.strike.target=null
      this.hits=0
    }
    const guard=1-MathUtils.smoothstep(this.guardTime,COMBAT.guardHold,COMBAT.guardHold+COMBAT.guardFade)
    player.guard=Math.min(guard,(player.guard||0)+dt*10)
    this.strike.age=visualPunchAge(this.age,this.strike.hitAge,cooldown)
    this.strike.side=this.side
    this.strike.id=id
    player.punch=this.age<cooldown?this.strike:null
    if(!guard && this.variant!==-1) this.clearSequence()
    if(this.spent) return
    const peak=attacks[id].peak,open=opens(id),close=closes(id)
    const tracked=this.opponent?.()
    if(tracked) {
      const {x,z}=tracked.pose,p=player.position,yaw=player.yaw+this.strike.aim
      const s=Math.sin(yaw),c=Math.cos(yaw)
      this.gapX=c*(x-p.x)-s*(z-p.z)
      this.gapZ=s*(x-p.x)+c*(z-p.z)
      if(!previous || this.age<open) this.lastGap.set(this.gapX,0,this.gapZ)
    }
    if(previous>close || this.age<open) return
    // An den Phasengrenzen teilen, damit auch ein einzelner 200-ms-Schritt
    // die Spitze des Hakens und den vollständigen Kontakt enthält.
    let left=Math.max(open,previous)
    const right=Math.min(this.age,close)
    while(left<right && !this.spent) {
      const end=Math.min(right,left<peak?peak:close)
      this.segment(id,this.strike.reach,left,end)
      this.testContact(player,range,tracked,(left-previous)/dt,(end-previous)/dt)
      left=end
    }
    if(tracked) this.lastGap.set(this.gapX,0,this.gapZ)
    if(this.age>=close) this.spent=true
  }

  testContact(player,range,tracked,from,to) {
    const p=player.position,yaw=player.yaw+this.strike.aim
    const s=Math.sin(yaw),c=Math.cos(yaw),floor=worldY(p)
    this.origin.set(p.x,floor+1.32,p.z)
    let best=null, selected=null, distance=range,offset=0,height=0
    const nearby=this.nearby(p,range)
    for(const target of nearby) {
      const npc=target()
      if(!attackable(npc)) continue
      const dx=npc.pose.x-p.x,dz=npc.pose.z-p.z
      const forward=-s*dx-c*dz,across=c*dx-s*dz
      if(forward<=0 || dx*dx+dz*dz>=distance*distance || Math.abs(across)>forward*.87) continue
      const y=worldY(npc.pose)+npc.targetHeight-floor,dy=y-1.32
      const length=Math.hypot(dx,dy,dz)
      if(length>=distance || Math.abs(dy)>this.settings.maxHeight) continue
      const leg=this.strike.leg
      if(leg && (!player.grounded || npc.seated && npc.stand<.95 || !this.legRoom(p,dx,dz))) continue
      const hit=this.contact(this.variant,across,forward,y,s,c,npc===tracked?from:1,to)
      if(hit===null || !this.clearLine(dx,dy,dz) || this.screened(npc,dx,dz,y,nearby)) continue
      best=npc
      selected=target
      distance=length
      offset=hit
      height=this.touchY-y
    }
    if(best?.hit(p,this.variant,offset,yaw,height,{group:this.melee,player,target:selected})) {
      this.struckNpc=best
      best.neighbours=this.targets
      if(best===this.opponent?.()) this.hits++
      if(!best.hp) {
        this.hits=0
        this.opponent=this.strike.target=null
        this.cancelBuffer()
      }
      if(best.reaction?.punch) best.reaction.targets=this.targets
      this.strike.hit=this.spent=true
      this.strike.hitAge=Math.min(this.age,closes(this.variant))
      this.strike.age=visualPunchAge(this.age,this.strike.hitAge,this.cooldown)
    }
  }

  // Alle Angreifer benutzen dieselbe Trefferregel. Nur das Wegstück
  // im Kontaktfenster zählt, einschliesslich der Bewegung des Ziels.
  counterContact(npc,dx,dz,y,from,to,dt) {
    const {pose:p,counter:a}=npc
    const {id,reach,age,side,previous}=a
    const s=Math.sin(p.yaw),c=Math.cos(p.yaw),leg=attacks[id].leg
    this.segment(id,reach,from,to,side)
    for(const point of [this.start,this.end]) {
      const {x,z}=point
      point.x=c*x-s*z
      point.z=-s*x-c*z
    }
    const drift=this.relative.set(dx,y,dz).sub(previous).divideScalar(dt)
    const gap=this.local.set(dx,y,dz).addScaledVector(drift,from-age)
    const path=this.line.subVectors(this.end,this.start)
    const delta=this.direction.subVectors(gap,this.start)
    drift.multiplyScalar(to-from)
    const vx=path.x-drift.x,vz=path.z-drift.z
    const t=clamp((delta.x*vx+delta.z*vz)/(vx*vx+vz*vz||1),0,1)
    gap.addScaledVector(drift,t)
    const forward=s*gap.x+c*gap.z,across=c*gap.x-s*gap.z
    if(forward<=0 || Math.abs(across)>forward*.65 || Math.abs(gap.y-1.34)>.35) return false
    const limb=this.start.addScaledVector(path,t)
    if(!touchesBody(id,limb,limb.x-gap.x,limb.z-gap.z,gap.y)) return false
    this.origin.set(p.x,worldY(p)+1.32,p.z)
    return (!leg || this.legRoom(p,gap.x,gap.z)) &&
      this.clearLine(limb.x,limb.y-1.32,limb.z) && this.clearLine(gap.x,gap.y-1.32,gap.z) &&
      !this.screened(npc,gap.x,gap.z,gap.y)
  }

  counterHit(npc,player) {
    const a=npc.counter
    a.hit=true
    player.hp=Math.max(0,(player.hp??COMBAT.health)-COMBAT.damage)
    player.hurt=MELEE.recover
    player.hitSide=a.side
    npc.onSound?.('counter',npc.pose,1)
    if(!player.hp) {
      player.down=COMBAT.recoverStanding
      player.punch=null
      player.guard=0
      this.clearSequence()
      this.melee.stop()
    }
  }
}
