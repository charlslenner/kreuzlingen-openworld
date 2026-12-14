import { CatmullRomCurve3, MathUtils, Vector3 } from 'three'
import { SCOOTER } from './config.js'

// Scene metres. Follow the swisstopo Konstanzerstrasse axis between the
// forecourt and the Rebstockplatz. Access and parking points are game positions.
const road = [
  [24,35.1],[40.73,35.36],[73.45,35.97],[105.84,35.93],
  [136.81,36.65],[174.12,38.99],[190.70,40.12],[225.35,43.44],
  [266.13,47.11],[310.52,51.59],[316.49,52.49],[325.37,54.58]
]
function lane(side) {
  return road.map(([x,z],i)=>{
    const [ax,az]=road[Math.max(0,i-1)], [bx,bz]=road[Math.min(road.length-1,i+1)]
    const u=bx-ax,v=bz-az,offset=side*2.05/Math.hypot(u,v)
    return [x-v*offset,z+u*offset]
  })
}

const home=[340.2,51.4], station=[5.8,2.85]
const toStation = [
  home,[336.5,51.4],[332.5,53.7],
  ...lane(-1).reverse(),[14.5,32.5],[8,31.1],[3.4,27],[1.7,20],
  [1.2,12],[1.1,6.2],[2.9,2.85],station
]
const toHome = [
  station,[7.6,2.85],[9.3,4.8],[7.6,8],[6.55,12.5],[4.6,15.75],
  [3.3,19],[4.8,23],[4.9,28.5],[5.8,33.5],[13,37.05],[19,37.2],...lane(1),
  [332,59.25],[341,64.1],[347,64.7],[351,60.7],[350,55.8],[346,52.46],[343.2,51.4],home
]

export const angle = a=>Math.atan2(Math.sin(a),Math.cos(a))

function makeRoute(points) {
  const curve=new CatmullRomCurve3(points.map(([x,z])=>new Vector3(x,0,z)))
  curve.arcLengthDivisions=10000
  const length=curve.getLength(), count=Math.ceil(length/.20), step=length/count
  const samples=curve.getSpacedPoints(count).map(({x,z})=>({x,z}))
  for(let i=0;i<=count;i++) {
    const a=samples[Math.max(0,i-1)], b=samples[Math.min(count,i+1)]
    samples[i].yaw=i===0 || i===count ? Math.sign(b.x-a.x)*Math.PI/2 : Math.atan2(b.x-a.x,b.z-a.z)
  }
  for(let i=0;i<=count;i++) {
    const a=Math.max(0,i-3), b=Math.min(count,i+3)
    const bend=angle(samples[b].yaw-samples[a].yaw)/((b-a)*step)
    samples[i].bend=bend
    samples[i].limit=Math.min(SCOOTER.topSpeed,Math.sqrt(2.3/Math.max(.01,Math.abs(bend))))
  }
  samples[count].limit=0
  for(let i=count-1;i>=0;i--)
    samples[i].limit=Math.min(samples[i].limit,Math.sqrt(samples[i+1].limit**2+2*2.2*step))
  return {
    length, start:samples[0],
    sample(distance,out) {
      const index=Math.min(count,Math.max(0,distance/step))
      const i=Math.min(count-1,Math.floor(index)), t=index-i
      const a=samples[i], b=samples[i+1]
      out.x=MathUtils.lerp(a.x,b.x,t)
      out.z=MathUtils.lerp(a.z,b.z,t)
      out.yaw=a.yaw+angle(b.yaw-a.yaw)*t
      out.bend=MathUtils.lerp(a.bend,b.bend,t)
      out.limit=MathUtils.lerp(a.limit,b.limit,t)
      return out
    }
  }
}

export const scooterTrip=Object.freeze({
  outbound:makeRoute(toStation),
  inbound:makeRoute(toHome),
  // Parked scooter stays left of its rider's walking approaches. Both
  // directions cross the same open shop threshold on x=0.
  homeWalk:[[338.92,46.83],[338.92,50.6],[340.2,50.6]],
  shopWalk:[[5.8,3.65],[.15,3.65],[0,1.8],[0,-5.6]],
  // Rückweg auf der Nordseite der Konstanzerstrasse, ab dem Vorplatz.
  footHome:[[5.8,3.65],[7.5,3.65],[6,9],[5.8,19.7],[9,24],[10,29.5],[19,30.65],
    [22,30.65], ...road.flatMap(([x,z],i)=>{
      if(i===2) return [[x,z-5.3],[77.6,31.55],[80.3,31.55]]
      if(i===5) return [[x,z-5.3],[177,34.75],[181,34.75]]
      return [[x,z-5.3]]
    }),[332,50],[336,48],[338.92,46.83]]
})
