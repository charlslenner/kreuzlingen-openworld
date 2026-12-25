import { MathUtils, Vector3 } from 'three'
import { CAR } from './config.js'
import { alignVehicle } from './roadSurface.js'
import { advance, steerWheel } from './driving.js'

const approach=(v,target,amount)=>v+MathUtils.clamp(target-v,-amount,amount)

export class Car {
  position=new Vector3()
  velocity=new Vector3()
  slide=new Vector3()

  constructor() { this.reset() }

  reset() {
    const {x,z,yaw}=CAR.parking
    this.position.set(x,0,z)
    this.yaw=yaw
    this.roll=0
    alignVehicle(this,CAR)
    this.stop()
  }

  stop() {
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
    const {halfWidth:w,halfLength:d}=CAR
    return [this.point(-w,-d),this.point(w,-d),this.point(w,d),this.point(-w,d)]
  }

  update(dt,{gas,brake,steer=0,handbrake=false},world,chunks) {
    if(dt<=0) return
    const limit=Math.min(CAR.topSpeed,Math.abs(this.speed)+CAR.acceleration*dt)
    const steps=Math.max(1,Math.ceil(dt*Math.max(120,limit/.075))), h=dt/steps
    const oldSpeed=this.speed,oldYaw=this.yaw
    this.impact=0
    this.throttle=!!(gas && !brake && !handbrake)
    for(let i=0;i<steps;i++) {
      if(handbrake || (brake && (this.speed>0 || gas))) {
        this.speed=approach(this.speed,0,(handbrake&&!brake?CAR.handbrake:CAR.braking)*h)
        this.reverseDelay=.18
      } else if(brake) {
        if(this.reverseDelay>0) this.reverseDelay-=h
        else this.speed=approach(this.speed,-CAR.reverseSpeed,CAR.reverseAcceleration*h)
      } else if(gas) {
        const power=CAR.acceleration*(1-.29*(this.speed/CAR.topSpeed)**2)
        this.speed=approach(this.speed,CAR.topSpeed,(this.speed<0 ? CAR.braking : power)*h)
        this.reverseDelay=0
      } else {
        this.speed=approach(this.speed,0,(1.75+.07*Math.abs(this.speed))*h)
        this.reverseDelay=0
      }
      const drift=handbrake?MathUtils.smoothstep(this.speed,3,11):0
      this.steer=steerWheel(this.steer,steer,this.speed,CAR,1+.28*drift,h)
      this.slip=MathUtils.damp(this.slip,drift*steer*.235,drift?8:11,h)
      if(!this.speed) continue

      const travel=this.speed*h
      const turn=travel*Math.tan(this.steer)/CAR.wheelbase
      if(!advance(this,world,chunks,CAR,-travel,turn,this.slip)) {
        this.impact=Math.abs(this.speed)
        this.speed=this.slip=0
        break
      }
      this.roll=(this.roll-travel/CAR.tyreRadius)%(2*Math.PI)
    }
    this.braking=!!(handbrake || brake && this.speed>=0 || gas && this.speed<0)
    this.yawRate=(this.yaw-oldYaw)/dt
    const pitch=MathUtils.clamp((this.speed-oldSpeed)/dt*.0025,-.045,.029)
    this.bodyPitch=MathUtils.damp(this.bodyPitch,pitch,10,dt)
    this.bodyRoll=MathUtils.damp(this.bodyRoll,MathUtils.clamp(-this.yawRate*this.speed*.003,-.043,.043),9,dt)
    alignVehicle(this,CAR)
    this.velocity.set(-Math.sin(this.yaw+this.slip)*this.speed,Math.sin(this.pitch)*this.speed,-Math.cos(this.yaw+this.slip)*this.speed)
  }
}
