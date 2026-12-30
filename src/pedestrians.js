import { MathUtils } from 'three'
import { NpcHealth, NPC_STATE } from './combat.js'
import { personalities } from './personality.js'
import { CAR, MELEE, SCOOTER, WORLD, PEOPLE_DETAIL } from './config.js'
import { attend,notice,sees,warnDriver } from './attention.js'
import { evade,glanceBack,pedestrianFloor } from './pedestrianSafety.js'
import { boardingSpeed,doorPoint } from './boarding.js'
import { cabin } from './cabin.js'
import { wreckExit } from './rollover.js'
import { angle } from './scooterRoute.js'
import { floorHeight } from './roadSurface.js'
import { widths } from './markings.js'
import { citizenModel } from './citizenModel.js'
import { footpaths } from './footpaths.js'
import { PersonContacts } from './personContacts.js'
import { npcStride } from './npcActivityPose.js'
import { paceFor,range } from './npcRoutine.js'
import { DAY } from './npcRoutineConfig.js'
import { memoryStep,placeRisk } from './npcMemoryReaction.js'

const {clamp,damp,lerp,smoothstep}=MathUtils
const radius=.245
// Tatsächlicher Aufbau aus postBus.js, ohne seitliche Sicherheitsreserve.
const busBody={halfWidth:1.26,halfLength:6}
const distance2=(p,x,z)=>(p.x-x)**2+(p.z-z)**2

function clearAttention(person) {
  person.departure=person.evasion=person.glance=person.stand=person.bus=null
  person.scanIn=person.hurryUntil=person.evadeUntil=0
  person.pose.evadeLift=person.pose.gesture=0
}

// Weg, Anfangspunkt, Richtung. Zwei Bekannte beginnen versetzt nebeneinander.
const starts=[
  [0,19,-1],[0,25,1],[1,33,-1],[1,21,1],[1,40,-1],[1,40,-1],
  [2,30,1],[2,87,-1],[3,19,1],[3,93,1],[4,48,-1],
  [5,21,1],[5,44,-1],[6,9,1],[7,12,1],[8,5,1],
  [9,18,1],[10,19,1],[11,27,1],[11,95,-1]
]

function person(id,random,car=null,pool) {
  const [index,start,dir]=starts[id]??[0,0,1]
  const route=footpaths[index],node=route[start],next=route[start+dir]
  const yaw=Math.atan2(next.x-node.x,next.z-node.z)
  const pair=id===4 || id===5
  const home={x:node.x,z:node.z,y:node.y,yaw}
  if(pair) home.z+=id===4?.34:-.34
  const stride=1.22+.022*(id*7%8)
  const pose={...home,vx:0,vz:0,gait:0,phase:random()*Math.PI*2,look:0,
    running:0,alarm:0,turn:0,shoe:id%3,stride}
  const citizen={
    id,car,route,pose,direction:dir,node:start,home,
    // Die Entscheidung über die Gegenwehr und die Wegführung teilen
    // dieselbe Querung. Auf dem Streifen hat die Flucht Vorrang.
    get crossing() { return this.health.crossing },
    set crossing(value) { this.health.crossing=value },
    wait:node.stop?3+random()*8:0,blocked:0,pending:0,stride,looking:0,
    attention:0,
    pace:pair?1.32:1.02+random()*.61,companion:null
  }
  const health=citizen.health=new NpcHealth(pose,home,{personality:personalities.citizens[id],onRespawn(){
    Object.assign(pose,home,{gait:0,vx:0,vz:0,running:0,turn:0,alarm:0})
    clearAttention(citizen)
    citizen.attention=0
    citizen.node=citizen.homeNode??start
    citizen.direction=citizen.homeDirection??dir
    citizen.crossing=false
    citizen.wait=1
  }})
  if(car) {
    car.driver=citizen
    car.returningDriver=null
    const stepOut=point=>{
      clearAttention(citizen)
      car.driver=citizen.car=citizen.exit=null
      car.caution=car.look=car.watchAngle=0
      const yaw=car.yaw-(point.side??-1)*Math.PI/2+Math.PI
      Object.assign(home,{x:point.x,y:point.y??0,z:point.z,yaw})
      Object.assign(pose,home,{gait:0,look:0,vx:0,vz:0})
      citizen.route=null
      citizen.pending=citizen.wait=0
      pool.refresh()
    }
    citizen.leave=(point,wreck=false)=>{
      if(car.driver!==citizen) return false
      stepOut(point)
      health.flee(car.position)
      const {temper,fear}=health.personality
      if(wreck || temper>fear) citizen.departure={car,wreck,retreat:wreck?.64:.49,age:0}
      return true
    }
    citizen.beginWalk=(point,goal)=>{
      if(car.driver!==citizen || car.state!=='PARKED' || car.returningDriver || health.active ||
         car.disabled || car.rollover) return false
      stepOut(point)
      car.returningDriver=citizen
      citizen.walkBack={car,point:{...point},goal:{...goal},origin:car.position.clone(),yaw:car.yaw,
        pause:12+8*random(),returning:false,arrived:false}
      if(health.routine) {
        const r=health.routine
        Object.assign(citizen.walkBack,{look:range(r,DAY.parkLook),breakTime:range(r,DAY.parkBreak),
          gesture:r.code.includes('H')?'watch':r.code.includes('G')?'relax':'inspect'})
      }
      return true
    }
    citizen.readyToBoard=point=>{
      if(!canReturn(citizen) || !citizen.walkBack.arrived || !point) return false
      const saved=citizen.walkBack.point
      return saved.side===point.side && distance2(pose,point.x,point.z)<.075**2 &&
        Math.abs(pose.y-(point.y??0))<.1 &&
        pool.world.clearBox(point.x,point.z,car.yaw,radius,radius,1.8,car,pose.y)
    }
    citizen.board=vehicle=>{
      const point=citizen.walkBack?.point
      if(vehicle!==car || !citizen.readyToBoard(point)) return false
      car.driver=citizen
      citizen.car=car
      pose.activity=null
      citizen.exit={point,progress:1}
      citizen.walkBack=car.returningDriver=null
      pool.refresh()
      return true
    }
  }
  return citizen
}

