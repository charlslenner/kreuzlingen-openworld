import { MathUtils, Vector3 } from 'three'
import { DYNAMICS, SCOOTER } from './config.js'
import { terrain, worldY } from './terrain.js'
import { angle } from './scooterRoute.js'
import { floorHeight, alignVehicle } from './roadSurface.js'
import { advance, steerWheel, beginMotion, motionSteps, sampleWheels, finishMotion, resetMotion, driveSpeed } from './driving.js'
import { roadGrip } from './surfaceType.js'
import { resetDamage } from './vehicleDamage.js'

export const VEHICLE_STATE=Object.freeze({
  PARKED:'PARKED', NPC_DRIVING:'NPC_DRIVING', PLAYER_DRIVING:'PLAYER_DRIVING'
})
const {PARKED,PLAYER_DRIVING}=VEHICLE_STATE
const corners=[[-1,-1],[1,-1],[1,1],[-1,1]]
export const scooterSide=.8

export class Scooter {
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
  footprint=corners.map(()=>[0,0])
  indexedAt={x:Infinity,z:Infinity}

  constructor(world,start,owner,spec=SCOOTER) {
    this.spec=spec
    resetMotion(this)
    this.world=world
    this.owner=owner??this
    this.stand=start
    this.position.set(start.x,start.y??(spec.parking?floorHeight(start.x,start.z):0),start.z)
    this.yaw=start.yaw
    this.syncFootprint()
  }

