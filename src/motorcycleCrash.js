import { MathUtils } from 'three'
import { MOVEMENT } from './config.js'
import { BODY,HEIGHT } from './player.js'
import { VEHICLE_STATE } from './scooter.js'
import { floorHeight } from './roadSurface.js'
import { worldY } from './terrain.js'

const {clamp,lerp,smoothstep}=MathUtils
const {PLAYER_DRIVING,PARKED}=VEHICLE_STATE

function landing(session,side,distance,chunks) {
  const {vehicle:bike,world}=session
  const y=bike.position.y,reach=distance+1.66
  const mid=bike.point(-side*reach/2)
  // Über die volle Länge der liegenden Figur und mit Platz zum Aufstehen.
  if(!world.clearBox(mid.x,mid.z,bike.yaw,reach/2,.52,HEIGHT+.45,bike.owner,y)) return
  for(let d=distance;d<=reach;d+=.3) {
    const p=bike.point(-side*d)
    p.y=floorHeight(p.x,p.z,y)
    if(chunks && !chunks.ready(p.x,p.z,1) || session.occupied(p) ||
      Math.abs(worldY(p)-worldY(bike.position))>.24) return
  }
  return bike.point(-side*distance)
}

// Erst nach Abschluss der Wand- und Fahrzeugkontakte prüfen. In Engstellen
// bleibt die Figur geschützt auf dem Sitz und kann sofort zurückschieben.
export function startBikeCrash(session,chunks) {
  const {player,vehicle:bike,world}=session
  if(!session.scootering || session.transition || bike.state!==PLAYER_DRIVING ||
    bike.impact<bike.spec.crashSpeed || bike.airborne || !bike.damage?.last) return false
  const {x,z,position:p,spec}=bike
  if(!world.clearBox(x,z,bike.yaw,spec.fallenHalfWidth,spec.halfLength,
    spec.riderHeight,bike.owner,p.y)) return false
  const distance=clamp(.9+.018*bike.impact,1.14,1.42)
  let side=Math.sign(bike.damage.last.x || bike.lateral || -bike.lean || 1)
  let end=landing(session,side,distance,chunks)
  if(!end) {
    side=-side
    end=landing(session,side,distance,chunks)
  }
  if(!end) return false
  bike.crashing=true
  bike.fallSide=side
  bike.fall=.001
  bike.lean=bike.steer=bike.riderBlend=0
  bike.throttle=bike.braking=false
  bike.speed=clamp(bike.speed*.36,-1.2,2.7)
  bike.spin=clamp(bike.spin,-.53,.53)
  bike.lateral=side*clamp(.64+Math.abs(bike.lateral)*.35,.64,1.65)
  bike.setState(PLAYER_DRIVING,PARKED)
  player.reset({x,y:p.y,z,yaw:bike.cameraYaw})
  player.crash={bike,side,elapsed:0,progress:0,fall:0,lift:0,x,z,end,
    up:clamp(.117*bike.impact,2.35,3.18)}
  session.vehicle=null
  session.follow.switchMode(false)
  session.input.setMode(false)
  return true
}

export function advanceBikeCrash(session,dt,chunks) {
  const {player,world}=session
  const {crash,position:p}=player
  const {bike}=crash
  const t=crash.elapsed+=dt
  crash.progress=Math.min(1,t/bike.spec.crashDuration)
  crash.fall=smoothstep(t,0,.5)*(1-smoothstep(t,.95,bike.spec.crashDuration))
  crash.lift=Math.max(0,t*(crash.up-.5*MOVEMENT.gravity*t))
  bike.fall=smoothstep(t,0,.43)
  // Gleichmässig verzögerte Bewegung zum geprüften Aufsetzpunkt.
  const f=1-Math.max(0,1-t/.56)**2
  const x=lerp(crash.x,crash.end.x,f),z=lerp(crash.z,crash.end.z,f)
  const d=Math.hypot(x-p.x,z-p.z),steps=Math.ceil(d/.095)
  for(let n=steps;n>0;n--) {
    const u=p.x+(x-p.x)/n,v=p.z+(z-p.z)/n,y=floorHeight(u,v,p.y)
    if(chunks && !chunks.ready(u,v,1) || Math.abs(y-p.y)>.24 ||
      !world.clearBox(u,v,0,BODY,BODY,HEIGHT,bike.owner,y) || session.occupied({x:u,y,z:v})) break
    p.set(u,y,v)
  }
  if(t>=.47 && !crash.landed) {
    crash.landed=true
    session.onSound?.('impact',p,7)
  }
  // Ein nachfahrendes Fahrzeug kann den Landeplatz inzwischen verschieben.
  // Den normalen Körperkontakt vor dem Aufstehen nochmals auflösen.
  if(t>.9 && !world.clearBox(p.x,p.z,0,BODY,BODY,HEIGHT,null,p.y)) {
    world.resolve(p,p.y,player.velocity,true)
    crash.end.x=p.x
    crash.end.z=p.z
  }
  if(crash.progress===1) {
    bike.crashing=false
    player.crash=null
    session.input.setMode(false)
  }
}
