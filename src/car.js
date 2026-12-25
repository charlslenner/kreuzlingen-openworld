import { MathUtils, Vector3 } from 'three'
import { CAR } from './config.js'
import { alignVehicle } from './roadSurface.js'
import { advance, steerWheel, beginMotion, finishMotion, resetMotion } from './driving.js'

const approach=(v,target,amount)=>v+MathUtils.clamp(target-v,-amount,amount)

export class Car {
  position=new Vector3()
  velocity=new Vector3()
  owner=this

  constructor(spec=CAR) {
    this.spec=spec
    this.reset()
  }

  reset() {
    const {x,z,yaw}=this.spec.parking??CAR.parking
    this.position.set(x,0,z)
    this.yaw=yaw
    this.roll=0
    alignVehicle(this,this.spec)
    this.stop()
  }

  stop() {
    resetMotion(this)
    this.velocity.set(0,0,0)
    this.speed=this.steer=this.reverseDelay=0
    this.slip=this.yawRate=this.bodyPitch=this.bodyRoll=this.impact=0
    this.braking=this.throttle=false
  }

  point(u,v) {
    const c=Math.cos(this.yaw), s=Math.sin(this.yaw)
    return [this.position.x+u*c+v*s,this.position.z-u*s+v*c]
  }

  footprint() {
    const {halfWidth:w,halfLength:d}=this.spec
    return [this.point(-w,-d),this.point(w,-d),this.point(w,d),this.point(-w,d)]
  }

  // Der Umriss bleibt im 10-m-Raster. Die Sicherheitszone von 9 m
  // erlaubt eine neue Zuordnung erst nach einer grösseren Verschiebung.
  syncFootprint(world) {
    const {position:p,spec}=this
    const ring=this.ring??=this.footprint()
    const c=Math.cos(this.yaw),s=Math.sin(this.yaw)
    for(let i=0;i<4;i++) {
      const u=(i===0 || i===3?-1:1)*spec.halfWidth,v=(i<2?-1:1)*spec.halfLength
      ring[i][0]=p.x+c*u+s*v
      ring[i][1]=p.z-s*u+c*v
    }
    if(!this.removeFootprint || this.indexedAt.distanceToSquared(p)>1 || Math.abs(this.indexedAt.y-p.y)>.12) {
      this.release?.()
      this.indexedAt??=new Vector3()
      this.indexedAt.copy(p)
      this.release=world.add(ring,p.y+spec.height,p.y,this)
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
    const steps=beginMotion(this,dt),h=dt/steps
    const oldSpeed=this.speed,oldYaw=this.yaw
    this.throttle=!!(gas && !brake && !handbrake)
    for(let i=0;i<steps;i++) {
      if(handbrake || (brake && (this.speed>0 || gas))) {
        this.speed=approach(this.speed,0,(handbrake&&!brake?spec.handbrake:spec.braking)*h)
        this.reverseDelay=.18
      } else if(brake) {
        if(this.reverseDelay>0) this.reverseDelay-=h
        else this.speed=approach(this.speed,-spec.reverseSpeed,spec.reverseAcceleration*h)
      } else if(gas) {
        const power=spec.acceleration*(1-.29*(this.speed/spec.topSpeed)**2)
        this.speed=approach(this.speed,spec.topSpeed,(this.speed<0 ? spec.braking : power)*h)
        this.reverseDelay=0
      } else {
        this.speed=approach(this.speed,0,(1.75+.07*Math.abs(this.speed))*h)
        this.reverseDelay=0
      }
      const drift=handbrake?MathUtils.smoothstep(this.speed,3,11):0
      this.steer=steerWheel(this.steer,steer,this.speed,spec,1+.28*drift,h)
      this.slip=MathUtils.damp(this.slip,drift*steer*.235,drift?8:11,h)
      if(!this.speed && !this.lateral && !this.spin && !this.rebound) continue

      const travel=this.speed*h
      const turn=travel*Math.tan(this.steer)/spec.wheelbase
      if(!advance(this,world,chunks,spec,-travel,turn,this.slip,null,h)) {
        this.impact=Math.max(this.impact,Math.abs(this.speed))
        this.lateral=this.spin=this.speed=this.slip=this.reverseDelay=0
        break
      }
      this.roll=(this.roll-travel/spec.tyreRadius)%(2*Math.PI)
    }
    this.braking=!!(handbrake || brake && this.speed>=0 || gas && this.speed<0)
    finishMotion(this,dt,oldYaw,world)
    const pitch=MathUtils.clamp((this.speed-oldSpeed)/dt*.0025,-.045,.029)
    this.bodyPitch=MathUtils.damp(this.bodyPitch,pitch,10,dt)
    this.bodyRoll=MathUtils.damp(this.bodyRoll,MathUtils.clamp(-this.yawRate*this.speed*.003+this.rollKick,-.043,.043),9,dt)
    this.settling ||= Math.abs(this.bodyPitch)+Math.abs(this.bodyRoll)>.0002
  }
}
