import { MathUtils, Vector3 } from 'three'
import { SCOOTER } from './config.js'
import { terrain, worldY } from './terrain.js'
import { angle } from './scooterRoute.js'
import { floorHeight, alignVehicle } from './roadSurface.js'
import { advance, steerWheel, beginMotion, finishMotion, resetMotion, driveSpeed } from './driving.js'
import { roadGrip } from './surfaceType.js'

export const VEHICLE_STATE=Object.freeze({
  PARKED:'PARKED', NPC_DRIVING:'NPC_DRIVING', PLAYER_DRIVING:'PLAYER_DRIVING'
})
const {PARKED,PLAYER_DRIVING}=VEHICLE_STATE
const {halfWidth,halfLength,height,wheelbase,tyreRadius}=SCOOTER
const fallen={...SCOOTER,halfWidth:SCOOTER.fallenHalfWidth,riderHeight:SCOOTER.fallenHeight}
const shape=[[-halfWidth,-halfLength],[halfWidth,-halfLength],
  [halfWidth,halfLength],[-halfWidth,halfLength]]
export const scooterSide=.8

export class Scooter {
  spec=SCOOTER
  reverseDelay=0
  pushPhase=0
  position=new Vector3()
  velocity=new Vector3()
  state=PARKED
  speed=0
  riderBlend=0
  braking=false
  roll=0
  frontOffset=0
  pitch=0
  bank=0
  lean=0
  fall=0
  fallSide=1
  crashing=false
  steer=0
  footprint=shape.map(()=>[0,0])
  indexedAt={x:Infinity,z:Infinity}

  constructor(world,start,owner) {
    resetMotion(this)
    this.world=world
    this.owner=owner??this
    this.position.set(start.x,start.y??0,start.z)
    this.yaw=start.yaw
    this.syncFootprint()
  }

  get x() { return this.position.x }
  get z() { return this.position.z }
  set x(value) { this.position.x=value }
  set z(value) { this.position.z=value }
  // The model faces +Z while the third-person camera follows subjects facing -Z.
  get cameraYaw() { return this.yaw+Math.PI }

  point(u,v=0) {
    const c=Math.cos(this.yaw),s=Math.sin(this.yaw)
    return {x:this.x+c*u+s*v,z:this.z-s*u+c*v}
  }

  setState(from,to) {
    if(this.state!==from || from===PARKED && this.crashing) return false
    this.state=to
    if(to===PLAYER_DRIVING) {
      this.removeFootprint()
      this.removeFootprint=null
      this.indexedAt.x=Infinity
    } else this.syncFootprint()
    return true
  }

  parkPlayer() {
    this.stop()
    this.riderBlend=0
    this.lean=this.steer=0
    this.setState(PLAYER_DRIVING,PARKED)
  }

  syncFootprint() {
    if(this.state===PLAYER_DRIVING) return
    if(this.state!==PARKED || this.spring?.x!==this.x || this.spring?.z!==this.z)
      alignVehicle(this,SCOOTER,this.world)
    const down=this.fall>0
    for(const [i,[u,v]] of shape.entries()) {
      const {x,z}=this.point(down?Math.sign(u)*SCOOTER.fallenHalfWidth:u,v)
      this.footprint[i][0]=x
      this.footprint[i][1]=z
    }
    if(down===this.indexedAt.down && Math.hypot(this.x-this.indexedAt.x,this.z-this.indexedAt.z)<.75) return
    this.removeFootprint?.()
    const y=this.position.y
    this.removeFootprint=this.world.add(this.footprint,y+(down?SCOOTER.fallenHeight:height),y,this.owner,false,undefined,false,true)
    this.indexedAt.down=down
    this.indexedAt.x=this.x
    this.indexedAt.z=this.z
  }

  stop() {
    resetMotion(this)
    this.speed=0
    this.reverseDelay=this.pushPhase=0
    this.impact=this.yawRate=0
    this.braking=this.throttle=false
    this.velocity.set(0,0,0)
  }

