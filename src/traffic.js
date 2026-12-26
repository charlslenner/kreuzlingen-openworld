import { MathUtils } from 'three'
import { BUS, CAR, SCOOTER, TRAFFIC_DETAIL } from './config.js'
import { alignVehicle, floorHeight } from './roadSurface.js'
import { updateCoasting } from './vehicleContacts.js'
import { transmission } from './driving.js'
import { angleDelta, trafficRoutes } from './trafficRoutes.js'
import { planRecovery, separation } from './trafficRecovery.js'
import { hearHorn } from './attention.js'

// Startstationen in Metern ab dem Beginn der jeweiligen Rechtsfahrspur.
const starts=[
  ['KR',210],['NR',260],['RK',311],['CK',170],['KR',35],
  ['KS',185],['RK',130],['RN',110],['LN',280],['GL',650],
  ['KR',136],['RK',255]
]
const clamp=MathUtils.clamp
const pedestrian={halfWidth:.28,halfLength:.28}
const gridSize=48
const key=(i,j)=>i*256+j
const limitToStop=(d,brake=3.6)=>Math.sqrt(2*brake*Math.max(0,d))

class Driver {
  nearby=[]
  sample={}
  delay=0
  stopped=0
  attempts=0
  travelled=0
  hornDelay=0
  relocations=0

  constructor(car,id,routes,seed) {
    this.car=car
    this.id=id
    this.seed=seed+id*21773
    this.pace=.79+.21*this.random()
    this.choose(routes.get(starts[id][0]),starts[id][1])
    const p=this.at(0)
    car.stop()
    car.ai=true
    car.state='NORMAL_DRIVING'
    car.indicator=car.horn=0
    car.position.set(p.x,floorHeight(p.x,p.z,-6),p.z)
    car.yaw=p.yaw
    car.speed=Math.min(7,p.limit*this.pace)
    alignVehicle(car,car.spec)
    this.velocity()
  }

  random() {
    this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0
    return this.seed/4294967296
  }

  choose(road,distance) {
    this.road=road
    this.distance=distance
    // Die beiden Ortsfahrzeuge frequentieren die Konstanzerstrasse.
    // Sonst die nächste Ausfahrt bevorzugen, gelegentlich wenden.
    const local=this.id===0 || this.id===2
    const choices=road.exits
    const preferred=choices.filter(link=>link.next.id==='KR'||link.next.id==='RK')
    const through=choices.filter(link=>link.next.to!==road.from)
    const pool=local && preferred.length && this.random()<.86 ? preferred :
      through.length && this.random()<.82 ? through : choices
    this.link=pool[Math.floor(this.random()*pool.length)]
    this.car.destination=this.link.node.name
  }

  at(offset,out={}) {
    const d=this.distance+offset
    if(d<=this.road.length) return this.road.at(d,out)
    const t=d-this.road.length
    return t<=this.link.length ? this.link.at(t,out) : this.link.next.at(t-this.link.length,out)
  }

  advance(distance) {
    this.distance+=distance
    const left=this.distance-this.road.length-this.link.length
    if(left>=0) this.choose(this.link.next,left)
  }

  velocity() {
    const {car}=this
    car.velocity.set(-Math.sin(car.yaw)*car.speed,Math.sin(car.pitch)*car.speed,-Math.cos(car.yaw)*car.speed)
  }

  // Vor der Einfahrt den Verkehr im Kreisel passieren lassen. Gleichzeitige
  // Ankünfte werden zuerst nach Restweg, dann nach stabiler Nummer geordnet.
  mustYield() {
    const {link,road,distance,id}=this
    const left=road.length-distance
    if(left<0 || left>30) return false
    if(this.busApproaching && left>5) return true
    for(const other of this.nearby) {
      if(other.nav?.link.node===link.node) {
        const nav=other.nav
        if(nav.road===road) continue
        const gap=nav.road.length-nav.distance
        if(gap<0) {
          // Wenn die andere Ausfahrt weit hinter uns liegt, darf bereits
          // gleichzeitig auf der gegenüberliegenden Seite eingefahren werden.
          const merge=link.at(10,this.merge??={})
          for(let s=0;s<22;s+=4) {
            const q=nav.at(s,this.forecast??={})
            if(Math.hypot(q.x-merge.x,q.z-merge.z)<10) return true
          }
        } else if(gap<left || gap===left && nav.id<id) return true
      }
      if(other.bus && !other.body.stop && link.node.radius) {
        const dx=link.node.x-other.p.x,dz=link.node.z-other.p.z
        const d=Math.hypot(dx,dz)
        // Ein folgender Bus hat noch keinen Vortritt.
        if(Math.cos(other.body.yaw-this.car.yaw)<-.75 &&
          (other.p.x-this.car.position.x)*other.s+(other.p.z-this.car.position.z)*other.c<0 &&
          d>link.node.radius+5) continue
        if(d<link.node.radius+9 || d<link.node.radius+24 && dx*other.s+dz*other.c>0 &&
          other.body.speed>1) return true
      }
    }
    return false
  }

