import { MathUtils } from 'three'
import { BODY,HEIGHT } from './player.js'
import { floorHeight } from './roadSurface.js'
import { terrain,worldY } from './terrain.js'
import { TRAFFIC_DETAIL } from './config.js'
import { angle } from './scooterRoute.js'

const {lerp,smoothstep}=MathUtils
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)

// Platz neben dem Auto, einschliesslich ganzem Schwenkbereich der Tür.
// Vom Beifahrersitz her ist ein Einstieg nur bei leerem Auto möglich.
export function doorPoint(session,car,side,entry,driver=false) {
  const {world,player}=session, {halfWidth:w,seatZ}=car.spec
  const along=seatZ+(driver?1.08:entry ? .26 : 0),offset=driver?1.04:.63
  const [x,z]=car.point(side*(w+offset),along)
  const y=floorHeight(x,z,car.position.y)
  const point={x,z,y,yaw:car.yaw+side*1.22,side}
  if(Math.abs(worldY(point)-worldY(car.position))>.41 || session.occupied(point)) return null
  const end=driver?1.46:.63
  const [u,v]=car.point(side*(w+.52),seatZ+(end-.86)*.5)
  if(!world.clearBox(u,v,car.yaw,.66,(end+.86)*.5,HEIGHT,car,y)) return null
  if(entry) {
    const p=player.position,dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz)
    // Der direkte kurze Weg muss auf derselben Wagenseite bleiben.
    const lateral=(p.x-car.position.x)*Math.cos(car.yaw)-(p.z-car.position.z)*Math.sin(car.yaw)
    if(side*lateral<w-.02 || d>1.82 ||
       !world.clearBox((p.x+x)/2,(p.z+z)/2,Math.atan2(dx,dz),BODY,d/2+BODY,HEIGHT,car,y)) return null
  }
  return point
}

export function access(session,car) {
  const {player,driving}=session, p=player.position
  if(driving || !player.grounded || car.state==='PARKING' || car.state==='RETURNING' ||
    Math.abs(car.speed)>TRAFFIC_DETAIL.takeoverSpeed ||
    p.distanceToSquared(car.position)>13 || session.aboveFloor()>.2 ||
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
  const approach=exiting?0:Math.min(.64,gap(from,point)/2.9)
  session.transition={point,from,exiting,time:0,approach,ai:car.ai,state:car.state,
    release:car.driver ? doorPoint(session,car,point.side,false,true) : null}
  car.ai=false
  car.state='BOARDING'
  car.indicator=car.horn=car.doorAngle=0
  car.doorSide=point.side
  car.removeFootprint?.()
  if(!car.driver || exiting) car.stop()
  if(exiting) player.ride=carPose(car,point,1,0)
}

// Der Ursprung bleibt auf Höhe des Bodens. Die Hüfte und die beiden
// zeitlich versetzten Füsse werden relativ dazu am Skelett geführt.
export function carPose(car,point,blend,handle) {
  const {seatX,seatY,seatZ}=car.spec
  const [sx,sz]=car.point(seatX,seatZ)
  const side=point.side??car.doorSide??-1
  const slide=smoothstep(blend,.09,.89)
  const x=lerp(point.x,sx,slide),z=lerp(point.z,sz,slide)
  const yaw=blend===1?car.yaw:point.yaw+angle(car.yaw-point.yaw)*smoothstep(blend,.06,.87)
  const pitch=car.pitch+car.bodyPitch,bank=car.bank+car.bodyRoll
  const height=car.contact-seatZ*Math.sin(pitch)+seatX*Math.sin(bank)
  const y=lerp(worldY(point),height,slide)-terrain(x,z)
  return {x,y,z,yaw,side,car:true,blend,handle,seatY,steer:car.steer,
    handleY:car.spec.kind?seatY+.25:.696,
    lean:-bank*slide,pitch:pitch*slide,lift:0}
}

export function animateBoarding(session,dt,chunks) {
  const {vehicle:car,transition:t,player,world}=session
  if(!t.exiting && car.speed) {
    const x=car.position.x,z=car.position.z
    car.update(dt,{brake:car.speed>0,handbrake:true},world,chunks)
    for(const point of [t.point,t.release]) if(point) {
      point.x+=car.position.x-x
      point.z+=car.position.z-z
    }
    if(Math.abs(car.speed)>.025) return
    car.stop()
  }
  const {point,from,approach,exiting,release}=t
  if(!t.time || exiting || release && car.driver) {
    // Auch bei nachträglich belegtem Raum bleibt die Person auf der sicheren Seite.
    if(!doorPoint(session,car,point.side,false) ||
       (release && car.driver && !doorPoint(session,car,point.side,false,true))) {
      session.cancelTransition()
      return
    }
  }
  t.time+=dt
  if(t.time<approach) {
    const k=t.time/approach, step=gap(from,point)
    player.position.lerpVectors(from,point,k)
    const walk=Math.atan2(from.x-point.x,from.z-point.z)
    player.yaw=from.yaw+angle(walk-from.yaw)*smoothstep(k,0,.3)+angle(point.yaw-walk)*smoothstep(k,.45,1)
    player.phase=step*k*3.72
    player.speed=step/approach
    return
  }
  const wait=release ? .72 : 0
  const duration=1.16+wait
  const time=exiting?Math.max(0,duration-t.time):Math.min(duration,t.time-approach)
  const open=smoothstep(time,.145,.39)*(1-smoothstep(time,.92+wait,duration))
  if(!car.doorAngle && open) session.onSound?.('open',car.position,1)
  car.doorAngle=1.08*open
  if(release && car.driver && time>.36) {
    const progress=smoothstep(time,.36,.36+wait)
    car.driver.exit={point:release,progress}
    if(progress===1) car.driver.leave(release)
  }
  const blend=smoothstep(time,.36+wait,1+wait)
  const handle=smoothstep(time,0,.16)*(1-smoothstep(time,.2,.42))
  const ride=carPose(car,point,blend,handle)
  if(wait) {
    const retreat=smoothstep(time,.25,.5)*(1-smoothstep(time,.9,1.17))
    ride.x-=.34*retreat*Math.sin(car.yaw)
    ride.z-=.34*retreat*Math.cos(car.yaw)
  }
  player.speed=0
  player.ride=ride
  if(t.time<duration+approach) return
  session.onSound?.('close',car.position,1)
  car.doorAngle=0
  session.transition=null
  if(exiting) {
    session.park(car)
    player.reset(point)
    session.vehicle=null
    session.follow.switchMode(false)
  } else {
    car.state='PLAYER_CONTROLLED'
    car.stop()
    if(!session.follow.looking && !session.follow.delay) session.follow.alignCar=true
  }
  session.input.setMode(!exiting)
}
