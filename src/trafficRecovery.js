import { angleDelta, makeLane } from './trafficRoutes.js'
import { floorHeight } from './roadSurface.js'

// Vorzeichenbehafteter Abstand auf den vier möglichen Trennachsen.
// Auch bei einer leichten Überlappung ist der Weg nach aussen zulässig.
export function separation(p,spec,other,t=0) {
  const x=other.p.x+t*other.vx-p.x,z=other.p.z+t*other.vz-p.z
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw),{c:u,s:v,w,d}=other
  const a=Math.abs(c*u+s*v),b=Math.abs(c*v-s*u),{halfWidth:h,halfLength:l}=spec
  return Math.max(
    Math.abs(x*c-z*s)-h-w*a-d*b,Math.abs(x*s+z*c)-l-w*b-d*a,
    Math.abs(x*u-z*v)-w-h*a-l*b,Math.abs(x*v+z*u)-d-h*b-l*a)
}

// Bei einem Unfall bleibt der Fortschritt auf der ursprünglichen Strecke
// erhalten. Nur der Anschluss wird ab der tatsächlichen Lage neu geplant.
function detour(nav,reverse,steer,side,reach) {
  const {car}=nav,{position:{x,z},yaw}=car
  const start={x,z,yaw}
  const mid=yaw+steer/2
  const back={x:x+reverse*Math.sin(mid),z:z+reverse*Math.cos(mid),yaw:yaw+steer}
  const point=(p,d=0,u=0)=>[
    p.x-d*Math.sin(p.yaw)+u*Math.cos(p.yaw),
    p.z-d*Math.cos(p.yaw)-u*Math.sin(p.yaw)
  ]
  const end=nav.at(reach)
  const controls=[point(back),point(back,1.6)]
  if(side) {
    for(const s of [Math.max(1,5-reverse*.8),reach*.45,reach*.67]) controls.push(point(nav.at(s),0,side))
  }
  controls.push(point(end,-1.8),point(end))
  const forward=makeLane(controls,side?3:3.6,back,end)
  const length=reverse+forward.length
  function at(s,out={}) {
    if(s>=reverse) return forward.at(s-reverse,out)
    out.x=start.x+s*Math.sin(mid)
    out.z=start.z+s*Math.cos(mid)
    out.yaw=start.yaw+steer*s/reverse
    out.limit=1.3
    return out
  }
  return {at,length,reverse,reach,distance:0,side:Math.sign(side)}
}

function possible(nav,path,world,chunks) {
  const {car,nearby}=nav,{spec}=car
  const p={},initial=path.at(0)
  let yaw=car.yaw,y=car.position.y
  const n=Math.ceil(path.length/.22)
  for(let i=1;i<=n;i++) {
    path.at(i*path.length/n,p)
    p.y=floorHeight(p.x,p.z,y)
    if(Math.abs(p.y-y)>.29 || Math.abs(angleDelta(p.yaw-yaw))>.114 ||
      chunks && !chunks.ready(p.x,p.z,3) ||
      !world.clearBox(p.x,p.z,p.yaw,spec.halfWidth,spec.halfLength,spec.height,car,p.y,true)) return false
    y=p.y
    yaw=p.yaw
    for(const obstacle of nearby) {
      const gap=separation(p,spec,obstacle)
      if(gap<.23 && gap<separation(initial,spec,obstacle)+.005) return false
      // Keine Ausweichfahrt in den Gegenverkehr. Bei dichtem Verkehr
      // bleibt das Fahrzeug stehen und prüft die Strecke später erneut.
      if(path.side && obstacle.mobile && separation(p,spec,obstacle,i/n*3)<.45) return false
    }
  }
  return true
}

export function planRecovery(nav,world,chunks) {
  const {car}=nav
  if(chunks && !chunks.ready(car.position.x,car.position.z,4)) return
  const target=nav.at(0)
  const dx=car.position.x-target.x,dz=car.position.z-target.z
  const shift=-dx*Math.sin(target.yaw)-dz*Math.cos(target.yaw)
  const reach=Math.max(7,9+shift+Math.abs(dx*Math.cos(target.yaw)-dz*Math.sin(target.yaw)))
  const turn=angleDelta(target.yaw-car.yaw)
  // Direkte Rückkehr, dann rückwärts Platz schaffen. Erst bei freier
  // Fahrbahn links an einer stehenden Blockade vorbeifahren.
  const tryPath=(back,steer,side,goal)=>{
    const route=detour(nav,back,steer,side,goal)
    if(possible(nav,route,world,chunks)) return route
  }
  for(const depth of [0,2.6,4.5]) {
    const path=tryPath(depth,Math.min(.38,Math.max(-.38,turn))*(depth?1:0),0,reach)
    if(path) return path
  }
  const clearRun=nav.road.length-nav.distance
  if(clearRun>23 && nav.distance>5) {
    for(const depth of [0,1.5,2.4,3.3,5]) {
      for(const steer of depth?[.25,0,-.2]:[0]) {
        const path=tryPath(depth,steer,-3,21)
        if(path) return path
      }
    }
  }
}
