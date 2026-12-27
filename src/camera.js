import { MathUtils, Vector3 } from 'three'
import { terrain, worldY } from './terrain.js'
import { soffit } from './underpass.js'
import { CAMERA, FIGHT_CAMERA, MOVEMENT, CAR, SCOOTER } from './config.js'

const angle = a=>Math.atan2(Math.sin(a),Math.cos(a))

export class FollowCamera {
  focus = new Vector3()
  direction = new Vector3()
  probe = new Vector3()
  offset = new Vector3()
  fovBoost=0
  fight=0
  swivel=0
  checkIn=0
  goal=0
  candidate=new Vector3()

  constructor(camera,world) {
    this.camera=camera
    this.world=world
  }

  clearInertia() {
    this.fight=this.swivel=this.goal=this.checkIn=0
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
    this.takeView()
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
    this.takeView()
    const delta=-x*sensitivity
    this.alignCar=false
    this.yaw=this.targetYaw+=delta
    if(this.reference!==null) this.reference+=delta
    this.pitch=this.targetPitch=MathUtils.clamp(this.targetPitch+y*sensitivity*.9,
      this.passenger ? .4 : CAMERA.minPitch,CAMERA.maxPitch)
    this.delay=MOVEMENT.lookDelay
  }

  // Bei manueller Übernahme genau aus dem sichtbaren Winkel schwenken.
  takeView() {
    if(!this.swivel) return
    this.yaw+=this.swivel
    this.targetYaw=this.yaw
    this.swivel=this.goal=this.checkIn=0
  }

