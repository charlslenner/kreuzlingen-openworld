import { Player, BODY, HEIGHT } from './player.js'
import { spawn } from './area.js'
import { Car } from './car.js'
import { COMBAT, SCOOTER } from './config.js'
import { access,animateBoarding,boardingSpeed,carPose,doorPoint,inDoorway,startBoarding } from './boarding.js'
import { MathUtils } from 'three'
import { scooterAccess, scooterDismount, scooterPose, VEHICLE_STATE } from './scooter.js'
import { createElectricScooters } from './electricScooter.js'
import { busDoors } from './postBus.js'
import { riderSeatZ } from './scooterModel.js'
import { worldY } from './terrain.js'
import { floorHeight } from './roadSurface.js'
import { resetDamage } from './vehicleDamage.js'
import { resetRoll, wreckExit } from './rollover.js'
import { startBikeCrash,advanceBikeCrash } from './motorcycleCrash.js'
import { A7Progress } from './a7Race.js'
import { Helicopter } from './helicopter.js'
import { descend, jumpOut } from './parachute.js'

export class Session {
  a7Progress=new A7Progress()
  player=new Player()
  car=new Car()
  fleet=[]
  kicks=[]

  constructor(world,follow,input,bike=null,bus=null,employee=null) {
    this.world=world
    this.follow=follow
    this.input=input
    this.bike=bike
    this.employee=employee
    this.buses=Array.isArray(bus)?bus:bus?[bus]:[]
    this.helicopter=new Helicopter(world)
    this.reset()
    this.kicks=createElectricScooters(world)
  }

  get subject() { return this.vehicle ?? this.player }
  get driving() { return this.vehicle!==null }
  get piloting() { return this.vehicle===this.helicopter }
  get passenger() { return this.driving && this.buses.includes(this.vehicle) }
  get bus() { return this.passenger?this.vehicle:this.buses[0] }
  get scootering() { return this.vehicle!==null && this.vehicle===this.bike }

  get kicking() { return !!this.vehicle?.spec?.electric }
  get twoWheels() { return this.scootering || this.kicking }

  park(car=this.car) {
    car.stop(true)
    car.state=car===this.car?'PARKED':'ABANDONED'
    const release=car.syncFootprint(this.world)
    if(car===this.car) this.removeParked=release
  }

  occupied(point) {
    return this.employee?.blocksPlayer(point) || this.people?.occupies(point.x,point.z,BODY)
  }

  cancelTransition() {
    const {transition:t,vehicle:car}=this
    if(!t) return
    this.transition=null
    this.player.righting=0
    if(this.twoWheels) {
      if(t.exiting) this.drawRider(1,0)
      else {
        if(t.raising) this.bike.fall=1
        car.parkPlayer()
      }
    } else {
      car.doorAngle=0
      if(car.driver) {
        car.driver.exit=null
        car.driver.notice=0
      }
      if(t.exiting) {
        this.player.speed=0
        this.player.ride=carPose(car,t.point,1,0)
        car.state='PLAYER_CONTROLLED'
      } else if(car.driver && t.ai) {
        car.ai=true
        car.state=t.state
        car.syncFootprint(this.world)
      } else this.park(car)
    }
    if(!t.exiting) {
      this.player.reset(t.from??t.point)
      this.vehicle=null
      this.follow.switchMode(false)
    }
    this.input.setMode(this.driving,this.twoWheels)
  }

