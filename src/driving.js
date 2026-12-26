import { MathUtils } from 'three'
import { floorHeight, alignVehicle } from './roadSurface.js'
import { DYNAMICS, GEARS } from './config.js'
import { damageContact } from './vehicleDamage.js'

const {clamp,damp,smoothstep}=MathUtils

export const steeringAngle=car=>car.steer*DYNAMICS.steeringRatio

// Lokaler Geschwindigkeitsstoss für Federung, Insassen und Kamera.
// Das Motorrad schaut in +Z, die Autos schauen in -Z.
export function recordImpulse(v,x,z) {
  const sign=v.spec.riderHeight?1:-1,c=Math.cos(v.yaw),s=Math.sin(v.yaw)
  const side=-sign*(c*x-s*z),forward=sign*(s*x+c*z)
  if(Math.abs(side)>Math.abs(v.impactSide)) v.impactSide=side
  if(Math.abs(forward)>Math.abs(v.impactForward)) v.impactForward=forward
}

export function transmission(v,dt) {
  const {spec}=v
  const bike=!!spec.riderHeight
  const {idle,redline,limits}=GEARS[bike?'bike':spec.kind??'car']
  const speed=Math.abs(v.speed)
  const last=v.gear
  let gear=Math.max(1,last)
  if(v.speed<-.01) gear=-1
  else {
    // Unterschiedliche Ein- und Ausschaltschwellen verhindern Pendeln.
    while(gear<limits.length && speed>.924*limits[gear-1]) gear++
    while(gear>1 && speed<.71*limits[gear-2]) gear--
  }
  if(gear!==last && gear>0 && last>0 && speed>1.5) v.shiftTime=bike?.053:.081
  else v.shiftTime=Math.max(0,v.shiftTime-dt)
  v.gear=gear
  const load=v.throttle ? (v.ai?1:v.throttlePressure) : !bike && gear<0 && v.reverse ? .58 : 0
  v.load=damp(v.load,v.shiftTime?.08:load,load?21:12,dt)
  // Kupplungsschlupf am Start, die übrige Drehzahl folgt der Achse.
  const ratio=gear<0 ? bike?0:speed/limits[0]*.67 : speed/limits[gear-1]
  const free=idle+(redline-idle)*v.load*(.24+.12*v.tyreSlip)
  const coupled=ratio*redline*(.956+.053*v.load)+redline*.068*v.tyreSlip*v.load
  v.rpm=damp(v.rpm,Math.min(redline,Math.max(free,coupled)),v.shiftTime?19:load?16:9,dt)
}

function driveTorque({spec,rpm,gear,speed},top) {
  if(!spec.rearDrive) return 1.146-.162*(speed/top)**2-.017*(gear-1)
  // Breites Drehmomentmaximum des 5.0. Die Kraft am Rad sinkt mit
  // jedem Gang, nach dem Hochschalten liegt wieder mehr Drehmoment an.
  const {peakRpm,idleDrop,redlineDrop,pull}=spec.rearDrive
  const {idle,redline}=GEARS.car
  const drop=rpm<peakRpm ? idleDrop*((rpm-peakRpm)/(peakRpm-idle))**2
    : redlineDrop*((rpm-peakRpm)/(redline-peakRpm))**2
  return (1-drop)*pull[gear-1]
}

