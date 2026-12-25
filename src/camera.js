import { MathUtils, Vector3 } from 'three'
import { terrain, worldY } from './terrain.js'
import { soffit } from './underpass.js'
import { CAMERA, MOVEMENT, CAR, SCOOTER } from './config.js'

const angle = a=>Math.atan2(Math.sin(a),Math.cos(a))

export class FollowCamera {
  focus = new Vector3()
  direction = new Vector3()
  probe = new Vector3()
  offset = new Vector3()
  fovBoost=0

  constructor(camera,world) {
    this.camera=camera
    this.world=world
  }

  clearInertia() {
    this.reversing=false
    this.kick=this.kickSpeed=this.lookAhead=this.reverseTime=this.brakeDive=0
    this.side=this.sideSpeed=this.sway=this.impactTime=0
  }

  punch(side,strength=1) {
    this.sideSpeed=MathUtils.clamp(this.sideSpeed+side*strength*1.7,-2,2)
    this.kickSpeed=MathUtils.clamp(this.kickSpeed+strength*1.15,-2,2)
  }

  reset(player) {
    this.clearInertia()
    this.passenger=false
    this.yaw=this.targetYaw=player.yaw
    this.pitch=this.targetPitch=CAMERA.pitch
    this.distance=CAMERA.walk
    this.focus.copy(player.position)
    this.focus.y=worldY(player.position)+1.62
    this.delay=0
    this.looking=this.alignCar=false
    this.reference=null
  }

  switchMode(driving,scooter=false,passenger=false) {
    this.clearInertia()
    this.passenger=passenger
    this.reference=null
    this.alignCar=driving
    this.targetPitch=passenger ? .61 : scooter ? .185 : driving ? .218 : CAMERA.pitch
    this.targetYaw=this.yaw
    this.delay=0
  }

  // Freeze the frame of reference for one continuous movement gesture.
  // Only deliberate camera input can rotate it, never automatic tracking.
  movementYaw({right,forward}) {
    if(!right && !forward) this.reference=null
    else this.reference ??= this.yaw
    return this.reference ?? this.yaw
  }

  beginLook() {
    this.looking=true
    this.alignCar=false
    this.targetYaw=this.yaw
    if(this.reversing) this.targetPitch=this.pitch
  }

  endLook() {
    if(this.looking) this.delay=MOVEMENT.lookDelay
    this.looking=false
  }

  drag(x,y,sensitivity=CAMERA.drag) {
    const delta=-x*sensitivity
    this.alignCar=false
    this.yaw=this.targetYaw+=delta
    if(this.reference!==null) this.reference+=delta
    this.pitch=this.targetPitch=MathUtils.clamp(this.targetPitch+y*sensitivity*.9,
      this.passenger ? .4 : CAMERA.minPitch,CAMERA.maxPitch)
    this.delay=MOVEMENT.lookDelay
  }

  // Die Kollisionswelt indexiert kurze Kamerastrahlen. Für die Drohne
  // abschnittsweise prüfen und das eigene Fahrzeug ausnehmen.
  clearFlight(bus,distance) {
    for(let d=0;d<distance;d+=7) {
      const span=Math.min(7,distance-d)
      this.probe.copy(this.focus).addScaledVector(this.direction,d)
      if(this.world.sight(this.probe,this.direction,span,bus)<span) return false
    }
    return true
  }

  followBus(dt,bus) {
    // Hinter dem Bus nachziehen, auch beim Richtungswechsel über ±π.
    if(!this.looking && !this.delay) {
      this.targetYaw=this.yaw+angle(bus.cameraYaw-this.yaw)
      this.targetPitch=.61
    }
    this.yaw=MathUtils.damp(this.yaw,this.targetYaw,this.looking?16:3.6,dt)
    const ahead=1.2
    this.focus.set(bus.position.x+ahead*Math.sin(bus.yaw),worldY(bus.position)+1.9,bus.position.z+ahead*Math.cos(bus.yaw))
    const desired=this.camera.aspect<.8?24:20
    this.distance=MathUtils.damp(Math.max(12,this.distance),desired,3.4,dt)
    this.pitch=MathUtils.damp(Math.max(.4,this.pitch),this.targetPitch,4.5,dt)
    // Bei einer Fassade hinter dem Fahrzeug höher steigen, damit das
    // Fahrzeug im Bild bleibt und die Kamera nicht ins Dach fährt.
    for(;;) {
      const h=Math.cos(this.pitch)
      this.direction.set(Math.sin(this.yaw)*h,Math.sin(this.pitch),Math.cos(this.yaw)*h)
      if(this.pitch>=1.5 || this.clearFlight(bus,this.distance+.5)) break
      this.pitch=Math.min(1.5,this.pitch+.045)
    }
    this.camera.position.copy(this.focus).addScaledVector(this.direction,this.distance)
    this.camera.lookAt(this.focus)
    return false
  }

