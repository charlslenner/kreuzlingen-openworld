import { MathUtils } from 'three'
import { floorHeight, alignVehicle } from './roadSurface.js'
import { DYNAMICS, GEARS } from './config.js'
import { damageContact } from './vehicleDamage.js'

const {clamp,damp,smoothstep}=MathUtils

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
  const load=v.throttle || (!bike && gear<0 && v.reverse)?1:0
  v.load=damp(v.load,v.shiftTime?.08:load,load?26:13,dt)
  // Kupplungsschlupf am Start, die übrige Drehzahl folgt der Achse.
  const ratio=gear<0 ? bike?0:speed/limits[0]*.67 : speed/limits[gear-1]
  const free=idle+(redline-idle)*v.load*(.24+.12*v.tyreSlip)
  const coupled=ratio*redline*(.956+.053*v.load)+redline*.068*v.tyreSlip*v.load
  v.rpm=damp(v.rpm,Math.min(redline,Math.max(free,coupled)),v.shiftTime?32:load?17:9,dt)
}

export function driveSpeed(v,dt,road,gas,brake,handbrake=false) {
  const {spec,speed}=v,bike=!!spec.riderHeight
  const top=spec.playerTopSpeed??spec.topSpeed
  const brakes=spec.playerBraking??spec.braking
  const rolling=(bike?.66:.82)*road.drag
  const drag=rolling+(bike?.0018:.00146)*speed*speed
  v.reverse=brake && !gas && speed<=0 && !handbrake
  transmission(v,dt)
  let target=0
  let rate=drag+(bike?.58:.66)+.15*v.rpm/6000
  if(handbrake || brake && (speed>0 || gas) || gas && speed<0) {
    rate=(handbrake && !brake?spec.handbrake:brakes)*road.grip
    v.reverseDelay=brake || handbrake?spec.pushDelay??.18:0
  } else if(brake) {
    if(v.reverseDelay>0) v.reverseDelay-=dt
    else {
      target=-spec.reverseSpeed
      rate=(spec.pushAcceleration??spec.reverseAcceleration)*road.grip
    }
  } else {
    v.reverseDelay=0
    if(gas) {
      target=top
      const torque=1.135-.162*(speed/top)**2-.017*(v.gear-1)
      const drive=(spec.playerAcceleration??spec.acceleration)*torque*(v.powerFactor??1)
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

export function steerWheel(current,input,speed,spec,extra,dt) {
  const lock=spec.lock/(1+(speed/spec.cornerSpeed)**2)
  const target=-MathUtils.clamp(input,-1,1)*lock*extra
  const response=current*target<0 ? spec.returnRate*1.1 :
    input===0 ? spec.returnRate : spec.steering*(1-.32*smoothstep(Math.abs(speed),6,23))
  return MathUtils.damp(current,target,response,dt)
}

export function resetMotion(v) {
  v.contactInfo={depth:0}
  v.lastContactX=v.lastContactZ=v.stepX=v.stepZ=undefined
  v.spin=v.lateral=v.rebound=v.collisionTime=0
  v.scrape=v.bump=v.impact=v.rollKick=0
  v.load=v.tyreSlip=v.shiftTime=v.accel=v.landing=v.lockup=v.wallTime=0
  v.gear=1
  v.rpm=GEARS[v.spec.riderHeight?'bike':v.spec.kind??'car'].idle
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
