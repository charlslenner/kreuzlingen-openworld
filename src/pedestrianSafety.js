import { MathUtils } from 'three'
import { angle } from './scooterRoute.js'
import { floorHeight } from './roadSurface.js'
import { sees } from './attention.js'

const {clamp,damp}=MathUtils

// Eintritt in die um die Person verbreiterte Fahrzeugfläche. Die Orientierung
// des Autos bestimmt die Kanten, seine Bewegung kann quer dazu verlaufen.
function arrival(v,p,horizon) {
  const {car,spec,c,s,vx,vz}=v,q=car.position
  const x=p.x-q.x,z=p.z-q.z
  if(x*x+z*z>v.range2 || Math.abs(p.y-q.y)>1.5 || q.y+(car.rollover?.bottom??0)-p.y>1.8) return Infinity
  const dx=vx-p.vx,dz=vz-p.vz
  if(x*dx+z*dz<=0) return Infinity
  const u=x*c-z*s,w=x*s+z*c
  const a=dx*c-dz*s || 1e-9,b=dx*s+dz*c || 1e-9
  const du=(spec.halfWidth+.31)/Math.abs(a),dw=(spec.halfLength+.31)/Math.abs(b)
  const start=Math.max(0,u/a-du,w/b-dw)
  return start<=horizon && start<=Math.min(u/a+du,w/b+dw)?start:Infinity
}

function danger(person,vehicles,world) {
  const p=person.pose
  let time=1.48,risk
  for(const v of vehicles) {
    if(v.speed<1.25) continue
    const t=arrival(v,p,time)
    if(t>time) continue
    const car=v.car,q=car.position,x=q.x-p.x,z=q.z-p.z,d=Math.hypot(x,z)
    const behind=x*Math.sin(p.yaw)+z*Math.cos(p.yaw)<-.43*d
    if(behind && !car.horn && (t>.63 || v.speed<4)) continue
    if(!sees(world,p,q,d,car.owner??car)) continue
    time=t
    risk=v
  }
  if(!risk) return
  const {car,vx,vz,speed,spec,c,s}=risk
  // Kürzeste Seite aus der Fahrspur, auch bei Rückwärtsfahrt und Drift.
  const u=vz/speed,w=-vx/speed
  const lateral=(p.x-car.position.x)*u+(p.z-car.position.z)*w
  const side=lateral<0?-1:1
  const span=Math.abs(u*c-w*s)*spec.halfWidth+Math.abs(u*s+w*c)*spec.halfLength
  return {car,time,speed,x:u*side,z:w*side,span,offset:Math.abs(lateral)}
}

function passable(pool,session,p,x,z) {
  const y=floorHeight(x,z,p.y)
  return Math.abs(y-p.y)<.28 && pool.clear(p,x,z,session,true) &&
    pool.world.clearBox(x,z,0,.245,.245,1.8,null,y)
}

function startStep(pool,person,session,risk) {
  const p=person.pose
  // Führt nur der eigene nächste Schritt in die Spur, am Rand abwarten.
  // Insbesondere nicht vor einem Bus auf die Gegenseite ausweichen,
  // bloss weil auf dem Trottoir schon eine zweite Person steht.
  if(risk.offset>=risk.span+.37) return {left:0,age:0,hold:risk.time+.2}
  for(const side of [1,-1]) {
    if(side<0 && risk.offset>.42) break
    const dx=side*risk.x,dz=side*risk.z
    const length=clamp(risk.span+.53-side*risk.offset,.48,3.18)
    const speed=risk.speed>8?4.18:2.66
    const steps=Math.ceil(length/.21)
    let clear=true
    for(let i=1;i<=steps;i++) {
      const d=length*i/steps,x=p.x+d*dx,z=p.z+d*dz
      if(!passable(pool,session,p,x,z)) {clear=false; break}
    }
    if(!clear) continue
    const path={x:p.x,y:p.y,z:p.z,vx:dx*speed,vz:dz*speed}
    if(pool.vehicles.some(v=>v.car!==risk.car && v.speed>0 && arrival(v,path,length/speed)<Infinity)) continue
    return {dx,dz,left:length,speed,age:0,hold:risk.time+.16,jump:speed>4 && length>1.1}
  }
}

// Zuerst den Kopf drehen. Erst bei unmittelbar bevorstehendem Kontakt
// kurz aus der Spur treten. Das Ziel bleibt während des Schritts fest.
// Eine begonnene Querung wird in derselben Richtung beschleunigt.
export function evade(pool,person,session,dt) {
  const p=person.pose
  p.evadeLift=0
  if(!person.evasion && (person.scanIn=(person.scanIn??0)-dt)<=0) {
    person.scanIn=.068
    const risk=danger(person,pool.vehicles,pool.world)
    if(risk) {
      person.glance={car:risk.car,left:1.3,check:.15}
      if(risk.time<.84 && (person.evadeUntil??0)<pool.time) {
        if(person.crossing) person.hurryUntil=pool.time+.8
        else person.evasion=startStep(pool,person,session,risk)
        if(person.evasion || person.crossing) {
          person.evadeUntil=pool.time+1.05
          person.stand=null
          person.wait=0
        }
      }
    }
  }
  const step=person.evasion
  if(!step) return false
  step.age+=dt
  // Am Rand bleiben, bis der vorausberechnete Kontakt vorbeigezogen ist.
  if(step.left<.001) {
    p.gait=Math.max(0,p.gait-dt*8)
    if(step.age>=step.hold) person.evasion=null
    return true
  }
  const distance=Math.min(step.left,dt*step.speed)
  const x=p.x+step.dx*distance,z=p.z+step.dz*distance
  if(!passable(pool,session,p,x,z)) {
    person.evasion=null
    return false
  }
  p.x=x
  p.z=z
  p.y=floorHeight(x,z,p.y)
  p.yaw+=clamp(angle(Math.atan2(step.dx,step.dz)-p.yaw),-11*dt,11*dt)
  p.gait=Math.min(1,p.gait+dt*13)
  p.alarm=Math.max(.86,p.alarm)
  step.left-=distance
  // Kurzer ballistischer Hopser zur Seite. Die Kontaktprüfung gegen das
  // Fahrzeug bleibt über die ganze Bewegung einschliesslich Flug aktiv.
  if(step.jump) p.evadeLift=4.905*step.age*Math.max(0,.26-step.age)
  if(step.left<.001 && step.age>=step.hold) person.evasion=null
  return true
}

export function glanceBack(person,world,dt) {
  const gaze=person.glance,p=person.pose
  if(!gaze) return
  const car=gaze.car,q=car.position,x=q.x-p.x,z=q.z-p.z
  if((gaze.left-=dt)<=0 || x*x+z*z>30**2 ||
     (gaze.check-=dt)<=0 && !sees(world,p,q,Math.hypot(x,z),car.owner??car)) {
    person.glance=null
    return
  }
  if(gaze.check<=0) gaze.check=.15
  if(!person.looking) {
    const yaw=clamp(angle(Math.atan2(x,z)-p.yaw),-1.14,1.14)
    p.look=damp(p.look,yaw*Math.min(1,gaze.left*3),14,dt)
  }
}
