import { MathUtils, Vector3 } from 'three'
import { SCOOTER } from './config.js'
import { terrain, worldY } from './terrain.js'
import { angle } from './scooterRoute.js'
import { floorHeight, alignVehicle } from './roadSurface.js'
import { advance, steerWheel, beginMotion, finishMotion, resetMotion } from './driving.js'

export const VEHICLE_STATE=Object.freeze({
  PARKED:'PARKED', NPC_DRIVING:'NPC_DRIVING', PLAYER_DRIVING:'PLAYER_DRIVING'
})
const {PARKED,PLAYER_DRIVING}=VEHICLE_STATE
const {halfWidth,halfLength,height,wheelbase,tyreRadius}=SCOOTER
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
  pitch=0
  bank=0
  lean=0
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
    if(this.state!==from) return false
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
    for(const [i,[u,v]] of shape.entries()) {
      const {x,z}=this.point(u,v)
      this.footprint[i][0]=x
      this.footprint[i][1]=z
    }
    if(Math.hypot(this.x-this.indexedAt.x,this.z-this.indexedAt.z)<.75) return
    this.removeFootprint?.()
    const y=this.position.y
    this.removeFootprint=this.world.add(this.footprint,y+height,y,this.owner,false,undefined,false,true)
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
    const {playerTopSpeed,playerAcceleration,playerBraking,pushAcceleration,reverseSpeed}=SCOOTER
    this.throttle=!!gas && !brake
    const oldYaw=this.yaw
    const steps=beginMotion(this,dt)
    const h=dt/steps
    for(let i=0;i<steps;i++) {
      // Erst die Fahrt abbremsen. Steht das Motorrad schon an einem
      // Hindernis, kann der Fahrer sofort mit beiden Füssen schieben.
      let target=0,acceleration=1.35+.075*Math.abs(this.speed)
      if(brake && (this.speed>0 || gas)) {
        acceleration=playerBraking
        this.reverseDelay=SCOOTER.pushDelay
      } else if(brake) {
        if(this.reverseDelay>0) this.reverseDelay-=h
        else {
          target=-reverseSpeed
          acceleration=pushAcceleration
        }
      } else {
        this.reverseDelay=0
        if(gas) {
          target=playerTopSpeed
          acceleration=this.speed<0 ? playerBraking : playerAcceleration*(1-.32*(this.speed/playerTopSpeed)**2)
        }
      }
      this.speed+=MathUtils.clamp(target-this.speed,-acceleration*h,acceleration*h)
      this.steer=steerWheel(this.steer,steer,this.speed,SCOOTER,1,h)
      if(!this.speed && !this.lateral && !this.spin && !this.rebound) continue
      const travel=this.speed*h, turn=travel*Math.tan(this.steer)/wheelbase
      if(!advance(this,this.world,chunks,SCOOTER,travel,turn,0,blocked,h)) {
        this.impact=Math.max(this.impact,Math.abs(this.speed))
        this.spin=this.lateral=this.speed=this.reverseDelay=0
        break
      }
      this.roll=(this.roll+travel/tyreRadius)%(2*Math.PI)
      if(travel<0) this.pushPhase=(this.pushPhase-travel*2*Math.PI/SCOOTER.pushStride)%(2*Math.PI)
    }
    this.braking=!!(brake && this.speed>=0 || gas && this.speed<0)
    finishMotion(this,dt,oldYaw,this.world)
    const lean=-SCOOTER.maxLean*Math.tanh(this.speed*this.yawRate/11)*MathUtils.smoothstep(this.speed,.3,2)
    this.lean=MathUtils.damp(this.lean,lean,Math.abs(lean)<Math.abs(this.lean)?11:8,dt)
    this.settling ||= Math.abs(this.lean)>.0002
  }
}

// The existing vehicle interaction uses the same side clearance for both riders.
export function scooterAccess(world,bike,position,side,height,body) {
  const point=bike.point(side*scooterSide)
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
    x,z,speed:bike.speed,pushPhase:bike.pushPhase,
    yaw:point.yaw+angle(yaw-point.yaw)*blend,blend,lift,side:point.side,
    y:MathUtils.lerp(terrain(point.x,point.z)+(point.y??bike.position.y),
      bike.contact-seatZ*Math.sin(bike.pitch),blend)-terrain(x,z),
    pitch:-bike.pitch*blend,lean:bike.lean+bike.bank*blend,steer:bike.steer
  }
}
