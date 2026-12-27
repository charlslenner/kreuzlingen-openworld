import { Euler,MathUtils,Vector3 } from 'three'
import { BODY,HEIGHT } from './player.js'
import { floorHeight } from './roadSurface.js'
import { terrain,worldY } from './terrain.js'
import { BOARDING as timing,TRAFFIC_DETAIL } from './config.js'
import { angle } from './scooterRoute.js'
import { cabin,doorHandle } from './cabin.js'
import { transmission } from './driving.js'

const {lerp,smoothstep}=MathUtils
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const rotation=new Euler(),origin=new Vector3()
const seated={}

// Auch bei stehenden Rädern kann sich die Tür noch bewegen. Der
// Rückstoss klingt unabhängig vom Antrieb ab, die äusserste Ecke
// begrenzt die zusätzliche Geschwindigkeit durch die Drehung.
export function boardingSpeed({speed,lateral,rebound,spin,spec}) {
  const cornerSpeed=spin?Math.abs(spin)*Math.hypot(spec.halfWidth,spec.halfLength):0
  return Math.hypot(speed,lateral)+Math.abs(rebound)+cornerSpeed
}

// Die Reservierung umfasst die vollständige Tür, die Füsse neben dem
// Schweller und bei einer Übernahme auch den eigenen Ausweichschritt.
export function inDoorway(car,side,x,z,radius=.25,transfer=false) {
  const q=cabin(car.spec),c=Math.cos(car.yaw),s=Math.sin(car.yaw)
  const dx=x-car.position.x,dz=z-car.position.z
  const u=side*(dx*c-dz*s),v=dx*s+dz*c
  const end=q.outerZ+(transfer?1.04:.54)
  return u>q.hingeX-radius && u<car.spec.halfWidth+1.1+radius &&
    v>q.hingeZ-.1-radius && v<end+radius
}

function doorFree(session,car,side,transfer,y) {
  const {world,people}=session,{halfWidth:w}=car.spec
  const q=cabin(car.spec),start=q.hingeZ-.12,end=q.outerZ+(transfer?1.19:.61)
  const [u,v]=car.point(side*(w+.495),(start+end)/2)
  if(!world.clearBox(u,v,car.yaw,.655,(end-start)/2,HEIGHT,car,y)) return false
  for(const p of people?.obstacles??[]) {
    if(Math.abs((p.y??0)-y)<1.8 && inDoorway(car,side,p.x,p.z,.245,transfer)) return false
  }
  return true
}

// Vom Beifahrersitz her ist ein Einstieg nur bei leerem Auto möglich.
export function doorPoint(session,car,side,entry,driver=false) {
  const {world,player}=session,{halfWidth:w,seatZ}=car.spec
  const q=cabin(car.spec)
  const along=driver?seatZ+.13:entry?q.outerZ+.252:seatZ,offset=driver?1.42:entry?.37:.59
  const [x,z]=car.point(side*(w+offset),along)
  const y=floorHeight(x,z,car.position.y)
  const point={x,z,y,yaw:car.yaw+side*1.03,side}
  if(Math.abs(worldY(point)-worldY(car.position))>.41 || session.occupied(point)) return null
  if(driver) {
    const [u,v]=car.point(side*(w+.79),along)
    if(!world.clearBox(u,v,car.yaw,.96,.36,HEIGHT,car,y)) return null
  } else if(!doorFree(session,car,side,!!car.driver,y)) return null
  if(entry) {
    const p=player.position,dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz)
    const lateral=(p.x-car.position.x)*Math.cos(car.yaw)-(p.z-car.position.z)*Math.sin(car.yaw)
    if(side*lateral<w-.02 || d>1.82 ||
       !world.clearBox((p.x+x)/2,(p.z+z)/2,Math.atan2(dx,dz),BODY,d/2+BODY,HEIGHT,car,y)) return null
    for(const person of session.people?.obstacles??[]) {
      const k=MathUtils.clamp(((person.x-p.x)*dx+(person.z-p.z)*dz)/(d*d||1),0,1)
      if(Math.abs((person.y??0)-y)<1.8 && Math.hypot(person.x-p.x-k*dx,person.z-p.z-k*dz)<.53) return null
    }
  }
  return point
}