  // Die Vorausschau folgt dem Bogen statt einer geraden Verlängerung
  // der Motorhaube. Daher funktioniert der Abstand auch in Kreiseln.
  scan() {
    const {car,road,link,sample,nearby}=this
    const remaining=road.length-this.distance
    this.yielding=this.mustYield()
    let limit=this.at(0,sample).limit*this.pace
    if(remaining>0) limit=Math.min(limit,Math.sqrt(link.first.limit**2+5.5*remaining))
    if(this.yielding) limit=Math.min(limit,limitToStop(remaining-(this.busApproaching?12:3)))
    this.blocker=null
    const speed=car.speed
    const horizon=5+speed*.82+speed*speed/7.2
    for(const obstacle of nearby) {
      const dx=obstacle.p.x-car.position.x,dz=obstacle.p.z-car.position.z
      const d=Math.hypot(dx,dz)
      if(d>horizon+obstacle.d+4) continue
      if(-dx*Math.sin(car.yaw)-dz*Math.cos(car.yaw)<0 && remaining>horizon) continue
      // Der Motorradfahrer quert beim Verlassen der Tamoil beide Spuren.
      // Die Einfahrt freihalten, bevor sein Vorderrad die Linie berührt.
      if(obstacle.body.state==='NPC_DRIVING' && obstacle.body.owner?.route && !obstacle.body.owner.yielding) {
        const {route,distance}=obstacle.body.owner
        const p=this.bikeForecast??={}
        for(let i=0;i<=Math.min(11,3+obstacle.body.speed*1.7);i+=1) {
          route.sample(distance+i,p)
          const x=p.x-car.position.x,z=p.z-car.position.z
          const s=-x*Math.sin(car.yaw)-z*Math.cos(car.yaw)
          if(Math.abs(x*Math.cos(car.yaw)-z*Math.sin(car.yaw))<2.2 && s>0) {
            limit=Math.min(limit,limitToStop(s-car.spec.halfLength-3.8,4.6))
            break
          }
        }
      }
      const start=Math.max(.25,d-obstacle.d-obstacle.w-car.spec.halfLength-2)
      for(let s=start;s<horizon;s+=.85) {
        this.at(s,sample)
        const gap=separation(sample,car.spec,obstacle)
        const crossing=obstacle.person && obstacle.mobile &&
          separation(sample,car.spec,obstacle,Math.min(1.65,s/Math.max(3,speed)))<.6
        const buffer=obstacle.person ? .58 : obstacle.bus ? .09 : .23
        if(gap>buffer && !crossing) continue
        const ahead=-obstacle.vx*Math.sin(sample.yaw)-obstacle.vz*Math.cos(sample.yaw)
        const lead=obstacle.person?0:Math.max(0,ahead)
        const space=s-(obstacle.person?1.8:3.45)
        const target=Math.min(Math.sqrt(lead*lead+7.2*Math.max(0,space)),
          Math.max(0,lead+.91*(space-lead*.91)))
        if(target<limit) {
          this.blocker=obstacle.body
          limit=target
        }
        break
      }
    }
    this.limit=limit<.32?0:limit
  }

  move(p,speed,step,dt,world,near) {
    const {car}=this,{position,spec}=car
    const y=floorHeight(p.x,p.z,position.y)
    const moving=step>0
    if(moving && (Math.abs(position.y-y)>.38 ||
      near && !world.clearBox(p.x,p.z,p.yaw,spec.halfWidth,spec.halfLength,spec.height,car,y,true))) return false
    if(moving) for(const other of this.nearby) {
      if(Math.abs(p.x-other.p.x)>11 || Math.abs(p.z-other.p.z)>11) continue
      const gap=separation(p,spec,other)
      if(gap<.08) {
        const current=this.current??={}
        current.x=position.x
        current.z=position.z
        current.yaw=car.yaw
        if(gap<=separation(current,spec,other)) {
          this.blocker=other.body
          return false
        }
      }
    }
    const turn=angleDelta(p.yaw-car.yaw),acceleration=(speed-car.speed)/dt
    this.brakeTime=acceleration<-.43 || !moving ? .24:Math.max(0,(this.brakeTime??0)-dt)
    car.braking=this.brakeTime>0
    car.throttle=acceleration>.13
    car.yawRate=turn/dt
    car.suspend(dt,acceleration,speed)
    const steer=moving?Math.atan(spec.wheelbase*turn/(step*(speed<0?-1:1))):0
    car.steer=MathUtils.damp(car.steer,clamp(steer,-spec.lock,spec.lock),12,dt)
    car.rollWheels(step*Math.sign(speed),turn)
    car.position.set(p.x,y,p.z)
    car.yaw=p.yaw
    car.speed=speed
    if(near) alignVehicle(car,spec,world,dt)
    this.velocity()
    this.travelled+=step
    return true
  }

