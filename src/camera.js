import { MathUtils, Vector3 } from 'three'
import { terrain, worldY } from './terrain.js'
import { soffit } from './underpass.js'
import { CAMERA, FIGHT_CAMERA, FLIGHT, MOVEMENT } from './config.js'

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
    this.side=this.sideSpeed=this.sway=this.impactTime=this.fast=this.orbitBoost=0
  }

  punch(side,strength=1) {
    this.sideSpeed=MathUtils.clamp(this.sideSpeed+side*strength*1.7,-2,2)
    this.kickSpeed=MathUtils.clamp(this.kickSpeed+strength*1.15,-2,2)
  }

  reset(player) {
    this.clearInertia()
    this.airMode=null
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

  switchMode(driving,scooter=false,passenger=false,airMode=null) {
    this.clearInertia()
    this.airMode=airMode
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

  // Beim Platznehmen kann z. B. der Flügel zwischen Auge und Bank stehen.
  // Einen freien Winkel einmal anfahren. Nach dem ersten eigenen Schwenk
  // darf diese Hilfe den Blick nicht wieder von der gewählten Seite ziehen.
  frameRest(rest,dt) {
    if(this.looking || this.delay) rest.manual=true
    if(rest.manual || rest.stopping || rest.phase==='APPROACHING') return
    if((rest.checkIn=(rest.checkIn??0)-dt)<=0) {
      rest.checkIn=.22
      const h=Math.cos(this.pitch)
      let best=-Infinity,target=this.yaw
      for(const offset of [0,.74,-.74,1.32,-1.32,1.86,-1.86,2.48,-2.48,Math.PI]) {
        const yaw=this.yaw+offset
        this.probe.set(Math.sin(yaw)*h,Math.sin(this.pitch),Math.cos(yaw)*h)
        const free=this.world.cameraDistance(this.focus,this.probe,2.85)
        if(!offset && free>1.58) break
        const score=free-.29*Math.abs(offset)
        if(score>best) {best=score;target=yaw}
      }
      if(target!==this.yaw) rest.view=target
    }
    if(rest.view!==undefined) {
      const diff=angle(rest.view-this.yaw)
      this.yaw+=MathUtils.clamp(diff*(1-Math.exp(-6*dt)),-3.8*dt,3.8*dt)
      this.targetYaw=this.yaw
    }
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

  // Bei einem nahen Dach die Kamera zunächst über die Kante führen.
  // Ein Überhang kann auch diesen Weg versperren. Dann nur bis zur
  // nächsten freien Position vor dem Hindernis zurückfahren.
  airDistance(pitch,distance,ignore) {
    const c=Math.cos(this.yaw),s=Math.sin(this.yaw),h=Math.cos(pitch)
    this.direction.set(s*h,Math.sin(pitch),c*h)
    const width=this.camera.near*Math.tan(this.camera.fov*Math.PI/360)*this.camera.aspect+.025
    let limit=this.world.sight(this.focus,this.direction,distance+.2,ignore,false)
    for(const sign of [-1,1]) {
      this.offset.set(c*width*sign,0,-s*width*sign).add(this.focus)
      limit=Math.min(limit,this.world.sight(this.offset,this.direction,limit,ignore,false))
    }
    return Math.max(.1,limit-.2)
  }

  followAir(dt,subject,pilot) {
    const {position:p,velocity:v}=subject
    const open=subject.parachute?.open??0
    const pace=MathUtils.smoothstep(Math.abs(subject.speed),1,CAMERA.cruiseSpeed)
    const moving=!pilot || Math.abs(v.y)>.1 || Math.abs(subject.speed)>.1 || Math.abs(subject.turn)>.01
    if(!this.looking && !this.delay && (moving || this.alignCar)) {
      const delta=angle((pilot?subject.cameraYaw:subject.yaw)-this.yaw)
      const step=MathUtils.clamp(delta*(1-Math.exp(-CAMERA.followStraight*dt)),-CAMERA.maxTurn*dt,CAMERA.maxTurn*dt)
      this.targetYaw=this.yaw+=step
      if(Math.abs(delta)<.002) this.alignCar=false
      this.targetPitch=pilot?CAMERA.helicopterPitch:CAMERA.parachutePitch
    }
    const previousPitch=this.pitch
    this.pitch=MathUtils.damp(this.pitch,this.targetPitch,CAMERA.returnRate,dt)
    // Die Höhenfeder folgt der absoluten Flugbahn statt dem Gelände.
    // Bei der Schirmöffnung wandert die Bildmitte zwischen Figur und Kappe.
    const lag=dt>0?dt/Math.expm1(CAMERA.focusRate*dt):0
    const height=pilot?1.46:1+1.58*open
    const track=(a,b,speed)=>MathUtils.damp(a,b+speed*lag,CAMERA.focusRate,dt)
    this.focus.x=track(this.focus.x,p.x,v.x)
    this.focus.z=track(this.focus.z,p.z,v.z)
    this.focus.y=track(this.focus.y,worldY(p)+height,v.y)
    const {aspect}=this.camera
    const fov=(aspect<1?CAMERA.portraitFov:CAMERA.fov)+this.fovBoost
    this.setFov(fov)
    // Im schmalen Bild muss selbst der seitlich gesehene Heckrotor
    // Platz haben, beim Sprung die Kappe inklusive Kurvenneigung.
    const radius=pilot?FLIGHT.radius+.2:1.25+3.5*open
    // Nahe der Draufsicht beansprucht der Ausleger auch die Bildhöhe.
    const aperture=.9*Math.tan(fov*Math.PI/360)
    const fit=()=>radius*Math.hypot(1,Math.max(1/aspect,Math.abs(Math.sin(this.pitch))+.12)/aperture)
    const base=pilot?CAMERA.helicopter+pace:MathUtils.lerp(CAMERA.car,CAMERA.parachute,open)
    let distance=Math.max(fit(),base*.8,MathUtils.damp(this.distance,base,CAMERA.returnRate,dt))
    const ignore=pilot?subject:null
    let limit=this.airDistance(this.pitch,distance,ignore)
    while(limit<distance-.01 && this.pitch<1.42) {
      // Beim Zurückfedern den zuletzt freien Winkel zuerst prüfen.
      // Sonst springt die Kamera an einer Dachkante auf und ab.
      this.pitch=previousPitch>this.pitch?previousPitch:Math.min(1.42,this.pitch+.11)
      distance=Math.max(fit(),distance)
      limit=this.airDistance(this.pitch,distance,ignore)
    }
    this.distance=Math.min(distance,limit)
    this.camera.position.copy(this.focus).addScaledVector(this.direction,this.distance)
    this.camera.lookAt(this.focus)
    return false
  }

  // Im Tunnel kann die Wand den nötigen Abstand beim freien Schwenken
  // verkürzen. Die acht Ecken im Kameraraum prüfen, ohne den gewählten
  // Blickwinkel zu verändern oder die Kamera durch die Wand zu schieben.
  orbitTangent(subject,orbit,horizontal) {
    const roll=subject.rollover
    const {halfWidth,halfLength,riderHeight,height}=roll??subject.spec
    const c=Math.cos(subject.yaw-orbit),s=Math.sin(subject.yaw-orbit)
    const p=subject.position,dx=p.x-this.focus.x,dz=p.z-this.focus.z
    const right=dx*Math.cos(orbit)-dz*Math.sin(orbit)
    const along=dx*Math.sin(orbit)+dz*Math.cos(orbit)
    const base=(roll?roll.cy-height*.5:worldY(p))-this.focus.y
    const grade=roll?0:Math.sin(subject.pitch||0)
    const dy=this.direction.y
    let tangent=0
    for(const u of [-halfWidth,halfWidth]) for(const v of [-halfLength,halfLength]) {
      const x=Math.abs(right+c*u+s*v)/this.camera.aspect,z=along-s*u+c*v
      for(const h of [0,riderHeight??height]) {
        const y=base-v*grade+h
        const depth=Math.max(this.camera.near,this.distance-horizontal*z-dy*y)
        tangent=Math.max(tangent,Math.max(x,Math.abs(horizontal*y-dy*z))/depth)
      }
    }
    return tangent
  }

  // Bei einem gestürzten Auto auch die Sicht von den vier Ecken zur
  // Kamera prüfen. Eine Gebäudeecke kann das Heck verdecken, während
  // der mittlere Strahl noch frei ist. Den gewählten Winkel beibehalten.
  wreckDistance(subject,distance) {
    const {halfWidth:w,halfLength:d,cy}=subject.rollover
    const {position:p,yaw}=subject,c=Math.cos(yaw),s=Math.sin(yaw)
    const minimum=Math.hypot(w,d)+.55
    if(distance<=minimum) return distance
    const clear=depth=>{
      this.candidate.copy(this.focus).addScaledVector(this.direction,depth)
      this.probe.subVectors(this.candidate,this.offset)
      const length=this.probe.length()
      return length<.01 || this.world.sight(this.offset,this.probe.divideScalar(length),
        length,subject,false)>=length
    }
    let limit=distance
    for(const u of [-w,w]) for(const v of [-d,d]) {
      this.offset.set(p.x+c*u+s*v,cy,p.z-s*u+c*v)
      if(clear(limit)) continue
      // An der Kante reicht oft ein kurzer Weg nach vorn. Zu nah am
      // Fahrzeug passen im Hochformat nicht mehr beide Enden ins Bild.
      let far=limit,near=minimum
      for(let i=0;i<4;i++) {
        const mid=(near+far)*.5
        if(clear(mid)) near=mid
        else far=mid
      }
      limit=Math.max(minimum,near-.1)
    }
    return limit
  }

  setFov(fov) {
    if(Math.abs(this.camera.fov-fov)>.01) {
      this.camera.fov=fov
      this.camera.updateProjectionMatrix()
    }
  }

  update(dt,subject,inside=false,driving=false,transition=null,opponent=null,lift=false,session=null) {
    const damp=(from,to)=>MathUtils.damp(from,to,CAMERA.focusRate,dt)
    this.delay=Math.max(0,this.delay-dt)
    const roll=driving && subject.rollover
    const speed=roll?Math.hypot(subject.speed,subject.lateral):Math.abs(subject.speed)
    // Der Angriffsschritt bewegt die Füsse, gibt aber keinen Kameraschwenk vor.
    const rest=driving?null:subject.interaction
    const moving=speed>.1 && !rest && (driving || !subject.approach && (!subject.punch?.target || subject.moveIntent))
    const scooter=subject.cameraYaw!==undefined
    // Dasselbe Strassentempo vermittelt in allen Fahrzeugen denselben
    // Vorhalt, unabhängig von Übersetzung und möglicher Endgeschwindigkeit.
    const pace=driving ? Math.min(1,speed/CAMERA.cruiseSpeed) :
      MathUtils.smoothstep(speed,MOVEMENT.walk,MOVEMENT.run)
    const fast=driving ? MathUtils.smoothstep(speed,CAMERA.cruiseSpeed,CAMERA.fastSpeed) : 0
    const boost=this.passenger ? 0 : driving ? pace*CAMERA.driveFov+fast*CAMERA.fastFov : pace*CAMERA.sprintFov
    this.fovBoost=MathUtils.damp(this.fovBoost,boost,5,dt)
    const pilot=session?.piloting??this.airMode==='pilot'
    if(pilot || subject.parachute) return this.followAir(dt,subject,pilot)
    const fov=(this.camera.aspect<1?CAMERA.portraitFov:CAMERA.fov)+this.fovBoost
    const highSpeed=driving ? MathUtils.smoothstep(speed,CAMERA.cruiseSpeed,CAMERA.maxAhead/CAMERA.driveAhead) : 0
    // Beim Losfahren vor einer Garagenrückwand fehlt auch im Stand
    // der volle Kameraabstand. Den gleichen Eckentest wie im Tunnel nutzen.
    const garage=inside && driving && !scooter
    const fit=subject.spec && !transition && !this.passenger && !lift &&
      (roll || garage || highSpeed && (this.looking || this.delay || this.orbitBoost))
    if(!fit) {
      this.orbitBoost=0
      this.setFov(fov)
    }
    if(this.passenger) return this.followBus(dt,subject)
    if(!this.looking && !this.delay && (moving || this.alignCar || transition)) {
      // Beim kurzen Vor- und Zurücksetzen bleibt die Perspektive ruhig.
      const change=driving && !roll && !scooter && speed>CAMERA.reverseThreshold &&
        this.reversing!==(subject.speed<0)
      this.reverseTime=change?this.reverseTime+dt:0
      if(this.reverseTime>=CAMERA.reverseDelay) {
        this.reversing=subject.speed<0
        this.reverseTime=0
        if(this.reversing) this.forwardPitch=this.targetPitch
        this.targetPitch=this.reversing ? .46 : this.forwardPitch
      }
      // Die Fahrt zieht die Kamera hinter sich her. Beim Driften folgt
      // der Blick vorwiegend der Bahn, ohne bei einem Dreher umzuschlagen.
      const forward=subject.cameraYaw??subject.yaw
      const travel=subject.velocity
      const trailing=driving && !roll && !this.reversing && !transition && subject.speed>2
      const drift=trailing && travel && (travel.x || travel.z) ?
        angle(Math.atan2(-travel.x,-travel.z)-forward)*CAMERA.driftFollow : 0
      const lead=MathUtils.clamp(drift,-.49,.49)
      const door=transition ? transition.point.side*(scooter?-1:1)*1.28 : 0
      const heading=forward+(this.reversing && !transition?Math.PI:0)+lead+door
      const delta=angle(heading-this.yaw)
      const corner=MathUtils.smoothstep(Math.abs(subject.yawRate||0),.12,.62)
      let rate=driving?MathUtils.lerp(CAMERA.followStraight,CAMERA.followVehicle,corner):CAMERA.follow
      if(trailing) {
        // Bei seitlicher Fahrt wächst die Winkeländerung mit dem pro
        // Sekunde zurückgelegten Weg und sinkt mit dem Kameraabstand.
        const pull=MathUtils.clamp(speed/Math.max(1,this.distance),1.8,CAMERA.followVehicle)
        rate=MathUtils.lerp(rate,pull,CAMERA.trail*corner)
      }
      if(roll) rate=1.45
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
    this.lookAhead=MathUtils.damp(this.lookAhead,auto?pace:0,5.8,dt)
    this.fast=MathUtils.damp(this.fast,transition?0:fast,5.8,dt)
    const lag=dt>0?dt/Math.expm1(CAMERA.focusRate*dt):0
    // Nur den sichtbaren Vorhalt begrenzen. Die Zeitkorrektur verhindert
    // auch bei 320 km/h das Wandern des Hecks mit der Bildrate.
    const vx=subject.velocity?.x||0,vz=subject.velocity?.z||0
    const lead=driving ? lag+this.lookAhead*Math.min(CAMERA.driveAhead,CAMERA.maxAhead/Math.max(1,Math.hypot(vx,vz))) : .014
    // Die Fahrzeugkollision umfasst auch Spiegel und Stossstangen.
    // Den Strahl ausserhalb dieses Rechtecks beginnen lassen.
    const margin=rest?.slot.inset?rest.slot.inset+.23:
      rest?.slot.vehicle && rest.mode!=='rail'?(rest.stand?.32:.52):0
    const clearance=margin?MathUtils.smoothstep(rest.alignment,0,1)*margin:0
    const x=transition?MathUtils.lerp(p.x,transition.point.x,.52):p.x-clearance*Math.sin(subject.yaw)
    const z=transition?MathUtils.lerp(p.z,transition.point.z,.52):p.z-clearance*Math.cos(subject.yaw)
    const portrait=this.camera.aspect<.8
    const weight=fighting?this.fight*(portrait?FIGHT_CAMERA.portraitFocus:FIGHT_CAMERA.focus):0
    this.focus.x=damp(this.focus.x,x+vx*lead+(weight?(q.x-x)*weight:0))
    this.focus.z=damp(this.focus.z,z+vz*lead+(weight?(q.z-z)*weight:0))
    // Den Restweg der Feder nach einem abrupten Richtungswechsel mitprüfen.
    if(auto) {
      const dx=this.focus.x-p.x,dz=this.focus.z-p.z
      const r2=dx*dx+dz*dz
      if(r2>CAMERA.maxAhead**2) {
        const scale=CAMERA.maxAhead/Math.sqrt(r2)
        this.focus.x=p.x+dx*scale
        this.focus.z=p.z+dz*scale
      }
    } else if(highSpeed && !transition) {
      // Beim freien Schwenk den Vorhalt seitlich abbauen, bevor das Heck
      // im schmalen Bild über den Rand wandert.
      const delta=angle((subject.cameraYaw??subject.yaw)-this.yaw)
      const cross=highSpeed*MathUtils.smoothstep(Math.abs(delta),0,.6)
      // Die nähere Ecke wirkt perspektivisch grösser als die entfernte.
      const offset=subject.spec ? (subject.spec.halfLength**2-subject.spec.halfWidth**2)*
        Math.sin(delta)*Math.cos(delta)/Math.max(CAMERA.walk,this.distance) : 0
      this.focus.x=MathUtils.lerp(this.focus.x,p.x+offset*Math.cos(this.yaw),cross)
      this.focus.z=MathUtils.lerp(this.focus.z,p.z-offset*Math.sin(this.yaw),cross)
    }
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
    // Auch im Gefälle die Verzögerung der Höhenfeder ausgleichen.
    const climb=highSpeed && dt>0 ? highSpeed*MathUtils.clamp((subject.velocity?.y||0)*dt/Math.expm1(14*dt),
      -CAMERA.maxClimb,CAMERA.maxClimb) : 0
    // Der Blick bleibt auf Brusthöhe. Ein Liegeplatz dreht das Becken,
    // die frei gewählte Blickrichtung bleibt von der Drehung unabhängig.
    const lowered=rest?MathUtils.smoothstep(rest.progress,.13,.84):0
    const reclining=rest?MathUtils.smoothstep(rest.lie,.1,.97):0
    const chest=rest?.stand?1.34:rest?rest.height+.64-.34*reclining:height
    const focusHeight=MathUtils.lerp(height,chest,lowered)
    const targetY=roll?roll.cy+.29:worldY(p)+MathUtils.lerp(focusHeight,FIGHT_CAMERA.height,this.fight)+climb
    this.focus.y=MathUtils.damp(this.focus.y,targetY+this.kick,roll?7:14,dt)
    if(rest) this.frameRest(rest,dt)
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
    if(rest) pitch=Math.max(pitch,.04*lowered)+.23*reclining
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
      this.kick+this.lookAhead*CAMERA.speedDistance+this.fast*CAMERA.fastDistance-this.brakeDive*CAMERA.brakeDistance
    if(transition) desired=CAMERA.walk+.54
    if(rest) desired=MathUtils.lerp(desired,portrait?3.76:inside?2.78:3.05,lowered)
    if(roll) desired+=CAMERA.rollDistance
    // Im Hochformat kann beim Driften eine Ecke seitlich aus dem Bild
    // ragen. Das Fahrzeugrechteck auf beide seitlichen Frustum-Ebenen
    // projizieren und Platz für die gedämpfte Kamerabewegung lassen.
    if(portrait && driving && subject.spec) {
      const {halfWidth,halfLength,riderHeight,height}=roll||subject.spec
      const {x:dx,y:dy,z:dz}=this.direction
      const c=Math.cos(subject.yaw),s=Math.sin(subject.yaw)
      const up=(roll?roll.cy-height*.5:worldY(p))-this.focus.y+(dy>0?(riderHeight??height):0)
      const scale=1/((transition?.92:.82)*this.camera.aspect*Math.tan(fov*Math.PI/360))
      for(const side of [-scale,scale]) {
        const nx=dx+side*Math.cos(orbit),nz=dz-side*Math.sin(orbit)
        const extent=halfWidth*Math.abs(nx*c-nz*s)+halfLength*Math.abs(nx*s+nz*c)
        desired=Math.max(desired,nx*(p.x-this.focus.x)+nz*(p.z-this.focus.z)+dy*up+extent)
      }
    }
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
    const width=this.camera.near*Math.tan((fit?CAMERA.orbitFov:fov)*Math.PI/360)*this.camera.aspect+.025
    for(const sign of [-1,1]) {
      this.offset.set(Math.cos(orbit)*width*sign,0,-Math.sin(orbit)*width*sign).add(this.focus)
      limit=Math.min(limit,this.world.cameraDistance(this.offset,this.direction,limit+.18))
    }
    if(roll) limit=Math.min(limit,this.wreckDistance(subject,Math.min(desired,limit)))
    // Im Hochformat braucht der Querschwenk früher etwas mehr Platz,
    // damit die zweite Person bereits beim Kontakt im Bild bleibt.
    const recovery=portrait && fighting && Math.abs(this.goal)>1?FIGHT_CAMERA.portraitReturn:CAMERA.returnRate
    this.distance=Math.min(limit,MathUtils.damp(this.distance,desired,recovery,dt))
    if(fit) {
      // Mit etwas Reserve sanft öffnen. Nur wenn die Wand die Kamera
      // abrupt verkürzt, hat der vollständige Umriss sofort Vorrang.
      const tangent=this.distance<desired-.05 ? this.orbitTangent(subject,orbit,horizontal) : 0
      const extra=margin=>(roll||garage?1:highSpeed)*MathUtils.clamp(Math.atan(tangent/margin)*360/Math.PI-fov,0,CAMERA.orbitFov-fov)
      const target=extra(.82)
      const smooth=MathUtils.damp(this.orbitBoost,target,target>this.orbitBoost?CAMERA.focusRate:CAMERA.returnRate,dt)
      this.orbitBoost=Math.min(CAMERA.orbitFov-fov,Math.max(smooth,extra(.96)))
      if(this.orbitBoost<.01) this.orbitBoost=0
      this.setFov(fov+this.orbitBoost)
    }
    this.camera.position.copy(this.focus).addScaledVector(this.direction,this.distance)
    this.camera.lookAt(this.focus)
    if(rest) return this.distance<.64+reclining*.48
    if(this.fight) {
      const eye=this.probe.set(p.x,worldY(p)+1.43,p.z)
      return this.camera.position.distanceToSquared(eye)<.53**2 || this.distance<.36
    }
    return this.camera.position.distanceToSquared(this.probe.set(p.x,worldY(p),p.z))<2.45 || this.distance<.86
  }
}
