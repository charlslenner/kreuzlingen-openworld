import { MathUtils, Vector3 } from 'three'
import { worldY, terrain } from './terrain.js'
import { COMBAT } from './config.js'
import { angle } from './scooterRoute.js'

export const NPC_STATE=Object.freeze({
  NORMAL:'NORMAL', HIT_REACTION:'HIT_REACTION', FLEEING:'FLEEING',
  UNCONSCIOUS:'UNCONSCIOUS', RESPAWNING:'RESPAWNING'
})
const {NORMAL,HIT_REACTION,FLEEING,UNCONSCIOUS,RESPAWNING}=NPC_STATE
const escapeAngles=[0,.52,-.52,1.05,-1.05,1.57,-1.57,2.2,-2.2]

export class NpcHealth {
  constructor(pose,home,{ignore=null,seated=false,onRespawn=()=>Object.assign(pose,home)}={}) {
    Object.assign(this,{pose,home,ignore,seated,onRespawn})
    this.reset()
  }

  reset() {
    this.hp=COMBAT.health
    this.state=NORMAL
    this.time=this.fall=this.recoil=0
    this.stand=this.seated?0:1
    this.trail=[]
    this.returning=false
    this.escapeYaw=null
  }

  get targetHeight() { return this.seated ? 1.19+.16*this.stand : 1.34 }
  get active() { return this.state!==NORMAL }

  hit(player) {
    if(this.hp===0) return false
    if(!this.active) this.trail=[[this.pose.x,this.pose.z,this.pose.yaw]]
    this.hp=Math.max(0,this.hp-COMBAT.damage)
    this.state=this.hp ? HIT_REACTION : UNCONSCIOUS
    this.time=0
    this.returning=false
    this.escapeYaw=null
    this.away=Math.atan2(this.pose.x-player.x,this.pose.z-player.z)
    return true
  }

  clear(world,x,z,blocked) {
    // The seated model starts inside its own rollator footprint.
    const atSeat=this.seated && Math.hypot(x-this.home.x,z-this.home.z)<.85
    return !blocked?.(x,z) && world.clearBox(x,z,0,.25,.25,1.74,atSeat?this.ignore:null)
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
    const p=this.pose
    this.time+=dt
    p.gait=Math.max(0,p.gait-dt*5)
    if(this.state===UNCONSCIOUS) {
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
      const t=Math.min(1,this.time/.37)
      this.recoil=Math.sin(t*Math.PI)
      if(!this.seated || this.stand>.8) {
        const yaw=p.yaw
        this.move(dt,this.away,.95*(1-t),world,blocked)
        p.yaw=yaw
      }
      if(t===1) {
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
          this.state=NORMAL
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
    const away=Math.atan2(p.x-player.x,p.z-player.z)
    if(this.escapeYaw!==null && Math.abs(angle(this.escapeYaw-away))<1.65 &&
       this.move(dt,this.escapeYaw,2.8,world,blocked)) return
    this.escapeYaw=null
    for(const offset of escapeAngles) {
      const yaw=away+offset
      if(!this.clear(world,p.x+.25*Math.sin(yaw),p.z+.25*Math.cos(yaw),blocked)) continue
      if(this.move(dt,yaw,2.8,world,blocked)) { this.escapeYaw=yaw; break }
    }
  }
}

export class Combat {
  origin=new Vector3()
  direction=new Vector3()

  constructor(world,targets) {
    this.world=world
    this.targets=targets
    this.reset()
  }

  reset() {
    this.age=COMBAT.cooldown
    this.side=1
  }

  update(dt,player,requested,driving) {
    this.struck=this.swung=false
    const {cooldown,impact,range}=COMBAT
    if(driving) {
      this.age=cooldown
      player.punch=null
      return
    }
    if(requested && this.age>=cooldown) {
      this.swung=true
      this.age=0
      this.side=-this.side
    }
    const previous=this.age
    this.age=Math.min(cooldown,this.age+dt)
    player.punch=this.age<cooldown ? {age:this.age,side:this.side} : null
    if(previous>=impact || this.age<impact) return
    const p=player.position
    const fx=-Math.sin(player.yaw),fz=-Math.cos(player.yaw)
    this.origin.set(p.x,worldY(p)+1.32,p.z)
    let best=null, distance=range
    for(const target of this.targets) {
      const npc=target()
      if(!npc?.hp) continue
      const dx=npc.pose.x-p.x,dz=npc.pose.z-p.z,dy=terrain(npc.pose.x,npc.pose.z)+npc.targetHeight-this.origin.y
      const horizontal=Math.hypot(dx,dz), length=Math.hypot(dx,dy,dz)
      if(length>=distance || fx*dx+fz*dz<horizontal*.68 || Math.abs(dy)>.53) continue
      this.direction.set(dx,dy,dz).multiplyScalar(1/(length||1))
      if(this.world.sight(this.origin,this.direction,length)<length-1e-5) continue
      best=npc
      distance=length
    }
    this.struck=best?.hit(p)??false
  }
}

export function punchWeight(age) {
  return MathUtils.smoothstep(age,.07,COMBAT.impact)*(1-MathUtils.smoothstep(age,.23,.48))
}