export function access(session,car) {
  const {player,driving}=session, p=player.position
  if(driving || car.rollover || car.disabled || !player.grounded || car.state==='PARKING' || car.state==='RETURNING' ||
    p.distanceToSquared(car.position)>13 || boardingSpeed(car)>TRAFFIC_DETAIL.takeoverSpeed ||
    session.aboveFloor()>.2 ||
    Math.abs(worldY(p)-worldY(car.position))>.45) return null
  for(const side of [-1,1]) {
    const point=doorPoint(session,car,side,true)
    if(point && (!car.driver || doorPoint(session,car,side,false,true))) return point
    if(car.driver) break
  }
  return null
}

export function startBoarding(session,car,point,exiting) {
  const player=session.player
  const from={...player.position,yaw:player.yaw}
  const approach=exiting?0:gap(from,point)/timing.approach
  const duration=(exiting?timing.exit:timing.entry)+timing.highSeat*smoothstep(car.spec.seatY,.58,.81)
  let finish
  if(exiting) {
    // Die letzte Stufe neben dem Sitz folgt wieder dem Boden, insbesondere
    // am Gefälle der Unterführungen. Vorher noch näher am Griff stehen.
    finish=point
    const [x,z]=car.point(point.side*(car.spec.halfWidth+.37),cabin(car.spec).outerZ+.252)
    point={...point,x,z,y:floorHeight(x,z,point.y)}
  }
  const cross=point.side>0?timing.cross:0
  session.transition={point,finish,from,exiting,time:0,approach,cross,ai:car.ai,state:car.state,
    running:!!car.driver,duration,release:car.driver ? doorPoint(session,car,point.side,false,true) : null}
  car.ai=false
  car.state='BOARDING'
  car.throttle=false
  car.indicator=car.horn=car.doorAngle=0
  car.doorSide=point.side
  car.removeFootprint?.()
  if(!car.driver || exiting) car.stop(true)
  if(exiting) player.ride=carPose(car,point,1,0)
}

// Beide Standpunkte bleiben in Weltkoordinaten liegen, während sich Hüfte
// und Oberkörper drehen. Pro Auto gibt es genau einen wiederverwendeten Satz.
function contacts() {
  return {car:true,lift:0,grip:new Vector3(),
    feet:[{anchor:new Vector3()},{anchor:new Vector3()}]}
}

function anchorFoot(foot,point,side,car,wait) {
  const {anchor}=foot,c=Math.cos(point.yaw),s=Math.sin(point.yaw)
  anchor.x=point.x+side*.121*c-.065*s+Math.sin(car.yaw)*wait
  anchor.z=point.z-side*.121*s-.065*c+Math.cos(car.yaw)*wait
  anchor.y=terrain(anchor.x,anchor.z)+floorHeight(anchor.x,anchor.z,point.y)+.116
}