  halt() {
    this.car.speed=this.car.yawRate=0
    this.car.velocity.set(0,0,0)
    this.car.throttle=false
    this.car.braking=true
  }

  recover(wait) {
    this.path=null
    this.retry=wait
    this.car.state='COLLISION_RECOVERY'
    this.halt()
  }

  // Nur nach mehreren gescheiterten Versuchen und bei nachweislich
  // unsichtbaren Endpunkten. Die Figur kann kein KI-Fahrzeug verlieren.
  relocate(world,visible,subject) {
    const {car}=this
    if(!car.ai || !visible || visible(car.position) || car.position.distanceToSquared(subject)<80**2) return false
    const target=this.at(26)
    if(visible(target) || Math.hypot(target.x-subject.x,target.z-subject.z)<80) return false
    if(this.nearby.some(o=>Math.hypot(o.p.x-target.x,o.p.z-target.z)<13)) return false
    const y=floorHeight(target.x,target.z,-6)
    const spec=car.spec
    if(!world.clearBox(target.x,target.z,target.yaw,spec.halfWidth+.05,spec.halfLength+.06,spec.height+.04,car,y)) return false
    car.position.set(target.x,y,target.z)
    car.yaw=target.yaw
    alignVehicle(car,car.spec)
    this.advance(26)
    this.relocations++
    this.resume()
    return true
  }

  resume() {
    this.retry=this.path=null
    this.delay=this.stopped=this.attempts=0
    this.car.state='NORMAL_DRIVING'
    this.car.indicator=0
  }

  manoeuvre(dt,world,chunks,visible,subject) {
    const {car}=this
    if(!this.path) {
      if((this.retry-=dt)>0) return
      // Nach einem verkehrsbedingten Halt ist kein Rangieren nötig,
      // sobald der Vordermann wieder rollt. Das gilt auch in der Ferne.
      const p=this.at(0,this.sample)
      if(Math.hypot(p.x-car.position.x,p.z-car.position.z)<.01) {
        this.scan()
        if(this.limit>0 || this.yielding) {
          this.resume()
          return
        }
      }
      // Ein zweiter beteiligter Lenker lässt das bereits begonnene
      // Rückwärtsmanöver zu Ende fahren, bevor er selbst ausschwenkt.
      for(const other of this.nearby) {
        if(other.nav?.path && Math.hypot(other.p.x-car.position.x,other.p.z-car.position.z)<12) {
          this.retry=.65+this.id*.11
          return
        }
      }
      this.attempts++
      car.state='REPLANNING'
      this.path=planRecovery(this,world,chunks)
      if(!this.path) {
        if(this.attempts>5 && this.relocate(world,visible,subject)) return
        this.retry=1.6+this.id*.11+Math.min(3,this.attempts*.3)
        return
      }
    }
    const path=this.path
    const reverse=path.distance<path.reverse
    const left=(reverse?path.reverse:path.length)-path.distance
    const limit=reverse?Math.min(1.45,limitToStop(left,2)):3
    const v=Math.min(limit,path.at(path.distance,this.sample).limit,Math.abs(car.speed)+dt*2.3)
    const step=Math.min(left,v*dt)
    car.state=reverse?'REVERSING':'MANOEUVRING'
    car.indicator=path.side
    if(!this.move(path.at(path.distance+step,this.sample),reverse?-v:v,step,dt,world,true)) {
      this.recover(.85+this.id*.12)
      return
    }
    path.distance+=step
    if(step===left) {
      if(reverse) this.halt()
      else {
        this.advance(path.reach)
        this.resume()
      }
    }
  }

