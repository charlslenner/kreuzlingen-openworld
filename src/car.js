import { MathUtils, Vector3 } from 'three'
import { CAR } from './config.js'
import { floorHeight, alignVehicle } from './roadSurface.js'

const approach=(v,target,amount)=>v+MathUtils.clamp(target-v,-amount,amount)

export class Car {
  position=new Vector3()
  velocity=new Vector3()

  constructor() { this.reset() }

  reset() {
    const {x,z,yaw}=CAR.parking
    this.position.set(x,0,z)
    this.yaw=yaw
    this.roll=this.pitch=this.bank=this.contact=0
    this.stop()
  }

  stop() {
    this.velocity.set(0,0,0)
    this.speed=this.steer=this.reverseDelay=0
  }

  point(u,v) {
    const c=Math.cos(this.yaw), s=Math.sin(this.yaw)
    return [this.position.x+u*c+v*s,this.position.z-u*s+v*c]
  }

  footprint() {
    const {halfWidth:w,halfLength:d}=CAR
    return [this.point(-w,-d),this.point(w,-d),this.point(w,d),this.point(-w,d)]
  }

  update(dt,{gas,brake,steer},world,chunks) {
    // Bound translation to 8 cm at maximum speed, even on a long frame.
    const limit=Math.min(CAR.topSpeed,Math.abs(this.speed)+14*dt)
    const steps=Math.max(1,Math.ceil(dt*limit/.08)), h=dt/steps
    for(let i=0;i<steps;i++) {
      if(brake && (this.speed>0 || gas)) {
        this.speed=approach(this.speed,0,14*h)
        this.reverseDelay=.23
      } else if(brake) {
        if(this.reverseDelay>0) this.reverseDelay-=h
        else this.speed=approach(this.speed,-CAR.reverseSpeed,5*h)
      } else if(gas) {
        this.speed=approach(this.speed,CAR.topSpeed,(this.speed<0 ? 14 : 8)*h)
        this.reverseDelay=0
      } else {
        this.speed=approach(this.speed,0,(1.75+.07*Math.abs(this.speed))*h)
        this.reverseDelay=0
      }
      const lock=.56/(1+(this.speed/10)**2)
      this.steer=MathUtils.damp(this.steer,-steer*lock,9,h)
      if(!this.speed) continue

      const travel=this.speed*h
      const turn=travel*Math.tan(this.steer)/CAR.wheelbase
      const heading=this.yaw+.5*turn
      const x=this.position.x-travel*Math.sin(heading)
      const z=this.position.z-travel*Math.cos(heading)
      const yaw=this.yaw+turn
      const y=floorHeight(x,z,this.position.y)
      // The small extra margin also covers the swept corners during yaw.
      if(Math.abs(y-this.position.y)>.45 || (chunks && !chunks.ready(x,z,Math.hypot(CAR.halfWidth,CAR.halfLength)+.1)) ||
        !world.clearBox(x,z,yaw,CAR.halfWidth+.05,CAR.halfLength+.05,CAR.height,null,y)) {
        this.speed=0
        break
      }
      this.position.set(x,y,z)
      this.yaw=yaw
      this.roll=(this.roll-travel/CAR.tyreRadius)%(2*Math.PI)
    }
    alignVehicle(this,CAR)
    this.velocity.set(-Math.sin(this.yaw)*this.speed,Math.sin(this.pitch)*this.speed,-Math.cos(this.yaw)*this.speed)
  }
}
