import { Player, BODY, HEIGHT } from './player.js'
import { spawn } from './area.js'
import { Car } from './car.js'
import { CAR, SCOOTER } from './config.js'
import { MathUtils } from 'three'
import { scooterAccess, scooterDismount, scooterPose, VEHICLE_STATE } from './scooter.js'
import { busDoors } from './postBus.js'
import { riderSeatZ } from './scooterModel.js'
import { worldY } from './terrain.js'
import { floorHeight } from './roadSurface.js'

export class Session {
  player=new Player()
  car=new Car()

  constructor(world,follow,input,bike=null,bus=null,employee=null) {
    this.world=world
    this.follow=follow
    this.input=input
    this.bike=bike
    this.employee=employee
    this.buses=Array.isArray(bus)?bus:bus?[bus]:[]
    this.reset()
  }

  get subject() { return this.vehicle ?? this.player }
  get driving() { return this.vehicle!==null }
  get passenger() { return this.driving && this.buses.includes(this.vehicle) }
  get bus() { return this.passenger?this.vehicle:this.buses[0] }
  get scootering() { return this.vehicle!==null && this.vehicle===this.bike }

  park() {
    this.car.stop()
    const y=this.car.position.y
    this.removeParked=this.world.add(this.car.footprint(),y+CAR.height,y,this.car)
  }

  reset() {
    if(this.scootering) this.bike.parkPlayer()
    this.removeParked?.()
    this.exitRequested=false
    this.player.reset(spawn)
    this.car.reset()
    this.park()
    this.vehicle=null
    this.transition=null
    this.input.setMode(false)
    this.follow.reset(this.player)
  }

  aboveFloor() {
    const {x,y,z}=this.player.position
    return y-floorHeight(x,z,y)
  }

  canEnter() {
    if(this.driving || !this.player.grounded || this.aboveFloor()>.2) return false
    const {position:p}=this.player
    const {position:q,yaw}=this.car
    const dx=p.x-q.x, dz=p.z-q.z
    if(dx*dx+dz*dz>18 || Math.abs(worldY(p)-worldY(q))>.45) return false
    const c=Math.cos(yaw), s=Math.sin(yaw)
    const u=Math.max(0,Math.abs(dx*c-dz*s)-CAR.halfWidth)
    const v=Math.max(0,Math.abs(dx*s+dz*c)-CAR.halfLength)
    // A nearby player behind a wall cannot enter through it.
    return Math.hypot(u,v)<=1.7 && this.world.clearBox(
      (p.x+q.x)/2,(p.z+q.z)/2,Math.atan2(dx,dz),.08,Math.hypot(dx,dz)/2,HEIGHT,this.car,p.y)
  }

  scooterEntry() {
    if(this.driving || this.bike?.state!==VEHICLE_STATE.PARKED ||
       !this.player.grounded || this.aboveFloor()>.2) return null
    const {position}=this.player
    if(Math.abs(worldY(position)-worldY(this.bike.position))>.3) return null
    const left=scooterAccess(this.world,this.bike,position,-1,HEIGHT,BODY)
    const right=scooterAccess(this.world,this.bike,position,1,HEIGHT,BODY)
    if(!left || !right) return left ?? right
    return Math.hypot(position.x-left.x,position.z-left.z) <
      Math.hypot(position.x-right.x,position.z-right.z) ? left : right
  }

  // Nur von der Trottoirseite durch eine offene Tür. Prüfe auch den Weg
  // zwischen Tür und Figur, damit kein Einstieg durch Wände möglich ist.
  canBoard(bus) {
    if(!bus) return this.buses.some(candidate=>this.canBoard(candidate))
    if(this.driving || !bus.accessible ||
       !this.player.grounded || this.aboveFloor()>.2) return false
    const p=this.player.position, {x,z,yaw}=bus.pose
    const side=(p.z-z)*Math.sin(yaw)-(p.x-x)*Math.cos(yaw)
    if(side<(bus.stop?1.42:1.26) || side>(bus.stop?3.42:4)) return false
    return busDoors.some(v=>{
      const q=bus.doorPoint(v,1.38)
      const dx=p.x-q.x,dz=p.z-q.z,d=Math.hypot(dx,dz)
      return d<=2.6 && Math.abs(dx*Math.sin(yaw)+dz*Math.cos(yaw))<1.65 &&
        this.world.clearBox((p.x+q.x)/2,(p.z+q.z)/2,Math.atan2(dx,dz),.15,d/2,HEIGHT,bus,bus.stop ? .16 : 0)
    })
  }

  busExit() {
    if(!this.bus.accessible) return null
    const y=this.bus.stop ? .16 : 0
    const offset=this.bus.stop ? 2.4 : 2.8
    for(const v of busDoors) {
      const mid=this.bus.doorPoint(v,(offset+1.4)/2)
      const point={...this.bus.doorPoint(v,offset),y}
      if(!this.employee?.blocksPlayer(point) &&
        this.world.clearBox(mid.x,mid.z,this.bus.yaw,(offset-1.4)/2+BODY+.07,BODY+.05,HEIGHT,this.bus,y))
        return point
    }
    return null
  }