  reset() {
    this.a7Progress.reset()
    this.helicopter.reset()
    this.cancelTransition()
    if(this.fleet.includes(this.vehicle)) this.park(this.vehicle)
    this.people?.reset()
    if(this.scootering) this.bike.parkPlayer()
    for(const kick of this.kicks) kick.reset()
    if(this.bike?.fall && this.bike.state===VEHICLE_STATE.PARKED) {
      this.bike.stop()
      this.bike.fall=0
      this.bike.crashing=false
      this.bike.syncFootprint()
    }
    this.player.crash=null
    this.player.hp=COMBAT.health
    this.player.down=this.player.hurt=0
    this.player.righting=0
    this.removeParked?.()
    this.exitRequested=false
    this.player.reset(spawn)
    this.car.reset()
    for(const v of [this.car,this.bike,...this.fleet]) if(v) {
      resetDamage(v)
      if(v.rollover) {
        resetRoll(v,this.world)
        v.syncFootprint(this.world)
      }
    }
    this.effects?.reset()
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

  canEnter(car=this.car) {
    return !!access(this,car)
  }

  scooterEntry(bike=this.bike) {
    if(this.driving || bike?.state!==VEHICLE_STATE.PARKED || !this.player.grounded) return null
    const {position}=this.player
    if((position.x-bike.x)**2+(position.z-bike.z)**2>2.4**2 || this.aboveFloor()>.2) return null
    if(bike.crashing || bike.fall && !this.canRaise()) return null
    if(!bike.fall && boardingSpeed(bike)>.025) return null
    if(bike.spec.electric && !this.world.clearBox(bike.x,bike.z,bike.yaw,bike.spec.halfWidth,
        bike.spec.halfLength,bike.spec.riderHeight,bike,bike.position.y)) return null
    if(Math.abs(worldY(position)-worldY(bike.position))>.3) return null
    const approach=side=>{
      const p=scooterAccess(this.world,bike,position,side,HEIGHT,BODY)
      if(!p || bike.spec.electric && (this.occupied(p) ||
          !scooterDismount(this.world,bike,side,HEIGHT,BODY))) return null
      return p
    }
    const left=approach(-1),right=approach(1)
    if(!left || !right) return left ?? right
    return Math.hypot(position.x-left.x,position.z-left.z) <
      Math.hypot(position.x-right.x,position.z-right.z) ? left : right
  }

  canRaise() {
    const b=this.bike
    return boardingSpeed(b)<.05 && this.world.clearBox(b.x,b.z,b.yaw,
      SCOOTER.halfWidth,SCOOTER.halfLength,SCOOTER.riderHeight,b.owner,b.position.y)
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
      if(!this.occupied(point) &&
        this.world.clearBox(mid.x,mid.z,this.bus.yaw,(offset-1.4)/2+BODY+.07,BODY+.05,HEIGHT,this.bus,y))
        return point
    }
    return null
  }

  entry() {
    if(this.driving || this.player.parachute || this.player.crash || this.player.down) return null
    for(const bus of this.buses) if(this.canBoard(bus)) return bus
    const p=this.player.position
    let best=null,distance=Infinity
    const consider=(vehicle,point)=>{
      if(!point) return
      const d=(p.x-point.x)**2+(p.z-point.z)**2
      if(d<distance) {best=vehicle;distance=d}
    }
    consider(this.helicopter,this.helicopter.door(this,true))
    consider(this.bike,this.scooterEntry())
    for(const kick of this.kicks) consider(kick,this.scooterEntry(kick))
    consider(this.car,access(this,this.car))
    for(const car of this.fleet) consider(car,access(this,car))
    return best
  }

  exitPoint() {
    if(!this.driving || this.transition) return null
    if(this.piloting) return this.helicopter.door(this)
    if(this.passenger) return this.busExit()
    if(this.twoWheels) {
      if(boardingSpeed(this.vehicle)>.025 || this.scootering && this.vehicle.impact>=SCOOTER.crashSpeed) return null
      for(const side of [-1,1]) {
        const point=scooterDismount(this.world,this.vehicle,side,HEIGHT,BODY)
        if(point && !this.occupied(point)) return point
      }
      return null
    }
    const car=this.vehicle
    if(boardingSpeed(car)>car.spec.exitSpeed) return null
    if(car.rollover) return wreckExit(car,this.world,this.chunks,p=>this.occupied(p))
    return doorPoint(this,car,-1,false) ?? doorPoint(this,car,1,false) ??
      (car.disabled?wreckExit(car,this.world,this.chunks,p=>this.occupied(p)):null)
  }

