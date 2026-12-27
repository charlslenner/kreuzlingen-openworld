import { MathUtils } from 'three'
import { DYNAMICS, ROLLOVER as roll } from './config.js'
import { alignVehicle, floorHeight } from './roadSurface.js'
import { terrain, worldY } from './terrain.js'
import { BODY, HEIGHT } from './player.js'
import { damageContact } from './vehicleDamage.js'

const {clamp}=MathUtils,quarter=Math.PI/2

// Nur ein seitlicher Impuls mit ausreichendem Hebel kann einen Wagen
// kippen. Ein Absatz hält das Rad fest, ein höherer Stoss schiebt den
// Aufbau über die gegenüberliegende Radaufstandsfläche.
export function tripCar(car,sideImpulse,along=0,rise=Infinity) {
  if(!car.wheels || car.rollover || rise<roll.minStep) return false
  const {spec}=car
  const low=rise<=spec.tyreRadius+.16
  const stability=clamp(spec.halfTrack/(1.4*spec.centreHeight),.67,1.3)
  const threshold=(low?roll.trip:roll.sideImpact)*stability
  const ratio=Math.abs(sideImpulse)/threshold
  if(!(ratio>=1)) return false
  const sign=Math.sign(sideImpulse)*(low?1:-1)
  const omega=sign*Math.min(roll.maxRate,4.1+3.5*(ratio-1))
  const w=spec.halfWidth,h=spec.height*.5
  car.rollover={
    omega, pitchSpeed:clamp(-along/spec.halfLength,-1,1)*Math.abs(omega)*.25,
    inertia:(w*w+h*h)/3, cy:car.contact+h, vy:Math.min(4.6,Math.abs(omega)*spec.halfTrack*.8),
    halfWidth:w,halfLength:spec.halfLength,height:spec.height,offsetX:0,offsetZ:0,
    bottom:0,rest:0,age:0,settled:false,face:0,hitTime:-1
  }
  car.bodyRoll=car.bodyPitch=car.steer=car.steerAxis=car.rpm=car.load=car.gear=0
  car.throttle=car.braking=car.handbrake=false
  car.travel?.fill(0)
  for(const wheel of car.wheels) wheel.grounded=wheel.locked=false
  car.spring=null
  car.settling=true
  return true
}

// Beim seitlichen Rutschen kann ein erhöhter Rand auch dann ein Rad
// erfassen, wenn sich die Kante in Fahrtrichtung noch überfahren liesse.
export function wheelTrip(car) {
  if(car.rollover || Math.abs(car.lateral)<roll.trip*.65) return
  const s=car.spring
  if(!s) return
  const step=Math.max((s.b-s.a)*Math.sign(car.lateral),(s.r-s.l)*Math.sign(car.lateral))
  if(step>=roll.minStep && car.bump>1) tripCar(car,-car.lateral,0,step)
  else if(car.landing>roll.landing && Math.abs(car.bank)>.055)
    tripCar(car,-car.lateral,0,roll.minStep)
}

// Mittelpunkt des gedrehten Kastens und Modellursprung am Unterboden
// sind verschiedene Punkte. Die Projektion über alle acht Ecken gilt
// auch für die Seitentür, das Dach, die KI und das Kollisionsraster.
function place(car,r) {
  const {bank,pitch,yaw,spec}=car
  const h=spec.height*.5,c=Math.cos(bank),s=Math.sin(bank)
  const a=Math.cos(pitch),b=Math.sin(pitch)
  const vertical=Math.abs(s)*spec.halfWidth+Math.abs(c)*h
  r.halfWidth=Math.abs(c)*spec.halfWidth+Math.abs(s)*h
  r.halfLength=a*spec.halfLength+Math.abs(b)*vertical
  r.height=2*(a*vertical+Math.abs(b)*spec.halfLength)
  const x=h*s,z=-h*c*b
  r.offsetX=x*Math.cos(yaw)+z*Math.sin(yaw)
  r.offsetZ=z*Math.cos(yaw)-x*Math.sin(yaw)
  const dent=(car.damage?.zones.roof??0)*.017*MathUtils.smoothstep(-c,.72,1)
  car.contact=r.cy-h*c*a-dent
}