  entry() {
    for(const bus of this.buses) if(this.canBoard(bus)) return bus
    const scooter=this.scooterEntry(), car=this.canEnter()
    if(scooter && (!car || this.bike.position.distanceToSquared(this.player.position)<
      this.car.position.distanceToSquared(this.player.position))) return this.bike
    return car ? this.car : null
  }

  exitPoint() {
    if(this.passenger) return this.busExit()
    if(this.scootering) {
      if(this.transition || this.bike.speed>.025) return null
      for(const side of [-1,1]) {
        const point=scooterDismount(this.world,this.bike,side,HEIGHT,BODY)
        if(point && !this.employee?.blocksPlayer(point)) return point
      }
      return null
    }
    if(Math.abs(this.car.speed)>CAR.exitSpeed) return null
    // Check both the standing space and the short path from the door.
    for(const side of [-1,1]) for(const v of [CAR.seatZ,.86,-.86,1.6,-1.6]) {
      const [x,z]=this.car.point(side*(CAR.halfWidth+.72),v)
      const [mx,mz]=this.car.point(side*(CAR.halfWidth+.36),v)
      const y=floorHeight(x,z,this.car.position.y)
      if(Math.abs(worldY({x,y,z})-worldY(this.car.position))>.45) continue
      if(!this.employee?.blocksPlayer({x,y,z}) &&
        this.world.clearBox(mx,mz,this.car.yaw,.36+BODY,BODY+.06,HEIGHT,null,y))
        return {x,y,z,yaw:this.car.yaw}
    }
    return null
  }

  interact() {
    if(this.passenger && !this.bus.accessible) {
      this.exitRequested=!this.exitRequested
      return true
    }
    if(this.driving) {
      const point=this.exitPoint()
      if(!point) return false
      if(this.scootering) {
        this.bike.stop()
        this.transition={point,time:0,exiting:true}
        this.input.setMode(true,true)
        return true
      }
      this.player.reset(point)
      if(this.passenger) {
        this.vehicle=null
        this.exitRequested=false
        this.input.setMode(false)
        this.follow.reset(this.player)
        return true
      }
      this.park()
      this.vehicle=null
    } else {
      const vehicle=this.entry()
      if(!vehicle) return false
      if(vehicle===this.bike) {
        const {side}=this.scooterEntry()
        if(!vehicle.setState(VEHICLE_STATE.PARKED,VEHICLE_STATE.PLAYER_DRIVING)) return false
        const {x,y,z}=this.player.position
        this.transition={point:{x,y,z,side,yaw:this.player.yaw},time:0,exiting:false}
        this.drawRider(0,0)
      } else if(this.buses.includes(vehicle)) {
        this.player.reset({...vehicle.pose,yaw:vehicle.cameraYaw})
      } else {
        this.removeParked()
        this.removeParked=null
      }
      this.vehicle=vehicle
    }
    this.input.setMode(this.driving,this.scootering,this.passenger)
    this.follow.switchMode(this.driving,this.scootering,this.passenger)
    return true
  }

  drawRider(blend,lift) {
    this.bike.riderBlend=blend
    const point=this.transition?.point ?? {x:this.bike.x,z:this.bike.z,side:-1,yaw:this.bike.cameraYaw}
    this.player.ride=scooterPose(this.bike,point,blend,lift,riderSeatZ)
  }

  updateScooter(dt,chunks) {
    if(this.transition) {
      const {exiting,point}=this.transition
      const t=Math.min(1,(this.transition.time+=dt)/.85)
      const eased=MathUtils.smoothstep(t,0,1)
      this.drawRider(exiting?1-eased:eased,Math.sin(Math.PI*t))
      if(t===1) {
        this.transition=null
        if(exiting) {
          this.bike.parkPlayer()
          this.player.reset(point)
          this.player.ride=null
          this.vehicle=null
          this.input.setMode(false)
          this.follow.switchMode(false)
        }
      }
      return
    }
    this.bike.update(dt,this.input.drive(),chunks,this.scooterBlocked)
    this.drawRider(1,0)
  }

  update(dt,chunks) {
    if(this.passenger) {
      if(this.exitRequested && this.bus.accessible) this.interact()
      return
    }
    if(this.scootering) this.updateScooter(dt,chunks)
    else if(this.driving) this.car.update(dt,this.input.drive(),this.world,chunks)
    else this.player.update(dt,this.input,this.follow.movementYaw(this.input.axes()),this.world,this.employee)
  }

  blocksPedestrian(x,z) {
    if(!this.vehicle || this.passenger) return false
    if(this.transition?.exiting) {
      const p=this.transition.point
      if(Math.hypot(x-p.x,z-p.z)<BODY+.26) return true
    }
    const {position,yaw}=this.vehicle, dims=this.scootering?SCOOTER:CAR
    const dx=x-position.x,dz=z-position.z
    if(dx*dx+dz*dz>9) return false
    const c=Math.cos(yaw),s=Math.sin(yaw)
    return Math.abs(dx*c-dz*s)<dims.halfWidth+.26 && Math.abs(dx*s+dz*c)<dims.halfLength+.26
  }
}