// Kein Besitzanspruch auf ein verschobenes oder bereits belegtes Auto.
// Nach einem Treffer gilt derselbe Ablauf wie für die übrigen Passanten.
function canReturn(citizen) {
  const walk=citizen.walkBack
  if(!walk) return false
  const car=walk.car
  if(!citizen.health.active && car.state==='PARKED' && !car.disabled && !car.rollover &&
     !car.driver && car.returningDriver===citizen &&
     car.position.distanceToSquared(walk.origin)<.045**2 && Math.abs(angle(car.yaw-walk.yaw))<.018 &&
     Math.abs(car.speed)<.025) return true
  if(car.returningDriver===citizen) car.returningDriver=null
  citizen.walkBack=null
  citizen.pose.activity=null
  return false
}

// Nach dem Aussteigen erst eine freie Verbindung zum Trottoir suchen.
// Auch abseits der zwölf regulären Wege sind die Strassenachsen lokal da.
function joinWalkway(person,world,chunks) {
  const p=person.pose
  let best=15**2
  function link(a,b) {
    const dx=b.x-a.x,dz=b.z-a.z,n=Math.ceil(Math.hypot(dx,dz)/.3)
    let y=a.y
    for(let i=1;i<=n;i++) {
      const x=a.x+dx*i/n,z=a.z+dz*i/n,ground=floorHeight(x,z,y)
      if(Math.abs(y-ground)>.32 || !world.clearBox(x,z,0,radius,radius,1.8,null,ground)) return false
      y=ground
    }
    return Math.abs(y-b.y)<.32
  }
  function choose(route,i) {
    const q=route[i],d=distance2(q,p.x,p.z)
    if(d>=best || !link(p,q)) return
    best=d
    person.route=route
    const dir=i===0?1:-1
    person.node=i-dir
    person.direction=person.homeDirection=dir
    person.homeNode=i
    Object.assign(person.home,{x:q.x,y:q.y,z:q.z})
  }
  for(const route of footpaths)
    for(let i=0;i<route.length;i++) if(!route[i].cross && !route[i-1]?.cross) choose(route,i)
  if(person.route || !chunks?.index) return
  const cell=chunks.index.cell(Math.floor(p.x/WORLD.chunk),Math.floor(p.z/WORLD.chunk))
  for(const {kind,p:[[ax,az],[bx,bz]]} of cell.roads) {
    if(!['secondary','primary','minor','footway'].includes(kind)) continue
    const len=Math.hypot(bx-ax,bz-az)
    if(len<7) continue
    const u=(bx-ax)/len,v=(bz-az)/len,at=clamp((p.x-ax)*u+(p.z-az)*v,1,len-1)
    const side=Math.sign((p.x-ax)*v-(p.z-az)*u)
    const d=kind==='footway'?0:side*(widths[kind]/2+.94)
    function point(s) {
      const x=ax+s*u+v*d,z=az+s*v-u*d
      return {x,z,y:floorHeight(x,z,p.y)}
    }
    const a=point(at)
    if(distance2(p,a.x,a.z)>=best) continue
    const b=point(at<len/2?Math.min(len-1,at+14):Math.max(1,at-14))
    if(link(a,b)) choose([a,b],0)
  }
}

