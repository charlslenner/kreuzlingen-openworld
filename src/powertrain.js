import { MathUtils } from 'three'
import { DYNAMICS, GEARS } from './config.js'

const {clamp,damp,smoothstep}=MathUtils

// Gemeinsame Schaltschwellen für Physik und Geräusch der Automatik.
// Beim Zurückschalten bleibt Reserve, damit der Gang am Schaltpunkt hält.
export function gearIndex(limits,speed,index) {
  while(index<limits.length-1 && speed>.924*limits[index]) index++
  while(index>0 && speed<.71*limits[index-1]) index--
  return index
}

export function transmission(v,dt) {
  const {spec}=v,bike=!!spec.riderHeight
  const {idle,redline,limits,nominal}=GEARS[bike?'bike':spec.kind??'car']
  // Fahrzeuge mit dem gleichen Motorprofil haben unterschiedliche Achsantriebe.
  const speed=Math.abs(v.speed)*nominal/(spec.playerTopSpeed??spec.topSpeed)
  const last=v.gear
  const gear=v.speed<-.01?-1:1+gearIndex(limits,speed,Math.max(0,last-1))
  if(gear!==last && gear>0 && last>0 && speed>1.5) v.shiftTime=bike?.053:.081
  else v.shiftTime=Math.max(0,v.shiftTime-dt)
  v.gear=gear
  const load=v.throttle && v.speed>=0 ? (v.ai?1:v.throttlePressure) : !bike && gear<0 && v.reverse ? .58 : 0
  v.load=damp(v.load,v.shiftTime?.08:load,load?21:12,dt)
  // Beim Schieben bleibt die Maschine im Leerlauf.
  const ratio=gear<0 ? bike?0:-v.speed/spec.reverseSpeed*.67 : speed/limits[gear-1]
  const free=idle+(redline-idle)*v.load*(.24+.12*v.tyreSlip)
  const coupled=ratio*redline*(.956+.053*v.load)+redline*.068*v.tyreSlip*v.load
  v.rpm=damp(v.rpm,Math.min(redline,Math.max(free,coupled)),v.shiftTime?19:load?16:9,dt)
}

function driveTorque({spec,rpm,gear},redline,idle) {
  if(!spec.rearDrive) return 1.14-.027*(gear-1)-.2*((.65-rpm/redline)/.65)**2
  // Das breite Drehmomentmaximum des 5.0 liegt bei 3’200 U/min.
  const {peakRpm,idleDrop,redlineDrop,pull}=spec.rearDrive
  const drop=rpm<peakRpm ? idleDrop*((rpm-peakRpm)/(peakRpm-idle))**2
    : redlineDrop*((rpm-peakRpm)/(redline-peakRpm))**2
  return (1-drop)*pull[gear-1]
}

function handbrakeGrip(wheels,road) {
  if(!wheels) return road.grip
  // Jedes Hinterrad trägt nur bei Bodenkontakt seine Hälfte bei.
  const left=wheels[2],right=wheels[3]
  return .5*((left.grounded?(left.surface??road).grip:0)+
    (right.grounded?(right.surface??road).grip:0))
}