export function resetRoll(car,world) {
  if(!car.rollover) return
  car.rollover=null
  car.stop()
  alignVehicle(car,car.spec,world)
}

function landing(car,r,speed) {
  if(speed<1.2 || r.age-r.hitTime<.16) return
  r.hitTime=r.age
  const {yaw,spec}=car,roof=Math.cos(car.bank)<-.65
  const side=roof?0:-Math.sign(Math.sin(car.bank))*spec.halfWidth
  car.landing=Math.max(car.landing,speed)
  car.impact=Math.max(car.impact,speed)
  if(roof || Math.abs(Math.sin(car.bank))>.65)
    damageContact(car,side*Math.cos(yaw),-side*Math.sin(yaw),speed,spec.mass*speed,0,'landing',{roof})
}

// Ein gesonderter Kontaktlöser läuft nur während des Überschlags.
// Der unterste Punkt hat durch die Drehung eine eigene Anfluggeschwindigkeit.
function step(car,r,dt,world,chunks) {
  const {position:p,spec}=car
  const oldYaw=car.yaw,oldPitch=car.pitch,oldBank=car.bank,oldY=r.cy
  const speed=Math.hypot(car.speed,car.lateral)
  const drag=car.airborne?.08:roll.slideDrag
  const scale=speed?Math.max(0,1-drag*dt/speed):0
  const c=Math.cos(oldYaw),s=Math.sin(oldYaw)
  const vx=(car.lateral*c-car.speed*s)*scale,vz=(-car.lateral*s-car.speed*c)*scale
  let x=p.x+vx*dt,z=p.z+vz*dt,y=floorHeight(x,z,p.y)
  r.age+=dt
  car.spin*=Math.exp(-dt*(car.airborne?.2:3.4))
  car.yaw+=car.spin*dt
  const sn=Math.sin(car.yaw),cs=Math.cos(car.yaw)
  car.lateral=vx*cs-vz*sn
  car.speed=-vx*sn-vz*cs
  r.vy-=DYNAMICS.gravity*dt
  r.cy+=r.vy*dt
  const ground=terrain(x,z)+y
  const heightAt=(u,v)=>{
    const px=x+cs*u+sn*v,pz=z-sn*u+cs*v
    const level=terrain(px,pz)+floorHeight(px,pz,y)
    return Math.abs(level-ground)<.65?level:ground
  }
  const nose=heightAt(0,-spec.halfLength),back=heightAt(0,spec.halfLength)
  const slope=Math.atan2(back-nose,spec.halfLength*2)
  const tilt=Math.atan2(heightAt(r.halfWidth,0)-heightAt(-r.halfWidth,0),r.halfWidth*2)
  const base=Math.max(ground,(nose+back)*.5)
  r.pitchSpeed+=dt*((slope-car.pitch)*(car.airborne?4:105)-r.pitchSpeed*(car.airborne?1:17))
  car.pitch=clamp(car.pitch+dt*r.pitchSpeed,-roll.maxPitch,roll.maxPitch)
  r.omega*=Math.exp(-dt*(car.airborne?.09:.52))
  car.bank+=r.omega*dt
  const angle=car.bank-tilt,b=Math.sin(angle),a=Math.cos(angle)
  const h=spec.height*.5,w=spec.halfWidth
  const support=w*Math.abs(b)+h*Math.abs(a)+Math.abs(Math.sin(car.pitch-slope))*spec.halfLength
  const lever=w*Math.sign(b)*a-h*Math.sign(a)*b
  const below=base+support-r.cy
  car.airborne=below<-.002
  if(below>=0) {
    const closing=lever*r.omega-r.vy
    if(closing>0) {
      const j=closing*(1+(closing>1?roll.bounce:0))/(1+lever*lever/r.inertia)
      r.vy+=j
      r.omega-=lever*j/r.inertia
      if(closing>2) {
        r.omega*=roll.angularLoss
        landing(car,r,closing)
      }
    }
    r.cy=base+support
  }
  const face=Math.round(angle/quarter)
  const atRest=!car.airborne && Math.abs(angle-face*quarter)<.022 &&
    Math.abs(r.omega)<.65 && Math.abs(r.vy)<.65
  if(atRest) {
    car.bank=tilt+face*quarter
    r.cy=base+(face%2?w:h)
    r.vy=r.omega=0
    car.pitch=slope
    r.pitchSpeed=0
  }
  place(car,r)
  r.bottom=Math.max(0,r.cy-ground-r.height*.5)
  const radius=Math.hypot(r.halfWidth,r.halfLength)+.08
  const fits=()=>Math.abs(y-p.y)<.32 && (!chunks || chunks.ready(x,z,radius))
  const hit=car.contactInfo
  hit.depth=0
  hit.vx=vx
  hit.vz=vz
  const clear=()=>fits() && world.clearBox(x,z,car.yaw,r.halfWidth,r.halfLength,
    r.height,car.owner,y+r.bottom,world.dynamicVehicles,car)
  let allowed=clear()
  if(!allowed && hit.depth>0 && hit.depth<.22) {
    x+=hit.nx*(hit.depth+.001)
    z+=hit.nz*(hit.depth+.001)
    y=floorHeight(x,z,p.y)
    allowed=clear()
    if(allowed) {
      const normal=Math.min(0,vx*hit.nx+vz*hit.nz)
      car.speed+=normal*(sn*hit.nx+cs*hit.nz)
      car.lateral-=normal*(cs*hit.nx-sn*hit.nz)
      car.impact=Math.max(car.impact,-normal)
      if(normal< -1.35) damageContact(car,hit.x-x,hit.z-z,-normal,-normal*spec.mass,0,hit.material,hit)
    }
  }
  if(allowed) p.set(x,y,z)
  else {
    // Keine Drehung durch eine Wand oder unter einer Brückendecke.
    car.yaw=oldYaw
    car.bank=oldBank
    car.pitch=oldPitch
    r.cy=oldY
    r.omega*=-.36
    r.pitchSpeed*=-.3
    r.vy=Math.min(0,r.vy)*.4
    car.speed=car.lateral=car.spin=0
    place(car,r)
    r.bottom=Math.max(0,r.cy-worldY(p)-r.height*.5)
  }
  r.rest=(atRest || !allowed && Math.abs(r.omega)<.25) &&
    speed<.08 && Math.abs(car.spin)<.035?r.rest+dt:0
  if(r.rest>=roll.settleTime) {
    if(Math.abs(Math.cos(car.bank)-1)<.005 && face%4===0) {
      resetRoll(car,world)
      return
    }
    r.settled=true
    r.face=face
    r.omega=r.pitchSpeed=r.vy=0
    car.airborne=car.settling=false
    car.speed=car.spin=car.lateral=car.rebound=0
    car.velocity.set(0,0,0)
  }
}

