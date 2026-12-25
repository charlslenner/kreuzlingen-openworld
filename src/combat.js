import { MathUtils, Vector3 } from 'three'
import { worldY } from './terrain.js'
import { COMBAT } from './config.js'
import { angle } from './scooterRoute.js'
import { floorHeight } from './roadSurface.js'
import { animateReaction, beginReaction, stopReaction } from './bodyReaction.js'
import { choosePunch, closes, fist, opens, punches, punchReach } from './strike.js'
export { punchWeight } from './strike.js'

export const NPC_STATE=Object.freeze({
  NORMAL:'NORMAL', HIT_REACTION:'HIT_REACTION', FLEEING:'FLEEING',
  UNCONSCIOUS:'UNCONSCIOUS', RESPAWNING:'RESPAWNING', STUMBLING:'STUMBLING'
})
const {NORMAL,HIT_REACTION,FLEEING,UNCONSCIOUS,RESPAWNING,STUMBLING}=NPC_STATE
const escapeAngles=[0,.52,-.52,1.05,-1.05,1.57,-1.57,2.2,-2.2]

export class NpcHealth {
  constructor(pose,home,{ignore=null,seated=false,onRespawn=()=>Object.assign(pose,home)}={}) {
    Object.assign(this,{pose,home,ignore,seated,onRespawn})
    this.reset()
  }

  reset() {
    this.resume()
    this.hp=COMBAT.health
    this.time=this.fall=this.recoil=0
    this.stand=this.seated?0:1
    this.trail=[]
    this.returning=false
    this.escapeYaw=null
    this.impactYaw=this.impulse=this.threat=null
    this.tumble=this.lift=this.flail=0
    this.sinceHit=Infinity
    this.flinchTime=this.balance=this.escapeIn=0
    this.notice=null
  }

  // Bei einem leichten Stoss kann der Rückweg kürzer dauern als die
  // Gelenkreaktion. Beim Wechsel in den Alltag den Platz sofort freigeben.
  resume() {
    stopReaction(this)
    this.state=NORMAL
  }

  get targetHeight() { return this.seated ? 1.19+.16*this.stand : 1.34 }
  get active() { return this.state!==NORMAL }

  hit(player,variant=0,offset=0) {
    if(this.hp===0 || this.impulse) return false
    if(!this.active) this.trail=[[this.pose.x,this.pose.z,this.pose.yaw]]
    // Ein Nachsetzen darf die erste Schrecksekunde nicht erneut starten.
    const chain=this.sinceHit<1.38
    if(!chain) this.escapeIn=COMBAT.breakAway
    this.sinceHit=0
    const variety=Math.abs(Math.sin(13.1*this.home.x+7.3*this.home.z))
    this.flinchTime=Math.min(this.escapeIn,COMBAT.orient+variety*.105)
    this.hp=Math.max(0,this.hp-COMBAT.damage)
    this.state=this.hp ? HIT_REACTION : UNCONSCIOUS
    this.time=0
    this.returning=false
    this.escapeYaw=null
    this.threat=null
    this.away=Math.atan2(this.pose.x-player.x,this.pose.z-player.z)
    const hook=punches[variant].hook
    const {vx=0,vz=0}=this.pose
    const side=Math.cos(this.away)*vx-Math.sin(this.away)*vz
    const spin=(variant%2?1:-1)*(hook?.72:.37)+offset+.085*side
    const energy=(hook?1.14:variant===4?.88:1)+.18*(1-this.hp/COMBAT.health)
    this.stumble=chain || this.hp<=40 || hook || Math.abs(side)>.7
    beginReaction(this,Math.sin(this.away),Math.cos(this.away),spin,energy,variant)
    if(!this.hp) this.impactYaw=this.away+Math.PI
    this.stagger=this.away+spin*(hook?.49:.23)
    return true
  }

