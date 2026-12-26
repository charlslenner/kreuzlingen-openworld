import { MathUtils, Vector3 } from 'three'
import { CAR,DYNAMICS } from './config.js'
import { alignVehicle } from './roadSurface.js'
import { advance, steerWheel, beginMotion, finishMotion, resetMotion, driveSpeed } from './driving.js'
import { roadGrip } from './surfaceType.js'

const {clamp,damp,smoothstep,lerp}=MathUtils

// Zweiachsmodell in lokalen Koordinaten. Vorwärts ist -Z, rechts +X.
// Die seitliche Bewegung am Kontaktpunkt enthält jeweils den Hebel der
// Achse zur Schwerpunktlage. Die Vorderreifen folgen dem Lenkeinschlag.
function tyreStep(car,grip,h) {
  const {speed,spec,lockup,steer}=car
  const {mass,wheelbase,frontWeight,centreHeight,halfTrack}=spec
  const u=Math.abs(speed)
  const dynamic=smoothstep(u,4.1,8)
  const rear=wheelbase*frontWeight,front=wheelbase-rear
  const inertia=mass*(spec.halfLength**2+spec.halfWidth**2)/3
  const load=clamp(frontWeight-car.accel*centreHeight/(wheelbase*21),.33,.67)
  const capacity=spec.lateralGrip*mass*grip
  const transfer=clamp(Math.abs(speed*car.spin)*centreHeight/(halfTrack*36),0,.38)
  const corner=capacity*(1-.33*transfer**2)
  const frontLimit=corner*load
  let rearLimit=corner*(1-load)*(1-(1-spec.driftGrip)*lockup)
  // Beim V8 teilen sich Antrieb und Seitenführung die Haftung hinten.
  // Unter Last sinkt die seitliche Reserve nach dem Reibkreis.
  if(spec.rearDrive && speed>0 && car.accel>0) {
    const use=spec.rearDrive.gripUse*Math.min(1,car.accel/(spec.acceleration*grip))
    rearLimit*=Math.sqrt(1-use*use)
  }
  const steering=Math.tan(steer)
  const slipF=front*car.spin-car.lateral-speed*steering
  const slipR=-rear*car.spin-car.lateral
  const stiffness=DYNAMICS.tyreStiffness*mass/Math.max(7,u)
  const forceF=clamp(slipF*stiffness*load,-frontLimit,frontLimit)
  const forceR=clamp(slipR*stiffness*(1-load)*1.18,-rearLimit,rearLimit)
  const torque=rear*forceR-front*forceF
  const assist=car.airborne?0:1
  car.wallTime=Math.max(0,car.wallTime-h)
  const slide=smoothstep(Math.abs(car.lateral),.09*u,.27*u+.1)
  const angular=(car.spin+h*torque/inertia*assist)*
    Math.exp(-h*(car.wallTime?1.75:slide*(9+lockup*4))*assist)
  // Beim Rangieren stufenlos auf den geometrischen Wendekreis wechseln.
  // Nach einem Stoss darf die zusätzliche Drehung langsam auslaufen.
  const kinematic=speed*steering/wheelbase
  const decay=car.collisionTime || car.wallTime ? DYNAMICS.spinFriction : 32
  let omega=lerp(damp(car.spin,kinematic,decay*assist,h),angular,dynamic)
  // Die Gierdämpfung wirkt unabhängig von der Rückstellung der Räder.
  // Restschlupf wird weiter von den Reifen abgebaut. Bei einem Stoss
  // bleibt der Drehimpuls am Kontaktpunkt massgebend.
  if(assist && car.assistTime && !car.collisionTime && !car.wallTime) {
    const counter=car.steerDemand*car.spin*Math.sign(speed)>0
    const correcting=!car.steerDemand || counter
    const goal=clamp(kinematic,-spec.lateralGrip/Math.max(5,u),spec.lateralGrip/Math.max(5,u))
    const entry=1-smoothstep(car.steerTime,0,DYNAMICS.steeringStart)
    const response=correcting ? (counter?DYNAMICS.counterAssist:DYNAMICS.centreAssist)*(1-.46*lockup)
      : DYNAMICS.turnAssist*(1+entry)*(1-lockup)
    omega=damp(omega,correcting?0:goal,response*grip*dynamic,h)
    if(!speed && !car.lateral) omega=0
  }
  const limit=lerp(1.42,1.02,Math.min(1,u/26))+.19*lockup
  car.spin=clamp(omega,-limit,limit)
  const turn=car.spin*h
  // Rotation des Bezugssystems ist energieneutral. Die Längskomponente
  // der schrägen Vorderreifenkraft bremst bei starkem Einlenken.
  const forward=speed+h*steering*forceF/mass*assist
  const lateral=car.lateral+h*(forceF+forceR)/mass*assist
  const cos=Math.cos(turn),sin=Math.sin(turn)
  const vx=lateral*cos+forward*sin, vz=forward*cos-lateral*sin
  car.lateral=lerp(car.lateral*Math.exp(-DYNAMICS.sideGrip*assist*h),vx,dynamic)
  car.speed=clamp(lerp(speed,vz,dynamic),-spec.reverseSpeed,spec.topSpeed)
  car.slip=clamp(Math.atan2(slipR,Math.max(3,u)),-.24,.24)
  car.tyreSlip=smoothstep(u,1.5,6)*Math.max(lockup,smoothstep(Math.max(Math.abs(slipR),Math.abs(slipF)),1.6,6))
  return turn
}

export class Car {
  position=new Vector3()
  velocity=new Vector3()
  owner=this

  constructor(spec=CAR) {
    this.spec=spec
    this.reset()
  }