export function driveSpeed(v,dt,road,gas,brake,handbrake=false) {
  const {spec,speed}=v,bike=!!spec.riderHeight
  const top=spec.playerTopSpeed??spec.topSpeed
  const brakes=spec.playerBraking??spec.braking
  const rolling=(bike?.66:.82)*road.drag
  const drag=rolling+(bike?.0018:.00146)*speed*speed
  const stopping=brake && (speed>0 || gas) || gas && speed<0
  const reversing=brake && !gas && speed<=0 && !handbrake
  v.reverse=!!(reversing && v.reverseDelay<=0)
  v.brakeTime=stopping?Math.min(DYNAMICS.brakeRise,v.brakeTime+dt):0
  v.reverseTime=v.reverse?Math.min(DYNAMICS.reverseRise,v.reverseTime+dt):0
  v.throttleTime=gas && !stopping && !handbrake?Math.min(DYNAMICS.throttleRise,v.throttleTime+dt):0
  const launch=smoothstep(v.throttleTime,0,DYNAMICS.throttleRise)
  v.throttlePressure=MathUtils.lerp(.27+.73*launch,1,smoothstep(speed,1,7))
  if(!spec.electric) transmission(v,dt)
  let target=0
  let rate=drag+(bike?.58:.66)+.15*v.rpm/6000
  if(handbrake || stopping) {
    const pressure=.39+.69*smoothstep(v.brakeTime,0,DYNAMICS.brakeRise)
    rate=(handbrake?spec.handbrake:brakes*pressure)*road.grip
    if(handbrake && brake) rate=Math.max(rate,brakes*pressure*road.grip)
    v.reverseDelay=brake || handbrake?spec.pushDelay??DYNAMICS.reverseDelay:0
  } else if(brake) {
    if(v.reverseDelay>0) v.reverseDelay-=dt
    else {
      target=-spec.reverseSpeed
      const push=bike?1:.33+.56*smoothstep(v.reverseTime,0,DYNAMICS.reverseRise)
      rate=(spec.pushAcceleration??spec.reverseAcceleration)*road.grip*push
    }
  } else {
    v.reverseDelay=0
    if(gas) {
      target=top
      const torque=driveTorque(v,top)
      const drive=(spec.playerAcceleration??spec.acceleration)*torque*(v.powerFactor??1)*v.throttlePressure
      rate=Math.min(drive,(bike?10:11.8)*road.grip)*(v.shiftTime?.1:1)-drag
      // Stark beschädigte Fahrzeuge bleiben auch im Gras rangierbar.
      if(!v.shiftTime) rate=Math.max(rate,.82)
    }
  }
  if(v.airborne) rate=0
  const change=rate<0?rate*dt:clamp(target-speed,-rate*dt,rate*dt)
  v.speed+=change
  v.accel=damp(v.accel,change/dt,22,dt)
}

export function steerWheel(v,input,dt) {
  const {speed,spec,steer:current,lockup}=v
  const demand=clamp(input,-1,1)
  const reverse=demand*v.steerDemand<0
  if(!demand || reverse) v.steerTime=0
  if(demand) v.steerTime=Math.min(spec.progression,v.steerTime+dt)
  v.assistTime=demand || lockup>.05 ? DYNAMICS.assistDuration : Math.max(0,v.assistTime-dt)
  v.steerDemand=demand
  // Der erste kleine Ausschlag ist schnell. Erst gehaltene Eingaben
  // gelangen an den Anschlag. Beim Parkieren gilt der volle Lenkwinkel.
  const pace=smoothstep(Math.abs(speed),DYNAMICS.steeringLow,DYNAMICS.steeringHigh)
  const ramp=smoothstep(v.steerTime,DYNAMICS.steeringStart,spec.progression)
  const strength=1-pace*(1-ramp)*(1-spec.initialLock)*(1-.83*lockup)
  const lock=spec.lock/(1+(speed/spec.cornerSpeed)**2)
  const target=-demand*lock*strength*(1+.32*lockup)
  const response=current*target<0 ? spec.returnRate*1.4 :
    demand===0 ? spec.returnRate : spec.steering
  return damp(current,target,response,dt)
}

export function resetMotion(v) {
  v.contactInfo={depth:0}
  v.lastContactX=v.lastContactZ=v.stepX=v.stepZ=undefined
  v.spin=v.lateral=v.rebound=v.collisionTime=0
  v.steerTime=v.steerDemand=v.assistTime=v.brakeTime=v.reverseTime=v.throttleTime=v.throttlePressure=0
  v.scrape=v.bump=v.impact=v.rollKick=v.impactSide=v.impactForward=0
  v.load=v.tyreSlip=v.shiftTime=v.accel=v.landing=v.lockup=v.wallTime=0
  v.gear=v.spec.electric?0:1
  v.rpm=v.spec.electric?0:GEARS[v.spec.riderHeight?'bike':v.spec.kind??'car'].idle
  v.handbrake=v.reverse=false
  v.surface='asphalt'
  v.coverX=undefined
}

