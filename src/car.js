import { MathUtils, Vector3 } from 'three'
import { CAR,DYNAMICS } from './config.js'
import { alignVehicle, floorHeight } from './roadSurface.js'
import { advance, steerWheel, beginMotion, motionSteps, sampleWheels, finishMotion, resetMotion, driveSpeed } from './driving.js'
import { roadGrip } from './surfaceType.js'
import { tyreStep, createWheel } from './tyres.js'
import { rollTick, wheelTrip } from './rollover.js'

const {clamp,damp,smoothstep}=MathUtils

export class Car {
  wheels=Array.from({length:4},createWheel)
  position=new Vector3()
  velocity=new Vector3()
  owner=this

  constructor(spec=CAR) {
    this.spec=spec
    this.reset()
  }

  reset() {
    this.rollover=null
    this.disabled=false
    const {x,z,yaw}=this.spec.parking??CAR.parking
    this.position.set(x,floorHeight(x,z),z)
    this.yaw=yaw
    this.roll=0
    alignVehicle(this,this.spec)
    this.stop()
  }

  stop(preserve=false) {
    const {rpm,load,steer}=this
    resetMotion(this)
    for(const wheel of this.wheels) Object.assign(wheel,createWheel())
    if(preserve) { this.rpm=rpm; this.load=load }
    else this.wheelRoll=null
    if(this.disabled || this.rollover) this.rpm=this.load=this.gear=0
    this.velocity.set(0,0,0)
    this.speed=this.reverseDelay=this.pitchRate=this.rollRate=0
    this.steer=preserve?steer:0
    this.steerAxis=clamp(this.steer/this.spec.lock,-1,1)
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
      const wheel=this.wheels[i]
      const rolling=wheel.locked?0:(i<2?distance*forward+cross:distance)*(1+wheel.spinSlip)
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
    const {halfWidth:w,halfLength:d}=this.rollover??this.spec
    return [this.point(-w,-d),this.point(w,-d),this.point(w,d),this.point(-w,d)]
  }

  // Der Umriss bleibt im 10-m-Raster. Die Sicherheitszone von 9 m
  // erlaubt eine neue Zuordnung erst nach einer grösseren Verschiebung.
  syncFootprint(world) {
    const {position:p,spec}=this
    const ring=this.ring??=this.footprint()
    const dims=this.rollover??spec
    const c=Math.cos(this.yaw),s=Math.sin(this.yaw)
    for(let i=0;i<4;i++) {
      const u=(i===0 || i===3?-1:1)*dims.halfWidth,v=(i<2?-1:1)*dims.halfLength
      ring[i][0]=p.x+c*u+s*v
      ring[i][1]=p.z-s*u+c*v
    }
    const base=p.y+(dims.bottom??0)
    if(!this.removeFootprint || this.indexedAt.distanceToSquared(p)>1 || Math.abs(this.indexedAt.y-p.y)>.12 ||
       this.indexedHeight!==dims.height || this.indexedBase!==base && this.rollover) {
      this.release?.()
      this.indexedAt??=new Vector3()
      this.indexedAt.copy(p)
      this.indexedHeight=dims.height
      this.indexedBase=base
      this.release=world.add(ring,base+dims.height,base,this)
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
    beginMotion(this,dt)
    if(this.rollover?.settled) return
    const oldSpeed=this.speed,oldYaw=this.yaw
    this.throttle=!!(gas && !brake && !handbrake && !this.disabled && !this.rollover)
    this.handbrake=handbrake && !this.rollover
    const tick=1/DYNAMICS.frequency
    motion: for(let t=0;t<dt-1e-9;t+=tick) {
      const span=Math.min(tick,dt-t)
      if(this.rollover) {
        rollTick(this,span,world,chunks)
        continue
      }
      const steps=motionSteps(this,span),h=span/steps
      for(let i=0;i<steps;i++) {
        const road=roadGrip(this,chunks)
        driveSpeed(this,h,road,gas,brake,handbrake)
        const drift=handbrake?smoothstep(Math.hypot(this.speed,this.lateral),1,5):0
        this.lockup=damp(this.lockup,drift,handbrake?DYNAMICS.handbrakeApply:DYNAMICS.handbrakeRelease,h)
        this.steer=steerWheel(this,steer,h)
        const turn=tyreStep(this,road,h)
        if(!this.speed && !this.lateral && !this.spin && !this.rebound) continue
        const travel=this.speed*h
        const proceed=advance(this,world,chunks,spec,-travel,turn,null,h)
        if(this.rollover) break
        if(!proceed) break motion
        this.rollWheels(travel,turn,this.lateral*h)
      }
      if(!this.rollover) {
        sampleWheels(this,world)
        wheelTrip(this)
      }
    }
    if(this.rollover) {
      this.yawRate=(this.yaw-oldYaw)/dt
      this.velocity.set(Math.cos(this.yaw)*this.lateral-Math.sin(this.yaw)*this.speed,
        this.rollover.vy,-Math.sin(this.yaw)*this.lateral-Math.cos(this.yaw)*this.speed)
      return
    }
    this.braking=!!(handbrake || brake && this.speed>=0 || gas && this.speed<0)
    finishMotion(this,dt,oldYaw,world)
    this.suspend(dt,(this.speed-oldSpeed)/dt,this.speed)
  }
}