  reset() {
    const {x,z,yaw}=this.spec.parking??CAR.parking
    this.position.set(x,0,z)
    this.yaw=yaw
    this.roll=0
    alignVehicle(this,this.spec)
    this.stop()
  }

  stop(preserve=false) {
    const {rpm,load,steer}=this
    resetMotion(this)
    if(preserve) { this.rpm=rpm; this.load=load }
    else this.wheelRoll=null
    this.velocity.set(0,0,0)
    this.speed=this.reverseDelay=this.pitchRate=this.rollRate=0
    this.steer=preserve?steer:0
    this.slip=this.yawRate=this.bodyPitch=this.bodyRoll=this.impact=0
    this.braking=this.throttle=false
  }

  rollWheels(travel,turn,sideTravel=0) {
    const {spec,steer}=this
    const angles=this.wheelRoll??=new Float32Array(4).fill(this.roll)
    // Weg am Radmittelpunkt auf die Rollrichtung projizieren.
    const forward=Math.cos(steer),cross=Math.sin(steer)*(turn*spec.wheelbase*.5-sideTravel)
    for(let i=0;i<4;i++) {
      const distance=travel+turn*spec.halfTrack*(i%2?1:-1)
      const rolling=i<2?distance*forward+cross:distance*(1-this.lockup)
      angles[i]=(angles[i]-rolling/spec.tyreRadius)%(2*Math.PI)
    }
    this.roll=(this.roll-travel/spec.tyreRadius)%(2*Math.PI)
  }

  suspend(dt,acceleration,speed) {
    const {centreHeight,bodyDamping:drag,suspensionRate:rate}=this.spec
    const pitch=clamp(acceleration*DYNAMICS.pitchGain+this.impactForward*.007,-.056,.038)
    const bank=clamp(-this.yawRate*speed*centreHeight*DYNAMICS.rollGain+
      this.impactSide*.009+this.rollKick,-.082,.082)
    // Eigene Winkelgeschwindigkeiten lassen die Karosserie nachschwingen.
    // Räder und Kollisionen bleiben auf der Ebene der Radaufstandspunkte.
    const n=Math.ceil(dt*DYNAMICS.frequency),h=dt/n
    const force=h*rate*rate,damping=1/(1+2*rate*drag*h)
    for(let i=0;i<n;i++) {
      this.pitchRate=(this.pitchRate+force*(pitch-this.bodyPitch))*damping
      this.rollRate=(this.rollRate+force*(bank-this.bodyRoll))*damping
      this.bodyPitch+=h*this.pitchRate
      this.bodyRoll+=h*this.rollRate
    }
    this.settling ||= Math.abs(this.bodyPitch)+Math.abs(this.bodyRoll)>.0002 ||
      Math.abs(this.pitchRate)+Math.abs(this.rollRate)>.003
  }

  point(u,v) {
    const c=Math.cos(this.yaw), s=Math.sin(this.yaw)
    return [this.position.x+u*c+v*s,this.position.z-u*s+v*c]
  }

  footprint() {
    const {halfWidth:w,halfLength:d}=this.spec
    return [this.point(-w,-d),this.point(w,-d),this.point(w,d),this.point(-w,d)]
  }

  // Der Umriss bleibt im 10-m-Raster. Die Sicherheitszone von 9 m
  // erlaubt eine neue Zuordnung erst nach einer grösseren Verschiebung.
  syncFootprint(world) {
    const {position:p,spec}=this
    const ring=this.ring??=this.footprint()
    const c=Math.cos(this.yaw),s=Math.sin(this.yaw)
    for(let i=0;i<4;i++) {
      const u=(i===0 || i===3?-1:1)*spec.halfWidth,v=(i<2?-1:1)*spec.halfLength
      ring[i][0]=p.x+c*u+s*v
      ring[i][1]=p.z-s*u+c*v
    }
    if(!this.removeFootprint || this.indexedAt.distanceToSquared(p)>1 || Math.abs(this.indexedAt.y-p.y)>.12) {
      this.release?.()
      this.indexedAt??=new Vector3()
      this.indexedAt.copy(p)
      this.release=world.add(ring,p.y+spec.height,p.y,this)
      this.removeFootprint=this.detach
    }
    return this.removeFootprint
  }

  detach=()=>{
    this.release?.()
    this.release=this.removeFootprint=null
  }

  update(dt,{gas,brake,steer=0,handbrake=false},world,chunks) {
    if(dt<=0) return
    const spec=this.spec
    const steps=beginMotion(this,dt),h=dt/steps
    const oldSpeed=this.speed,oldYaw=this.yaw
    this.throttle=!!(gas && !brake && !handbrake)
    this.handbrake=handbrake
    for(let i=0;i<steps;i++) {
      const road=roadGrip(this,chunks)
      driveSpeed(this,h,road,gas,brake,handbrake)
      const drift=handbrake?smoothstep(this.speed,3,10):0
      this.lockup=damp(this.lockup,drift,handbrake?19:DYNAMICS.handbrakeRelease,h)
      this.steer=steerWheel(this,steer,h)
      const turn=tyreStep(this,road.grip,h)
      if(!this.speed && !this.lateral && !this.spin && !this.rebound) continue
      const travel=this.speed*h
      if(!advance(this,world,chunks,spec,-travel,turn,null,h)) break
      this.rollWheels(travel,turn,this.lateral*h)
    }
    this.braking=!!(handbrake || brake && this.speed>=0 || gas && this.speed<0)
    finishMotion(this,dt,oldYaw,world)
    this.suspend(dt,(this.speed-oldSpeed)/dt,this.speed)
  }
}
