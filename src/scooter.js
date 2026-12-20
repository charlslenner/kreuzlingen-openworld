import { MathUtils, Vector3 } from 'three'
import { SCOOTER } from './config.js'
import { terrain, worldY } from './terrain.js'
import { angle } from './scooterRoute.js'
import { floorHeight, alignVehicle } from './roadSurface.js'

export const VEHICLE_STATE=Object.freeze({
  PARKED:'PARKED', NPC_DRIVING:'NPC_DRIVING', PLAYER_DRIVING:'PLAYER_DRIVING'
})
const {PARKED,PLAYER_DRIVING}=VEHICLE_STATE
const {halfWidth,halfLength,height,wheelbase,tyreRadius}=SCOOTER
const shape=[[-halfWidth,-halfLength],[halfWidth,-halfLength],
  [halfWidth,halfLength],[-halfWidth,halfLength]]
export const scooterSide=.8

export class Scooter {
  position=new Vector3()
  velocity=new Vector3()
  state=PARKED
  speed=0
  roll=0
  pitch=0
  bank=0
  lean=0
  steer=0
  footprint=shape.map(()=>[0,0])
  indexedAt={x:Infinity,z:Infinity}

  constructor(world,start,owner) {
    this.world=world
    this.owner=owner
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
    this.lean=this.steer=0
    this.setState(PLAYER_DRIVING,PARKED)
  }

  syncFootprint() {
    if(this.state===PLAYER_DRIVING) return
    alignVehicle(this,SCOOTER)
    for(const [i,[u,v]] of shape.entries()) {
      const {x,z}=this.point(u,v)
      this.footprint[i][0]=x
      this.footprint[i][1]=z
    }
    if(Math.hypot(this.x-this.indexedAt.x,this.z-this.indexedAt.z)<.75) return
    this.removeFootprint?.()
    const y=this.position.y
    this.removeFootprint=this.world.add(this.footprint,y+height,y,this.owner)
    this.indexedAt.x=this.x
    this.indexedAt.z=this.z
  }

  stop() {
    this.speed=0
    this.velocity.set(0,0,0)
  }

  update(dt,{gas,brake,steer},chunks,blocked) {
    const {playerTopSpeed,playerAcceleration,playerBraking}=SCOOTER
    const target=gas && !brake ? playerTopSpeed : 0
    const acceleration=brake ? playerBraking : gas ? playerAcceleration : .9+.07*this.speed
    const steps=Math.max(1,Math.ceil(dt*Math.min(playerTopSpeed,this.speed+playerAcceleration*dt)/.075))
    const h=dt/steps
    for(let i=0;i<steps;i++) {
      this.speed+=MathUtils.clamp(target-this.speed,-acceleration*h,acceleration*h)
      const lock=.64/(1+(this.speed/5.8)**2)
      this.steer=MathUtils.damp(this.steer,-steer*lock,11,h)
      if(!this.speed) continue
      const travel=this.speed*h, turn=travel*Math.tan(this.steer)/wheelbase
      const heading=this.yaw+.5*turn
      const x=this.x+travel*Math.sin(heading),z=this.z+travel*Math.cos(heading),yaw=this.yaw+turn
      const y=floorHeight(x,z,this.position.y)
      if(Math.abs(y-this.position.y)>.45 || (chunks && !chunks.ready(x,z,1.2)) ||
         !this.world.clearBox(x,z,yaw,halfWidth+.04,halfLength+.04,1.65,this.owner,y) ||
         blocked?.(x,z,yaw)) {
        this.stop()
        break
      }
      this.position.set(x,y,z)
      this.yaw=yaw
      this.roll=(this.roll+travel/tyreRadius)%(2*Math.PI)
    }
    const lean=MathUtils.clamp(-Math.atan(this.speed**2*Math.tan(this.steer)/(9.81*wheelbase)),-.32,.32)
    this.lean=MathUtils.damp(this.lean,lean,8,dt)
    alignVehicle(this,SCOOTER)
    this.velocity.set(Math.sin(this.yaw)*this.speed,-Math.sin(this.pitch)*this.speed,Math.cos(this.yaw)*this.speed)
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
    x,z,
    yaw:point.yaw+angle(yaw-point.yaw)*blend,blend,lift,side:point.side,
    y:MathUtils.lerp(terrain(point.x,point.z)+(point.y??bike.position.y),
      bike.contact-seatZ*Math.sin(bike.pitch),blend)-terrain(x,z),
    pitch:-bike.pitch*blend,lean:bike.lean+bike.bank*blend,steer:bike.steer
  }
}