  drive(dt,world,chunks,visible,subject) {
    const {car}=this
    const d=car.position.distanceToSquared(subject)
    const near=d<TRAFFIC_DETAIL.view**2
    car.horn=Math.max(0,car.horn-dt)
    car.caution=Math.max(0,(car.caution??0)-dt)
    const signal=this.signal
    const alert=signal && signal.age>=0 && signal.age<signal.duration
    car.look=MathUtils.damp(car.look??0,car.caution>0?car.watchAngle:alert?signal.look:0,7,dt)
    this.hornDelay=Math.max(0,this.hornDelay-dt)
    if(car.collisionTime>0 || this.stabilising) {
      car.state='COLLISION_RECOVERY'
      // Erst den Stoss auslaufen lassen. Danach bremsen, bis auch die
      // Querbewegung abgeklungen ist. Die Spurführung bleibt ausgesetzt.
      if(car.collisionTime>0) {
        this.stabilising=0
        updateCoasting(car,dt,world,chunks)
      } else {
        car.update(dt,{handbrake:true},world,chunks)
        this.stabilising+=dt
      }
      if(car.collisionTime<=0 && (Math.abs(car.speed)+Math.abs(car.lateral)+
        Math.abs(car.spin)+Math.abs(car.rebound)<.12 || this.stabilising>3.4)) {
        this.stabilising=0
        car.stop()
        this.recover(.38+this.id*.09)
      } else if(car.collisionTime<=0) this.stabilising ||= dt
      return
    }
    car.impact=car.bump=car.scrape=0
    if(this.retry!=null) return this.manoeuvre(dt,world,chunks,visible,subject)
    this.delay-=dt
    if(this.delay<=0) {
      this.scan()
      this.delay=(d<TRAFFIC_DETAIL.near**2 ? .055 : near ? .11 : .21)*(1+this.id*.01)
    }
    const remaining=this.road.length-this.distance
    car.indicator=remaining+(this.link.node.radius?this.link.length:0)<13?this.link.indicator:0
    // Bei einem Unfall in Fahrtrichtung früh vom Gas, die normale
    // Abstandskontrolle kann jederzeit stärker bis zum Halt bremsen.
    let target=this.limit
    if(car.caution) target=Math.min(target,3.5)
    else if(alert && signal.slow) target=Math.min(target,Math.max(6.8,car.speed-1.9*dt))
    const speed=car.speed+clamp(target-car.speed,-5.8*dt,car.spec.acceleration*.42*(car.powerFactor??1)*dt)
    const step=dt*speed
    if(!this.move(this.at(step,this.sample),speed,step,dt,world,near)) {
      this.halt()
      this.limit=0
      this.delay=0
    } else this.advance(step)
    this.stopped=car.speed<.1 && this.limit<.1?this.stopped+dt:0
    car.state=this.yielding?'YIELDING':car.braking?'BRAKING':this.blocker?'FOLLOWING':'NORMAL_DRIVING'
    const normal=this.yielding || this.blocker?.wait>0 || this.blocker?.state==='YIELDING'
    if(!normal && this.stopped>3) {
      car.state='BLOCKED'
      if(!this.hornDelay && this.blocker && !this.blocker.ai) {
        car.horn=.16
        this.hornDelay=18
      }
    }
    if(this.stopped>(normal?24:6)+this.id*.32) this.recover(.32+this.id*.08)
  }
}

// Das Raster enthält nur die aktuellen Verkehrsteilnehmer. Wiederverwendete
// Einträge bleiben über die Dauer einer Bildberechnung stabil.
export class Traffic {
  grid=new Map()
  pool=[]
  cells=[]
  hornDelay=0

  constructor(cars,world,seed=1) {
    this.cars=cars
    this.world=world
    const routes=trafficRoutes()
    this.drivers=cars.map((car,i)=>new Driver(car,i,routes,seed))
  }

