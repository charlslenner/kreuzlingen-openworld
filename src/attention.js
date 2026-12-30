import { MathUtils } from 'three'
import { angle } from './scooterRoute.js'
import { worldY } from './terrain.js'

const {clamp,damp,smoothstep}=MathUtils

// Nur bei einem neuen Ereignis prüfen. Das auslösende Fahrzeug darf
// den Strahl zur eigenen Hupe nicht abschneiden.
export function sees(world,p,source,d,owner,height=1.49,targetHeight=1.37,vision=null) {
  if(!d || Math.abs((p.y??0)-(source.y??0))>2) return false
  const eye={x:p.x,y:worldY(p)+height,z:p.z}
  const direction={x:(source.x-p.x)/d,y:(worldY(source)+targetHeight-eye.y)/d,z:(source.z-p.z)/d}
  return world.sight(eye,direction,d,owner,true,vision)>=d-.02
}

export function warnDriver(world,car,source,owner,id) {
  if(!car.ai || !car.driver || car===owner || car.caution>0) return
  const p=car.position,dx=source.x-p.x,dz=source.z-p.z
  const d=Math.hypot(dx,dz)
  if(d>22 || d<1) return
  const turn=angle(Math.atan2(-dx,-dz)-car.yaw)
  if(Math.abs(turn)>1.17) return
  // Der Blick beginnt vor der eigenen Fahrzeughülle.
  const edge=Math.min(d-.05,car.spec.halfLength+.08)
  const q={x:p.x+dx*edge/d,y:p.y,z:p.z+dz*edge/d}
  if(!sees(world,q,source,d-edge,owner)) return
  car.caution=1.32+.15*(id%5)
  car.watchAngle=clamp(turn,-.83,.83)
}

// Das selbst gesteuerte Fahrzeug hat während der Fahrt keinen eigenen
// Kollisionskörper im Raster. Am Sitz nur den Wagen des Lenkers ausnehmen.
export function hearHorn(world,car,vehicle,id) {
  if(!car.ai || !car.driver || car===vehicle || car.caution>0) return
  const p=car.position,source=vehicle.position,dx=source.x-p.x,dz=source.z-p.z
  const d=Math.hypot(dx,dz)
  if(d>17 || d<1 || !sees(world,p,source,d,car,1.15)) return
  const turn=angle(Math.atan2(-dx,-dz)-car.yaw)
  const rear=Math.abs(turn)>Math.PI/2
  // Von hinten nur in den Spiegel schauen, ohne den Nachfolgenden
  // auszubremsen. Vorne oder seitlich kann der Blick der Quelle folgen.
  return {
    age:-.1-.045*(id%4),duration:.65+.07*(id%5),
    look:rear?Math.sign(turn)*.39:clamp(turn,-.78,.78),
    slow:!rear && d<14
  }
}

export function notice(world,health,id,kind,source,strength,owner) {
  if(!health || health.active || health.notice?.cooldown>0) return
  const p=health.pose,dx=source.x-p.x,dz=source.z-p.z
  const range=kind==='horn'?12:kind==='impact'?clamp(strength*1.6,6,18):10
  if(dx*dx+dz*dz>range*range) return
  const d=Math.hypot(dx,dz),bearing=angle(Math.atan2(dx,dz)-p.yaw)
  if(kind==='punch' && Math.abs(bearing)>1.95 && d>3.5) return
  const eyes=p.interaction?.mode==='sit'?health.targetHeight+.1:health.seated?1.17:1.49
  if(!sees(world,p,source,d,owner,eyes)) return
  const variation=(id*7%11)/11
  const delay=.044+variation*.21+.009*d+.077*smoothstep(Math.abs(bearing),1.62,3.1)
  // Bei schweren Unfällen weichen ängstliche Zeugen früher zurück.
  // Wer sich sicher fühlt, verfolgt das Fahrzeug noch etwas mit dem Blick.
  const serious=kind==='impact' && strength>=7
  const {fear,courage}=health.personality
  const watch=serious && courage>55 && d>3.2
  const duration=(kind==='horn'?1.35:kind==='punch'?2.12:watch?3.48:2.53)+variation*1.06
  const back=serious?d<3.2 || fear>44:kind==='punch'?d<2.8 || id%3===1:
    kind==='impact'?d<4.6 || id%4===2:id%4===1
  const gesture=kind==='horn' && id%4===3
  health.notice={x:source.x,z:source.z,kind,age:-delay,duration,
    cooldown:duration+delay+1.03,back,gesture,watch,
    pause:back?(serious?.32+fear*.005:.32):gesture?.58:watch?.8+courage*.009:.22+duration*variation*.56,
    level:clamp(1.19-d/range*.66,.38,1),look:0,alarm:0,wave:0}
  if(watch && owner?.position) health.notice.vehicle=owner
  return health.notice
}

export function attend(health,dt,world) {
  const n=health.notice
  if(!n) return
  n.age+=dt
  n.cooldown-=dt
  if(health.active || n.cooldown<=0) {
    health.notice=null
    return
  }
  if(n.age<0) return
  const p=health.pose,t=n.age
  if(world && n.vehicle && t>=(n.check??0)) {
    const q=n.vehicle.position,d=Math.hypot(q.x-p.x,q.z-p.z)
    if(d>19 || !sees(world,p,q,d,n.vehicle)) n.vehicle=null
    else {
      n.x=q.x
      n.z=q.z
      n.check=t+.19
    }
  }
  const look=clamp(angle(Math.atan2(n.x-p.x,n.z-p.z)-p.yaw),-1.12,1.12)
  const weight=n.level*(1-smoothstep(t,n.duration-.55,n.duration))
  n.look=damp(n.look,look*weight,11,dt)
  n.alarm=damp(n.alarm,weight*(1-.43*smoothstep(t,.27,.68)),14,dt)
  n.wave=n.gesture?Math.sin(Math.min(1,t/.86)*Math.PI)*weight:0
  return n
}
