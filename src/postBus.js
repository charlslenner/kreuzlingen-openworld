import { CatmullRomCurve3, Vector3 } from 'three'
import { country } from './area.js'
import { alignVehicle } from './roadSurface.js'
import { BUS, CAR, SCOOTER } from './config.js'

// Spielroute in Szenenmetern entlang der swisstopo-Achse. Die beiden
// Weiherstrasse-Schilder stehen bei x=20.88 und 12.62 (OSM, orientation.json).
// Gemeinsame Türpositionen für Modell, Einstieg und Ausstieg.
export const busDoors=Object.freeze([4.96,.97])
const dwell=8, doorRate=1.3, accessThreshold=.9
const west=[
  [1,34.74],[-29,34.27],[-44,34.01],[-108,33.69],[-114,33.87],
  [-149,33.80],[-173,33.79],[-211,34.27],[-228,34.49],[-234,34.55]
]
const east=[
  [48,35.49],[73,35.97],[106,35.93],[137,36.65],[174,38.99],[191,40.12],
  [225,43.44],[266,47.11],[310,51.59],[325,54.58],[333,57.43],[350,67.03]
]
const lane=(axis,sign)=>axis.map(([x,z])=>[x,z+sign*(x< -220?2.78:2.36)])
const stops=[[25.3,32.35],[8.2,37.57]]
const points=[
  stops[0],...lane(west,-1),
  [-238,30.7],[-243,25.7],[-250,22.7],[-258,23.6],[-264,29.3],
  [-266,36],[-264,43],[-259,48.5],[-252,50.2],[-245,48],
  [-239,40.2],...lane(west,1).reverse(),
  stops[1],[27,37.63],...lane(east,1),
  [359,74.2],[365,78.1],[371,84.5],[378,87.5],[385,85.6],
  [389,79],[387.6,71.4],[382,65.4],[375,63.3],[367,67.5],
  [361,69.7],...lane(east,-1).reverse()
]
const brake=3

// Ein geschlossener Kurs mit zwei Halten. Für beide Richtungen dieselbe
// Bogenlängentabelle verwenden, damit die Türen exakt am Haltepunkt stehen.
export function busRoute(points,secondStop) {
  const curve=new CatmullRomCurve3(points.map(([x,z])=>new Vector3(x,0,z)),true)
  curve.arcLengthDivisions=points.length*100
  const lengths=curve.getLengths(),length=lengths.at(-1)
  const second=lengths[points.indexOf(secondStop)*100]
  const at=d=>curve.getPointAt(((d+length)%length)/length)
  function pose(distance) {
    const {x,z}=at(distance),a=at(distance-3),b=at(distance+3)
    return {x,z,yaw:Math.atan2(b.x-a.x,b.z-a.z)}
  }
  return {length,second,pose}
}
const altnau=busRoute(points,stops[1])
export const busPose=altnau.pose

// Test both separating axes of each vehicle, including in the roundabouts.
function overlaps({x,z,yaw},other,w,d) {
  if(!other) return false
  const dx=other.position.x-x,dz=other.position.z-z
  if(Math.abs(dx)>10 || Math.abs(dz)>10) return false
  const angle=other.yaw??0,c=Math.abs(Math.cos(angle-yaw)),s=Math.abs(Math.sin(angle-yaw))
  const lateral=a=>Math.abs(dx*Math.cos(a)-dz*Math.sin(a))
  const along=a=>Math.abs(dx*Math.sin(a)+dz*Math.cos(a))
  return lateral(yaw)<1.32+c*w+s*d && along(yaw)<6.1+s*w+c*d &&
    lateral(angle)<w+1.32*c+6.1*s && along(angle)<d+1.32*s+6.1*c
}

// Bis das Heck den Fussgängerstreifen verlassen hat, können von der
// Gegenfahrbahn bereits weitere Personen an die Busflanke herantreten.
// Sie zuerst passieren lassen, solange die Front noch vor dem Streifen ist.
function crossing(p,q,seconds) {
  const dx=q.x-p.x,dz=q.z-p.z
  if((q.y??0)<=-1.75 || (q.y??0)>=3.24 || Math.abs(dx)>12 || Math.abs(dz)>12) return false
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw)
  const along=dx*s+dz*c,side=dx*c-dz*s
  if(Math.abs(along)>6.46) return false
  // Neben dem Aufbau dieselbe Breite wie bei der Gehbewegung verwenden.
  // Sonst sperrt ein korrekt wartender Fussgänger den stehenden Bus.
  if(along<5.9) return Math.abs(side)<1.26+.245
  const approach=-Math.sign(side)*((q.vx??0)*c-(q.vz??0)*s)
  return Math.abs(side)<1.66+Math.max(0,approach)*seconds
}