  interact() {
    if(this.transition || this.player.crash || this.player.down) return false
    if(this.player.parachute) {
      this.player.parachute.deploy=true
      return true
    }
    if(this.passenger && !this.bus.accessible) {
      this.exitRequested=!this.exitRequested
      return true
    }
    if(this.driving) {
      const point=this.exitPoint()
      if(!point) return false
      if(this.piloting) {
        const heli=this.helicopter
        this.vehicle=null
        if(heli.grounded) {
          heli.park()
          this.player.reset(point)
          this.input.setMode(false)
          this.follow.switchMode(false)
        } else {
          jumpOut(this.player,heli,point)
          this.input.setMode(false,false,false,'parachute')
          this.follow.switchMode(false,false,false,'parachute')
        }
        return true
      }
      if(this.twoWheels) {
        this.vehicle.stop()
        this.transition={point,time:0,exiting:true}
        this.input.setMode(true,true)
        return true
      }
      if(this.passenger) {
        this.player.reset(point)
        this.vehicle=null
        this.exitRequested=false
        this.input.setMode(false)
        this.follow.reset(this.player)
        return true
      }
      if(point.wreck) {
        // Die Türanimation setzt ein aufrechtes Auto voraus.
        this.park(this.vehicle)
        this.player.reset(point)
        this.vehicle=null
        this.input.setMode(false)
        // Der bisherige Fokus liegt innerhalb des nun festen Wracks.
        this.follow.reset(this.player)
        return true
      }
      startBoarding(this,this.vehicle,point,true)
      this.input.setMode(true)
      return true
    } else {
      const vehicle=this.entry()
      if(!vehicle) return false
      if(vehicle===this.helicopter) {
        this.vehicle=vehicle
        vehicle.board(this.player)
        this.input.setMode(true,false,false,'pilot')
        this.follow.switchMode(true,false,false,'pilot')
        return true
      }
      if(vehicle===this.bike || vehicle.spec?.electric) {
        const {x:tx,z:tz,side}=this.scooterEntry(vehicle)
        if(!vehicle.setState(VEHICLE_STATE.PARKED,VEHICLE_STATE.PLAYER_DRIVING)) return false
        const {x,y,z}=this.player.position
        const from={x,y,z,yaw:this.player.yaw}
        const point={x:tx,y,z:tz,side,yaw:vehicle.cameraYaw-side*Math.PI/(vehicle.fall?2:3)}
        this.transition={from,point,time:0,exiting:false,
          approach:Math.max(vehicle.fall?.23:0,Math.hypot(tx-x,tz-z)/3.3),
          raising:vehicle.fall?SCOOTER.raiseDuration:0}
        this.player.ride=null
      } else if(this.buses.includes(vehicle)) {
        this.player.reset({...vehicle.pose,yaw:vehicle.cameraYaw})
      } else {
        startBoarding(this,vehicle,access(this,vehicle),false)
      }
      this.vehicle=vehicle
    }
    this.input.setMode(this.driving,this.twoWheels,this.passenger)
    this.follow.switchMode(this.driving,this.twoWheels,this.passenger)
    return true
  }

  drawRider(blend,lift) {
    const bike=this.vehicle
    bike.riderBlend=blend
    const point=this.transition?.point ?? {x:bike.x,z:bike.z,side:-1,yaw:bike.cameraYaw}
    const ride=this.player.ride=scooterPose(bike,point,blend,lift,this.kicking?0:riderSeatZ)
    if(this.kicking) ride.electric=true
  }

