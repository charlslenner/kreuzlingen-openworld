import { MathUtils } from 'three'
import { loewen } from './area.js'
import { makeLane } from './trafficRoutes.js'
import { separation } from './trafficRecovery.js'
import { doorPoint } from './boarding.js'
import { alignVehicle } from './roadSurface.js'

// Je ein freies Längsparkfeld aus den blauen Reihen 103–149 und
// 359–385 in loewenStreet. Die rechte Tür öffnet sich zum Trottoir.
const bays=[{s:126,walk:4.2},{s:368.75,walk:-3.4}]
function point(s,d) {
  const [x,z]=loewen.at(s,d)
  return {x,z,y:0}
}

function visit(nav,bay) {
  const {s,walk}=bay
  const [ax,az]=loewen.at(s-.5,-5.73),[bx,bz]=loewen.at(s+.5,-5.73)
  const stop={...point(s,-5.73),yaw:Math.atan2(ax-bx,az-bz)}
  const goal=point(s+walk,-7.65)
  const start=nav.at(0)
  const along=loewen.local([start.x,start.z])[0]
  const reach=s-along+15,end=nav.at(reach)
  const into=makeLane([[start.x,start.z],loewen.at(s-14,-2.56),loewen.at(s-10,-2.7),
    loewen.at(s-5,-4.9),loewen.at(s-2.5,-5.61),[stop.x,stop.z]],5,start,stop)
  const out=makeLane([[stop.x,stop.z],loewen.at(s+2.8,-5.65),loewen.at(s+9,-3.18),
    loewen.at(s+12,-2.58),[end.x,end.z]],4,stop,end)
  return {stop,goal,into,out,reach,progress:0,phase:'in',time:0}
}

function clearPath(path,nav,world,leaving) {
  const {car}=nav,s=car.spec
  for(let d=0;d<=path.length+.2;d+=.2) {
    const p=path.at(d)
    if(!world.clearBox(p.x,p.z,p.yaw,s.halfWidth+.025,s.halfLength+.025,s.height,car)) return false
    for(const other of nav.nearby) {
      if(separation(p,s,other)<.32) return false
      if(leaving && other.mobile && separation(p,s,other,Math.min(3.5,d/3+.72))<1) return false
    }
  }
  return true
}

function animate(car,trip,dt,session) {
  const exiting=trip.phase==='exit'
  if(!trip.time) session.onSound?.('open',car.position,1)
  const t=Math.min(1,trip.time+=dt)
  car.doorSide=1
  car.doorAngle=MathUtils.smoothstep(t,0,.22)*(1-MathUtils.smoothstep(t,.78,1))
  const weight=MathUtils.smoothstep(t,.15,.84)
  car.driver.exit={point:trip.point,progress:exiting?weight:1-weight}
  if(t<1) return
  session.onSound?.('close',car.position,1)
  car.driver.exit=null
  trip.time=trip.progress=0
  if(exiting) {
    car.stop()
    car.state='PARKED'
    car.ai=false
    car.driver.beginWalk(trip.point,trip.goal)
    trip.phase='walk'
  } else trip.phase='merge'
}

// Ein Lenker kann bei seiner Rückkehr nur genau das geparkte, freie Auto
// an der vorgesehenen Stelle vorfinden. Eine Spielerübernahme hat Vorrang.
export function returningDrivers(session) {
  for(const nav of session.traffic.drivers) {
    const trip=nav.visit,car=nav.car
    if(!trip || trip.phase!=='walk') continue
    const driver=car.returningDriver
    if(!driver || car.disabled || car.rollover || car.state!=='PARKED') {
      nav.visit=null
      continue
    }
    if(!driver.readyToBoard(trip.point) || car.collisionTime) continue
    if(!session.driving && session.player.position.distanceToSquared(trip.point)<1.55) continue
    if(!driver.board(car)) continue
    car.driver.exit={point:trip.point,progress:1}
    car.ai=true
    car.state='RETURNING'
    trip.phase='enter'
  }
}

export function parkVisit(nav,dt,world,chunks,visible,session) {
  const {car}=nav
  if(car.collisionTime>0 || nav.retry!=null) {
    if(nav.visit) {
      if(car.driver) car.driver.exit=null
      car.doorAngle=0
      nav.visit=null
    }
    return false
  }
  if(!nav.visit) {
    if(nav.road.id!=='LN' || !car.driver?.beginWalk || car.spec.kind==='van' ||
       car.position.distanceToSquared(session.subject.position)>145**2 ||
       nav.travelled<(nav.nextVisit??0)) return false
    // Reserve von 24 m zum Abbremsen. Ein belegtes Feld wird ausgelassen.
    const bay=bays.find(b=>Math.abs(b.s-17-nav.distance-24)<1)
    if(!bay) return false
    nav.nextVisit=nav.travelled+50
    const trip=visit(nav,bay)
    if(chunks && !chunks.ready(trip.stop.x,trip.stop.z,18) ||
      !clearPath(trip.into,nav,world,false) || !clearPath(trip.out,nav,world,false)) return false
    nav.visit=trip
    nav.nextVisit=nav.travelled+700
    car.state='PARKING'
  }
  const trip=nav.visit
  car.bump=car.scrape=car.impact=car.horn=0
  if(trip.phase==='exit'||trip.phase==='enter') {
    animate(car,trip,dt,session)
    return true
  }
  if(trip.phase==='merge') {
    car.indicator=-1
    if((trip.time-=dt)>0) return true
    trip.time=.55
    if(!clearPath(trip.out,nav,world,true)) return true
    trip.phase='out'
  }
  const entering=trip.phase==='in'
  const path=entering?trip.into:trip.out
  const left=path.length-trip.progress
  const v=Math.min(entering?Math.sqrt(5*left):4,car.speed+2*dt,
    Math.max(car.speed-4*dt,path.at(trip.progress).limit))
  const step=Math.min(left,v*dt)
  car.indicator=entering?1:-1
  if(!nav.move(path.at(trip.progress+step),v,step,dt,world,true)) {
    nav.halt()
    if((trip.time+=dt)>5) {
      nav.visit=null
      nav.recover(.55)
    }
    return true
  }
  trip.time=0
  trip.progress+=step
  if(step===left) {
    if(entering) {
      nav.halt()
      car.indicator=0
      alignVehicle(car,car.spec,world)
      trip.point=doorPoint(session,car,1,false)
      if(trip.point && (session.driving || session.player.position.distanceToSquared(trip.point)>1.55)) {
        trip.phase='exit'
      } else {
        trip.phase='merge'
        trip.progress=0
      }
    } else {
      nav.advance(trip.reach)
      nav.resume()
      nav.visit=null
    }
  }
  return true
}
