import { MathUtils, Quaternion, Vector3 } from 'three'
import { drinks } from './npcProps.js'
import { worldY } from './terrain.js'
import { interactionJoint } from './interactionPose.js'
import { GAITS as styles } from './npcRoutineConfig.js'

const {clamp,lerp,smoothstep}=MathUtils

export function npcGait(p) {
  return p.prop?(p.prop==='bag'?styles.bag:styles.drink):styles[p.gaitStyle]??styles.normal
}

// Die Physik benutzt dieselbe Länge wie die Stützphase im Blender-Skelett.
export function npcStride(p,base) {
  return base*npcGait(p).stride
}

// Nur für die Dauer eines Zeichenvorgangs, keine logische Belegung.
const hand=()=>({palm:new Vector3(),weight:0,angle:0,yaw:0})
const right=hand(),left=hand(),arms=[left,right],action={right,left}
const rim=new Vector3(),lip=new Vector3(),target=new Vector3()

function point(arm,x,y,z,weight,angle=-1.62,yaw=0) {
  arm.palm.set(x,y,z)
  arm.weight=weight
  arm.angle=angle
  arm.yaw=yaw
}

// Lokale Meter relativ zum Elternobjekt des Oberkörpers. Der Motorradfahrer
// hat seinen Ursprung am Boden, Passanten an der Hüfte.
export function activityPose(p,body,head,base=0,width=1,height=1,shift=0,rider=false) {
  const {activity,prop,reach}=p
  if(!activity && !prop) return null
  const t=clamp(p.progress??0,0,1),wave=Math.sin(t*Math.PI*2)
  const blend=smoothstep(t,0,.26)*(1-smoothstep(t,.74,1))
  const take=activity==='take',discard=activity==='discard',bag=prop==='bag'
  const arrange=activity==='arrange',pay=activity==='pay',serve=activity==='serve'
  const lift=activity==='drink' && drinks[prop]?smoothstep(t,0,.35)*(1-smoothstep(t,.66,1)):0
  const sip=lift*smoothstep(t,.28,.48)*(1-smoothstep(t,.55,.74))
  const out=smoothstep(t,0,.43)*(1-smoothstep(t,.59,1))
  const extending=take || discard || pay || serve || arrange
  const hold=take?smoothstep(t,0,.43):discard?1-smoothstep(t,.59,1):1
  action.type=(take && t<.45) || (discard && t>=.58)?null:prop
  // Das Abfallfach ist ein waagrechter Schlitz. Die längere Flasche
  // zuerst kippen, dann hineinführen und erst dort loslassen.
  action.tilt=discard?-Math.PI*.5*smoothstep(t,.08,.43):(prop==='bottle'?1.51:1.57)*lift+.2*sip
  action.insert=discard?.18*smoothstep(t,.46,.58):0
  action.offset=bag?0:rider?.064:.065
  right.weight=left.weight=0
  const y=base+(rider?.95:.935*height)
  if(extending) {
    body.rotation.x+=(discard?.2:.105)*out
    body.rotation.y+=(pay?-.21:.21)*out
    head.rotation.x+=(discard?.28:pay || serve?.17:.09)*out
    head.rotation.y-=(pay?-.14:.14)*out
  }
  if(prop) {
    // Beim Tragen bewegt sich der Griff mit dem Schritt, rechts bleibt
    // der Ellbogen angewinkelt. Die linke Hand ist für die Kasse frei.
    const swing=(p.gait||0)*Math.cos(p.phase||0)
    const x=bag?-.327:-.194
    point(right,x,y+(bag?-.112:.106)+.015*swing,bag?.043+.128*swing:.326+.026*swing,hold,bag?-.22:-1.29)
    if(lift) {
      head.rotation.y*=1-lift
      head.rotation.x=lerp(head.rotation.x,-body.rotation.x-.12-.13*sip,lift)
      // Vom gezeichneten Mund zurück zum Griff rechnen. Die vordere
      // Kante, nicht die Dosenmitte, berührt die Unterlippe.
      if(rider) lip.set(0,-.062,.1)
      else lip.set(0,.044,.13)
      lip.applyQuaternion(head.quaternion).add(head.position).applyQuaternion(body.quaternion).add(body.position)
      lip.x*=width
      lip.y*=height
      const d=drinks[prop],angle=action.tilt
      rim.set(0,d.top*Math.cos(angle)+d.rim*Math.sin(angle),d.rim*Math.cos(angle)-d.top*Math.sin(angle))
      right.palm.lerp(lip.sub(rim),lift)
      right.palm.z+=.091*Math.sin(lift*Math.PI)
      right.angle-=.62*lift
      right.yaw=.62*lift
    }
  }
  if(extending) {
    const arm=pay?left:right
    const side=pay?1:-1
    if(reach) {
      const x=reach.x-p.x,z=reach.z-p.z,c=Math.cos(p.yaw),s=Math.sin(p.yaw)
      target.set(x*c-z*s-shift,base+reach.y-worldY(p),x*s+z*c)
    } else target.set(.13*side,base+(discard?.99:pay || serve?1.16:1.23),.54)
    if(arrange) target.x+=wave*.063
    if(discard) target.z-=.066
    if(pay || serve) target.z-=.047*Math.sin(Math.PI*t*2)
    if(arm.weight) {
      arm.palm.lerp(target,out)
      arm.angle=lerp(arm.angle,-1.61,out)
    } else point(arm,target.x,target.y,target.z,out)
  } else if(activity==='watch') {
    head.rotation.x+=.58*blend
    head.rotation.y=lerp(head.rotation.y,.18,blend)
    body.rotation.x+=.08*blend
    point(left,.02,y+.31,.34,blend,-1.5,-1.36)
  } else if(activity==='arms' && !prop) {
    body.rotation.z+=.026*wave*blend
    point(left,-.087,y+.287,.206,blend,-1.65,-1.52)
    point(right,.087,y+.21,.224,blend,-1.65,1.52)
  } else if(activity==='impatient' || activity==='relax') {
    const busy=activity==='impatient'
    body.rotation.z+=.06*wave*blend
    body.rotation.y+=.13*wave*blend
    head.rotation.y+=(busy?.58:.34)*wave*blend
    head.rotation.x+=(busy?.21:-.09)*blend
    if(busy) point(left,.211,y+.065,.1,blend,-.43,-.51)
  } else if(activity==='inspect') {
    head.rotation.y+=.32*wave*blend
    head.rotation.x+=(.17-.14*Math.cos(4*Math.PI*t))*blend
    body.rotation.x+=.07*blend
  }
  if(prop) right.palm.x-=action.offset
  for(const arm of arms) if(arm.weight) {
    arm.palm.x/=width
    arm.palm.y/=height
  }
  return action
}

const shoulder=new Vector3(),elbow=new Vector3(),down=new Vector3(0,-1,0)
const inverse=new Quaternion(),q=new Quaternion()

// Der Mitarbeiter besitzt keine separaten Handknochen. Ziel ist somit
// das Handzentrum am festen unteren Ende des Unterarms.
export function employeeGesture(action,body,limbs) {
  for(const {arm,forearm,thigh,side} of limbs) {
    inverse.copy(body.quaternion).invert()
    thigh.quaternion.premultiply(inverse)
    const {palm,weight}=side>0?action.left:action.right
    if(!weight) continue
    shoulder.copy(arm.position).applyQuaternion(body.quaternion).add(body.position)
    interactionJoint(elbow,shoulder,palm,-forearm.position.y,.291,side*.49,-1,-.24)
    q.setFromUnitVectors(down,target.subVectors(elbow,shoulder).normalize()).premultiply(inverse)
    arm.quaternion.slerp(q,weight)
    inverse.premultiply(q.invert())
    q.setFromUnitVectors(down,target.subVectors(palm,elbow).normalize()).premultiply(inverse)
    forearm.quaternion.slerp(q,weight)
  }
}