  // Nur im Nahkampf die freie Schulter suchen. In einer engen Nische
  // zusätzlich fast quer zur Wand prüfen. Der endgültige Kamerastrahl
  // und beide Ränder der Nahfläche bleiben in jedem Bild massgebend.
  chooseShoulder(q) {
    const {shoulder,narrow,switchGain,checkInterval}=FIGHT_CAMERA
    const dx=q.x-this.focus.x,dz=q.z-this.focus.z
    const relative=angle(Math.atan2(-dx,-dz)-this.yaw)
    const lean=MathUtils.clamp(shoulder-Math.abs(relative),0,shoulder)
    const sign=this.goal?Math.sign(this.goal):relative>0?-1:1
    const normal=Math.abs(relative)>.7?0:sign*lean
    let best=-Infinity,next=normal
    for(let i=0;i<5;i++) {
      const turn=i===0?this.goal:i===1?normal:i===2?-normal:i===3?sign*narrow:-sign*narrow
      if(i && (turn===this.goal || i===2 && !normal)) continue
      if(i>=3 && best>1.65) break
      const yaw=this.yaw+turn,h=Math.cos(this.pitch)
      this.direction.set(Math.sin(yaw)*h,Math.sin(this.pitch),Math.cos(yaw)*h)
      const d=this.world.cameraDistance(this.focus,this.direction,3.18)
      const offset=Math.abs(Math.sin(relative-turn))
      let score=Math.min(2.7,d)+Math.min(.5,offset)*1.5-.29*Math.abs(turn)
      if(turn===this.goal && this.goal) score+=switchGain
      if(score<=best) continue
      // Auch die zweite Sichtlinie muss frei sein, etwa am Regalende.
      this.candidate.copy(this.focus).addScaledVector(this.direction,d)
      this.probe.set(q.x,worldY(q)+1.26,q.z).sub(this.candidate)
      const length=this.probe.length()
      if(this.world.sight(this.candidate,this.probe.normalize(),length)<length-.02) score-=2
      if(score>best) { best=score; next=turn }
    }
    this.goal=next
    this.checkIn=checkInterval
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

  update(dt,subject,inside=false,driving=false,transition=null,opponent=null,lift=false) {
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
    // Unter dem Garagensturz die automatische Ansicht auch beim Rückwärtsfahren
    // flacher führen. Der freie Schwenk und der gespeicherte Winkel bleiben erhalten.
    const lowRoof=inside && driving && !this.looking && !this.delay && !transition
    this.pitch=damp(this.pitch,lowRoof?Math.min(this.targetPitch,.115):this.targetPitch)
    const p=subject.position
    const q=!driving && !transition && !subject.crash && opponent?.hp && !opponent.impulse?opponent.pose:null
    const fighting=q && (q.x-p.x)**2+(q.z-p.z)**2<1.7**2
    this.fight=MathUtils.damp(this.fight,fighting?1:0,fighting?13:8,dt)
    if(this.fight<.001) this.fight=0
    // Bei konstanter Fahrt folgt der Blickpunkt um dt/(exp(k·dt)−1)
    // Sekunden verzögert. Diese Zeit ausgleichen, damit der sichtbare
    // Vorhalt das Heck auch bei längeren Bildern nicht abschneidet.
    const auto=driving && !this.looking && !this.delay && !transition
    this.lookAhead=MathUtils.damp(this.lookAhead,auto?Math.min(1,pace):0,5.8,dt)
    const lag=dt>0?dt/Math.expm1(CAMERA.focusRate*dt):0
    const lead=driving ? lag+this.lookAhead*CAMERA.driveAhead : .014
    const x=transition?MathUtils.lerp(p.x,transition.point.x,.52):p.x
    const z=transition?MathUtils.lerp(p.z,transition.point.z,.52):p.z
    const portrait=this.camera.aspect<.8
    const weight=fighting?this.fight*(portrait?FIGHT_CAMERA.portraitFocus:FIGHT_CAMERA.focus):0
    this.focus.x=damp(this.focus.x,x+(subject.velocity?.x||0)*lead+(weight?(q.x-x)*weight:0))
    this.focus.z=damp(this.focus.z,z+(subject.velocity?.z||0)*lead+(weight?(q.z-z)*weight:0))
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
    const swim=subject.swimBlend||0
    const height=scooter ? 1.4 : driving ? 1.12+roof*.68 :
      swim ? MathUtils.lerp(1.28,subject.immersion+.36,swim) : inside ? 1.28 : 1.62
    this.focus.y=MathUtils.damp(this.focus.y,worldY(p)+MathUtils.lerp(height,FIGHT_CAMERA.height,this.fight)+this.kick,14,dt)
    if(fighting && !this.looking && !this.delay) {
      if((this.checkIn-=dt)<=0) this.chooseShoulder(q)
    } else this.goal=this.checkIn=0
    if(this.swivel || this.goal) {
      const diff=this.goal-this.swivel
      const rate=Math.abs(this.goal)>1?9:4
      this.swivel+=MathUtils.clamp(diff*(1-Math.exp(-(this.goal?12:7)*dt)),-rate*dt,rate*dt)
      if(Math.abs(this.swivel)<.001) this.swivel=0
    }
    let pitch=this.pitch+this.fight*FIGHT_CAMERA.lift/(inside?CAMERA.shop:CAMERA.walk)
    if(subject.water) {
      // Auch beim freien Blick von unten bleibt die Linse über dem Wasser.
      const surface=worldY(p)+subject.immersion
      this.focus.y=Math.max(this.focus.y,surface+.3)
      const clearance=this.focus.y-surface-.14
      pitch=Math.max(-clearance/Math.max(this.distance,CAMERA.shop+.2),pitch+.135*swim)
    }
    const horizontal=Math.cos(pitch)
    const orbit=this.yaw+this.sway+this.side+this.swivel
    this.direction.set(Math.sin(orbit)*horizontal,Math.sin(pitch),Math.cos(orbit)*horizontal)
    if(lift) {
      // In der fahrenden Kabine bleibt das Auge im Schacht, selbst wenn
      // ein vorbeiziehendes Geschoss den normalen Kamerastrahl trifft.
      this.distance=.14
      this.focus.set(p.x,worldY(p)+1.54,p.z)
      this.camera.position.copy(this.focus).addScaledVector(this.direction,this.distance)
      this.camera.lookAt(this.focus)
      return true
    }
    let desired=(scooter ? CAMERA.bike : driving ? CAMERA.car+roof : inside ? CAMERA.shop : CAMERA.walk)-
      this.kick+this.lookAhead*CAMERA.speedDistance-this.brakeDive*CAMERA.brakeDistance
    if(transition) desired=CAMERA.walk+.54
    if(this.fight) desired+=.18*this.fight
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
    // Im Hochformat braucht der Querschwenk früher etwas mehr Platz,
    // damit die zweite Person bereits beim Kontakt im Bild bleibt.
    const recovery=portrait && fighting && Math.abs(this.goal)>1?FIGHT_CAMERA.portraitReturn:CAMERA.returnRate
    this.distance=Math.min(limit,MathUtils.damp(this.distance,desired,recovery,dt))
    this.camera.position.copy(this.focus).addScaledVector(this.direction,this.distance)
    this.camera.lookAt(this.focus)
    if(this.fight) {
      const eye=this.probe.set(p.x,worldY(p)+1.43,p.z)
      return this.camera.position.distanceToSquared(eye)<.53**2 || this.distance<.36
    }
    return this.camera.position.distanceToSquared(this.probe.set(p.x,worldY(p),p.z))<2.45 || this.distance<.86
  }
}
