import { attend } from './attention.js'
import { terrain } from './terrain.js'
import { MathUtils } from 'three'
import { BODY, HEIGHT } from './player.js'
import { BUS, CAR, SCOOTER } from './config.js'
import { angle, scooterTrip } from './scooterRoute.js'
import { createScooterModels, riderSeatZ } from './scooterModel.js'
import { NpcHealth } from './combat.js'
import { personalities } from './personality.js'
import { Scooter, scooterSide, VEHICLE_STATE } from './scooter.js'

const {halfWidth,halfLength,riderHeight}=SCOOTER
const approach=(value,target,step)=>value+MathUtils.clamp(target-value,-step,step)
const near=(a,b,range)=>(a.x-b.x)**2+(a.z-b.z)**2<range**2
const mix=MathUtils.lerp
const {PARKED,NPC_DRIVING,PLAYER_DRIVING}=VEHICLE_STATE

// The route is validated against the same permanent and streamed colliders
// as the player. One actor owns its state and footprint for the entire session.
export class ScooterTrip {
  constructor(world,{trip=scooterTrip,random=Math.random,pedestrianBlocked}={}) {
    this.world=world
    this.random=random
    this.trip=trip
    this.pedestrianBlocked=pedestrianBlocked
    this.bike=new Scooter(world,trip.outbound.start,this)
    const [[x,z]]=trip.homeWalk
    this.rider={x,z,y:0,yaw:0,phase:0,gait:0,blend:0,swing:0,idle:0}
    this.pose={}
    this.health=new NpcHealth(this.rider,{x,z,yaw:0},{personality:personalities.rider,onRespawn:()=>{
      Object.assign(this.rider,{x,z,y:0,yaw:0,gait:0,blend:0,swing:0,steer:0})
      this.enter('AT_HOME',this.waitBetween(SCOOTER.homeWait))
    }})
    this.enter('AT_HOME',SCOOTER.firstDeparture)
  }

  enter(state,wait=0) {
    this.state=this.health.tripState=state
    this.time=0
    this.wait=wait
    this.aisle=null
    this.recoveryChecked=-1
  }

  walkTo(state,points,reverse=false) {
    this.enter(state)
    this.walk=reverse?[...points].reverse():points
    this.nextPoint=1
  }

  waitBetween([min,max]) {
    return mix(min,max,(this.health.routine?.random??this.random)())
  }

  // Both live actors are checked explicitly, including the car while it is
  // being driven and therefore absent from the parked-car collision index.
  occupied(x,z,radius,player,car) {
    if(this.traffic?.(x,z,radius)) return true
    if(this.pedestrianBlocked?.(x,z,radius)) return true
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
    const shop=this.rest?.shop
    if(shop?.session.employee && (this.state==='WALK_TO_SHOP' || this.state==='WALK_BACK_TO_SCOOTER')) {
      this.aisle??={point:{x,z}}
      const {point}=this.aisle
      const oldX=p.x,oldZ=p.z
      if(shop.aisles.walk(this.health,this.aisle,point,dt,SCOOTER.walkSpeed,
        (u,v)=>this.occupied(u,v,.25,player,car))) {
        this.aisle=null
        this.nextPoint++
      }
      this.walking=p.x!==oldX || p.z!==oldZ
      return this.nextPoint>=this.walk.length
    }
    const dx=x-p.x,dz=z-p.z
    const gap=Math.hypot(dx,dz), step=Math.min(gap,SCOOTER.walkSpeed*dt)
    const yaw=Math.atan2(dx,dz)
    const nextX=p.x+dx*step/(gap||1), nextZ=p.z+dz*step/(gap||1)
    p.yaw+=MathUtils.clamp(angle(yaw-p.yaw),-8*dt,8*dt)
    // Rounded pedestrian clearance also makes the approaching rider yield.
    if(this.occupied(nextX,nextZ,.25,player,car) ||
       !this.world.clearBox(nextX,nextZ,0,.23,.23,1.8)) return false
    p.x=nextX
    p.z=nextZ
    p.phase=(p.phase+step*5.65)%(2*Math.PI)
    p.gait=Math.min(1,p.gait+dt*7)
    this.walking=true
    if(step>=gap) this.nextPoint++
    return this.nextPoint>=this.walk.length
  }