  update(dt,{gas,brake,steer=0},chunks,blocked) {
    if(dt<=0) return
    const sliding=this.fall>0 && this.state===PARKED
    this.throttle=!sliding && !!gas && !brake
    const oldYaw=this.yaw
    const steps=beginMotion(this,dt)
    const h=dt/steps
    for(let i=0;i<steps;i++) {
      if(sliding) {
        // Auf der Verkleidung rutscht das Motorrad mit seinem Restimpuls
        // weiter. Die gleiche Kollisionsprüfung begrenzt jeden Teilschritt.
        const friction=SCOOTER.slideFriction*h
        this.speed-=MathUtils.clamp(this.speed,-friction,friction)
        if(!advance(this,this.world,chunks,fallen,this.speed*h,0,blocked,h)) break
        continue
      }
      // Erst die Fahrt abbremsen. Steht das Motorrad schon an einem
      // Hindernis, kann der Fahrer sofort mit beiden Füssen schieben.
      const road=roadGrip(this,chunks)
      driveSpeed(this,h,road,gas,brake)
      this.steer=steerWheel(this,steer,h)
      if(!this.speed && !this.lateral && !this.spin && !this.rebound) continue
      const travel=this.speed*h,request=this.speed*Math.tan(this.steer)/wheelbase
      const cap=SCOOTER.lateralGrip*road.grip/Math.max(1,Math.abs(this.speed))
      const turn=this.airborne?0:MathUtils.clamp(request,-cap,cap)*h
      this.tyreSlip=MathUtils.smoothstep(Math.abs(request)/cap,.91,1.55)
      if(!advance(this,this.world,chunks,SCOOTER,travel,turn,blocked,h)) break
      // Das Vorderrad legt in engen Kurven einen längeren Weg zurück.
      if(travel) {
        const ratio=Math.sqrt(1+(turn*wheelbase/travel)**2)
        this.frontOffset=(this.frontOffset+travel*(ratio-1)/tyreRadius)%(2*Math.PI)
      }
      this.roll=(this.roll+travel/tyreRadius)%(2*Math.PI)
      if(travel<0) this.pushPhase=(this.pushPhase-travel*2*Math.PI/SCOOTER.pushStride)%(2*Math.PI)
    }
    this.braking=!!(brake && this.speed>=0 || gas && this.speed<0)
    finishMotion(this,dt,oldYaw,this.world)
    const lean=-SCOOTER.maxLean*Math.tanh(this.speed*this.yawRate/10.5)*MathUtils.smoothstep(this.speed,.5,3)
    const rising=Math.abs(lean)<Math.abs(this.lean) || lean*this.lean<0
    this.lean=MathUtils.damp(this.lean,lean,rising?SCOOTER.uprightRate:SCOOTER.leanRate,dt)
    this.settling ||= Math.abs(this.lean)>.0002
  }
}

// The existing vehicle interaction uses the same side clearance for both riders.
export function scooterAccess(world,bike,position,side,height,body) {
  const point=bike.point(side*(bike.fall?SCOOTER.fallenHalfWidth+body+.08:scooterSide))
  const dx=point.x-position.x,dz=point.z-position.z
  const gap=Math.hypot(dx,dz)
  return gap<=1.28 && world.clearBox((position.x+point.x)/2,(position.z+point.z)/2,
    Math.atan2(dx,dz),body,gap/2+body,height,bike.owner,bike.position.y) ? {...point,side} : null
}

export function scooterDismount(world,bike,side,height,body) {
  const point=bike.point(side*scooterSide)
  const middle=bike.point(side*scooterSide/2)
  const y=floorHeight(point.x,point.z,bike.position.y)
  if(Math.abs(worldY({...point,y})-worldY(bike.position))>.35) return null
  return world.clearBox(middle.x,middle.z,bike.yaw,scooterSide/2+body,body,height,bike.owner,y)
    ? {...point,y,side,yaw:bike.cameraYaw+side*Math.PI/2} : null
}

export function scooterPose(bike,point,blend,lift,seatZ) {
  const seat=bike.point(0,seatZ)
  const yaw=bike.cameraYaw
  const x=MathUtils.lerp(point.x,seat.x,blend),z=MathUtils.lerp(point.z,seat.z,blend)
  return {
    x,z,speed:bike.speed,pushPhase:bike.pushPhase,accel:bike.accel,yawRate:bike.yawRate??0,
    impactForward:bike.impactForward,impactSide:bike.impactSide,
    yaw:point.yaw+angle(yaw-point.yaw)*blend,blend,lift,side:point.side,
    y:MathUtils.lerp(terrain(point.x,point.z)+(point.y??bike.position.y),
      bike.contact-seatZ*Math.sin(bike.pitch),blend)-terrain(x,z),
    pitch:-bike.pitch*blend,lean:bike.lean+bike.bank*blend,steer:bike.steer
  }
}