export function carPose(car,point,blend,handle,phase=null) {
  const {seatX,seatY,seatZ}=car.spec
  const side=point.side??car.doorSide??-1
  const ride=car.seatPose??=contacts()
  const pitch=car.pitch+car.bodyPitch,bank=car.bank+car.bodyRoll
  const {arc=0,wait=0,inside=false,duck=0,inner=blend,outer=blend,
    turn=blend,settle=blend,weight=0,cross=0}=phase??seated
  rotation.set(pitch,car.yaw,bank,'YXZ')
  origin.set(seatX*(1-2*cross),0,seatZ).applyEuler(rotation)
  let x=origin.x+car.position.x,z=origin.z+car.position.z,y=origin.y+car.contact
  if(car.rollover) {
    x+=car.rollover.offsetX
    z+=car.rollover.offsetZ
  }
  let yaw=car.yaw
  if(phase) {
    const outward=side*(.18*arc+.09*wait),rear=-.235*arc+.617*wait
    const c=Math.cos(car.yaw),s=Math.sin(car.yaw)
    const pivot=side*(.95-.95*turn-1.23*arc)
    yaw=car.yaw+pivot+.08*side*(1-turn)
    x=lerp(point.x+c*outward+s*rear,x,blend)
    z=lerp(point.z-s*outward+c*rear,z,blend)
    y=lerp(worldY(point),y,blend)
    for(let i=0;i<2;i++) {
      const foot=ride.feet[i],sign=i?1:-1
      foot.step=sign===side?outer:inner
      const stride=sign===side?phase.trailing:phase.leading
      anchorFoot(foot,point,sign,car,.617*stride)
      foot.anchor.y+=.085*Math.sin(Math.PI*stride)
    }
    if(handle) doorHandle(ride.grip,car,side,inside).applyEuler(rotation)
      .add(origin.set(car.position.x,car.contact,car.position.z))
  }
  ride.x=x
  ride.y=y-terrain(x,z)
  ride.z=z
  ride.yaw=yaw
  ride.stanceYaw=point.yaw??car.yaw
  ride.side=side
  ride.blend=blend
  ride.handle=handle
  ride.seatY=seatY
  ride.steer=car.steer
  ride.cross=cross
  ride.lean=-bank*blend
  ride.pitch=pitch*blend
  ride.vehicle=car
  ride.duck=duck
  ride.settle=settle
  ride.weight=weight
  ride.inside=inside
  ride.active=!!phase
  return ride
}

function doorMotion(session,car,t,elapsed) {
  const {exiting,duration,release,point}=t
  // Die Tür bleibt während des gesamten Fahrerwechsels geöffnet.
  const pause=release?timing.release:0
  const delay=MathUtils.clamp(elapsed-duration*.34,0,pause)
  const k=MathUtils.clamp((elapsed-delay-(exiting?t.cross:0))/duration,0,1)
  const phase=t.phase??={}
  // Bei einer blockierten Fahrertür zuerst auf die Beifahrerseite rücken.
  // So bleiben auch die innenliegenden Griffe in Reichweite.
  phase.cross=t.cross?smoothstep(exiting?elapsed:duration+t.cross-elapsed,0,t.cross):0
  let open,handle,blend
  if(exiting) {
    // Zuerst von innen aufdrücken, dann den äusseren Fuss belasten.
    // Nach dem Aufrichten die Tür von aussen schliessen und loslassen.
    open=smoothstep(k,.11,.32)*(1-smoothstep(k,.71,.925))
    phase.outer=1-smoothstep(k,.24,.50)
    phase.inner=1-smoothstep(k,.44,.726)
    phase.turn=1-smoothstep(k,.27,.66)
    phase.settle=1-smoothstep(k,.39,.69)
    blend=1-smoothstep(k,.29,.685)
    phase.inside=k<.5
    phase.duck=smoothstep(k,.08,.35)*(1-smoothstep(k,.49,.724))
    phase.arc=open*smoothstep(k,.566,.705)
    phase.weight=smoothstep(k,.586,.7)*(1-smoothstep(k,.928,1))
    handle=smoothstep(k,0,.108)*(1-smoothstep(k,.32,.405))+
      smoothstep(k,.63,.71)*(1-smoothstep(k,.925,.996))
  } else {
    open=smoothstep(k,.117,.315)*(1-smoothstep(k,.72,.929))
    phase.inner=smoothstep(k,.346,.644)
    phase.outer=smoothstep(k,.581,.836)
    phase.turn=smoothstep(k,.356,.704)
    phase.settle=smoothstep(k,.383,.739)
    blend=smoothstep(k,.398,.777)
    phase.inside=k>.54
    phase.duck=smoothstep(k,.366,.554)*(1-smoothstep(k,.682,.935))
    phase.arc=open*(1-smoothstep(k,.316,.466))
    phase.weight=smoothstep(k,0,.114)*(1-smoothstep(k,.327,.491))
    handle=smoothstep(k,.005,.117)*(1-smoothstep(k,.315,.41))+
      smoothstep(k,.627,.72)*(1-smoothstep(k,.933,.998))
  }
  if(!car.doorAngle && open) session.onSound?.('open',car.position,1)
  if(car.doorAngle && !open) session.onSound?.('close',car.position,1)
  car.doorAngle=cabin(car.spec).opening*open
  phase.wait=phase.trailing=phase.leading=0
  if(release) {
    const progress=delay/pause
    if(car.driver) {
      car.driver.exit??={point:release,takeover:true}
      car.driver.exit.progress=progress
      if(progress===1) car.driver.leave(release)
    }
    const away=(a,b)=>smoothstep(progress,a,b)*(1-smoothstep(progress,1-b,1-a))
    phase.leading=away(0,.22)
    phase.trailing=away(.151,.395)
    phase.wait=(phase.leading+phase.trailing)/2
    phase.arc*=1-phase.wait
    phase.weight*=1-phase.wait
    if(!phase.inside) handle*=1-smoothstep(progress,0,.16)
  }
  session.player.ride=carPose(car,point,blend,handle,phase)
  return elapsed>=duration+pause+t.cross
}