export function beginMotion(v,dt) {
  v.stepX=v.position.x
  v.stepZ=v.position.z
  v.sampledTime=v.wheelDistance=v.wheelTime=0
  v.collisionTime=Math.max(0,v.collisionTime-dt)
  v.rollKick*=Math.exp(-9*dt)
  const decay=Math.exp(-12*dt)
  v.impactSide*=decay
  v.impactForward*=decay
  v.scrape=v.bump=v.impact=v.landing=0
  // Begrenze sowohl Zeit als auch Weg der schnellsten Ecke.
  const speed=Math.hypot(v.speed,v.lateral)+Math.abs(v.rebound)+3*Math.abs(v.spin)
  const limit=v.spec.playerTopSpeed??v.spec.topSpeed
  return Math.max(1,Math.ceil(dt*Math.max(DYNAMICS.frequency,
    Math.min(speed+(v.spec.playerAcceleration??v.spec.acceleration)*dt,limit+8)/DYNAMICS.step)))
}

export function finishMotion(v,dt,oldYaw,world) {
  const {yaw,spec,speed,lateral}=v
  v.yawRate=(yaw-oldYaw)/dt
  const elapsed=dt-v.sampledTime
  if(elapsed>1e-7) alignVehicle(v,spec,world,elapsed)
  const forward=(spec.riderHeight?1:-1)*(speed+v.rebound)
  v.velocity.set(Math.sin(yaw)*forward+Math.cos(yaw)*lateral,
    -Math.sin(v.pitch)*forward,Math.cos(yaw)*forward-Math.sin(yaw)*lateral)
}

// Am Angriffspunkt addiert sich die Geschwindigkeit aus der Drehung.
// Der kurze Rückstoss läuft getrennt vom Antrieb aus. So kann selbst
// während eines Frontalaufpralls sofort rückwärts rangiert werden.
function wallImpulse(vehicle,hit) {
  const {spec,yaw,position:p}=vehicle
  const {nx,nz,x,z}=hit
  const dx=x-p.x,dz=z-p.z,lever=dz*nx-dx*nz
  const normal=hit.vx*nx+hit.vz*nz
  const closing=Math.max(0,-normal-lever*vehicle.spin)
  if(closing<=0 || normal>=0) return
  const tangent=hit.vx*nz-hit.vz*nx
  const speed=Math.hypot(hit.vx,hit.vz)
  const incidence=-normal/speed
  const mass=spec.mass,inertia=mass*(spec.halfWidth**2+spec.halfLength**2)/3
  const impulse=closing/(1/mass+lever**2/inertia)
  const kick=impulse*lever/inertia
  // Nur der Kontakt in die Wand erzeugt Reibung. Bei Folgekontakten
  // ist die Geschwindigkeitsänderung proportional zum Zeitschritt.
  const friction=Math.min(.17,incidence*DYNAMICS.wallFriction)
  const along=tangent*(1-friction)
  vehicle.scrape=Math.max(vehicle.scrape,Math.abs(along))
  if(closing>.75) {
    vehicle.impact=Math.max(vehicle.impact,closing)
    vehicle.wallTime=.28
    recordImpulse(vehicle,nx*impulse/mass,nz*impulse/mass)
    vehicle.rollKick=MathUtils.clamp(vehicle.rollKick+kick*.018,-.044,.044)
    damageContact(vehicle,dx,dz,closing,impulse,along,hit.material)
  }
  if(incidence>DYNAMICS.headOn || Math.abs(along)<.035) {
    if(closing>3) {
      const restitution=hit.restitution*incidence*MathUtils.smoothstep(closing,3,18)
      vehicle.rebound=-Math.sign(vehicle.speed)*Math.min(spec.riderHeight?.88:1.65,closing*restitution)
    } else vehicle.rebound=0
    vehicle.speed=vehicle.lateral=vehicle.reverseDelay=0
    vehicle.spin=clamp(vehicle.spin*.3+kick*.19,-.73,.73)
    hit.vx=hit.vz=0
    return
  }
  const orientation=spec.riderHeight?1:-1
  hit.vx=along*nz
  hit.vz=-along*nx
  vehicle.speed=MathUtils.clamp(orientation*(Math.sin(yaw)*hit.vx+Math.cos(yaw)*hit.vz),
    -spec.reverseSpeed,spec.playerTopSpeed??spec.topSpeed)
  vehicle.lateral=Math.cos(yaw)*hit.vx-Math.sin(yaw)*hit.vz
  const limit=Math.min(.91,speed*.42)
  vehicle.spin=MathUtils.clamp(vehicle.spin+kick*.52,-limit,limit)
}

