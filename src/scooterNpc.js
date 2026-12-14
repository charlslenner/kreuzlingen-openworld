import { MathUtils } from 'three'
import { BODY } from './player.js'
import { CAR, SCOOTER } from './config.js'
import { angle, scooterTrip } from './scooterRoute.js'
import { createScooterModels, riderSeatZ } from './scooterModel.js'

const {halfWidth,halfLength}=SCOOTER
const approach=(value,target,step)=>value+MathUtils.clamp(target-value,-step,step)
const near=(a,b,range)=>(a.x-b.x)**2+(a.z-b.z)**2<range**2
const mix=MathUtils.lerp
const mountedOffset=.8
const rideShape=[[-halfWidth,-halfLength],[halfWidth,-halfLength],
  [halfWidth,halfLength],[-halfWidth,halfLength]]

// The route is validated against the same permanent and streamed colliders
// as the player. One actor owns its state and footprint for the entire session.
export class ScooterTrip {
  constructor(world,{trip=scooterTrip,random=Math.random}={}) {
    this.world=world
    this.random=random
    this.trip=trip
    this.bike={...trip.outbound.start,roll:0,steer:0,lean:0}
    const [[x,z]]=trip.homeWalk
    this.rider={x,z,y:0,yaw:0,phase:0,gait:0,blend:0,swing:0,idle:0}
    this.pose={}
    this.footprint=rideShape.map(()=>[0,0])
    this.indexedAt={x:Infinity,z:Infinity}
    this.syncFootprint()
    this.enter('AT_HOME',SCOOTER.firstDeparture)
  }

  enter(state,wait=0) {
    this.state=state
    this.time=0
    this.wait=wait
  }

  walkTo(state,points,reverse=false) {
    this.enter(state)
    this.walk=reverse?[...points].reverse():points
    this.nextPoint=1
  }

  waitBetween([min,max]) {
    return mix(min,max,this.random())
  }

  syncFootprint() {
    const {x,z,yaw}=this.bike, c=Math.cos(yaw),s=Math.sin(yaw)
    for(const [i,[u,v]] of rideShape.entries()) {
      this.footprint[i][0]=x+c*u+s*v
      this.footprint[i][1]=z-s*u+c*v
    }
    if(near(this.bike,this.indexedAt,.75)) return
    this.removeFootprint?.()
    this.removeFootprint=this.world.add(this.footprint,1.38,0,this)
    this.indexedAt.x=x
    this.indexedAt.z=z
  }

  // Both live actors are checked explicitly, including the car while it is
  // being driven and therefore absent from the parked-car collision index.
  occupied(x,z,radius,player,car) {
    if(player && player.y<1.65 &&
       (x-player.x)**2+(z-player.z)**2<(radius+BODY)**2) return true
    if(!car) return false
    const dx=x-car.position.x,dz=z-car.position.z
    if(dx*dx+dz*dz>(3+radius)**2) return false
    const c=Math.cos(car.yaw),s=Math.sin(car.yaw)
    const u=Math.max(0,Math.abs(dx*c-dz*s)-CAR.halfWidth)
    const v=Math.max(0,Math.abs(dx*s+dz*c)-CAR.halfLength)
    return u*u+v*v<radius*radius
  }

  walkStep(dt,player,car) {
    const [x,z]=this.walk[this.nextPoint],p=this.rider
    const dx=x-p.x,dz=z-p.z
    const gap=Math.hypot(dx,dz), step=Math.min(gap,SCOOTER.walkSpeed*dt)
    const yaw=Math.atan2(dx,dz)
    const nextX=p.x+dx*step/(gap||1), nextZ=p.z+dz*step/(gap||1)
    p.yaw+=MathUtils.clamp(angle(yaw-p.yaw),-8*dt,8*dt)
    // Rounded pedestrian clearance also makes the approaching rider yield.
    if(this.occupied(nextX,nextZ,.25,player,car) ||
       !this.world.clearBox(nextX,nextZ,0,.23,.23,1.8,this)) return false
    p.x=nextX
    p.z=nextZ
    p.phase=(p.phase+step*5.65)%(2*Math.PI)
    p.gait=Math.min(1,p.gait+dt*7)
    this.walking=true
    if(step>=gap) this.nextPoint++
    return this.nextPoint>=this.walk.length
  }