export function rollTick(car,dt,world,chunks) {
  const r=car.rollover
  if(r.settled) return
  const distance=Math.hypot(car.speed,car.lateral)+3*Math.abs(car.spin)+2*Math.abs(r.omega)
  const n=Math.max(1,Math.ceil(distance*dt/DYNAMICS.step))
  for(let i=0;i<n && car.rollover && !r.settled;i++) step(car,r,dt/n,world,chunks)
}

// Auf dem Dach oder auf der Seite kann die normale Türbahn nicht
// verwendet werden. Auch den freien Durchgang bis zum Standplatz prüfen.
export function wreckExit(car,world,chunks,occupied) {
  const r=car.rollover
  if(r && !r.settled) return null
  const {halfWidth:w,halfLength:d}=r??car.spec
  const {position:p,yaw}=car
  for(const [u,v] of [[-1,0],[1,0],[-1,.58],[1,.58],[-1,-.58],[1,-.58],[0,1],[0,-1]]) {
    const [x,z]=car.point(u*(w+roll.exitGap),v*(u?d:d+roll.exitGap))
    const y=floorHeight(x,z,p.y),side=u||-1
    const point={x,y,z,side,yaw:yaw+Math.atan2(u,u?0:v),wreck:true}
    if(Math.abs(worldY(point)-worldY(p))>.42 || chunks && !chunks.ready(x,z,.9) || occupied?.(point)) continue
    const [a,b]=car.point(u*(w+roll.exitGap*.5),v*(u?d:d+roll.exitGap*.5))
    if(world.clearBox(a,b,yaw,BODY+Math.abs(u)*roll.exitGap*.5,BODY+(u?0:roll.exitGap*.5),HEIGHT,car,y))
      return point
  }
  return null
}