  // Nur für die frei verfügbaren Maschinen. Das rote Motorrad bleibt
  // auch bei einem Spielreset in der Obhut seines Fahrers.
  reset() {
    this.stop()
    resetDamage(this)
    this.state=PARKED
    this.fall=this.lean=this.steer=this.riderBlend=this.roll=this.frontOffset=0
    this.crashing=false
    const {x,z,yaw}=this.stand
    this.yaw=yaw
    this.position.set(x,floorHeight(x,z),z)
    this.indexedAt.x=Infinity
    this.spring=null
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
    const down=this.fall>0
    if(this.state===PARKED && this.x===this.footX && this.z===this.footZ &&
        this.yaw===this.footYaw && this.position.y===this.footY && this.indexedAt.down===down &&
        this.removeFootprint && Number.isFinite(this.indexedAt.x)) return
    this.footX=this.x
    this.footZ=this.z
    this.footY=this.position.y
    this.footYaw=this.yaw
    if(this.state!==PARKED || this.spring?.x!==this.x || this.spring?.z!==this.z)
      alignVehicle(this,this.spec,this.world)
    const {height,halfWidth,halfLength}=this.spec
    for(const [i,[u,v]] of corners.entries()) {
      const {x,z}=this.point(u*(down?this.spec.fallenHalfWidth:halfWidth),v*halfLength)
      this.footprint[i][0]=x
      this.footprint[i][1]=z
    }
    if(down===this.indexedAt.down && Math.abs(this.indexedAt.y-this.position.y)<.12 &&
       Math.hypot(this.x-this.indexedAt.x,this.z-this.indexedAt.z)<.75) return
    this.removeFootprint?.()
    const y=this.position.y
    this.removeFootprint=this.world.add(this.footprint,y+(down?this.spec.fallenHeight:height),y,this.owner,false,undefined,false,true)
    this.indexedAt.down=down
    this.indexedAt.x=this.x
    this.indexedAt.y=y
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
    const {spec}=this,{wheelbase,tyreRadius}=spec
    const sliding=this.fall>0 && this.state===PARKED
    this.throttle=!sliding && !!gas && !brake
    const oldYaw=this.yaw
    beginMotion(this,dt)
    const tick=1/DYNAMICS.frequency
    motion: for(let t=0;t<dt-1e-9;t+=tick) {
      const span=Math.min(tick,dt-t),yaw=this.yaw
      const steps=motionSteps(this,span),h=span/steps
      for(let i=0;i<steps;i++) {
        if(sliding) {
          // Auf der Verkleidung rutscht das Motorrad mit seinem Restimpuls
          // weiter. Die gleiche Kollisionsprüfung begrenzt jeden Teilschritt.
          const friction=spec.slideFriction*h
          this.speed-=MathUtils.clamp(this.speed,-friction,friction)
          const fallen=this.fallenSpec??={...spec,halfWidth:spec.fallenHalfWidth,riderHeight:spec.fallenHeight}
          if(!advance(this,this.world,chunks,fallen,this.speed*h,0,blocked,h)) break motion
          continue
        }
        // Erst die Fahrt abbremsen. Steht das Motorrad schon an einem
        // Hindernis, kann der Fahrer sofort mit beiden Füssen schieben.
        const road=roadGrip(this,chunks)
        this.roadGrip=road.grip
        driveSpeed(this,h,road,gas,brake)
        this.steer=steerWheel(this,steer,h)
        if(!this.speed && !this.lateral && !this.spin && !this.rebound) {
          this.bikeTurn=this.tyreSlip=0
          continue
        }
        const travel=this.speed*h,request=this.speed*Math.tan(this.steer)/wheelbase
        const cap=spec.lateralGrip*road.grip/Math.max(1,Math.abs(this.speed))
        const goal=MathUtils.clamp(request,-cap,cap)
        // Beim Schieben bleibt der Lenker direkt. Bei Fahrt folgt die Maschine
        // dem Kurvenwunsch mit Massenträgheit und begrenzter Querbeschleunigung.
        const pace=spec.electric?0:MathUtils.smoothstep(this.speed,3,10)
        this.bikeTurn=this.airborne?0:MathUtils.lerp(goal,MathUtils.damp(this.bikeTurn,
          goal,DYNAMICS.bikeTurnRate*(goal*this.bikeTurn<0?1.4:1),h),pace)
        const turn=MathUtils.clamp(this.bikeTurn,-cap,cap)*h
        this.tyreSlip=MathUtils.smoothstep(Math.abs(request)/cap,.91,1.55)
        if(!advance(this,this.world,chunks,spec,travel,turn,blocked,h)) break motion
        // Das Vorderrad legt in engen Kurven einen längeren Weg zurück.
        if(travel) {
          const ratio=Math.sqrt(1+(turn*wheelbase/travel)**2)
          this.frontOffset=(this.frontOffset+travel*(ratio-1)/tyreRadius)%(2*Math.PI)
        }
        this.roll=(this.roll+travel/tyreRadius)%(2*Math.PI)
        if(travel<0) this.pushPhase=(this.pushPhase-travel*2*Math.PI/spec.pushStride)%(2*Math.PI)
      }
      sampleWheels(this,this.world)
      const rate=(this.yaw-yaw)/span
      const lean=-spec.maxLean*Math.tanh(this.speed*rate/10.5)*MathUtils.smoothstep(this.speed,.5,3)
      const rising=Math.abs(lean)<Math.abs(this.lean) || lean*this.lean<0
      this.lean=MathUtils.damp(this.lean,lean,rising?spec.uprightRate:spec.leanRate,span)
    }
    this.braking=!!(brake && this.speed>=0 || gas && this.speed<0)
    finishMotion(this,dt,oldYaw,this.world)
    this.settling ||= Math.abs(this.lean)>.0002
  }
}

// The existing vehicle interaction uses the same side clearance for both riders.
export function scooterAccess(world,bike,position,side,height,body) {
  const point=bike.point(side*(bike.fall?bike.spec.fallenHalfWidth+body+.08:scooterSide))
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
    x,z,rider:bike.spec.rider,speed:bike.speed,pushPhase:bike.pushPhase,accel:bike.accel,yawRate:bike.yawRate??0,
    impactForward:bike.impactForward,impactSide:bike.impactSide,
    yaw:point.yaw+angle(yaw-point.yaw)*blend,blend,lift,side:point.side,
    y:MathUtils.lerp(terrain(point.x,point.z)+(point.y??bike.position.y),
      bike.contact-seatZ*Math.sin(bike.pitch),blend)-terrain(x,z),
    pitch:-bike.pitch*blend,lean:bike.lean+bike.bank*blend,steer:bike.steer
  }
}