  startRide(returning) {
    this.route=returning?this.trip.inbound:this.trip.outbound
    this.distance=0
    this.speed=0
    this.enter(returning?'DRIVE_HOME':'DRIVE_TO_TAMOIL')
  }

  mounting(state) {
    this.standingYaw=this.rider.yaw
    this.enter(state)
  }

  onBike(blend,swing=0,dismounting=false) {
    const b=this.bike, p=this.rider
    const yaw=b.yaw
    const side=-mountedOffset*(1-blend), fore=riderSeatZ*blend
    p.x=b.x+side*Math.cos(yaw)+fore*Math.sin(yaw)
    p.z=b.z-side*Math.sin(yaw)+fore*Math.cos(yaw)
    p.y=.06*swing
    p.yaw=yaw
    if(blend<1) {
      const standing=dismounting?yaw-Math.PI/2:this.standingYaw
      p.yaw=standing+angle(yaw-standing)*blend
    }
    p.blend=blend
    p.swing=swing
    p.gait=0
    p.steer=b.steer*blend
  }

  clearRide(pose,player,car) {
    const {x,z,yaw}=pose
    // Two overlapping discs approximate the scooter around moving actors.
    const dx=.56*Math.sin(yaw), dz=.56*Math.cos(yaw)
    return !this.occupied(x+dx,z+dz,.52,player,car) &&
      !this.occupied(x-dx,z-dz,.52,player,car)
  }

  rideStep(dt,player,car) {
    const {route,distance,bike,pose}=this
    const remaining=route.length-distance
    route.sample(distance+Math.min(.09,remaining/2),pose)
    let target=pose.limit
    const playerClose=player && near(bike,player,27) ? player : null
    const carClose=car && near(bike,car.position,27) ? car : null
    if(playerClose || carClose) {
      const horizon=1+this.speed**2/(2*SCOOTER.braking)
      for(let d=.35;d<horizon+.35 && distance+d<=route.length;d+=.35) {
        route.sample(distance+d,pose)
        if(this.clearRide(pose,playerClose,carClose)) continue
        target=Math.min(target,Math.sqrt(2*SCOOTER.braking*Math.max(0,d-.65)))
        break
      }
    }
    this.speed=approach(this.speed,target,(target<this.speed?SCOOTER.braking:SCOOTER.acceleration)*dt)
    // When the braking profile reaches zero at the route end, creep the last
    // few centimetres. An occupied endpoint still blocks the swept step.
    const step=Math.min(remaining,Math.max(remaining<=.12 && target>0 ? .14 : 0,this.speed)*dt)
    route.sample(distance+step,pose)
    if(!step || !this.clearRide(pose,playerClose,carClose) ||
       !this.world.clearBox(pose.x,pose.z,pose.yaw,halfWidth,halfLength,1.64,this)) {
      this.speed=0
      bike.lean=MathUtils.damp(bike.lean,0,7,dt)
      this.onBike(1)
      return false
    }
    this.distance+=step
    bike.x=pose.x
    bike.z=pose.z
    bike.yaw=pose.yaw
    bike.roll=(bike.roll+step/SCOOTER.tyreRadius)%(2*Math.PI)
    const lean=MathUtils.clamp(-Math.atan(this.speed**2*pose.bend/9.81),-.25,.25)
    bike.lean=MathUtils.damp(bike.lean,lean,7,dt)
    bike.steer=MathUtils.damp(bike.steer,MathUtils.clamp(pose.bend*1.27,-.38,.38),8,dt)
    this.syncFootprint()
    this.onBike(1)
    return step>=remaining
  }

