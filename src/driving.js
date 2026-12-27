import { MathUtils } from 'three'
import { floorHeight, alignVehicle } from './roadSurface.js'
import { DYNAMICS, GEARS } from './config.js'
import { damageContact } from './vehicleDamage.js'
import { tripCar } from './rollover.js'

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

export { transmission, driveSpeed } from './powertrain.js'

// Wie bei der Fahrzeugsteuerung in reVC folgt zuerst eine normierte
// Lenkachse der Eingabe. Die Kennlinie wirkt erst auf den Radwinkel.
// Exponentielle Annäherung hält die Reaktion bei 30–120 Hz konstant.
export function steerWheel(v,input,dt) {
  const {speed,spec,steer:current}=v
  const demand=clamp(input,-1,1),u=Math.hypot(speed,v.lateral)
  if(!demand || demand*v.steerDemand<0) v.steerTime=0
  if(demand) v.steerTime=Math.min(spec.progression,v.steerTime+dt)
  v.assistTime=demand || v.lockup>.05 ? DYNAMICS.assistDuration : Math.max(0,v.assistTime-dt)
  v.steerDemand=demand
  const base=spec.lock/(1+(u/spec.cornerSpeed)**2)
  if(spec.electric) {
    const pace=smoothstep(u,DYNAMICS.steeringLow,DYNAMICS.steeringHigh)
    const strength=1-pace*(1-smoothstep(v.steerTime,DYNAMICS.steeringStart,spec.progression))*(1-spec.initialLock)
    const target=-demand*base*strength
    return damp(current,target,current*target<0?spec.returnRate*1.4:demand?spec.steering:spec.returnRate,dt)
  }

  const pace=smoothstep(u,DYNAMICS.steeringLow,DYNAMICS.steeringHigh)
  // Touch kommt bereits mit Totzone und progressiver Kennlinie aus input.js.
  // Die inverse Potenz erhält den vollen analogen Bereich im Dauerzustand.
  const exponent=1+pace*(DYNAMICS.steerExponent-1)
  // Der kurze erste Ausschlag dämpft vor allem die digitalen Tasten.
  // Kleine analoge Korrekturen und bewusstes Gegenlenken bleiben direkt.
  const counter=demand*v.steerAxis>0 || demand*v.spin*Math.sign(speed)>0
  const tap=spec.riderHeight||v.handbrake||counter?0:
    pace*smoothstep(Math.abs(demand),.35,1)*(1-smoothstep(v.steerTime,DYNAMICS.tapDuration,spec.progression))
  const target=-Math.sign(demand)*(Math.abs(demand)*(1-tap*(1-DYNAMICS.tapLock)))**(1/exponent)
  const response=demand?DYNAMICS.steeringResponse*(.75+.25*spec.steering/21):
    DYNAMICS.steeringReturn*(.75+.25*spec.returnRate/22)
  const rate=MathUtils.lerp(demand?spec.steering:spec.returnRate,response,pace)
  v.steerAxis=damp(v.steerAxis,target,rate*(counter&&!spec.riderHeight?DYNAMICS.counterRate:1),dt)
  if(Math.abs(v.steerAxis)<1e-5) v.steerAxis=0
  const value=Math.sign(v.steerAxis)*Math.abs(v.steerAxis)**exponent
  if(spec.riderHeight) {
    // Die Schräglage muss beim Richtungswechsel erst abgebaut werden.
    // Auf losem Grund begrenzt die tatsächlich verfügbare Haftung den Einschlag.
    const correcting=smoothstep(value*v.lean,0,.3)
    const limit=Math.atan(spec.wheelbase*spec.lateralGrip*v.roadGrip/Math.max(1,u*u))
    const lock=Math.min(base*(1+.28*correcting),limit*(1.45+.45*correcting))
    return value*MathUtils.lerp(base,lock,pace)
  }
  const gain=1+pace*(DYNAMICS.speedLockGain-1)
  return value*base*gain
}

export function resetMotion(v) {
  v.contactInfo={depth:0}
  v.steerAxis=v.bikeTurn=v.driveAccel=v.brakeAccel=v.tractionControl=0
  v.roadGrip=1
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
}

// Erst einen festen Zeittakt wählen, dann dessen Weg unterteilen. So treffen
// Schaltpunkte und Richtungswechsel bei 30, 60 und 120 Hz dieselben Teilschritte.
export function motionSteps(v,dt) {
  // Begrenze den Weg der schnellsten Ecke, auch quer und über dem Nenntempo.
  const speed=Math.hypot(v.speed,v.lateral)+Math.abs(v.rebound)+3*Math.abs(v.spin)
  return Math.max(1,Math.ceil(dt*(speed+(v.spec.playerAcceleration??v.spec.acceleration)*dt)/DYNAMICS.step))
}

// Das Ende des Physiktakts bestimmt den Federweg für die nächsten
// Radkräfte. Der Kontakt hängt damit nicht vom Zeitpunkt des Renderns ab.
export function sampleWheels(v,world) {
  if(v.wheelTime<=1e-9) return
  alignVehicle(v,v.spec,world,v.wheelTime)
  v.sampledTime+=v.wheelTime
  v.wheelTime=v.wheelDistance=0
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
    damageContact(vehicle,dx,dz,closing,impulse,along,hit.material,hit)
    if(vehicle.wheels) {
      const side=nx*Math.cos(yaw)-nz*Math.sin(yaw)
      if(Math.abs(side)>.64) tripCar(vehicle,side*impulse/mass,dx*Math.sin(yaw)+dz*Math.cos(yaw),hit.rise)
    }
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
  vehicle.speed=Math.max(-spec.reverseSpeed,orientation*(Math.sin(yaw)*hit.vx+Math.cos(yaw)*hit.vz))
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
      if(vehicle.wheelDistance>=DYNAMICS.wheelStep) sampleWheels(vehicle,world)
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