// Sicherheitsstopp an der Welt- oder Ladegrenze. Ein echter Kontakt hat
// einen eigenen Impuls und behält seine Bewegung entlang der Wand.
function stopAtBoundary(v) {
  v.speed=v.spin=v.lateral=v.rebound=v.reverseDelay=0
  return false
}

// Die vollständige Fahrzeugfläche in kurzen Sehnen bewegen. Kleine
// Überlappungen nacheinander lösen, auch an der zweiten Wand einer Ecke.
export function advance(vehicle,world,chunks,spec,travel,turn,blocked,dt) {
  const {position:p,yaw,contactInfo:hit}=vehicle
  const w=spec.halfWidth+DYNAMICS.margin,l=spec.halfLength+DYNAMICS.margin
  const radius=Math.hypot(w,l)+.1
  const height=spec.riderHeight??spec.height
  const heading=yaw+.5*turn
  const forward=travel/dt+vehicle.rebound*(spec.riderHeight?1:-1)
  hit.vx=forward*Math.sin(heading)+vehicle.lateral*Math.cos(yaw)
  hit.vz=forward*Math.cos(heading)-vehicle.lateral*Math.sin(yaw)
  let x=p.x+dt*hit.vx,z=p.z+dt*hit.vz
  const angle=yaw+turn+(spec.riderHeight?dt*vehicle.spin:0)
  if(spec.riderHeight) {
    vehicle.lateral*=Math.exp(-dt*DYNAMICS.bikeSideGrip)
    vehicle.spin*=Math.exp(-dt*DYNAMICS.spinFriction)
  }
  vehicle.rebound*=Math.exp(-dt*DYNAMICS.recoilDecay)
  if(Math.abs(vehicle.rebound)<.015) vehicle.rebound=0
  if(Math.abs(vehicle.lateral)<.0002) vehicle.lateral=0
  if(Math.abs(vehicle.spin)<.00006) vehicle.spin=0
  const ignore=vehicle.owner
  for(let iteration=0;iteration<=4;iteration++) {
    const y=floorHeight(x,z,p.y)
    if(Math.abs(y-p.y)>.32 || (chunks && !chunks.ready(x,z,radius)) || blocked?.(x,z,angle)) return stopAtBoundary(vehicle)
    hit.depth=0
    const clear=world.clearBox(x,z,angle,w,l,height,ignore,y,world.dynamicVehicles,vehicle)
    // In einer engen Gasse darf die seitliche Sicherheitszugabe auf
    // beiden Seiten anliegen. Der eigentliche Umriss bleibt vollständig frei.
    if(clear || (hit.depth>0 && hit.depth<=DYNAMICS.margin &&
      !world.clearBox(p.x,p.z,yaw,w,l,height,ignore,p.y,world.dynamicVehicles) &&
      world.clearBox(x,z,angle,spec.halfWidth,spec.halfLength,height,ignore,y,world.dynamicVehicles))) {
      p.set(x,y,z)
      vehicle.yaw=angle
      // Auch bei 30 Hz den Scheitel eines schmalen Randsteins abtasten.
      vehicle.wheelDistance+=Math.hypot(hit.vx,hit.vz)*dt
      vehicle.wheelTime+=dt
      if(vehicle.wheelDistance>=DYNAMICS.wheelStep) {
        alignVehicle(vehicle,spec,world,vehicle.wheelTime)
        vehicle.sampledTime+=vehicle.wheelTime
        vehicle.wheelTime=vehicle.wheelDistance=0
      }
      return true
    }
    if(!hit.depth || hit.depth>.24) return stopAtBoundary(vehicle)
    wallImpulse(vehicle,hit)
    x+=hit.nx*(hit.depth+.0002)
    z+=hit.nz*(hit.depth+.0002)
    if(!vehicle.speed && !vehicle.lateral) {
      // Rückstoss erst im nächsten Bild. Keine Gegenbewegung durch
      // eine zweite Wand oder ein Hindernis hinter dem Fahrzeug.
      if(world.clearBox(x,z,angle,w,l,height,ignore,y,world.dynamicVehicles,vehicle)) {
        p.set(x,floorHeight(x,z,p.y),z)
        vehicle.yaw=angle
      }
      return false
    }
  }
  return false
}