  update(dt,player,car) {
    this.time+=dt
    const p=this.rider
    this.walking=false
    p.idle=Math.sin(this.time*.9)
    switch(this.state) {
      case 'AT_HOME':
        if(this.time>=this.wait) this.walkTo('WALK_TO_SCOOTER',this.trip.homeWalk)
        break
      case 'WALK_TO_SCOOTER':
      case 'WALK_BACK_TO_SCOOTER':
        if(this.walkStep(dt,player,car)) this.mounting(this.state==='WALK_TO_SCOOTER'?'MOUNT_SCOOTER':'MOUNT_HOMEWARD')
        break
      case 'MOUNT_SCOOTER':
      case 'MOUNT_HOMEWARD': {
        const t=MathUtils.clamp(this.time/1.15,0,1)
        this.onBike(MathUtils.smoothstep(t,0,1),(4*t*(1-t))**2)
        if(t===1) this.startRide(this.state==='MOUNT_HOMEWARD')
        break
      }
      case 'DRIVE_TO_TAMOIL':
      case 'PARK_AT_TAMOIL':
      case 'DRIVE_HOME':
      case 'PARK_AT_HOME': {
        const home=this.route===this.trip.inbound
        if(this.rideStep(dt,player,car)) {
          this.speed=0
          this.enter(home?'DISMOUNT_AT_HOME':'DISMOUNT_SCOOTER')
        } else if(this.route.length-this.distance<8 &&
                  this.state.startsWith('DRIVE')) this.enter(home?'PARK_AT_HOME':'PARK_AT_TAMOIL')
        break
      }
      case 'DISMOUNT_SCOOTER':
      case 'DISMOUNT_AT_HOME': {
        const t=MathUtils.clamp(this.time/.95,0,1)
        const {x,z,yaw}=this.bike
        const px=x-mountedOffset*Math.cos(yaw),pz=z+mountedOffset*Math.sin(yaw)
        if(t<1 && this.rider.blend===1 && this.occupied(px,pz,.25,player,car)) {
          this.time=0
          break
        }
        this.bike.lean=MathUtils.damp(this.bike.lean,0,7,dt)
        this.bike.steer=MathUtils.damp(this.bike.steer,0,7,dt)
        this.onBike(1-MathUtils.smoothstep(t,0,1),(4*t*(1-t))**2,true)
        if(t===1) {
          if(this.state==='DISMOUNT_AT_HOME') this.walkTo('WALK_HOME',this.trip.homeWalk,true)
          else this.walkTo('WALK_TO_SHOP',this.trip.shopWalk)
        }
        break
      }
      case 'WALK_TO_SHOP':
        if(this.walkStep(dt,player,car)) this.enter('INSIDE_SHOP',this.waitBetween(SCOOTER.shopWait))
        break
      case 'INSIDE_SHOP':
        p.yaw+=MathUtils.clamp(angle(1.1-p.yaw),-3*dt,3*dt)
        if(this.time>=this.wait) this.walkTo('WALK_BACK_TO_SCOOTER',this.trip.shopWalk,true)
        break
      case 'WALK_HOME':
        if(this.walkStep(dt,player,car)) this.enter('AT_HOME',this.waitBetween(SCOOTER.homeWait))
        break
    }
    if(!this.walking) p.gait=Math.max(0,p.gait-dt*7)
  }
}

export function createScooterNPC(scene,world) {
  const trip=new ScooterTrip(world),models=createScooterModels(scene)
  let pending=0, wasMoving=false, drawn=false

  return {
    update(dt,session) {
      const {subject,driving,player,car}=session
      const close=near(trip.bike,subject.position,SCOOTER.view+10)
      // Keep the timetable running offscreen without touching model matrices.
      // Substeps bound travel through thin colliders even on the distant tick.
      pending+=dt
      if(close || pending>=.20) {
        const limit=close || near(trip.bike,car.position,27) ? .04 : .10
        while(pending>1e-8) {
          const step=Math.min(limit,pending)
          trip.update(step,driving?null:player.position,car)
          pending-=step
        }
      }
    },
    draw(position) {
      const {bike,rider,state}=trip
      const moved=state!=='AT_HOME',visible=near(bike,position,SCOOTER.view)
      const changed=visible!==models.scooter.visible || moved!==wasMoving
      models.scooter.visible=visible
      models.rider.visible=visible && moved
      wasMoving=moved
      if(visible && (moved || changed || !drawn)) {
        models.draw(bike,rider)
        drawn=true
      }
    },
    needsRender(position,camera,screen) {
      if(trip.state==='AT_HOME') return models.rider.visible
      if(!near(trip.bike,position,SCOOTER.view)) return models.scooter.visible
      // The rider and scooter can be on opposite sides of the shop front.
      for(const {x,z} of [trip.bike,trip.rider]) {
        screen.set(x,.9,z).project(camera)
        if(Math.abs(screen.x)<1.3 && Math.abs(screen.y)<1.45 && Math.abs(screen.z)<1) return true
      }
      return false
    }
  }
}