  updateScooter(dt,chunks) {
    if(this.transition) {
      const {exiting,point,from,approach=0,raising=0}=this.transition
      if(exiting && (!scooterDismount(this.world,this.vehicle,point.side,HEIGHT,BODY) || this.occupied(point))) {
        this.cancelTransition()
        return
      }
      const time=this.transition.time+=dt
      if(time<approach) {
        const k=time/approach
        this.player.position.lerpVectors(from,point,k)
        this.player.yaw=from.yaw+Math.atan2(Math.sin(point.yaw-from.yaw),Math.cos(point.yaw-from.yaw))*k
        this.player.speed=2.6
        this.player.phase=time*10
        return
      }
      if(raising && time<approach+raising) {
        if(!this.canRaise() || this.occupied(point)) {
          this.cancelTransition()
          return
        }
        const k=(time-approach)/raising
        this.player.position.copy(point)
        this.player.yaw=point.yaw
        this.player.speed=0
        this.player.righting=k
        this.vehicle.fall=1-MathUtils.smoothstep(k,.25,.87)
        return
      }
      if(raising) {
        this.vehicle.fall=0
        this.player.righting=0
      }
      const t=Math.min(1,(time-approach-raising)/(this.kicking?.52:.84))
      const eased=MathUtils.smoothstep(t,0,1)
      this.drawRider(exiting?1-eased:eased,Math.sin(Math.PI*t))
      if(t===1) {
        this.transition=null
        if(!exiting && !this.follow.looking && !this.follow.delay) this.follow.alignCar=true
        this.input.setMode(!exiting,!exiting)
        if(exiting) {
          this.vehicle.parkPlayer()
          this.player.reset(point)
          this.player.ride=null
          this.vehicle=null
          this.follow.switchMode(false)
        }
      }
      return
    }
    if(this.scootering && startBikeCrash(this,chunks)) {
      advanceBikeCrash(this,dt,chunks)
      return
    }
    this.vehicle.update(dt,this.input.drive(),chunks,this.scooterBlocked)
    this.drawRider(1,0)
  }

  updateProgress(dt) {
    const driving=this.driving&&!this.piloting&&!this.passenger&&!this.transition&&!this.kicking&&!this.player.crash&&
      !this.vehicle.disabled&&!this.vehicle.rollover
    this.a7Progress.update(dt,driving?this.vehicle:null)
  }

  update(dt,chunks) {
    this.chunks=chunks
    this.helicopter.update(dt,this,chunks)
    this.move(dt,chunks)
    this.updateProgress(dt)
  }

  move(dt,chunks) {
    if(this.piloting) return
    if(this.player.parachute) return descend(dt,this,chunks)
    if(this.player.crash) return advanceBikeCrash(this,dt,chunks)
    if(this.passenger) {
      if(this.exitRequested && this.bus.accessible) this.interact()
      return
    }
    if(this.twoWheels) this.updateScooter(dt,chunks)
    else if(this.transition) animateBoarding(this,dt,chunks)
    else if(this.driving) {
      this.vehicle.update(dt,this.input.drive(),this.world,chunks)
      this.syncRider()
    }
    else this.player.update(dt,this.input,this.follow.movementYaw(this.input.axes()),this.world,this.employee,this.people,chunks)
  }

  syncRider() {
    if(this.transition || !this.driving || this.passenger || this.piloting) return
    if(this.twoWheels) this.drawRider(1,0)
    else this.player.ride=carPose(this.vehicle,this.vehicle.position,1,0)
  }

  blocksPedestrian(x,z) {
    if(!this.vehicle || this.passenger) return false
    if(this.piloting) return this.helicopter.altitude<2 &&
      Math.hypot(x-this.vehicle.position.x,z-this.vehicle.position.z)<2.3
    if(this.transition) {
      const p=this.transition.point
      if(Math.hypot(x-p.x,z-p.z)<BODY+.26) return true
      if(!this.twoWheels && inDoorway(this.vehicle,p.side,x,z,.26,!!this.vehicle.driver)) return true
    }
    const {position,yaw}=this.vehicle, dims=this.vehicle.rollover??this.vehicle.spec
    const dx=x-position.x,dz=z-position.z
    if(dx*dx+dz*dz>9) return false
    const c=Math.cos(yaw),s=Math.sin(yaw)
    return Math.abs(dx*c-dz*s)<dims.halfWidth+.26 && Math.abs(dx*s+dz*c)<dims.halfLength+.26
  }
}