  // Die langen Busse kreuzen an beiden Perronenden zwei Fahrspuren.
  // Hinter der Haltekante können sie noch gefahrlos auf eine bereits
  // begonnene Kreiseldurchfahrt warten. Neue Einfahrten warten ihrerseits.
  reserveJunctions(buses) {
    for(const nav of this.drivers) nav.busApproaching=false
    for(const bus of buses) {
      bus.trafficClearance=Infinity
      if(!bus.stop) {
        // Am Rebstockplatz und bei CONSTANCIA muss der Bus vor der
        // Einfahrt halten, solange ein Auto seine Schleppkurve kreuzt.
        const {x,z}=bus.position
        const west=x< -188 && x> -226 && z<34 && Math.sin(bus.yaw)<-.8
        const east=x>318 && x<352 && z>51 && Math.sin(bus.yaw)>.68
        if(!west && !east) continue
        for(const nav of this.drivers) {
          if(!nav.car.ai || nav.road.to!==(west?'K':'R')) continue
          if(nav.distance>=nav.road.length-3) bus.trafficClearance=Math.max(0,west?x+224:350-x)
        }
        continue
      }
      const north=bus.distance<bus.route.second
      const d=north?bus.distance:bus.distance-bus.route.second
      if(d<10 || d>(north?113:119)) continue
      const beforeMerge=(north?24:31)-d
      for(const nav of this.drivers) {
        if(!nav.car.ai) continue
        const {road,distance}=nav
        const node=north?'L':'B'
        if(road.to===node) nav.busApproaching=true
        if(beforeMerge>=0 && (road.to===node && road.length-distance<=5 ||
           road.from===node && distance<7)) bus.trafficClearance=beforeMerge
      }
    }
  }

  add(body,spec,nav=null) {
    if(!body) return
    const p=body.position??body.pose??body
    const i=Math.floor(p.x/gridSize),j=Math.floor(p.z/gridSize)
    const id=key(i,j)
    let cell=this.grid.get(id)
    if(!cell) {
      cell=this.cells[this.grid.size]??=[]
      cell.length=0
      this.grid.set(id,cell)
    }
    const entry=this.pool[this.count++]??={}
    entry.p=p
    entry.body=body
    entry.nav=nav
    entry.s=Math.sin(body.yaw??0)
    entry.c=Math.cos(body.yaw??0)
    entry.vx=body.velocity?.x??p.vx??0
    entry.vz=body.velocity?.z??p.vz??0
    entry.mobile=Math.abs(entry.vx)+Math.abs(entry.vz)>.2
    entry.w=spec===BUS?1.31:spec.halfWidth
    entry.d=spec===BUS?6:spec.halfLength
    entry.person=spec===pedestrian
    entry.bus=spec===BUS
    cell.push(entry)
  }

  // Ein Tastendruck löst einen kurzen Impuls aus. Das Fahrzeug selbst
  // liefert dasselbe Signal für den Ton und die Reaktionen der Passanten.
  playerHorn(dt,session) {
    const {vehicle,input,transition}=session
    this.hornDelay=Math.max(0,this.hornDelay-dt)
    const previous=this.hornVehicle
    if(previous) {
      previous.horn=previous===vehicle && !transition?Math.max(0,previous.horn-dt):0
      if(!previous.horn) this.hornVehicle=null
    }
    if(!input?.horn) return
    input.horn=false
    if(!vehicle || transition || session.passenger || this.hornDelay>0) return
    this.hornDelay=.4
    this.hornVehicle=vehicle
    vehicle.horn=.16
    for(const nav of this.drivers)
      nav.signal??=hearHorn(this.world,nav.car,vehicle,nav.id)
  }

  update(dt,session,people=[],chunks=null,visible=null) {
    if(dt<=0) return
    this.playerHorn(dt,session)
    this.reserveJunctions(session.buses)
    this.grid.clear()
    this.count=0
    for(const nav of this.drivers) this.add(nav.car,nav.car.spec,nav.car.ai?nav:null)
    if(!session.vehicle) this.add(session.player,pedestrian)
    this.add(session.car,CAR)
    this.add(session.bike,SCOOTER)
    for(const kick of session.kicks??[]) this.add(kick,kick.spec)
    for(const bus of session.buses) this.add(bus,BUS)
    for(const person of people) this.add(person,pedestrian)
    for(const nav of this.drivers) {
      const {car,nearby}=nav
      if(nav.signal && (!car.ai || nav.visit || (nav.signal.age+=dt)>3.5)) nav.signal=null
      if(!car.ai) continue
      const {x,z,y}=car.position
      nearby.length=0
      const a=Math.floor(x/gridSize),b=Math.floor(z/gridSize)
      for(let i=a-1;i<=a+1;i++) for(let j=b-1;j<=b+1;j++) {
        const cell=this.grid.get(key(i,j))
        if(cell) for(const entry of cell) {
          if(entry.body===car || Math.abs(y-(entry.p.y??0))>2.4) continue
          if((entry.p.x-x)**2+(entry.p.z-z)**2<gridSize**2) nearby.push(entry)
        }
      }
      if(this.parking?.(nav,dt,this.world,chunks,visible,session)) continue
      nav.drive(dt,this.world,chunks,visible,session.subject.position)
      if(car.state!=='COLLISION_RECOVERY') transmission(car,dt)
    }
  }
}
