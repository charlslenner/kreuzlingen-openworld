import { MathUtils } from 'three'
import { NpcHealth, NPC_STATE } from './combat.js'
import { personalities } from './personality.js'
import { CAR, MELEE, SCOOTER, WORLD, PEOPLE_DETAIL } from './config.js'
import { attend,notice,warnDriver } from './attention.js'
import { angle } from './scooterRoute.js'
import { floorHeight } from './roadSurface.js'
import { widths } from './markings.js'
import { citizenModel } from './citizenModel.js'
import { footpaths } from './footpaths.js'
import { PersonContacts } from './personContacts.js'

const {clamp,damp,lerp,smoothstep}=MathUtils
const radius=.245
// Tatsächlicher Aufbau aus postBus.js, ohne seitliche Sicherheitsreserve.
const busBody={halfWidth:1.26,halfLength:6}
const distance2=(p,x,z)=>(p.x-x)**2+(p.z-z)**2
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
    attention:0,watchX:0,watchZ:0,
    pace:pair?1.32:1.02+random()*.61,friend:pair?9-id:null
  }
  const health=citizen.health=new NpcHealth(pose,home,{personality:personalities.citizens[id],onRespawn(){
    Object.assign(pose,home,{gait:0,vx:0,vz:0,running:0,turn:0,alarm:0})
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
      car.driver=citizen.car=citizen.exit=null
      car.caution=car.look=car.watchAngle=0
      const yaw=car.yaw-(point.side??-1)*Math.PI/2+Math.PI
      Object.assign(home,{x:point.x,y:point.y??0,z:point.z,yaw})
      Object.assign(pose,home,{gait:0,look:0,vx:0,vz:0})
      citizen.route=null
      citizen.pending=citizen.wait=0
      pool.refresh()
    }
    citizen.leave=point=>{
      if(car.driver!==citizen) return false
      stepOut(point)
      health.flee(car.position)
      return true
    }
    citizen.beginWalk=(point,goal)=>{
      if(car.driver!==citizen || car.state!=='PARKED' || car.returningDriver || health.active) return false
      stepOut(point)
      car.returningDriver=citizen
      citizen.walkBack={car,point:{...point},goal:{...goal},origin:car.position.clone(),yaw:car.yaw,
        pause:12+8*random(),returning:false,arrived:false}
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
  if(!citizen.health.active && car.state==='PARKED' && !car.driver && car.returningDriver===citizen &&
     car.position.distanceToSquared(walk.origin)<.045**2 && Math.abs(angle(car.yaw-walk.yaw))<.018 &&
     Math.abs(car.speed)<.025) return true
  if(car.returningDriver===citizen) car.returningDriver=null
  citizen.walkBack=null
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
    this.model=actors?citizenModel(actors,this.people.length):null
    this.refresh()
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
      citizen.watchX=n.x
      citizen.watchZ=n.z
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
      if(insideCar(car,spec,x,z,radius) && Math.abs(car.position.y-p.y)<1.5) return false
    return true
  }

  parkingWalk(citizen,dt,session) {
    const {pose:p,walkBack:walk,health}=citizen
    p.gait=Math.max(0,p.gait-dt*5)
    p.look=damp(p.look,0,4,dt)
    const q=walk.returning?walk.point:walk.goal
    const dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz)
    if(d>.02) {
      health.move(dt,Math.atan2(dx,dz),Math.min(citizen.pace,d/dt),this.world,
        (x,z)=>!this.clear(p,x,z,session))
    } else if(!walk.returning) {
      p.look=.53*Math.sin(this.time*1.2+citizen.id)
      walk.returning=(walk.pause-=dt)<=0
    } else {
      const yaw=walk.yaw+Math.PI-q.side*Math.PI/2
      p.yaw+=clamp(angle(yaw-p.yaw),-5*dt,5*dt)
      walk.arrived=Math.abs(angle(yaw-p.yaw))<.03
    }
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

  walk(citizen,dt,session,ready) {
    const {pose:p,route,direction:dir,node}=citizen
    p.gait=Math.max(0,p.gait-dt*5)
    p.look=damp(p.look,0,4,dt)
    const target=node+dir,q=route[target]
    const n=citizen.health.notice
    const attention=n && n.age>=0 && n.age<n.duration
    if(attention && !citizen.crossing && !citizen.looking && n.age<n.pause) {
      if(n.back && ready) {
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
      citizen.wait-=dt
      if(!attention) p.look=.62*Math.sin(this.time*1.3+citizen.id)
      return
    }
    let dx=q.x-p.x,dz=q.z-p.z
    if(!citizen.crossing && route[Math.min(node,target)]?.cross) {
      citizen.looking+=dt
      p.look=.94*Math.sin(citizen.looking*5.1)
      p.yaw+=clamp(angle(Math.atan2(dx,dz)-p.yaw),-3*dt,3*dt)
      if(citizen.looking<1.05 || !this.canCross(p,q)) return
      citizen.crossing=true
      citizen.looking=0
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
    let pace=citizen.crossing?1.64:citizen.pace
    let side=0
    if(!citizen.crossing && d>.31) {
      const turn=angle(Math.atan2(dx,dz)-p.yaw)
      if(Math.abs(turn)>1.14) {
        p.yaw+=clamp(turn,-4.5*dt,4.5*dt)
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
        const x=p.x-citizen.watchX,z=p.z-citizen.watchZ
        const distance=Math.hypot(x,z)
        if(distance<3 && x*u+z*v<.25) {
          side=(Math.sign(x*v-z*u)||1)*.88
          pace*=.52
        } else if(distance<6) pace*=.85
      }
      if(!citizen.crossing) for(const {car,spec,vx,vz} of this.vehicles) {
        const x=p.x-car.position.x,z=p.z-car.position.z
        if(x*x+z*z>13**2 || x*vx+z*vz<.5 || Math.abs(car.position.y-p.y)>1.5) continue
        const t=clamp((x*vx+z*vz)/(vx*vx+vz*vz),0,.6)
        if(!attention && x*x+z*z<8*8 && vx*vx+vz*vz>5)
          p.look=damp(p.look,clamp(angle(Math.atan2(-x,-z)-p.yaw),-.91,.91),7,dt)
        if(!insideCar(car,spec,p.x-vx*t,p.z-vz*t,.48)) continue
        side=(Math.sign(x*v-z*u)||1)*1.65
        pace*=.6
        p.look=-Math.sign(side)*.82
        p.alarm=Math.max(p.alarm,.7)
      }
    }
    if(citizen.friend!==null && !citizen.crossing) {
      const friend=this.people[citizen.friend].pose
      const gap=(friend.x-p.x)*u+(friend.z-p.z)*v
      pace+=clamp(gap*.57,-.4,.4)
      if(Math.abs(gap)<1.5 && d>1.2) side+=citizen.id===4?-.24:.24
    }
    const step=Math.min(d,dt*pace)
    for(let j=0;j<4;j++) {
      const dodge=j===0?side:j===1?0:j===2?-.86:.86
      if(j===1 && !side || j>=2 && (!ready || citizen.crossing)) continue
      const length=step/Math.sqrt(1+dodge*dodge)
      const x=p.x+(u+v*dodge)*length,z=p.z+(v-u*dodge)*length
      if(!this.clear(p,x,z,session) || ready && !this.world.clearBox(x,z,0,radius,radius,1.8,null,p.y)) continue
      p.yaw+=clamp(angle(Math.atan2(x-p.x,z-p.z)-p.yaw),-4.5*dt,4.5*dt)
      p.x=x
      p.z=z
      p.gait=Math.min(1,p.gait+dt*9)
      citizen.blocked=0
      if(Math.hypot(dx-(u+v*dodge)*length,dz-(v-u*dodge)*length)<.06) {
        citizen.node=target
        citizen.crossing=false
        if(!route[target+dir]) {
          citizen.direction*=-1
          citizen.wait=1+this.random()*4
        } else if(q.stop) citizen.wait=4+this.random()*10
        else if(!q.cross && !route[target-1]?.cross && this.random()<.042) citizen.wait=.65+this.random()*2
      }
      return
    }
    if((citizen.blocked+=dt)>3 && !citizen.crossing && route[node]) {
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
      info.spec=spec
      info.vx=dir*Math.sin(car.yaw)*car.speed
      info.vz=dir*Math.cos(car.yaw)*car.speed
    }
    for(const car of session.fleet) add(car,car.spec,-1)
    add(session.car,CAR,-1)
    add(session.bike,SCOOTER,1)
    for(const kick of session.kicks??[]) add(kick,kick.spec,1)
    for(const bus of session.buses) add(bus,busBody,1)
    this.vehicles.length=n
    this.refresh()
    for(const citizen of this.people) {
      if(citizen.car) continue
      const {pose:p,health}=citizen
      const dist=distance2(p,position.x,position.z)
      citizen.pending+=dt
      // In Fahrzeugnähe auch ausser Sicht pro Physikschritt gehen. Sonst
      // entspräche der gebündelte Weg einer unrealistischen Relativgeschwindigkeit.
      if(!health.active && !citizen.crossing && !citizen.walkBack &&
         citizen.pending<(dist>WORLD.medium**2?.22:dist>WORLD.npcRange**2?.069:0) &&
         !this.vehicles.some(({car})=>distance2(car.position,p.x,p.z)<14**2)) continue
      const h=citizen.pending,x=p.x,z=p.z,yaw=p.yaw,phase=p.phase
      citizen.pending=0
      const alert=attend(health,h)
      citizen.attention=alert?Math.max(0,alert.duration-alert.age):0
      p.alarm=alert?alert.alarm:damp(p.alarm,0,6,h)
      const ready=!chunks || chunks.ready(x,z,1)
      if(canReturn(citizen)) this.parkingWalk(citizen,h,session)
      else if(health.active) {
        health.update(h,position,this.world,visible,(u,v)=>!this.clear(p,u,v,session,true),ready)
        if(!citizen.route && health.state===NPC_STATE.FLEEING && health.time>3.3) {
          health.resume()
          health.trail.length=0
        }
      } else if(citizen.route) this.walk(citizen,h,session,ready)
      else if(ready && (citizen.wait-=h)<=0) {
        joinWalkway(citizen,this.world,chunks)
        citizen.wait=1
      }
      p.vx=(p.x-x)/h
      p.vz=(p.z-z)/h
      p.turn=damp(p.turn,clamp(angle(p.yaw-yaw)/(3*h),-1,1),9,h)
      if(alert && !citizen.crossing && !citizen.looking) {
        p.look=alert.look
      }
      if(health.active || citizen.id>=starts.length) p.y=floorHeight(p.x,p.z,p.y)
      // Gehen, Parkweg und Flucht teilen eine Wegphase. Die Ferse setzt
      // pro halber Periode auf. Ein blockierter Schritt bleibt lautlos.
      const travel=Math.hypot(p.x-x,p.z-z)
      const walking=!health.impulse&&!health.fall&&travel<h*4.5
      p.running=damp(p.running,walking?smoothstep(travel/h,1.82,2.8):0,12,h)
      if(p.running<.001) p.running=0
      if(walking) {
        p.stride=lerp(citizen.stride,1.72+.032*(citizen.id%4),p.running)
        if(health.counter) p.stride=lerp(p.stride,MELEE.shuffleStride,Math.abs(health.counter.across))
        const next=phase+travel*2*Math.PI/p.stride
        p.phase=next%(2*Math.PI)
        if(dist<15**2 && Math.floor(phase/Math.PI)!==Math.floor(next/Math.PI))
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
