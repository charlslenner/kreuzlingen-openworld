import { MathUtils, Vector3 } from 'three'
import { terrain, worldY } from './terrain.js'
import { soffit } from './underpass.js'
import { MOVEMENT } from './config.js'

const angle = a=>Math.atan2(Math.sin(a),Math.cos(a))

export class FollowCamera {
  focus = new Vector3()
  direction = new Vector3()
  probe = new Vector3()

  constructor(camera,world) {
    this.camera=camera
    this.world=world
  }

  reset(player) {
    this.passenger=false
    this.yaw=this.targetYaw=player.yaw
    this.pitch=this.targetPitch=.036
    this.distance=5.15
    this.focus.copy(player.position)
    this.focus.y=worldY(player.position)+1.72
    this.delay=0
    this.looking=this.alignCar=false
    this.reference=null
  }

  switchMode(driving,scooter=false,passenger=false) {
    this.passenger=passenger
    this.reference=null
    this.alignCar=driving
    this.targetPitch=passenger ? .61 : scooter ? .22 : driving ? .255 : .09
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
  }

  endLook() {
    if(this.looking) this.delay=MOVEMENT.lookDelay
    this.looking=false
  }

  drag(x,y) {
    const delta=-x*.005
    this.targetYaw+=delta
    if(this.reference!==null) this.reference+=delta
    this.targetPitch=MathUtils.clamp(this.targetPitch+y*.0045,this.passenger ? .4 : -.38,1.16)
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

  update(dt,subject,inside=false,driving=false) {
    const damp=(from,to)=>MathUtils.damp(from,to,19,dt)
    this.delay=Math.max(0,this.delay-dt)
    if(this.passenger) return this.followBus(dt,subject)
    const moving=Math.abs(subject.speed)>.1
    if(!this.looking && !this.delay && (moving || this.alignCar)) {
      const delta=angle((subject.cameraYaw ?? subject.yaw)-this.yaw)
      const step=MathUtils.clamp(delta*(1-Math.exp(-(driving?6:4.8)*dt)),-4.2*dt,4.2*dt)
      this.targetYaw=this.yaw+=step
      if(Math.abs(delta)<.002) this.alignCar=false
    } else {
      this.yaw=damp(this.yaw,this.targetYaw)
    }
    this.pitch=damp(this.pitch,this.targetPitch)
    const p=subject.position
    this.focus.x=damp(this.focus.x,p.x)
    this.focus.z=damp(this.focus.z,p.z)
    const scooter=subject.cameraYaw!==undefined
    this.focus.y=damp(this.focus.y,worldY(p)+(scooter ? 1.36 : driving ? 1.05 : inside ? 1.34 : 1.72))
    const horizontal=Math.cos(this.pitch)
    this.direction.set(Math.sin(this.yaw)*horizontal,Math.sin(this.pitch),Math.cos(this.yaw)*horizontal)
    let desired=scooter ? 4.65 : driving ? 7.6 : inside ? 3.8 : 5.15
    // Schon vor dem Portal die steile Draufsicht unter das Deck führen.
    // Normale Blickwinkel bleiben frei, auch wenn die Kamera zurückschwenkt.
    if(p.y< -3 && this.direction.y>0) {
      const clearance=terrain(p.x,p.z)+soffit-.25-this.focus.y
      const safe=Math.max(.3,clearance/this.direction.y)
      desired=MathUtils.lerp(desired,Math.min(desired,safe),MathUtils.smoothstep(-p.y,3,5.35))
    }
    const limit=this.world.cameraDistance(this.focus,this.direction,Math.max(this.distance,desired)+.18)
    this.distance=Math.min(limit,MathUtils.damp(this.distance,desired,6,dt))
    this.camera.position.copy(this.focus).addScaledVector(this.direction,this.distance)
    this.camera.lookAt(this.focus)
    return this.camera.position.distanceToSquared(this.probe.set(p.x,worldY(p),p.z))<2.45 || this.distance<.86
  }
}