  flee(from) {
    const p=this.pose
    if(!this.active) this.trail=[[p.x,p.z,p.yaw]]
    this.state=FLEEING
    this.time=0
    this.returning=false
    this.escapeYaw=null
    this.threat={x:from.x,z:from.z}
  }

  // Ein Kontakt wird bis zur räumlichen Trennung am Fahrzeug verriegelt.
  // Die Zeit bis zum Respawn läuft ab dem Aufprall einschliesslich Flug.
  vehicleHit(speed,dx,dz,spin,owner,source) {
    if(!this.hp || this.impulse || speed<.14) return false
    this.flee(source)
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
      const y=floorHeight(x,z,p.y)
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

  clear(world,x,z,blocked) {
    // The seated model starts inside its own rollator footprint.
    const atSeat=this.seated && Math.hypot(x-this.home.x,z-this.home.z)<.85
    return !blocked?.(x,z) && world.clearBox(x,z,0,.25,.25,1.74,atSeat?this.ignore:null,this.pose.y??0)
  }

  move(dt,yaw,speed,world,blocked) {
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

  update(dt,player,world,visible,blocked,canMove=true) {
    if(!this.active) return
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
      if(this.time-dt<.49 && this.time>=.49) this.onSound?.('ground',p,.65)
      this.fall=MathUtils.smoothstep(this.time,0,.62)
      this.recoil=0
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
    if(!canMove) return
    if(this.state===HIT_REACTION) {
      const t=Math.min(1,this.time/(this.stumble?.42:.32))
      this.recoil=Math.sin(Math.PI*Math.sqrt(t))
      const supported=this.seated && this.stand<.8
      if(!supported && t<1) {
        const yaw=p.yaw
        const speed=this.stumble?1.17:.8
        if(!this.move(dt,this.stagger,speed*(1-t),world,blocked)) {
          // Bei fehlendem Platz abstützen und das Gewicht seitlich abfangen.
          this.balance=1
          if(this.reaction) this.reaction.guard=1
        }
        p.yaw=yaw
      }
      if(this.stumble && this.time-dt<.215 && this.time>=.215)
        this.onSound?.('stumble',p,.65)
      if(supported && this.time>.36) this.stand=Math.min(1,this.stand+dt*2.7)
      if(this.time>=this.flinchTime) {
        this.recoil=0
        this.time=0
        this.state=FLEEING
      }
      return
    }
    if(this.returning) {
      const [x,z,yaw]=this.trail.at(-1)
      const gap=Math.hypot(x-p.x,z-p.z)
      if(gap<.055 && this.trail.length===1) {
        if(blocked?.(x,z)) return
        p.x=x
        p.z=z
        p.yaw+=MathUtils.clamp(angle(yaw-p.yaw),-8*dt,8*dt)
        if(this.seated) this.stand=Math.max(0,this.stand-dt*2.5)
        if(Math.abs(angle(yaw-p.yaw))<.025 && (!this.seated || !this.stand)) {
          p.yaw=yaw
          this.resume()
        }
      } else if(gap<.055) this.trail.pop()
      else {
        const yaw=Math.atan2(x-p.x,z-p.z)
        const speed=Math.min(1.7,gap/dt)
        if(!this.move(dt,yaw,speed,world,blocked)) {
          // Veer around a new obstruction instead of continually walking into it.
          for(const offset of [1.05,-1.05,1.8,-1.8]) {
            if(this.move(dt,yaw+offset,speed,world,blocked)) break
          }
        }
      }
      return
    }
    this.stand=Math.min(1,this.stand+dt*2.7)
    if(this.stand<.85) return
    const last=this.trail.at(-1)
    if(Math.hypot(p.x-last[0],p.z-last[1])>.32) this.trail.push([p.x,p.z,p.yaw])
    if(this.time>=6) {
      this.returning=true
      return
    }
    const pace=this.threat?2.8:2.8*(.29+.71*MathUtils.smoothstep(this.time,0,.195))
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
  direction=new Vector3()
  start=new Vector3()
  end=new Vector3()
  line=new Vector3()
  local=new Vector3()

  constructor(world,targets) {
    this.world=world
    this.targets=targets
    this.reset()
  }

  reset() {
    this.age=COMBAT.cooldown
    this.side=1
    this.variant=-1
    this.spent=true
    this.buffer=0
    this.guardTime=Infinity
    this.recent=[-1,-1]
    this.used=[0,0]
    this.cycle=[0,0]
    this.strike={age:0,side:1,id:0,hit:false,aim:0}
  }

  // Eine Bahn für Vorschau und Kontakt. Nach der Spitze bleibt die Faust
  // bis zum Fensterschluss am selben Punkt.
  segment(id,reach,from,to) {
    fist(this.start,from,id,false,reach)
    fist(this.end,to,id,false,reach)
    this.line.subVectors(this.end,this.start)
  }

  clearLine(x,y,z) {
    const d=this.direction.set(x,y,z),length=d.length()
    return this.world.sight(this.origin,d.normalize(),length)>=length-1e-5
  }

  // Versatz des Knöchels an der senkrechten Brust-/Gesichtskapsel.
  // Die Sichtlinie zur Hand muss auch neben einer schmalen Kante frei sein.
  contact(across,forward,y,s,c) {
    const height=MathUtils.clamp(this.end.y,y-.17,y+.19)
    const delta=this.local.set(across,height,-forward).sub(this.start)
    const t=MathUtils.clamp(delta.dot(this.line)/(this.line.lengthSq()||1),0,1)
    if(delta.addScaledVector(this.line,-t).lengthSq()>.294**2) return null
    const x=this.start.x+t*this.line.x,z=this.start.z+t*this.line.z
    if(!this.clearLine(c*x+s*z,this.start.y+t*this.line.y-1.32,c*z-s*x)) return null
    return x-across
  }

  reachable(hand,distance,dx,dz,y,yaw) {
    const s=Math.sin(yaw),c=Math.cos(yaw)
    const across=c*dx-s*dz,forward=-s*dx-c*dz
    let mask=0
    for(let id=hand;id<punches.length;id+=2) {
      this.segment(id,punchReach(id,distance),opens(id),punches[id].peak)
      if(this.contact(across,forward,y,s,c)!==null) mask|=1<<(id>>1)
    }
    return mask
  }

  select(player) {
    const p=player.position,s=Math.sin(player.yaw),c=Math.cos(player.yaw)
    const {range,assist,assistFade}=COMBAT
    const hand=this.side>0?1:0
    const floor=worldY(p)
    this.origin.set(p.x,floor+1.32,p.z)
    let best=Infinity,distance=Infinity,across=0,low=false,aim=0,options=7
    for(const get of this.targets) {
      const npc=get()
      if(!npc?.hp || npc.impulse) continue
      const dx=npc.pose.x-p.x,dz=npc.pose.z-p.z
      if(dx*dx+dz*dz>=range*range) continue
      const front=-s*dx-c*dz,side=c*dx-s*dz
      if(front<=0 || Math.abs(side)>front*.87) continue
      const d=Math.hypot(dx,dz),angle=Math.atan2(-side,front)
      // Zehn Grad seitlicher Versatz wiegen etwa so viel wie zehn cm.
      const score=d+.55*Math.abs(angle)
      if(score>=best) continue
      const y=worldY(npc.pose)+npc.targetHeight-floor,dy=y-1.32
      if(Math.abs(dy)>.53 || Math.hypot(dx,dy,dz)>=range || !this.clearLine(dx,dy,dz)) continue
      let turn=MathUtils.clamp(angle,-assist,assist)*
        (1-MathUtils.smoothstep(Math.abs(angle),assist,assistFade))
      let mask=this.reachable(hand,d,dx,dz,y,player.yaw+turn)
      // Am Rand oder neben einem Pfosten kann die Faust ohne Korrektur
      // besser liegen. Die Hilfe soll keine freie Bahn wegdrehen.
      if(!mask && turn) {
        turn=0
        mask=this.reachable(hand,d,dx,dz,y,player.yaw)
      }
      if(!mask) continue
      best=score
      distance=d
      across=side
      low=npc.targetHeight<1.26
      aim=turn
      options=mask
    }
    // Nur erreichbare Varianten der aktuellen Hand abwechseln. Ohne
    // passendes Gegenüber bleiben alle drei für einen freien Schlag offen.
    const forward=player.velocity? -s*player.velocity.x-c*player.velocity.z : 0
    let id=choosePunch(this.side,this.recent[hand],distance,across,forward,low,player.turnLean)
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
    this.strike.reach=punchReach(id,distance)
    this.strike.aim=aim
    return id
  }

  update(dt,player,requested,driving) {
    this.struck=this.swung=false
    const {cooldown,range}=COMBAT
    if(driving) {
      this.age=cooldown
      this.buffer=0
      this.spent=true
      player.punch=null
      player.guard=0
      this.guardTime=Infinity
      return
    }
    if(requested && this.age>=cooldown-.079) this.buffer=.09
    if(this.buffer>0 && this.age>=cooldown-1e-7) {
      this.swung=true
      this.buffer=0
      this.spent=false
      this.side=-this.side
      this.variant=this.select(player)
      this.power=punches[this.variant].hook?1.12:this.variant===4?.8:1
      this.age=this.guardTime=0
      this.strike.hit=false
    }
    this.buffer=Math.max(0,this.buffer-dt)
    const previous=this.age
    this.age=Math.min(cooldown,this.age+dt)
    const id=this.variant
    this.guardTime+=dt
    const guard=1-MathUtils.smoothstep(this.guardTime,COMBAT.guardHold,COMBAT.guardHold+COMBAT.guardFade)
    player.guard=Math.min(guard,(player.guard||0)+dt*10)
    this.strike.age=this.age
    this.strike.side=this.side
    this.strike.id=id
    player.punch=this.age<cooldown?this.strike:null
    if(this.spent) return
    const peak=punches[id].peak,open=opens(id),close=closes(id)
    if(previous>close || this.age<open) return
    // An den Phasengrenzen teilen, damit auch ein einzelner 200-ms-Schritt
    // die Spitze des Hakens und den vollständigen Kontakt enthält.
    let left=Math.max(open,previous)
    const right=Math.min(this.age,close)
    while(left<right && !this.spent) {
      const end=Math.min(right,left<peak?peak:close)
      this.segment(id,this.strike.reach,left,end)
      this.testHand(player,range)
      left=end
    }
    if(this.age>=close) this.spent=true
  }

  testHand(player,range) {
    const p=player.position,yaw=player.yaw+this.strike.aim
    const s=Math.sin(yaw),c=Math.cos(yaw),floor=worldY(p)
    this.origin.set(p.x,floor+1.32,p.z)
    let best=null, distance=range,offset=0
    for(const target of this.targets) {
      const npc=target()
      if(!npc?.hp || npc.impulse) continue
      const dx=npc.pose.x-p.x,dz=npc.pose.z-p.z
      const forward=-s*dx-c*dz,across=c*dx-s*dz
      if(forward<=0 || dx*dx+dz*dz>=distance*distance || Math.abs(across)>forward*.87) continue
      const y=worldY(npc.pose)+npc.targetHeight-floor,dy=y-1.32
      const length=Math.hypot(dx,dy,dz)
      if(length>=distance || Math.abs(dy)>.53) continue
      const hit=this.contact(across,forward,y,s,c)
      if(hit===null || !this.clearLine(dx,dy,dz)) continue
      best=npc
      distance=length
      offset=hit
    }
    this.struck=best?.hit(p,this.variant,offset)??false
    if(this.struck) this.strike.hit=this.spent=true
  }
}