export function animateBoarding(session,dt,chunks) {
  const {vehicle:car,transition:t,player,world}=session
  if(car.driver) car.driver.notice=Math.min(1,(car.driver.notice??0)+dt*4)
  if(!t.exiting && boardingSpeed(car)>0) {
    const steer=car.steer
    car.update(dt,{brake:car.speed>0,handbrake:true},world,chunks)
    car.steer=steer
    if(boardingSpeed(car)>.025) return
    car.stop(true)
    t.point=doorPoint(session,car,car.doorSide,true)
    if(car.driver) t.release=doorPoint(session,car,car.doorSide,false,true)
    if(!t.point || car.driver && !t.release) return session.cancelTransition()
    t.approach=gap(t.from,t.point)/timing.approach
  }
  const {point,from,approach,exiting,release}=t
  if(session.occupied(point) || t.finish && session.occupied(t.finish) ||
    !doorFree(session,car,point.side,!!car.driver,point.y) ||
    release && car.driver && !doorPoint(session,car,point.side,false,true)) return session.cancelTransition()
  if(t.running || exiting) transmission(car,dt)
  t.time+=dt
  if(t.time<approach) {
    const k=t.time/approach,step=gap(from,point)
    player.position.lerpVectors(from,point,k)
    const walk=Math.atan2(from.x-point.x,from.z-point.z)
    player.yaw=from.yaw+angle(walk-from.yaw)*smoothstep(k,0,.3)+angle(point.yaw-walk)*smoothstep(k,.45,1)
    player.phase=step*k*3.72
    player.speed=step/approach
    return
  }
  player.speed=0
  if(!t.departing && !doorMotion(session,car,t,t.time-approach)) return
  car.doorAngle=0
  if(exiting) {
    t.departing=true
    const distance=gap(point,t.finish),k=(t.time-t.duration-t.cross)*timing.stepAway/distance
    if(k<1) {
      player.ride=null
      player.position.lerpVectors(point,t.finish,k)
      player.yaw=point.yaw-angle(point.yaw-car.yaw)*smoothstep(k,0,1)
      player.speed=timing.stepAway
      player.phase=k*Math.PI
      return
    }
    session.park(car)
    player.reset({...t.finish,yaw:car.yaw})
    session.vehicle=null
    session.follow.switchMode(false)
  } else {
    car.state='PLAYER_CONTROLLED'
    car.stop(true)
    player.ride=carPose(car,point,1,0)
    if(!session.follow.looking && !session.follow.delay) session.follow.alignCar=true
  }
  session.transition=null
  session.input.setMode(!exiting)
}