export function driveSpeed(v,dt,road,gas,brake,handbrake=false) {
  const {spec,speed}=v,bike=!!spec.riderHeight
  if(v.disabled) v.throttle=gas=false
  // Auch rückwärts rollend bleibt die Betriebsbremse ohne Motor verfügbar.
  const stopping=brake && (speed>0 || gas || v.disabled) || gas && speed<0
  const reversing=!v.disabled && brake && !gas && speed<=0 && !handbrake
  const throttleRise=spec.throttleRise??DYNAMICS.throttleRise
  const brakeRise=spec.brakeRise??DYNAMICS.brakeRise
  v.reverse=!!(reversing && v.reverseDelay<=0 && speed>=-spec.reverseSpeed)
  v.brakeTime=stopping?Math.min(brakeRise,v.brakeTime+dt):0
  v.reverseTime=v.reverse?Math.min(DYNAMICS.reverseRise,v.reverseTime+dt):0
  v.throttleTime=gas && !stopping && !handbrake?Math.min(throttleRise,v.throttleTime+dt):0
  const launch=smoothstep(v.throttleTime,0,throttleRise)
  v.throttlePressure=MathUtils.lerp(.27+.73*launch,1,smoothstep(speed,1,7))
  if(v.wheels && !bike) {
    // Die Seitenführung hat in der Kurve Vorrang. Die bereits gemessene
    // Querbewegung hält die Regelung beim Zurücklenken noch kurz aktiv.
    const request=Math.abs(Math.tan(v.steer))*speed**2/spec.wheelbase
    const lateral=Math.max(request,Math.abs(speed*v.spin))
    const fraction=lateral/(road.grip*spec.lateralGrip)
    const single=Math.abs(1-2*spec.driveFront)
    const need=handbrake?0:smoothstep(speed,3,8)*smoothstep(fraction,.12,.82)*
      (.16+.84*single)*DYNAMICS.tractionCut
    v.tractionControl=damp(v.tractionControl,need,need>v.tractionControl?DYNAMICS.tractionRise:DYNAMICS.tractionReturn,dt)
    v.throttlePressure*=1-v.tractionControl
  }
  if(v.disabled) {
    v.rpm=v.load=v.gear=0
  } else if(!spec.electric) transmission(v,dt)

  // Längskräfte in m/s² für die Verteilung auf die Reifen. Der Luftwiderstand
  // wirkt auf die Karosserie und beansprucht keine Bodenhaftung.
  const rolling=(bike?.66:.82)*road.drag
  const air=spec.electric?.0018:spec.aero*2*spec.halfWidth*(spec.riderHeight??spec.height)/spec.mass
  const resistance=rolling+air*speed*speed+(v.damage?.rollingDrag??0)
  v.driveAccel=v.brakeAccel=0
  let change=0
  if(!v.airborne) {
    if(handbrake || stopping) {
      const pressure=.39+.69*smoothstep(v.brakeTime,0,brakeRise)
      const service=stopping?(spec.playerBraking??spec.braking)*pressure*road.grip:0
      v.brakeAccel=Math.min(Math.abs(speed)/dt,service)
      const rear=handbrake?spec.handbrake*handbrakeGrip(v.wheels,road):0
      const braking=Math.max(service,rear)
      change=-Math.sign(speed)*Math.min(Math.abs(speed),braking*dt)
      v.reverseDelay=brake || handbrake?spec.pushDelay??DYNAMICS.reverseDelay:0
    } else if(reversing) {
      // Nach einem Dreher kann der Wagen schneller rückwärts gleiten als
      // der Rückwärtsgang zieht. Nur der Fahrwiderstand baut das Tempo ab.
      if(speed< -spec.reverseSpeed) change=Math.min(-spec.reverseSpeed-speed,resistance*dt)
      else if(v.reverseDelay>0) v.reverseDelay=Math.max(0,v.reverseDelay-dt)
      else {
        const push=bike?1:.33+.56*smoothstep(v.reverseTime,0,DYNAMICS.reverseRise)
        const power=(spec.pushAcceleration??spec.reverseAcceleration)*road.grip*push
        change=Math.max(-spec.reverseSpeed-speed,-power*dt)
        v.driveAccel=change/dt
      }
    } else {
      v.reverseDelay=0
      if(!gas) {
        const coast=resistance+(bike?.58:.66)+.15*v.rpm/6000
        change=-Math.sign(speed)*Math.min(Math.abs(speed),coast*dt)
      } else if(spec.electric) {
        // Der E-Scooter behält seinen eigenen Drehzahlregler.
        const torque=1.163-.162*(speed/spec.topSpeed)**2
        const rate=Math.max(.82,Math.min(spec.acceleration*torque*v.throttlePressure,10*road.grip)-resistance)
        change=clamp(spec.topSpeed-speed,-rate*dt,rate*dt)
        v.driveAccel=change/dt+resistance
      } else {
        const {idle,redline,limits,nominal}=GEARS[bike?'bike':spec.kind??'car']
        const finalDrive=limits[limits.length-1]*(spec.playerTopSpeed??spec.topSpeed)/nominal
        // Der Schub läuft im längsten Gang aus. Die Endgeschwindigkeit
        // ergibt sich aus Antrieb und Widerstand, auch oberhalb des Nennwerts.
        const reserve=Math.max(0,1-(speed/finalDrive)**6)
        const demand=(spec.playerAcceleration??spec.acceleration)*driveTorque(v,redline,idle)*
          reserve*(v.powerFactor??1)*v.throttlePressure
        v.driveAccel=Math.min(demand,(bike?11.5:11.8)*road.grip)*(v.shiftTime?.1:1)
        // Anfahrhilfe im tiefen Gras, nur im Schritttempo.
        if(!v.shiftTime && speed<3)
          v.driveAccel=Math.max(v.driveAccel,(resistance+.82)*(1-smoothstep(speed,1,3)))
        change=Math.max(-speed,(v.driveAccel-resistance)*dt)
      }
    }
  }
  v.speed+=change
  // Richtungswechsel bereits am Ende desselben Teilschritts anzeigen.
  if(!spec.electric && !v.disabled && (speed<-.01)!==(v.speed<-.01)) v.gear=v.speed<-.01?-1:1
  v.accel=damp(v.accel,change/dt,22,dt)
}
