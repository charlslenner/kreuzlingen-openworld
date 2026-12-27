import { MathUtils } from 'three'
import { DYNAMICS } from './config.js'

const {clamp,damp,lerp,smoothstep}=MathUtils

// Vorne links, vorne rechts, hinten links, hinten rechts. Schlupf und
// Wiederaufbau der Haftung bleiben am einzelnen Rad und am einzelnen Auto.
export function createWheel() {
  return {grounded:true,surface:null,locked:false,load:0,slide:0,spinSlip:0,sideForce:0}
}

// Lokale Achsen +X rechts und -Z vorwärts. Jede Kontaktgeschwindigkeit
// enthält die Drehung um den Schwerpunkt. Die Radkraft wirkt am selben Hebel.
export function tyreStep(car,road,h) {
  const {spec,speed,steer,spin,lateral,wheels,lockup}=car
  const {mass,wheelbase,frontWeight,halfTrack,centreHeight,driveFront,brakeFront}=spec
  const u=Math.hypot(speed,lateral),dynamic=smoothstep(u,4.1,8)
  const front=clamp(frontWeight-car.accel*centreHeight/(wheelbase*21),.32,.69)
  const transfer=clamp(speed*spin*centreHeight/(halfTrack*34),-.39,.39)
  const capacity=spec.lateralGrip*mass*(1-.25*transfer**2)
  const stiffness=DYNAMICS.tyreStiffness*mass/Math.max(7,u)
  const pull=(car.damage?.steeringPull??0)*spec.lock/(1+(u/spec.cornerSpeed)**2)
  const sin=Math.sin(steer-pull),cos=Math.cos(steer-pull)
  const rear=wheelbase*frontWeight
  const inertia=mass*(spec.halfLength**2+spec.halfWidth**2)/3
  const brake=Math.sign(speed)*car.brakeAccel
  // Mit der Last nach vorne bremsen. Hinten muss auch bei einer Bodenwelle
  // genügend Seitenführung bleiben, damit das Auto beim Bremsen stabil bleibt.
  const bias=Math.max(brakeFront,front+.035)
  let side=0,forward=0,torque=0,slip=0,contacts=0,tractionDelta=0
  for(let i=0;i<4;i++) {
    const wheel=wheels[i],nose=i<2
    const sign=i%2?1:-1,x=halfTrack*sign,z=nose?rear-wheelbase:rear
    const grip=(wheel.surface??road).grip
    const drive=nose?driveFront:1-driveFront
    const motor=drive*car.driveAccel*.5
    const stop=(nose?bias:1-bias)*brake*.5
    // driveSpeed enthält bereits die mittlere Längskraft. Hier kommen
    // nur Kontaktunterschiede und die Projektion der Vorderräder dazu.
    const nominal=(motor-stop)*mass
    const ground=wheel.grounded && !car.airborne
    if(ground) contacts++
    const contact=ground?clamp(grip/road.grip,0,1.25):0
    const load=ground?(nose?front:1-front)*.5*(1+sign*transfer):0
    wheel.load=load
    const vx=lateral+spin*z,vf=speed+spin*x
    const cross=nose?vx*cos+vf*sin:vx
    const long=nose?vf*cos-vx*sin:vf
    const limit=capacity*load*grip
    // Der lange Hebel beim Bremsen nimmt der Hinterachse Radlast.
    // Antriebs- und Bremskräfte teilen sich mit der Seitenführung den Reibkreis.
    const utilisation=spec.rearDrive?.gripUse??.91
    const driveUse=utilisation*Math.abs(2*motor)/(spec.acceleration*grip)
    const braking=Math.abs(stop)*mass/(limit||1)
    const used=clamp(Math.max(driveUse,Math.min(.88,.78*braking)),0,.995)
    const reserve=limit*Math.sqrt(1-used*used)
    const gripAfterSlip=lerp(1,DYNAMICS.tyreSlideGrip,wheel.slide)
    const available=reserve*gripAfterSlip*(nose?1:lerp(1,spec.driftGrip,lockup))
    wheel.locked=ground && !nose && car.handbrake && Math.abs(long)>.05
    const demand=-cross*stiffness*load*(nose?1:1.18)
    // An der Haftgrenze beide Kraftanteile begrenzen. So verdrängt
    // Vollgas nicht schlagartig die gesamte Führung der angetriebenen Achse.
    // Dem Motor bleibt ein Anteil der Längskraft. Der Rest steht an der
    // angetriebenen Achse wieder als Seitenführung zur Verfügung.
    let combined=1,force=clamp(demand,-available,available)
    if(motor>0 && limit>0 && lockup<.01 && Math.abs(demand)>reserve) {
      const factor=1/Math.hypot(used,Math.min(1,Math.abs(demand)/limit))
      const balance=nose?.58:.34
      combined=lerp(1,factor,balance)
      force=lerp(force,clamp(demand,-limit,limit)*factor*gripAfterSlip,balance)
    }
    wheel.sideForce=force
    const excess=ground && Math.abs(demand)>available+.01
    const spinning=ground && motor>0? smoothstep(driveUse,.68,1)*smoothstep(Math.abs(cross),.18,1.8):0
    const skid=ground?Math.max(wheel.locked?1:0,spinning,excess?smoothstep(Math.abs(cross),.55,3):0):0
    wheel.slide=damp(wheel.slide,skid,skid>wheel.slide?26:DYNAMICS.tyreRecovery,h)
    wheel.spinSlip=damp(wheel.spinSlip,spinning*.56,14,h)
    slip=Math.max(slip,wheel.slide)
    // Entlastet eine Kuppe nur ein Rad, baut die Bremse auf der Gegenseite
    // weniger Druck auf. Unterschiedliche Beläge bleiben dennoch spürbar.
    const paired=wheels[i^1].grounded
    const push=(paired?nominal:(motor-stop*.28)*mass)*contact*combined
    tractionDelta+=push-nominal
    const fy=nose?force*cos-push*sin:force
    const fx=nose?force*sin+push*cos:push
    side+=fy
    forward+=fx-nominal
    // Das Differential gleicht einen Teil des einseitigen Antriebs aus.
    // Beim Bremsen bleibt das Drehmoment durch Belagwechsel voll wirksam.
    torque+=z*fy+x*(fx-.9*motor*mass*contact*combined)
  }
  car.wallTime=Math.max(0,car.wallTime-h)
  const supported=contacts>0
  const slide=smoothstep(Math.abs(lateral),.11*u,.36*u+.1)
  const friction=car.wallTime?1.75:slide*lerp(8,.85,lockup)
  const angular=(spin+h*torque/inertia)*Math.exp(-h*friction)
  // Bei Schrittgeschwindigkeit den geometrischen Wendekreis erhalten.
  const kinematic=speed*Math.tan(steer-pull)/wheelbase
  const collision=car.collisionTime || car.wallTime
  const decay=collision?DYNAMICS.spinFriction:32
  let omega=supported?lerp(damp(spin,kinematic,decay,h),angular,dynamic):spin
  if(supported && car.assistTime && !collision) {
    const counter=car.steerDemand*spin*Math.sign(speed)>0
    const correcting=!car.steerDemand || counter
    const cap=spec.lateralGrip*road.grip/Math.max(5,u)
    const response=correcting?(counter?DYNAMICS.counterAssist:DYNAMICS.centreAssist)*(1-.82*lockup):
      DYNAMICS.turnAssist*(1-lockup)
    omega=damp(omega,correcting?0:clamp(kinematic,-cap,cap),response*road.grip*dynamic,h)
  }
  if(brake && !car.handbrake && !collision && supported) {
    const straight=1-smoothstep(Math.abs(car.steerAxis),.02,.45)
    omega=damp(omega,0,straight*dynamic*Math.min(1,car.brakeAccel/10)*DYNAMICS.brakeAssist,h)
  }
  const maxTurn=lerp(1.42,1.02,Math.min(1,u/26))
  const limit=lerp(maxTurn,DYNAMICS.handbrakeYaw,lockup)
  car.spin=clamp(omega,-limit,limit)
  if(!speed && !lateral && !collision) car.spin=0
  const turn=car.spin*h
  const c=Math.cos(turn),s=Math.sin(turn)
  const v=speed+h*forward/mass,w=lateral+h*side/mass
  car.lateral=lerp(lateral*Math.exp(-DYNAMICS.sideGrip*h),w*c+v*s,dynamic)
  // Auch beim Dreher bleibt die Bewegung im Weltkoordinatensystem erhalten.
  // Nur der Rückwärtsantrieb hat ein Tempolimit.
  const slow=speed+h*tractionDelta/mass
  const rolling=car.driveAccel>0?Math.max(0,slow):car.driveAccel<0?Math.min(0,slow):slow
  car.speed=lerp(rolling,v*c-w*s,dynamic)
  car.slip=clamp(Math.atan2(-rear*spin-lateral,Math.max(3,u)),-.24,.24)
  car.tyreSlip=smoothstep(u,1.5,6)*Math.max(lockup,slip)
  return turn
}
