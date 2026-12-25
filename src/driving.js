import { MathUtils } from 'three'
import { floorHeight } from './roadSurface.js'

export function steerWheel(current,input,speed,spec,extra,dt) {
  const lock=spec.lock/(1+(speed/spec.cornerSpeed)**2)
  const target=-input*lock*extra
  const response=input===0 || current*target<0 ? spec.returnRate : spec.steering
  return MathUtils.damp(current,target,response,dt)
}

// Kurze Sehnen begrenzen auch den Weg der äusseren Ecken. Berührt nur
// eine ausschwenkende Ecke ein Hindernis, erst den freien Weg mit
// unveränderter Ausrichtung prüfen, dann seitlich am Rand entlanggleiten.
export function advance(vehicle,world,chunks,spec,travel,turn,slip,blocked) {
  const {position:p,yaw}=vehicle
  const {halfWidth:w,halfLength:l}=spec
  const margin=.04, radius=Math.hypot(w,l)+.1
  const heading=yaw+.5*turn+slip
  const dx=travel*Math.sin(heading),dz=travel*Math.cos(heading)
  const x=p.x+dx,z=p.z+dz,y=floorHeight(x,z,p.y)
  if(Math.abs(y-p.y)>.45 || (chunks && !chunks.ready(x,z,radius))) return false
  const height=spec.riderHeight??spec.height
  const ignore=vehicle.owner
  if(blocked?.(x,z,yaw+turn)) return false
  if(world.clearBox(x,z,yaw+turn,w+margin,l+margin,height,ignore,y)) {
    p.set(x,y,z)
    vehicle.yaw+=turn
    return true
  }
  if(turn && world.clearBox(x,z,yaw,w+margin,l+margin,height,ignore,y) && !blocked?.(x,z,yaw)) {
    p.set(x,y,z)
    vehicle.speed*=Math.exp(-Math.abs(turn)*1.4)
    return true
  }
  // Keine Verschiebung quer durch Kanten. Bei frontalem Kontakt anhalten.
  if(world.slideVector?.(p,yaw,w+margin,l+margin,dx,dz,height,ignore,vehicle.slide)) {
    const u=p.x+vehicle.slide.x,v=p.z+vehicle.slide.z,h=floorHeight(u,v,p.y)
    if(Math.abs(h-p.y)<.45 && (!chunks || chunks.ready(u,v,radius)) &&
       !blocked?.(u,v,yaw) && world.clearBox(u,v,yaw,w+margin,l+margin,height,ignore,h)) {
      p.set(u,h,v)
      vehicle.speed*=Math.exp(-Math.abs(travel)*.18)
      return true
    }
  }
  return false
}