function insideCar(car,spec,x,z,r) {
  const dx=x-car.position.x,dz=z-car.position.z
  if(Math.abs(dx)>spec.halfLength+r+1 || Math.abs(dz)>spec.halfLength+r+1) return false
  const c=Math.cos(car.yaw),s=Math.sin(car.yaw)
  return Math.abs(dx*c-dz*s)<spec.halfWidth+r && Math.abs(dx*s+dz*c)<spec.halfLength+r
}

export class Pedestrians {
  walkers=[]
  onFoot=[]
  obstacles=[]
  bodies=[]
  contacts=new PersonContacts()
  vehicles=[]
  time=0

  constructor(actors,world,cars,targets=[],seed=70) {
    this.world=world
    this.others=targets
    this.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
    this.people=starts.map((_,i)=>person(i,this.random))
    for(const car of cars) this.people.push(person(this.people.length,this.random,car,this))
    this.targets=this.people.map(citizen=>()=>citizen.car?null:citizen.health)
    this.targetByHealth=new Map(this.people.map((person,i)=>[person.health,this.targets[i]]))
    this.model=actors?citizenModel(actors,this.people.length):null
    this.refresh()
  }

  // Die drei individuellen Personen haben eigene Abläufe. Ihre Getter
  // prüfen auch einen soeben erfolgten Wechsel auf das Motorrad.
  nearbyTargets({x,z},radius,out) {
    out.length=0
    out.push(...this.others)
    if(!this.contacts.cells.size) out.push(...this.targets)
    else for(const health of this.contacts.nearby(x,z,radius)) {
      const get=this.targetByHealth.get(health)
      if(get) out.push(get)
    }
    return out
  }

  get onSound() { return this.sound }
  set onSound(callback) {
    this.sound=callback
    // Auch noch sitzende Lenker können später stürzen oder aufstehen.
    for(const {health} of this.people) health.onSound=callback
  }

  reset() {
    this.contacts.reset()
    for(const person of this.people) {
      person.health.cancelRest?.()
      person.health.socialHold=person.companion=null
      clearAttention(person)
      if(person.exit?.wreck) {
        person.car.doorAngle=0
        person.exit=null
      }
      person.restTime=0
      person.attention=person.pose.alarm=0
      person.health.notice=null
      if(person.car) person.car.caution=person.car.look=0
    }
    this.refresh()
  }

  // Gefahren kurz beachten. Die querende Person behält ihre Richtung
  // und ihren Vortritt. Wiederholte Signale halten niemanden fest.
  alert(kind,source,strength,owner) {
    for(const citizen of this.people) {
      if(citizen.car) {
        if(kind==='impact') warnDriver(this.world,citizen.car,source,owner,citizen.id)
        continue
      }
      const n=notice(this.world,citizen.health,citizen.id,kind,source,strength,owner)
      if(!n) continue
      citizen.attention=n.duration
    }
    for(let i=0;i<this.others.length;i++)
      notice(this.world,this.others[i](),i+this.people.length+1,kind,source,strength,owner)
  }

  separatePlayer(position) {
    // Die Dame und der abgestiegene Fahrer gehören nicht zur Liste
    // der Passanten. Im Kampf auch ihre Standfläche frei halten.
    for(const p of this.onFoot) {
      const x=position.x-p.x,z=position.z-p.z
      if(x*x+z*z>=.55**2 || Math.abs((p.y??0)-position.y)>1.52) continue
      const d=Math.hypot(x,z)
      position.x=p.x+(d?x/d:1)*.55
      position.z=p.z+(d?z/d:0)*.55
    }
  }

  refresh() {
    this.obstacles.length=this.walkers.length=this.bodies.length=this.onFoot.length=0
    for(const person of this.people) {
      if(person.car) continue
      this.bodies.push(person.health)
      if(!person.health.hp || person.health.fall>.6) continue
      this.walkers.push(person.pose)
      this.onFoot.push(person.pose)
      this.obstacles.push(person.pose)
    }
    for(const target of this.others) {
      const health=target()
      if(!health) continue
      this.bodies.push(health)
      if(health.hp && health.fall<.6) this.obstacles.push(health.pose)
      if(health.encounter) this.onFoot.push(health.pose)
    }
  }

  occupies(x,z,r=.28) {
    for(const p of this.obstacles) if(distance2(p,x,z)<(r+radius)**2) return true
    return false
  }

