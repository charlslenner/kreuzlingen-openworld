import { MathUtils } from 'three'
import { INTERACTION as cfg } from './interactionConfig.js'
import { MOVEMENT } from './config.js'
import { terrain } from './terrain.js'
import { angle } from './scooterRoute.js'

const {lerp,smoothstep,clamp}=MathUtils
const gap=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)
export const position=actor=>actor.position??actor
const facing=(actor,yaw)=>actor.position?yaw:yaw+Math.PI
const standing=mode=>mode==='lean' || mode==='rail' || mode==='shoulder'

export function motion(actor,slot,duration,variant) {
  const {access:a,rest,mode,yaw}=slot
  const floor=slot.footY??a.y
  const stand=standing(mode)
  const edge=mode==='edge'
  // Vor der Bank lässt der Kollisionsradius etwas mehr Platz als die
  // Fussstellung verlangt. Den letzten halben Schritt separat ausführen.
  const distance=edge?-cfg.edgeStand:cfg.stride-.01
  const align=slot.align??(stand?a:{
    x:slot.x-Math.sin(yaw)*distance,z:slot.z-Math.cos(yaw)*distance,y:a.y
  })
  const exit=slot.exit??(slot.align?a:{
    x:a.x+Math.sin(yaw)*(edge || mode==='rail'?cfg.step:-cfg.step),
    z:a.z+Math.cos(yaw)*(edge || mode==='rail'?cfg.step:-cfg.step),y:a.y
  })
  return {slot,mode,phase:'APPROACHING',duration,progress:0,lie:0,time:0,age:0,glance:0,
    height:slot.y-floor,variant,stand,floor,rest,turn:rest?angle(rest.yaw-yaw):0,
    access:a,align,exit,alignment:0,travel:Math.max(cfg.align,gap(a,align)/1.03),
    held:0,blocked:0,stopping:false,originHP:actor.hp,via:0}
}

export function place(p,x,y,z) {
  p.x=x
  p.z=z
  p.y=y-terrain(x,z)
}

function turnTo(actor,goal,dt) {
  const diff=angle(facing(actor,goal)-actor.yaw)
  actor.yaw+=clamp(diff,-cfg.turn*dt,cfg.turn*dt)
  return Math.abs(diff)<=cfg.turn*dt
}

function walk(actor,d,dt) {
  if(actor.position) {
    const before=Math.floor(actor.phase/Math.PI)
    actor.phase+=2*Math.PI*d/MOVEMENT.walkStride
    actor.steps+=Math.floor(actor.phase/Math.PI)-before
    actor.phase%=2*Math.PI
    actor.speed=d/dt
  } else {
    actor.gait=MathUtils.damp(actor.gait||0,Math.min(1,d/dt),10,dt)
    if(!actor.stride) actor.phase=((actor.phase||0)+d*4.6)%(2*Math.PI)
  }
}

function pose(actor,s) {
  const {slot:q,floor,progress:t,lie,align,rest}=s
  const lower=smoothstep(t,.13,.84),roll=smoothstep(lie,.14,.84)
  const weight=s.mode==='edge'?smoothstep(t,.06,.65):lower
  const x=lerp(align.x,q.x,weight),z=lerp(align.z,q.z,weight)
  const y=lerp(align.y,floor,lower)
  s.stride=lerp(.02,s.stand?s.mode==='rail'?0:.15:cfg.stride,lower)
  actor.yaw=facing(actor,q.yaw+roll*s.turn)
  if(rest && lie) {
    s.height=lerp(q.y,rest.y,roll)-floor
    place(position(actor),lerp(x,rest.x,roll),y,lerp(z,rest.z,roll))
  } else {
    s.height=q.y-floor
    place(position(actor),x,y,z)
  }
}

// Nur der kurze, vermessene Weg vom Zugang zur Kontaktfläche darf in
// den Sammelkörper des Möbels führen. Hin- und Rückweg sind reversibel.
function shuffle(actor,s,dt,sign) {
  const p=position(actor),a=s.access,b=s.align
  s.alignment=clamp(s.alignment+sign*dt/s.travel,0,1)
  const t=smoothstep(s.alignment,0,1),x=lerp(a.x,b.x,t),z=lerp(a.z,b.z,t)
  walk(actor,Math.hypot(x-p.x,z-p.z),dt)
  place(p,x,lerp(a.y,b.y,t),z)
}

export function advanceMotion(system,actor,s,dt) {
  const {slot:q}=s,a=q.access,p=position(actor)
  s.age+=dt
  switch(s.phase) {
    case 'APPROACHING': {
      if(s.stopping || s.age>cfg.approachLimit) return false
      const goal=q.via?.[s.via]??a
      const d=gap(p,goal)
      if(d>.001) {
        const yaw=Math.atan2(p.x-goal.x,p.z-goal.z)
        turnTo(actor,yaw,dt)
        const diff=angle(facing(actor,yaw)-actor.yaw)
        const step=Math.min(d,Math.max(0,Math.cos(diff))*dt*cfg.walk)
        if(step>0) {
          const next=system.probe(actor,p,lerp(p.x,goal.x,step/d),lerp(p.z,goal.z,step/d))
          if(!next) return false
          p.x=next.x;p.y=next.y;p.z=next.z
        }
        walk(actor,step,dt)
        if(step<d) break
      }
      if(goal!==a) { s.via++;break }
      s.phase='ALIGNING'
      break
    }
    case 'ALIGNING':
      if(s.stopping) {s.phase='LEAVING';break}
      if(!system.clearPeople(actor,a) || !system.clearPeople(actor,q,a.y)) return false
      if(!turnTo(actor,q.yaw,dt)) {walk(actor,0,dt);break}
      shuffle(actor,s,dt,1)
      if(s.alignment>=1) {
        system.arrive(actor)
        s.phase=s.stand?'LEANING_IN':'SITTING_DOWN'
      }
      break
    case 'LEAVING':
      if(s.alignment>0) {shuffle(actor,s,dt,-1);break}
      if(!actor.position) return false
      if(gap(p,s.exit)<.001) return false
      {
        const t=Math.min(1,dt*.95/gap(p,s.exit))
        const next=system.probe(actor,p,lerp(p.x,s.exit.x,t),lerp(p.z,s.exit.z,t))
        if(!next) return false
        walk(actor,gap(p,next),dt)
        p.x=next.x;p.y=next.y;p.z=next.z
        return t<1
      }
    default: {
      walk(actor,0,dt)
      if(s.stopping) {
        if(s.lie>0) {
          s.phase='SITTING_UP'
          s.lie=Math.max(0,s.lie-dt/cfg.sitUp)
        } else {
          s.phase='STANDING_UP'
          if(!system.exitClear(actor,s)) {
            s.blocked+=dt
            if(s.blocked<cfg.exitWait) break
            if(!system.findExit(actor,s)) break
          }
          s.blocked=0
          s.progress=Math.max(0,s.progress-dt/(s.stand?cfg.lean:cfg.rise))
          if(!s.progress) s.phase='LEAVING'
        }
      } else if(s.progress<1) {
        s.progress=Math.min(1,s.progress+dt/(s.stand?cfg.lean:cfg.sit))
        if(s.progress===1) s.phase=s.stand?'LEANING':'SEATED'
      } else if(s.rest && s.lie<1) {
        s.held+=dt
        if(s.held>cfg.hold) {
          s.lie=Math.min(1,s.lie+dt/cfg.recline)
          s.phase=s.lie===1?'LYING':'LYING_DOWN'
        }
      } else {
        s.time+=dt
        if(s.time>=s.duration) s.stopping=true
      }
      pose(actor,s)
    }
  }
  return true
}