export class PostBus {
  speed=10
  wait=0
  position=new Vector3()
  velocity=new Vector3()

  get yaw() { return this.pose.yaw }
  get cameraYaw() { return this.yaw+Math.PI }
  get doorOpen() { return Math.min(1,doorRate*Math.min(dwell-this.wait,this.wait)) }

  get accessible() { return this.speed===0 && this.doorOpen>=accessThreshold }
  get exitSeconds() { return this.accessible ? Math.max(1,Math.ceil(this.wait-accessThreshold/doorRate)) : 0 }

  doorPoint(forward,offset) {
    const {x,z,yaw}=this.pose,c=Math.cos(yaw),s=Math.sin(yaw)
    return {x:x-c*offset+s*forward,z:z+s*offset+c*forward,yaw:this.cameraYaw}
  }

  constructor(world,route=altnau,start=route.length-108) {
    this.world=world
    this.route=route
    this.distance=start
    this.next=start<route.second?route.second:route.length
    if(route.stops) this.speed=5
    this.place()
  }

  get stop() { return this.route.direction?.(this.distance) }
  get destination() { return this.stop?.destination ?? 'Altnau' }

  place() {
    this.remove?.()
    this.pose=this.route.pose(this.distance)
    const {x,z,yaw}=this.pose,c=Math.cos(yaw),s=Math.sin(yaw)
    this.position.set(x,0,z)
    alignVehicle(this,BUS)
    this.velocity.set(s*this.speed,-Math.sin(this.pitch)*this.speed,c*this.speed)
    const ring=[[-1.26,-6],[1.26,-6],[1.26,6],[-1.26,6]]
      .map(([u,v])=>[x+u*c+v*s,z-u*s+v*c])
    this.remove=this.world.add(ring,3.24,0,this)
  }

  update(dt,{player,driving,car,bike,buses,fleet,people,kicks,garage}) {
    if(this.wait>0) {
      this.wait=Math.max(0,this.wait-dt)
      return
    }
    const pedestrian=!driving && player && !(player.parachute && player.position.y>3.24)
    const blocked=(p,d=0)=>!country.fits(p.x,p.z,p.yaw,BUS.halfWidth,BUS.halfLength) || (pedestrian && overlaps(p,player,.33,.33)) ||
      overlaps(p,car,CAR.halfWidth,CAR.halfLength) ||
      overlaps(p,bike,SCOOTER.halfWidth,SCOOTER.halfLength) ||
      garage?.some(v=>Math.abs(v.position.y)<2 && overlaps(p,v,v.spec.halfWidth,v.spec.halfLength)) ||
      kicks?.some(v=>Math.abs(v.position.y)<2 && overlaps(p,v,v.spec.halfWidth,v.spec.halfLength)) ||
      fleet?.some(v=>Math.abs(v.position.y)<2 && overlaps(p,v,v.spec.halfWidth,v.spec.halfLength)) ||
      people?.obstacles.some(person=>crossing(p,person.pose??person,Math.min(3.1,1.1+d/Math.max(2.4,this.speed))))
    const remaining=this.next-this.distance
    const turn=this.pose.x< -207 || this.pose.x>323
    const clear=Math.min(this.route.clearance?.(this,buses)??Infinity,this.trafficClearance??Infinity)
    let target=Math.min(this.route.speed ?? (turn?5:11),Math.sqrt(2*brake*Math.min(remaining,clear)))
    const horizon=Math.min(remaining,2+this.speed**2/(2*brake))
    for(let d=1;d<=horizon;d++) {
      if(blocked(this.route.pose(this.distance+d),d)) {
        target=Math.min(target,Math.sqrt(2*brake*(d-1)))
        break
      }
    }
    this.speed=Math.max(this.speed-brake*dt,Math.min(target,this.speed+1.55*dt))
    const step=Math.min(remaining,clear,this.speed*dt)
    if(!step || blocked(this.route.pose(this.distance+step))) {
      this.speed=0
      this.velocity.set(0,0,0)
      return
    }
    this.distance+=step
    if(step===remaining) {
      const {length,second}=this.route
      this.distance=this.next%length
      this.next=this.distance===0?second:length
      this.wait=dwell
      this.speed=0
    }
    this.place()
    return step
  }
}