  clear(p,x,z,session,escaping=false) {
    if(!session.driving && !(session.player.parachute && session.player.position.y>2)) {
      const d=distance2(session.player.position,x,z)
      if(d<.58**2 && (!escaping || d<=distance2(session.player.position,p.x,p.z))) return false
    }
    if(session.transition?.point && (session.blocksPedestrian?.(x,z) ||
      distance2(session.transition.point,x,z)<.55**2)) return false
    for(const q of this.obstacles)
      if(p!==q && distance2(q,x,z)<.5**2 && distance2(q,x,z)<distance2(q,p.x,p.z)) return false
    for(const {car,spec} of this.vehicles)
      if(insideCar(car,spec,x,z,radius+.045) && Math.abs(car.position.y-p.y)<1.5 &&
         car.position.y+(car.rollover?.bottom??0)-p.y<1.8) return false
    return true
  }

  parkingWalk(citizen,dt,session) {
    const {pose:p,walkBack:walk,health}=citizen
    p.gait=Math.max(0,p.gait-dt*5)
    p.look=damp(p.look,0,4,dt)
    p.activity=null
    const r=health.routine
    if(walk.look>0) {
      walk.look-=dt
      p.look=.83*Math.sin(walk.look*3.7)
      return
    }
    const q=walk.returning?walk.point:walk.goal
    const dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz)
    if(d>.02) {
      health.move(dt,Math.atan2(dx,dz),Math.min(r?.pace??citizen.pace,d/dt),this.world,
        (x,z)=>!this.clear(p,x,z,session))
    } else if(!walk.returning) {
      p.look=.53*Math.sin(this.time*1.2+citizen.id)
      if(r) {
        // Vom eigenen Parkfeld weg zur Front auf derselben Trottoirseite.
        const facing=walk.yaw+Math.PI/2*walk.point.side
        p.yaw+=clamp(angle(facing-p.yaw),-DAY.watchSpeed*dt,DAY.watchSpeed*dt)
        p.activity=walk.pause<walk.breakTime?'watch':walk.gesture
        p.progress=1-(walk.pause%walk.breakTime)/walk.breakTime
      }
      walk.returning=(walk.pause-=dt)<=0
    } else {
      const yaw=walk.yaw+Math.PI-q.side*Math.PI/2
      p.yaw+=clamp(angle(yaw-p.yaw),-5*dt,5*dt)
      walk.arrived=Math.abs(angle(yaw-p.yaw))<.03
    }
  }

  // Erst nach dem Ausrollen lösen. Während des Ausstiegs bleibt derselbe
  // Lenker im Sitz registriert. Ein neuer Stoss bricht den Versuch ab.
  leaveWreck(person,dt,session,chunks) {
    const {car}=person
    if((!car.disabled && !car.rollover?.settled) || (car.rollover && !car.rollover.settled) ||
       car.state!=='PARKED' || boardingSpeed(car)>.045 || car.collisionTime>0 ||
       session.vehicle===car || chunks && !chunks.ready(car.position.x,car.position.z,4)) {
      if(person.exit?.wreck) {
        car.doorAngle=0
        person.exit=null
      }
      person.restTime=0
      return
    }
    person.restTime=(person.restTime??0)+dt
    if(person.restTime<.48) return
    const occupied=q=>this.occupies(q.x,q.z) || !session.driving && distance2(session.player.position,q.x,q.z)<.85**2 ||
      session.transition?.point && distance2(session.transition.point,q.x,q.z)<.9**2 ||
      this.vehicles.some(v=>v.car!==car && Math.abs(v.car.position.y-q.y)<1.5 &&
        insideCar(v.car,v.spec,q.x,q.z,.34))
    const scene={world:this.world,people:this,occupied}
    const point=car.rollover?wreckExit(car,this.world,chunks,occupied):
      doorPoint(scene,car,-1,false)??doorPoint(scene,car,1,false)
    if(!point || occupied(point) || person.exit?.wreck && distance2(person.exit.point,point.x,point.z)>.12**2) {
      person.exit=null
      person.restTime=.21
      car.doorAngle=0
      return
    }
    if(!person.exit?.wreck) {
      person.exit={wreck:true,point,progress:0,time:0}
      if(!car.rollover) this.onSound?.('open',car.position,.85)
    }
    const t=person.exit.time+=dt/(car.rollover?1.52:1.05)
    person.exit.progress=smoothstep(t,.15,.86)
    if(!car.rollover) {
      car.doorSide=point.side
      car.doorAngle=cabin(car.spec).opening*smoothstep(t,0,.26)*(1-smoothstep(t,.79,1))
    }
    if(t<1) return
    if(!car.rollover) this.onSound?.('close',car.position,.85)
    car.ai=false
    person.leave(point,true)
  }

  // Nach dem ersten Rückzug kurz umdrehen. Ein selbstbewusster Lenker
  // gestikuliert nach der Übernahme, behält aber keinen Anspruch aufs Auto.
  lookAtCar(person,dt) {
    const {pose:p,departure:reaction}=person
    const car=reaction.car,q=car.position
    const d=Math.hypot(q.x-p.x,q.z-p.z),t=reaction.age+=dt
    p.gait=Math.max(0,p.gait-dt*6)
    p.gesture=0
    if(d>19 || t>(reaction.wreck?2.5:1.85) || !sees(this.world,p,q,d,car)) {
      person.departure=null
      return
    }
    const turn=angle(Math.atan2(q.x-p.x,q.z-p.z)-p.yaw)
    p.yaw+=clamp(turn,-5.4*dt,5.4*dt)
    p.look=damp(p.look,clamp(turn,-.9,.9),10,dt)
    if(!reaction.wreck) p.gesture=smoothstep(t,.38,.81)*(1-smoothstep(t,1.21,1.73))
  }

  // Ein Fahrzeug auf der Querlinie hat Vorrang vor einem neuen Schritt
  // auf die Fahrbahn. Sobald jemand quert, sehen die Lenker ihn im Weg.
  canCross(p,q) {
    const dx=q.x-p.x,dz=q.z-p.z,len=Math.hypot(dx,dz)
    for(const {car,spec,vx,vz} of this.vehicles) {
      const x=car.position.x-p.x,z=car.position.z-p.z
      if(Math.abs(car.position.y-p.y)>1.5) continue
      const away=(x*dz-z*dx)/len,closing=-(vx*dz-vz*dx)/len
      if(Math.abs(away)>spec.halfLength+1 && (away*closing<=0 ||
        Math.abs(away)>spec.halfLength+Math.abs(closing)*3.2+1)) continue
      const t=clamp(away/(closing||1),0,3.2)
      const along=((x+t*vx)*dx+(z+t*vz)*dz)/len
      if(along>=-spec.halfWidth && along<=len+spec.halfWidth) return false
    }
    return true
  }

  // Nur die bereits zu dieser Haltestelle Gehenden bilden eine Gruppe.
  // Die drei Plätze liegen längs des Trottoirs ausserhalb der Querungen.
  waitSpot(person,stop,session,ready) {
    const {route,node,pose:p}=person,from=route[node]
    if(!from || from.cross || stop.cross || !ready) return null
    const len=Math.hypot(from.x-stop.x,from.z-stop.z)
    if(len<.1) return null
    let best=Infinity,chosen=null
    for(const offset of [0,.82,-.82]) {
      const x=stop.x+(from.x-stop.x)*offset/len,z=stop.z+(from.z-stop.z)*offset/len
      if(this.people.some(other=>other.stand && distance2(other.stand,x,z)<.7**2)) continue
      if(route.some((q,i)=>q.cross && Math.min(distance2(q,x,z),distance2(route[i+1],x,z))<1.35**2)) continue
      if(!this.clear(p,x,z,session) || !this.world.clearBox(x,z,0,radius,radius,1.8,null,p.y)) continue
      const risk=placeRisk(person.health,{x,z,y:p.y})
      if(!risk) return {x,z,stop}
      if(risk<best) {best=risk;chosen={x,z,stop}}
    }
    return chosen
  }

  watchBus(person,session,dt) {
    const p=person.pose
    if((person.busScan??0)<=this.time) {
      person.busScan=this.time+.24
      person.bus=null
      let best=24
      for(const bus of session.buses) {
        const q=bus.position,x=p.x-q.x,z=p.z-q.z,d=Math.hypot(x,z)
        if(d>=best || x*Math.sin(bus.yaw)+z*Math.cos(bus.yaw)<-6 ||
           !sees(this.world,p,q,d,bus.owner??bus)) continue
        best=d
        person.bus=bus
      }
    }
    if(!person.bus) return false
    const q=person.bus.position,turn=angle(Math.atan2(q.x-p.x,q.z-p.z)-p.yaw)
    p.yaw+=clamp(turn*.57,-2.1,2.1)*dt
    p.look=damp(p.look,clamp(turn,-1.05,1.05),10,dt)
    return true
  }

  walk(citizen,dt,session,ready) {
    const {pose:p,route,direction:dir,node}=citizen
    const r=citizen.health.routine
    const random=r?.random??this.random
    p.gait=Math.max(0,p.gait-dt*5)
    p.look=damp(p.look,0,4,dt)
    const target=node+dir,q=route[target]
    const n=citizen.health.notice
    const attention=n && n.age>=0 && n.age<n.duration
    if(attention && !citizen.crossing && !citizen.looking && n.age<n.pause) {
      if(n.watch) {
        p.yaw+=clamp(angle(Math.atan2(n.x-p.x,n.z-p.z)-p.yaw),-2.8*dt,2.8*dt)
      } else if(n.back && ready) {
        const yaw=Math.atan2(p.x-n.x,p.z-n.z)
        const step=dt*(n.kind==='impact'?1.43:.93)
        const x=p.x+step*Math.sin(yaw),z=p.z+step*Math.cos(yaw)
        if(this.clear(p,x,z,session) && this.world.clearBox(x,z,0,radius,radius,1.8,null,p.y)) {
          p.x=x
          p.z=z
          p.gait=Math.min(1,p.gait+dt*10)
        }
      }
      return
    }
    if(citizen.wait>0) {
      if(r) r.speed=0
      citizen.wait-=dt
      if(!attention && !(route[node]?.busStop && this.watchBus(citizen,session,dt)))
        p.look=.62*Math.sin(this.time*1.3+citizen.id)
      if(citizen.wait<=0) citizen.stand=citizen.bus=null
      return
    }
    const companion=citizen.companion
    if(!companion && q.busStop && !citizen.stand && !citizen.crossing && distance2(q,p.x,p.z)<2.25**2)
      citizen.stand=this.waitSpot(citizen,q,session,ready)
    const goal=citizen.stand?.stop===q?citizen.stand:q
    let dx=goal.x-p.x,dz=goal.z-p.z
    if(!citizen.crossing && route[Math.min(node,target)]?.cross) {
      citizen.looking+=dt
      p.look=.94*Math.sin(citizen.looking*5.1)
      p.yaw+=clamp(angle(Math.atan2(dx,dz)-p.yaw),-3*dt,3*dt)
      if(citizen.looking<1.05 || !this.canCross(p,q)) return
      citizen.crossing=true
      citizen.looking=0
    }
    // Ein gemeinsamer Spaziergang verschiebt nur das nächste Zwischenziel.
    // Auf dem Streifen bleiben Vortritt, Tempo und Blick vollständig individuell.
    if(companion && !citizen.crossing && ready && route[node]) {
      const a=route[node],sx=q.x-a.x,sz=q.z-a.z,len=Math.hypot(sx,sz)||1
      dx+=companion.offset*sz/len
      dz-=companion.offset*sx/len
    }
    // Auf dem Streifen versetzt gehen. Zwei entgegenkommende Personen
    // können so auch bei einer fern simulierten Querung aneinander vorbei.
    if(citizen.crossing) {
      const a=route[node],sx=q.x-a.x,sz=q.z-a.z,len=Math.hypot(sx,sz)
      const offset=.61
      dx-=offset*sz/len
      dz+=offset*sx/len
      const lateral=((p.x-a.x)*sz-(p.z-a.z)*sx)/len
      const correct=(offset+lateral)*Math.max(0,Math.hypot(dx,dz)/1.4-1)
      dx-=correct*sz/len
      dz+=correct*sx/len
    }
    const d=Math.hypot(dx,dz),u=dx/(d||1),v=dz/(d||1)
    let pace=citizen.crossing?(citizen.hurryUntil>this.time?3.46:1.64):r?.pace??citizen.pace
    if(companion && !citizen.crossing && ready) pace=companion.pace
    const turnLimit=(r?DAY.turn*r.pace/1.3:4.5)*dt
    if(r && !citizen.crossing) pace=paceFor(r,dt,pace*(p.gaitStyle==='rested'?.76:1),
      r.plan?.node===target || q.stop || !route[target+dir]?d:Infinity)
    let side=0
    if(!citizen.crossing && d>.31) {
      const turn=angle(Math.atan2(dx,dz)-p.yaw)
      if(Math.abs(turn)>1.14) {
        p.yaw+=clamp(turn,-turnLimit,turnLimit)
        return
      }
      pace*=1-.36*smoothstep(Math.abs(turn),.4,1.14)
    }
    if(ready) {
      for(const other of this.obstacles) {
        if(other===p) continue
        const x=other.x-p.x,z=other.z-p.z
        if(x*x+z*z>2.25) continue
        const ahead=x*u+z*v,lateral=x*v-z*u
        if(ahead<-.19 || Math.abs(lateral)>.64) continue
        side=(Math.abs(lateral)<.12?-1:-Math.sign(lateral))*(1-Math.abs(lateral)/.65)
      }
      if(!citizen.crossing && attention) {
        const x=p.x-n.x,z=p.z-n.z
        const distance=Math.hypot(x,z)
        if(distance<3 && x*u+z*v<.25) {
          side=(Math.sign(x*v-z*u)||1)*.88
          pace*=.52
        } else if(distance<6) pace*=.85
      } else if(!side && !citizen.crossing && route[node] && d>.45) {
        // Bei Wiedererkennung etwas früher Platz machen. Höchstens
        // einen halben Schritt von der geprüften Wegachse weggehen.
        const avoid=memoryStep(citizen.health,u,v)
        if(avoid) {
          const a=route[node],sx=q.x-a.x,sz=q.z-a.z
          const offset=((p.x-a.x)*sz-(p.z-a.z)*sx)/(Math.hypot(sx,sz)||1)
          side=avoid*(1-smoothstep(Math.sign(avoid)*offset,.24,.53))
          pace*=1-.31*Math.abs(avoid)
        }
      }
    }
    const step=Math.min(d,dt*Math.max(0,pace))
    // Beim Weggehen auf engem Raum zuerst seitlich am wartenden
    // Nachbarn vorbeigehen können, ohne in seinen Standplatz zu drängen.
    const station=route[node]?.busStop || q.busStop
    for(let j=0;j<(station?6:4);j++) {
      const dodge=j===0?side:j===1?0:j===2?-.86:j===3?.86:j===4?-1:1
      if(j===1 && !side || j>=2 && (!ready || citizen.crossing)) continue
      const ahead=j>=4?0:1
      const length=step/Math.sqrt(ahead+dodge*dodge)
      const x=p.x+(ahead*u+v*dodge)*length,z=p.z+(ahead*v-u*dodge)*length
      if(!this.clear(p,x,z,session) || ready && !this.world.clearBox(x,z,0,radius,radius,1.8,null,p.y)) continue
      p.yaw+=clamp(angle(Math.atan2(x-p.x,z-p.z)-p.yaw),-turnLimit,turnLimit)
      p.x=x
      p.z=z
      p.gait=Math.min(1,p.gait+dt*9)
      citizen.blocked=0
      if(Math.hypot(dx-(ahead*u+v*dodge)*length,dz-(ahead*v-u*dodge)*length)<.06) {
        citizen.node=target
        citizen.crossing=false
        if(!route[target+dir]) {
          citizen.direction*=-1
          citizen.wait=1+random()*4
        } else if(q.stop) citizen.wait=companion || q.busStop && !citizen.stand && ready?0:(4+random()*10)*(r?.main.stay??1)
        else if(!q.cross && !route[target-1]?.cross && random()<.042) citizen.wait=.65+random()*2
      }
      return
    }
    // Beim gegenseitigen Ausweichen können beide den Zwischenpunkt
    // seitlich passieren. Dann nicht zurück in die andere Person drehen.
    // Der nächste Schritt wird wieder vollständig auf Kollision geprüft.
    if(!citizen.crossing && d<radius && route[node] && route[target+dir] &&
       !q.stop && !q.cross && !route[target-1]?.cross && r?.plan?.node!==target &&
       dx*(q.x-route[node].x)+dz*(q.z-route[node].z)<=0) {
      citizen.node=target
      citizen.blocked=0
      return
    }
    if((citizen.blocked+=dt)>3 && !citizen.crossing && route[node]) {
      citizen.stand=null
      citizen.node=target
      citizen.direction*=-1
      citizen.blocked=0
    }
  }

  update(dt,session,visible=()=>false,chunks) {
    if(dt<=0) return
    this.time+=dt
    const strike=session.player?.punch
    if(!session.driving && strike && (!this.punchAge || strike.age<this.punchAge))
      this.alert('punch',session.player.position,1)
    this.punchAge=strike?.age??0
    const position=session.subject.position
    let n=0
    const add=(car,spec,dir)=>{
      if(!car) return
      const info=this.vehicles[n++]??={}
      info.car=car
      info.spec=car.rollover??spec
      info.s=Math.sin(car.yaw)
      info.c=Math.cos(car.yaw)
      const forward=dir*(car.speed+(car.rebound??0)),lateral=car.lateral??0
      const moving=car.velocity && (car.velocity.x || car.velocity.z)
      info.vx=moving?car.velocity.x:info.s*forward+info.c*lateral
      info.vz=moving?car.velocity.z:info.c*forward-info.s*lateral
      info.speed=Math.hypot(info.vx,info.vz)
      info.range2=Math.min(64,1.5*(info.speed+4.2)+info.spec.halfLength+1)**2
    }
    for(const car of session.fleet) add(car,car.spec,-1)
    add(session.car,session.car?.spec??CAR,-1)
    add(session.bike,SCOOTER,1)
    for(const v of session.garage??[]) add(v,v.spec,v.spec.riderHeight?1:-1)
    for(const kick of session.kicks??[]) add(kick,kick.spec,1)
    for(const bus of session.buses) add(bus,busBody,1)
    this.vehicles.length=n
    this.refresh()
    for(const citizen of this.people) {
      if(citizen.car) {
        if(citizen.car.disabled || citizen.car.rollover || citizen.restTime)
          this.leaveWreck(citizen,dt,session,chunks)
        continue
      }
      const {pose:p,health}=citizen
      const dist=distance2(p,position.x,position.z)
      citizen.pending+=dt
      // In Fahrzeugnähe auch ausser Sicht pro Physikschritt gehen. Sonst
      // entspräche der gebündelte Weg einer unrealistischen Relativgeschwindigkeit.
      if(!health.active && !citizen.crossing && !citizen.walkBack && !citizen.evasion && !citizen.departure &&
         citizen.pending<(dist>WORLD.medium**2?.22:dist>WORLD.npcRange**2?.069:0) &&
         !this.vehicles.some(({car})=>distance2(car.position,p.x,p.z)<14**2)) continue
      const h=citizen.pending,x=p.x,z=p.z,yaw=p.yaw,phase=p.phase
      citizen.pending=0
      const alert=attend(health,h,this.world)
      citizen.attention=alert?Math.max(0,alert.duration-alert.age):0
      p.alarm=alert?alert.alarm:damp(p.alarm,0,6,h)
      const ready=!chunks || chunks.ready(x,z,1)
      const returning=canReturn(citizen)
      if(health.active) {
        session.rest?.interrupt(health)
        const retreat=citizen.departure && health.state===NPC_STATE.FLEEING && health.threat && !health.impulse
        if(!retreat) clearAttention(citizen)
        health.update(h,position,this.world,visible,(u,v)=>!this.clear(p,u,v,session,true),ready)
        if(!citizen.route && health.state===NPC_STATE.FLEEING && health.time>(citizen.departure?.retreat??3.3)) {
          health.resume()
        }
      } else if(!ready || health.cancelRest || !evade(this,citizen,session,h)) {
        if(session.rest?.walker(citizen,h,ready)) {
          if(returning) citizen.walkBack.pause=Math.max(0,citizen.walkBack.pause-h)
        } else if(returning) this.parkingWalk(citizen,h,session)
        else if(citizen.departure) this.lookAtCar(citizen,h)
        else if(citizen.route) this.walk(citizen,h,session,ready)
        else if(ready && (citizen.wait-=h)<=0) {
          joinWalkway(citizen,this.world,chunks)
          citizen.wait=1
        }
      } else {
        citizen.departure=null
        p.gesture=0
      }
      p.vx=(p.x-x)/h
      p.vz=(p.z-z)/h
      p.turn=damp(p.turn,clamp(angle(p.yaw-yaw)/(3*h),-1,1),9,h)
      if(alert && !citizen.crossing && !citizen.looking) {
        p.look=alert.look
      }
      if(citizen.glance) glanceBack(citizen,this.world,h)
      if(health.active || citizen.id>=starts.length && !p.interaction)
        p.y=pedestrianFloor(this.world,p.x,p.z,p.y)
      // Gehen, Parkweg und Flucht teilen eine Wegphase. Die Ferse setzt
      // pro halber Periode auf. Ein blockierter Schritt bleibt lautlos.
      const travel=Math.hypot(p.x-x,p.z-z)
      const walking=!health.impulse&&!health.fall&&travel<h*4.5&&(!p.interaction || p.gait>0)
      p.running=damp(p.running,walking?smoothstep(travel/h,1.82,2.8):0,12,h)
      if(p.running<.001) p.running=0
      if(walking) {
        const base=health.active || citizen.evasion?citizen.stride:npcStride(p,citizen.stride)
        p.stride=lerp(base,1.72+.032*(citizen.id%4),p.running)
        if(health.counter) p.stride=lerp(p.stride,MELEE.shuffleStride,Math.abs(health.counter.across))
        const next=phase+travel*2*Math.PI/p.stride
        p.phase=next%(2*Math.PI)
        if(!p.evadeLift && dist<15**2 && Math.floor(phase/Math.PI)!==Math.floor(next/Math.PI))
          this.onSound?.('step',p,p.gait)
      }
    }
    this.contacts.index(this.bodies)
    for(const {car,spec} of this.vehicles) this.contacts.trace(car,spec,dt,this.world,this.onSound)
    for(const car of session.fleet) if(car.returningDriver?.health.active) canReturn(car.returningDriver)
  }

  needsRender(position,visible) {
    return this.walkers.some(p=>distance2(p,position.x,position.z)<PEOPLE_DETAIL.far**2 && visible(p))
  }

  draw(position) { this.model?.draw(this.people,position,this.time) }
  dispose() { this.model?.dispose(); this.reset() }
}
