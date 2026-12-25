import { MathUtils, Vector3 } from 'three'
import { IMPACT } from './config.js'
import { angle } from './scooterRoute.js'
import { terrain } from './terrain.js'
import { floorHeight } from './roadSurface.js'

const point=new Vector3()

// Alle vier Skelette blicken nach +Z. Beim Umfallen liegt die Kopfseite
// bei −Z. Bei wenig Platz schon über den Knien zur freien Seite drehen.
export function impactPose(health,out) {
  if(!health?.reaction?.punch && !health?.punchFall) return null
  const {reaction:r,pose,fall,crumple,impactYaw,fallShift,fallSide}=health
  const w=r?.weight??0,brace=r?.brace??0
  const tuck=crumple?fall:0
  const fold=Math.sin(Math.PI*fall)
  out.tuck=tuck
  out.fromSeat=health.seated && health.punchFall && Math.abs(fallSide)>.4
  // Schon vor der verzögerten Kniebeugung die Laufpose abfangen. Sonst
  // kann die Sprintneigung den ersten Ruck an einer Wand ganz aufheben.
  const check=r?MathUtils.smoothstep(r.age,0,.065)*(1-MathUtils.smoothstep(r.age,.11,.24)):0
  out.motion=(1-.88*Math.max(check,brace))*(1-fall)
  const tight=crumple || fallShift || fallSide
  out.spread=tight?0:fall
  const turn=health.punchFall && (tight || r?.blocked)?
    MathUtils.smoothstep(health.sinceHit,.02,IMPACT.ground*.49):fall
  out.yaw=pose.yaw+(impactYaw!=null?angle(impactYaw-pose.yaw)*turn:0)
  out.pitch=-Math.PI*.5*fall+(out.fromSeat?0:.52*tuck)
  out.roll=out.fromSeat?-Math.sign(fallSide)*1.34*MathUtils.smoothstep(fall,0,.94):0
  const shift=out.fromSeat?-.09*fall:(fallShift??0)*fall
  const side=fallSide?fallSide*MathUtils.smoothstep(health.sinceHit,0,out.fromSeat?IMPACT.ground:IMPACT.fallStart*1.5):0
  out.dx=0
  out.dz=0
  if(shift || side) {
    const s=Math.sin(impactYaw),c=Math.cos(impactYaw)
    out.dx=c*side-s*shift
    out.dz=-s*side-c*shift
  }
  out.lean=w*(r?.lean??0)+.24*fold+.05*fall+(out.fromSeat?.23:.68)*tuck
  out.twist=w*(r?.twist??0)
  out.tilt=w*(r?.tilt??0)
  out.nod=w*(r?.pitch??0)+.13*fold+.05*fall+(out.fromSeat?.07:.28)*tuck
  out.bend=.64*brace+.75*fold+.28*fall+1.53*tuck
  out.sink=.065*brace+.1*fold+.02*fall+.27*tuck
  return out
}

// Die individuellen Modelle haben ihren Drehpunkt an den Schuhen statt
// am Becken. Stützpunkte an Schuhen, Becken, Rücken und Kopf halten die
// Pose auch am Hang am Boden. In der Endlage genügt die gespeicherte Höhe.
export function supportImpact(root,health,hit,height,contacts) {
  const {yaw,pitch,roll,dx,dz}=hit
  const advance=-Math.sin(pitch)*height
  const across=roll?Math.cos(pitch)*Math.sin(roll)*height:0
  const {pose:p,fall}=health
  root.rotation.set(pitch,yaw,roll,'YZX')
  root.position.x=p.x+Math.sin(yaw)*advance+Math.cos(yaw)*across+dx
  root.position.z=p.z+Math.cos(yaw)*advance-Math.sin(yaw)*across+dz
  if(fall===1 && !health.reaction && hit.restX===p.x && hit.restZ===p.z && hit.restYaw===yaw) {
    root.position.y=hit.restY
    return
  }
  root.updateMatrixWorld(true)
  let offset=-Infinity
  for(const [part,x,y,z,r] of contacts) {
    const q=point.set(x,y,z).applyMatrix4(part.matrixWorld)
    const floor=terrain(q.x,q.z)+floorHeight(q.x,q.z,p.y)
    offset=Math.max(offset,floor+r-q.y)
  }
  root.position.y+=offset+.002
  if(fall===1 && !health.reaction) {
    hit.restX=p.x
    hit.restZ=p.z
    hit.restYaw=yaw
    hit.restY=root.position.y
  } else hit.restYaw=null
}
