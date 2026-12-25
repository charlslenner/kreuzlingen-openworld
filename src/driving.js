import { MathUtils } from 'three'
import { floorHeight, alignVehicle } from './roadSurface.js'
import { DYNAMICS } from './config.js'

export function steerWheel(current,input,speed,spec,extra,dt) {
  const lock=spec.lock/(1+(speed/spec.cornerSpeed)**2)
  const target=-MathUtils.clamp(input,-1,1)*lock*extra
  const response=input===0 || current*target<0 ? spec.returnRate : spec.steering
  return MathUtils.damp(current,target,response,dt)
}

export function resetMotion(v) {
  v.contactInfo={depth:0}
  v.lastContactX=v.lastContactZ=v.stepX=v.stepZ=undefined
  v.spin=v.lateral=v.rebound=v.collisionTime=0
  v.scrape=v.bump=v.impact=v.rollKick=0
}

export function beginMotion(v,dt) {
  v.stepX=v.position.x
  v.stepZ=v.position.z
  v.sampledTime=v.wheelDistance=v.wheelTime=0
  v.collisionTime=Math.max(0,v.collisionTime-dt)
  v.rollKick*=Math.exp(-9*dt)
  v.scrape=v.bump=v.impact=0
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
  const forward=(spec.riderHeight?1:-1)*speed
  const heading=yaw+(v.slip??0)
  v.velocity.set(Math.sin(heading)*forward+Math.cos(yaw)*lateral,
    -Math.sin(v.pitch)*forward,Math.cos(heading)*forward-Math.sin(yaw)*lateral)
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
    vehicle.rollKick=MathUtils.clamp(vehicle.rollKick+kick*.018,-.044,.044)
  }
  if(incidence>DYNAMICS.headOn || Math.abs(along)<.035) {
    if(closing>3) {
      const restitution=hit.restitution*incidence*MathUtils.smoothstep(closing,3,18)
      vehicle.rebound=-Math.sign(vehicle.speed)*Math.min(1.4,closing*restitution)
    }
    vehicle.speed=vehicle.spin=vehicle.lateral=vehicle.reverseDelay=0
    hit.vx=hit.vz=0
    return
  }
  const orientation=spec.riderHeight?1:-1
  hit.vx=along*nz
  hit.vz=-along*nx
  vehicle.speed=MathUtils.clamp(orientation*(Math.sin(yaw)*hit.vx+Math.cos(yaw)*hit.vz),
    -spec.reverseSpeed,spec.playerTopSpeed??spec.topSpeed)
  vehicle.lateral=Math.cos(yaw)*hit.vx-Math.sin(yaw)*hit.vz
  const limit=Math.min(.85,speed*.35)
  vehicle.spin=MathUtils.clamp(vehicle.spin+kick*.52,-limit,limit)
}

// Die vollständige Fahrzeugfläche in kurzen Sehnen bewegen. Kleine
// Überlappungen nacheinander lösen, auch an der zweiten Wand einer Ecke.
export function advance(vehicle,world,chunks,spec,travel,turn,slip,blocked,dt) {
  const {position:p,yaw,contactInfo:hit}=vehicle
  const w=spec.halfWidth+DYNAMICS.margin,l=spec.halfLength+DYNAMICS.margin
  const radius=Math.hypot(w,l)+.1
  const height=spec.riderHeight??spec.height
  const heading=yaw+.5*turn+slip
  const forward=travel/dt+vehicle.rebound*(spec.riderHeight?1:-1)
  hit.vx=forward*Math.sin(heading)+vehicle.lateral*Math.cos(yaw)
  hit.vz=forward*Math.cos(heading)-vehicle.lateral*Math.sin(yaw)
  let x=p.x+dt*hit.vx,z=p.z+dt*hit.vz
  const angle=yaw+turn+dt*vehicle.spin
  vehicle.lateral*=Math.exp(-dt*(spec.riderHeight?DYNAMICS.bikeSideGrip:DYNAMICS.sideGrip))
  vehicle.spin*=Math.exp(-dt*DYNAMICS.spinFriction)
  vehicle.rebound*=Math.exp(-dt*DYNAMICS.recoilDecay)
  if(Math.abs(vehicle.rebound)<.015) vehicle.rebound=0
  if(Math.abs(vehicle.lateral)<.006) vehicle.lateral=0
  if(Math.abs(vehicle.spin)<.002) vehicle.spin=0
  const ignore=vehicle.owner
  for(let iteration=0;iteration<=4;iteration++) {
    const y=floorHeight(x,z,p.y)
    if(Math.abs(y-p.y)>.32 || (chunks && !chunks.ready(x,z,radius)) || blocked?.(x,z,angle)) return false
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
    if(!hit.depth || hit.depth>.24) break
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
