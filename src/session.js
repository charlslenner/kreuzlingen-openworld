import { Player, BODY, HEIGHT } from './player.js'
import { spawn } from './area.js'
import { Car } from './car.js'
import { CAR } from './config.js'

export class Session {
  player=new Player()
  car=new Car()

  constructor(world,follow,input) {
    this.world=world
    this.follow=follow
    this.input=input
    this.reset()
  }

  get subject() { return this.driving ? this.car : this.player }

  park() {
    this.car.stop()
    this.removeParked=this.world.add(this.car.footprint(),CAR.height,0,this.car)
  }

  reset() {
    this.removeParked?.()
    this.player.reset(spawn)
    this.car.reset()
    this.park()
    this.driving=false
    this.input.setMode(false)
    this.follow.reset(this.player)
  }

  canEnter() {
    if(this.driving || !this.player.grounded || this.player.position.y>.2) return false
    const {position:p}=this.player
    const {position:q,yaw}=this.car
    const dx=p.x-q.x, dz=p.z-q.z
    if(dx*dx+dz*dz>18) return false
    const c=Math.cos(yaw), s=Math.sin(yaw)
    const u=Math.max(0,Math.abs(dx*c-dz*s)-CAR.halfWidth)
    const v=Math.max(0,Math.abs(dx*s+dz*c)-CAR.halfLength)
    // A nearby player behind a wall cannot enter through it.
    return Math.hypot(u,v)<=1.7 && this.world.clearBox(
      (p.x+q.x)/2,(p.z+q.z)/2,Math.atan2(dx,dz),.08,Math.hypot(dx,dz)/2,HEIGHT,this.car)
  }

  exitPoint() {
    if(Math.abs(this.car.speed)>CAR.exitSpeed) return null
    // Check both the standing space and the short path from the door.
    for(const side of [-1,1]) for(const v of [0,.86,-.86,1.6,-1.6]) {
      const [x,z]=this.car.point(side*(CAR.halfWidth+.72),v)
      const [mx,mz]=this.car.point(side*(CAR.halfWidth+.36),v)
      if(this.world.clearBox(mx,mz,this.car.yaw,.36+BODY,BODY+.06,HEIGHT))
        return {x,z,yaw:this.car.yaw}
    }
    return null
  }

  interact() {
    if(this.driving) {
      const point=this.exitPoint()
      if(!point) return false
      this.player.reset(point)
      this.park()
    } else {
      if(!this.canEnter()) return false
      this.removeParked()
      this.removeParked=null
    }
    this.driving=!this.driving
    this.input.setMode(this.driving)
    this.follow.switchMode(this.driving)
    return true
  }

  update(dt,chunks) {
    if(this.driving) this.car.update(dt,this.input.drive(),this.world,chunks)
    else this.player.update(dt,this.input,this.follow.movementYaw(this.input.axes()),this.world)
  }
}