  startRide(returning) {
    if(this.bike.state===PLAYER_DRIVING) return
    this.bike.setState(PARKED,NPC_DRIVING)
    this.route=returning?this.trip.inbound:this.trip.outbound
    this.distance=0
    this.speed=0
    this.enter(returning?'DRIVE_HOME':'DRIVE_TO_TAMOIL')
  }

  mounting(state,side=-1,join=null) {
    if(!this.bike.setState(PARKED,NPC_DRIVING)) return false
    this.mountSide=side
    this.join=join
    this.standingYaw=this.rider.yaw
    this.enter(state)
    return true
  }

  onBike(blend,swing=0,dismounting=false) {
    const b=this.bike, p=this.rider
    if(b.fall && !dismounting) {
      b.fall=1-MathUtils.smoothstep(blend,0,.52)
      if(!b.fall) b.syncFootprint()
    }
    const yaw=b.yaw
    const side=(dismounting?-1:this.mountSide??-1)*scooterSide*(1-blend), fore=riderSeatZ*blend
    p.x=b.x+side*Math.cos(yaw)+fore*Math.sin(yaw)
    p.z=b.z-side*Math.sin(yaw)+fore*Math.cos(yaw)
    p.y=.06*swing
    p.yaw=yaw
    if(blend<1) {
      const standing=dismounting?yaw-Math.PI/2:this.standingYaw
      p.yaw=standing+angle(yaw-standing)*blend
    }
    p.side=dismounting?-1:this.mountSide??-1
    p.blend=b.riderBlend=blend
    p.speed=b.speed=this.state==='REJOIN_ROUTE'?b.speed:this.speed??0
    if(!p.speed) b.braking=false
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
    // Vor dem Abbiegen die ganze Querung freihalten. Auf der Gegenfahrbahn
    // wäre es zum Warten zu spät, etwa vor dem ausschwenkenden Postauto.
    this.yielding=false
    let clearance=Infinity
    if(this.waitForGap) {
      const gate=route===this.trip.outbound?2:distance<40?28:route.length-30
      if(distance<=gate && gate-distance<22 && this.waitForGap(gate)) {
        this.yielding=true
        clearance=gate-distance
        target=Math.min(target,Math.sqrt(2*SCOOTER.braking*clearance))
      }
    }
    const playerClose=player && near(bike,player,27) ? player : null
    const carClose=car && near(bike,car.position,27) ? car : null
    if(playerClose || carClose || this.traffic) {
      const horizon=1+this.speed**2/(2*SCOOTER.braking)
      for(let d=.35;d<horizon+.35 && distance+d<=route.length;d+=.35) {
        route.sample(distance+d,pose)
        if(this.clearRide(pose,playerClose,carClose)) continue
        target=Math.min(target,Math.sqrt(2*SCOOTER.braking*Math.max(0,d-.65)))
        break
      }
    }
    bike.braking=target<this.speed-.01
    this.speed=approach(this.speed,target,(target<this.speed?SCOOTER.braking:SCOOTER.acceleration)*dt)
    // When the braking profile reaches zero at the route end, creep the last
    // few centimetres. An occupied endpoint still blocks the swept step.
    const step=Math.min(clearance,remaining,Math.max(remaining<=.12 && target>0 ? .14 : 0,this.speed)*dt)
    route.sample(distance+step,pose)
    if(!step || !this.clearRide(pose,playerClose,carClose) ||
       !this.world.clearBox(pose.x,pose.z,pose.yaw,halfWidth,halfLength,riderHeight,this)) {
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
    bike.steer=MathUtils.damp(bike.steer,MathUtils.clamp(Math.atan(pose.bend*SCOOTER.wheelbase),-.38,.38),8,dt)
    bike.syncFootprint()
    this.onBike(1)
    return step>=remaining
  }

  get target() {
    return this.bike.state!==NPC_DRIVING && (this.state!=='AT_HOME' || this.health.active)
      ? this.health : null
  }

  bikeNearby(returning) {
    const {bike,rider}=this
    if(bike.state!==PARKED || bike.crashing || !near(bike,rider,5)) return false
    const route=returning?this.trip.inbound:this.trip.outbound
    const original=near(bike,route.start,.06) && Math.abs(angle(bike.yaw-route.start.yaw))<.05
    if(original && near(rider,bike.point(-scooterSide),.08))
      return this.mounting(returning?'MOUNT_HOMEWARD':'MOUNT_SCOOTER')
    const key=Math.floor(this.time*3)
    if(this.recoveryChecked===key) return false
    this.recoveryChecked=key
    const pose={}, candidates=[]
    for(let d=0;d<route.length;d+=.75) {
      route.sample(d,pose)
      const gap=Math.hypot(pose.x-bike.x,pose.z-bike.z)
      if(gap<14 && route.length-d>2) candidates.push({...pose,d,gap})
    }
    candidates.sort((a,b)=>a.gap-b.gap)
    const join=original?null:candidates.find(p=>this.clearConnector(p))
    if(!join && !original) return false
    for(const side of [-1,1]) {
      const point=bike.point(side*scooterSide)
      const dx=point.x-rider.x,dz=point.z-rider.z
      if(!this.world.clearBox(rider.x+dx/2,rider.z+dz/2,Math.atan2(dx,dz),.23,
        Math.hypot(dx,dz)/2+.23,HEIGHT)) continue
      if(this.state==='WALK_HOME_WITHOUT_SCOOTER')
        this.resumeWalk={points:[[rider.x,rider.z],...this.walk.slice(this.nextPoint)],index:0}
      this.recover={returning,side,join,x:bike.x,z:bike.z,yaw:bike.yaw}
      this.walkTo('WALK_TO_FOUND_SCOOTER',[[rider.x,rider.z],[point.x,point.z]])
      return true
    }
    return false
  }

  clearConnector(target) {
    const b=this.bike,dx=target.x-b.x,dz=target.z-b.z
    const gap=Math.hypot(dx,dz),yaw=gap>.1?Math.atan2(dx,dz):target.yaw
    const steps=Math.max(1,Math.ceil(gap/.18))
    const clear=(x,z,a)=>this.world.clearBox(x,z,a,halfWidth,halfLength,riderHeight,this)
    for(const [x,z,start,end] of [[b.x,b.z,b.yaw,yaw],[target.x,target.z,yaw,target.yaw]]) {
      const turn=angle(end-start), count=Math.ceil(Math.abs(turn)/.10)
      for(let i=0;i<=count;i++) if(!clear(x,z,start+turn*i/(count||1))) return false
    }
    for(let i=0;i<=steps;i++) if(!clear(b.x+dx*i/steps,b.z+dz*i/steps,yaw)) return false
    return true
  }

  joinStep(dt,player,car) {
    const {bike,join}=this
    const dx=join.x-bike.x,dz=join.z-bike.z, gap=Math.hypot(dx,dz)
    const yaw=gap>.001?Math.atan2(dx,dz):join.yaw
    const turn=angle(yaw-bike.yaw)
    const step=Math.abs(turn)<.002?Math.min(gap,2*dt):0
    const pose={x:bike.x+Math.sin(yaw)*step,z:bike.z+Math.cos(yaw)*step,
      yaw:bike.yaw+MathUtils.clamp(turn,-2*dt,2*dt)}
    if(!this.clearRide(pose,player,car) ||
      !this.world.clearBox(pose.x,pose.z,pose.yaw,halfWidth,halfLength,riderHeight,this)) return
    Object.assign(bike,pose)
    bike.speed=step/dt
    bike.roll+=step/SCOOTER.tyreRadius
    bike.syncFootprint()
    this.onBike(1)
    if(gap<=.001 && Math.abs(turn)<.002) {
      this.startRide(this.route===this.trip.inbound)
      this.distance=join.d
      this.join=null
    }
  }

  missing(returning) {
    this.missingAtShop=returning
    this.enter('MISSING_SCOOTER',7)
  }

  update(dt,player,car,observer=player,visible=()=>false,blocked,chunks) {
    const attention=attend(this.health,dt)
    const shop=this.rest?.shop?.session.employee?this.rest.shop:null
    if(attention && !this.health.cancelRest && this.target && attention.age<attention.pause && Math.abs(this.rider.z)>1.55) {
      this.rider.gait=Math.max(0,this.rider.gait-dt*7)
      return
    }
    if(this.health.active) {
      this.aisle=null
      if(shop) this.rider.activity=null
      this.health.update(dt,observer??this.rider,this.world,visible,blocked,
        !chunks || chunks.ready(this.rider.x,this.rider.z,1))
      return
    }
    this.time+=dt
    const p=this.rider
    this.walking=false
    p.idle=Math.sin(this.time*.9)
    switch(this.state) {
      case 'AT_HOME':
        if(this.time>=this.wait) this.walkTo('WALK_TO_SCOOTER',this.trip.homeWalk)
        break
      case 'WALK_TO_SCOOTER':
      case 'WALK_BACK_TO_SCOOTER': {
        const returning=this.state==='WALK_BACK_TO_SCOOTER'
        if(returning && shop?.visits.has(this.health) && shop.advance(this.health,dt)) return
        const endpoint=this.walk.at(-1)
        const route=returning?this.trip.inbound:this.trip.outbound
        const moved=this.bike.state!==PARKED || !near(this.bike,route.start,.06)
        if((moved && this.nextPoint>=this.walk.length-1 &&
           near(p,{x:endpoint[0],z:endpoint[1]},.65)) || this.walkStep(dt,player,car)) {
          if(!this.bikeNearby(returning)) this.missing(returning)
        }
        break
      }
      case 'MISSING_SCOOTER':
        p.idle=Math.sin(this.time*3.4)*3*Math.max(.25,1-this.time/8)
        p.surprised=1-MathUtils.smoothstep(this.time,1,3.6)
        if(this.bikeNearby(this.missingAtShop)) { p.surprised=0; break }
        if(this.time>=this.wait) {
          p.surprised=0
          if(this.missingAtShop)
            this.walkTo('WALK_HOME_WITHOUT_SCOOTER',[[p.x,p.z],...this.trip.footHome.slice(1)])
          else this.walkTo('WALK_HOME',this.trip.homeWalk,true)
        }
        break
      case 'WALK_HOME_WITHOUT_SCOOTER':
        if(this.bikeNearby(true)) break
        if(this.walkStep(dt,player,car)) this.enter('AT_HOME',this.waitBetween(SCOOTER.homeWait))
        break
      case 'WALK_TO_FOUND_SCOOTER': {
        const {returning,side,join,x,z,yaw}=this.recover
        if(this.bike.state!==PARKED || this.bike.x!==x || this.bike.z!==z || this.bike.yaw!==yaw) {
          if(this.resumeWalk) {
            this.walk=this.resumeWalk.points
            this.nextPoint=this.resumeWalk.index
            this.resumeWalk=null
            this.enter('WALK_HOME_WITHOUT_SCOOTER')
          } else this.missing(returning)
        } else if(this.walkStep(dt,player,car)) {
          this.resumeWalk=null
          this.mounting(returning?'MOUNT_HOMEWARD':'MOUNT_SCOOTER',side,join)
        }
        break
      }
      case 'MOUNT_SCOOTER':
      case 'MOUNT_HOMEWARD': {
        const t=MathUtils.clamp(this.time/1.15,0,1)
        this.onBike(MathUtils.smoothstep(t,0,1),(4*t*(1-t))**2)
        if(t===1) {
          const returning=this.state==='MOUNT_HOMEWARD'
          if(this.join) {
            this.route=returning?this.trip.inbound:this.trip.outbound
            this.enter('REJOIN_ROUTE')
          } else this.startRide(returning)
        }
        break
      }
      case 'REJOIN_ROUTE':
        this.joinStep(dt,player,car)
        break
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
        const px=x-scooterSide*Math.cos(yaw),pz=z+scooterSide*Math.sin(yaw)
        if(t<1 && this.rider.blend===1 && this.occupied(px,pz,.25,player,car)) {
          this.time=0
          break
        }
        this.bike.lean=MathUtils.damp(this.bike.lean,0,7,dt)
        this.bike.steer=MathUtils.damp(this.bike.steer,0,7,dt)
        this.onBike(1-MathUtils.smoothstep(t,0,1),(4*t*(1-t))**2,true)
        if(t===1) {
          this.bike.setState(NPC_DRIVING,PARKED)
          if(this.state==='DISMOUNT_AT_HOME') this.walkTo('WALK_HOME',this.trip.homeWalk,true)
          else {
            this.walkTo('WALK_TO_SHOP',this.trip.shopWalk)
            if(shop) this.wait=shop.bikePause(this.health,this.rest)
          }
        }
        break
      }
      case 'WALK_TO_SHOP':
        if(shop && this.time<this.wait) {
          const yaw=Math.atan2(this.bike.x-p.x,this.bike.z-p.z)
          p.yaw+=MathUtils.clamp(angle(yaw-p.yaw),-5*dt,5*dt)
          p.activity=shop.riderVisits%2?'relax':'inspect'
          p.progress=this.time/this.wait
          break
        }
        if(shop) p.activity=null
        if(this.walkStep(dt,player,car)) {
          const wait=shop?mix(...SCOOTER.shopWait,this.rest.state(this.health).random()):this.waitBetween(SCOOTER.shopWait)
          this.enter('INSIDE_SHOP',shop?shop.riderStart(this.health,this.rest,wait):wait)
        }
        break
      case 'INSIDE_SHOP':
        if(shop) {
          // Nach einer Störung am tatsächlichen Standort neu entscheiden.
          // Der Besitz des Motorrads wird erst wieder am Parkplatz geprüft.
          if(!shop.visits.has(this.health)) {
            const left=Math.max(.01,this.wait-this.time)
            shop.start(this.health,this.rest.state(this.health).random,'browse',left)
          }
          shop.advance(this.health,dt)
          if(shop.visits.get(this.health)?.outbound) {
            this.walkTo('WALK_BACK_TO_SCOOTER',this.trip.shopWalk,true)
            // Der Abstecher führt bereits durch die Tür auf den Vorplatz.
            this.nextPoint=2
          }
          return
        }
        if(this.rest?.pause(this.health,'rider',dt,this.wait-this.time,blocked)) return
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

export function createScooterNPC(scene,world,pedestrianBlocked) {
  const trip=new ScooterTrip(world,{pedestrianBlocked}),models=createScooterModels(scene)
  let pending=0, wasMoving=false, drawn=false,lastFall=0

  return {
    bike:trip.bike,
    health:trip.health,
    set rest(value) { trip.rest=value },
    pedestrianAt(x,z) { return near(trip.rider,{x,z},.65) },
    get target() { return trip.target },
    update(dt,session,visible,blocked,chunks) {
      const {subject,driving,player,car}=session
      trip.waitForGap??=gate=>{
        const approaching=v=>{
          const {x,y,z}=v.position
          if(Math.abs(y)>2 || v.route?.stops) return false
          const dx=v.spec && !v.spec.riderHeight?-Math.sin(v.yaw):Math.sin(v.yaw)
          if(gate===28) return z>28 && z<42 &&
            (dx<0?x>-2 && x<36:x>-26 && x<14)
          if(gate===2) return x>325 && x<359 && z>46 && z<73 && dx<0
          return x>336 && x<375 && z>53 && z<73 && dx<0
        }
        return session.buses?.some(approaching) || session.fleet?.some(approaching) ||
          session.garage?.some(v=>Math.abs(v.speed)>.1 && approaching(v))
      }
      trip.traffic??=(x,z,r)=>{
        // Auch die äusseren Ecken des Motorrads müssen am Gehweg
        // ausserhalb des Körperradius bleiben.
        for(const person of session.people?.walkers??[]) if(near(person,{x,z},r+(r>.5 ? .43 : .25))) return true
        // Hinter dem haltenden Bus auch dessen Sicherheitsabstand einhalten.
        // Die feste Kollision endet früher als der Abfahrtscheck am Heck.
        if(r>.5) for(const bus of session.buses??[]) {
          const dx=x-bus.position.x,dz=z-bus.position.z
          if(Math.abs(dx)>8 || Math.abs(dz)>8) continue
          const c=Math.cos(bus.yaw),s=Math.sin(bus.yaw)
          if(Math.abs(dx*c-dz*s)<BUS.halfWidth+r &&
             Math.abs(dx*s+dz*c)<BUS.halfLength+r+.32) return true
        }
        for(const group of [session.fleet,session.kicks,session.garage]) {
          if(!group) continue
          for(const other of group) {
            const dx=x-other.position.x,dz=z-other.position.z
            if(Math.abs(dx)>4 || Math.abs(dz)>4 || Math.abs(other.position.y)>2) continue
            const c=Math.cos(other.yaw),s=Math.sin(other.yaw)
            if(Math.abs(dx*c-dz*s)<other.spec.halfWidth+r &&
              Math.abs(dx*s+dz*c)<other.spec.halfLength+r) return true
          }
        }
        return false
      }
      const close=near(trip.bike,subject.position,SCOOTER.view+10) ||
        near(trip.rider,subject.position,SCOOTER.view+10) ||
        session.people?.walkers?.some(p=>near(trip.bike,p,16)) ||
        session.vehicles?.some(v=>v!==trip.bike && near(trip.bike,v.position,24))
      // Keep the timetable running offscreen without touching model matrices.
      // Substeps bound travel through thin colliders even on the distant tick.
      pending+=dt
      if(close || pending>=.20) {
        const limit=close || near(trip.bike,car.position,27) ? .04 : .10
        while(pending>1e-8) {
          const step=Math.min(limit,pending)
          trip.update(step,driving || player.parachute && player.position.y>2?null:player.position,car,subject.position,visible,blocked,chunks)
          pending-=step
        }
      }
    },
    draw(position) {
      const {bike,rider,state,health}=trip
      const moved=state!=='AT_HOME' || health.active
      const visible=near(bike,position,SCOOTER.view)
      const riderVisible=moved && near(rider,position,SCOOTER.view)
      const changed=visible!==models.scooter.visible || riderVisible!==models.rider.visible || moved!==wasMoving
      models.scooter.visible=visible
      models.rider.visible=riderVisible
      wasMoving=moved
      if((visible || riderVisible) && (moved || changed || !drawn || bike.state===PLAYER_DRIVING ||
        bike.fall!==lastFall || bike.collisionTime || bike.settling)) {
        models.draw(bike,rider,health)
        lastFall=bike.fall
        drawn=true
      }
    },
    needsRender(position,camera,screen) {
      if(trip.state==='AT_HOME' && !trip.health.active && trip.bike.state!==PLAYER_DRIVING)
        return models.rider.visible
      for(const {x,z} of [trip.bike,trip.rider]) {
        if(!near({x,z},position,SCOOTER.view)) continue
        screen.set(x,terrain(x,z)+.9,z).project(camera)
        if(Math.abs(screen.x)<1.3 && Math.abs(screen.y)<1.45 && Math.abs(screen.z)<1) return true
      }
      return false
    }
  }
}