  update(dt,subject,inside=false,driving=false,transition=null) {
    const damp=(from,to)=>MathUtils.damp(from,to,CAMERA.focusRate,dt)
    this.delay=Math.max(0,this.delay-dt)
    const speed=Math.abs(subject.speed)
    const moving=speed>.1
    const scooter=subject.cameraYaw!==undefined
    const pace=driving ? speed/(scooter ? SCOOTER.playerTopSpeed : subject.spec?.topSpeed??CAR.topSpeed) :
      MathUtils.smoothstep(speed,MOVEMENT.walk,MOVEMENT.run)
    const boost=this.passenger ? 0 : Math.min(1,pace)*(driving ? CAMERA.driveFov : CAMERA.sprintFov)
    this.fovBoost=MathUtils.damp(this.fovBoost,boost,5,dt)
    const fov=(this.camera.aspect<1?CAMERA.portraitFov:CAMERA.fov)+this.fovBoost
    if(Math.abs(this.camera.fov-fov)>.01) {
      this.camera.fov=fov
      this.camera.updateProjectionMatrix()
    }
    if(this.passenger) return this.followBus(dt,subject)
    if(!this.looking && !this.delay && (moving || this.alignCar || transition)) {
      // Beim kurzen Vor- und Zurücksetzen bleibt die Perspektive ruhig.
      const change=driving && !scooter && speed>CAMERA.reverseThreshold &&
        this.reversing!==(subject.speed<0)
      this.reverseTime=change?this.reverseTime+dt:0
      if(this.reverseTime>=CAMERA.reverseDelay) {
        this.reversing=subject.speed<0
        this.reverseTime=0
        if(this.reversing) this.forwardPitch=this.targetPitch
        this.targetPitch=this.reversing ? .46 : this.forwardPitch
      }
      // Ein Teil der tatsächlichen Bewegungsrichtung bleibt beim Driften
      // im Blick. Das verhindert, dass die Kamera dem Heck hinterherjagt.
      const drift=driving && !scooter && subject.speed>2 ?
        Math.atan2(-subject.lateral,subject.speed)*CAMERA.driftFollow : 0
      const lead=MathUtils.clamp(drift,-.31,.31)
      const door=transition ? transition.point.side*(scooter?-1:1)*1.28 : 0
      const heading=(subject.cameraYaw ?? subject.yaw)+(this.reversing && !transition?Math.PI:0)+lead+door
      const delta=angle(heading-this.yaw)
      const corner=MathUtils.smoothstep(Math.abs(subject.yawRate||0),.12,.62)
      const rate=driving?MathUtils.lerp(CAMERA.followStraight,CAMERA.followVehicle,corner):CAMERA.follow
      const step=MathUtils.clamp(delta*(1-Math.exp(-rate*dt)),-CAMERA.maxTurn*dt,CAMERA.maxTurn*dt)
      this.targetYaw=this.yaw+=step
      if(Math.abs(delta)<.002 && !transition) this.alignCar=false
    } else {
      this.reverseTime=0
      this.yaw=damp(this.yaw,this.targetYaw)
    }
    this.pitch=damp(this.pitch,this.targetPitch)
    const p=subject.position
    // Bei konstanter Fahrt folgt der Blickpunkt um dt/(exp(k·dt)−1)
    // Sekunden verzögert. Diese Zeit ausgleichen, damit der sichtbare
    // Vorhalt das Heck auch bei längeren Bildern nicht abschneidet.
    const auto=driving && !this.looking && !this.delay && !transition
    this.lookAhead=MathUtils.damp(this.lookAhead,auto?Math.min(1,pace):0,5.8,dt)
    const lag=dt>0?dt/Math.expm1(CAMERA.focusRate*dt):0
    const lead=driving ? lag+this.lookAhead*CAMERA.driveAhead : .014
    const x=transition?MathUtils.lerp(p.x,transition.point.x,.52):p.x
    const z=transition?MathUtils.lerp(p.z,transition.point.z,.52):p.z
    this.focus.x=damp(this.focus.x,x+(subject.velocity?.x||0)*lead)
    this.focus.z=damp(this.focus.z,z+(subject.velocity?.z||0)*lead)
    this.impactTime=Math.max(0,this.impactTime-dt)
    if(driving && !this.impactTime && (subject.impact>1 || subject.landing>.7)) {
      this.impactTime=.12
      this.sideSpeed=MathUtils.clamp(this.sideSpeed-(subject.impactSide||0)*.31,-4,4)
      this.kickSpeed=MathUtils.clamp(this.kickSpeed-(subject.impactForward||0)*.24-(subject.landing||0)*.65,-3,3.4)
    }
    // Kurze Stösse vor der Kollisionsprüfung. Der Horizont bleibt waagrecht.
    const f=CAMERA.impactSpring,divisor=1+dt*f*(.96+dt*f)
    this.kickSpeed=(this.kickSpeed-f*f*this.kick*dt)/divisor
    this.sideSpeed=(this.sideSpeed-f*f*this.side*dt)/divisor
    this.kick+=this.kickSpeed*dt
    this.side+=this.sideSpeed*dt
    this.brakeDive=MathUtils.damp(this.brakeDive,auto && subject.braking?
      MathUtils.smoothstep(-subject.accel,2,13)*MathUtils.smoothstep(speed,1,8):0,8,dt)
    this.sway=MathUtils.damp(this.sway,auto && scooter?(subject.lean||0)*CAMERA.bikeLean:0,8,dt)
    const roof=Math.max(0,(subject.spec?.height??0)-1.35)
    this.focus.y=MathUtils.damp(this.focus.y,worldY(p)+(scooter ? 1.4 : driving ? 1.12+roof*.68 : inside ? 1.28 : 1.62)+this.kick,14,dt)
    const horizontal=Math.cos(this.pitch)
    const orbit=this.yaw+this.sway+this.side
    this.direction.set(Math.sin(orbit)*horizontal,Math.sin(this.pitch),Math.cos(orbit)*horizontal)
    let desired=(scooter ? CAMERA.bike : driving ? CAMERA.car+roof : inside ? CAMERA.shop : CAMERA.walk)-
      this.kick+this.lookAhead*CAMERA.speedDistance-this.brakeDive*CAMERA.brakeDistance
    if(transition) desired=CAMERA.walk+.54
    // Schon vor dem Portal die steile Draufsicht unter das Deck führen.
    // Normale Blickwinkel bleiben frei, auch wenn die Kamera zurückschwenkt.
    if(p.y< -3 && this.direction.y>0) {
      const clearance=terrain(p.x,p.z)+soffit-.25-this.focus.y
      const safe=Math.max(.3,clearance/this.direction.y)
      desired=MathUtils.lerp(desired,Math.min(desired,safe),MathUtils.smoothstep(-p.y,3,5.35))
    }
    let limit=this.world.cameraDistance(this.focus,this.direction,Math.max(this.distance,desired)+.18)
    // Die Ecken der vorderen Kameraebene vor schrägen Wänden und Pfosten schützen.
    const width=this.camera.near*Math.tan(this.camera.fov*Math.PI/360)*this.camera.aspect+.025
    for(const sign of [-1,1]) {
      this.offset.set(Math.cos(orbit)*width*sign,0,-Math.sin(orbit)*width*sign).add(this.focus)
      limit=Math.min(limit,this.world.cameraDistance(this.offset,this.direction,limit+.18))
    }
    this.distance=Math.min(limit,MathUtils.damp(this.distance,desired,CAMERA.returnRate,dt))
    this.camera.position.copy(this.focus).addScaledVector(this.direction,this.distance)
    this.camera.lookAt(this.focus)
    return this.camera.position.distanceToSquared(this.probe.set(p.x,worldY(p),p.z))<2.45 || this.distance<.86
  }
}
