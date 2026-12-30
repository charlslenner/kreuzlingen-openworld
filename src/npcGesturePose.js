import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three'
import { interactionJoint } from './interactionPose.js'

const {clamp,lerp,smoothstep}=MathUtils
const {sin,cos,PI}=Math
const hands=new Set(['raise','wave','bye','thanks','refuse','angry','warn','open','palms','fold','hip','both','shrug','point'])
const paired=new Set(['both','palms','fold','shrug','angry'])
const occupied=new Set(['take','discard','serve','arrange','pay','inspect','watch','arms'])

// Arbeitspuffer für genau einen Zeichenvorgang. Alle Figuren verwenden
// dieselbe Bahn relativ zur Schulter. +X ist links, +Z ist vor der Brust.
const arm=()=>({palm:new Vector3(),fingers:new Vector3(),normal:new Vector3(),weight:0})
const motion={left:arm(),right:arm()}

function gestureArm(goal,s,kind,t,strength,weight,yaw,pitch,seated) {
  const arc=sin(PI*smoothstep(t,.22,.82))
  const beat=sin(2*PI*smoothstep(t,.21,.81))
  const wave=sin(4*PI*smoothstep(t,.22,.78))
  let x=.086,y=.139,z=.244,dx=.035,dy=1,dz=.095,nx=-.18,ny=0,nz=1
  switch(kind) {
    case 'wave':
    case 'bye': {
      const wide=kind==='bye'?.67:strength
      x+=.035+.045*wave*wide
      y+=.061*wide+.016*arc
      dx=.25*wave*wide
      break
    }
    case 'thanks':
      x-=.04*arc
      y-=.05+.049*arc
      z+=.05*arc
      dx=-.19
      break
    case 'warn':
    case 'refuse':
      x+=.058*beat
      y-=.138
      z+=kind==='warn'?.176:.096
      dx=.24*beat
      break
    case 'angry':
    case 'both':
      x+=.062+.033*beat
      y+=kind==='angry'?.13*beat-.063:-.087
      z+=.064*arc
      dx=.21
      nx=-.6
      break
    case 'point': {
      const angle=clamp(yaw*s,-.46,.86),elevation=clamp(-pitch,-.53,1.06)
      dx=sin(angle)*cos(elevation)
      dy=sin(elevation)
      dz=cos(angle)*cos(elevation)
      const reach=(seated?.4:.523)+.066*arc
      x=.014+reach*dx
      y=reach*dy-.055
      z=reach*dz
      nx=-1
      nz=0
      break
    }
    case 'fold':
      x=-.326
      y=-.169+.057*s
      z=.236
      dx=-1
      dy=.15
      dz=-.16
      nz=-1
      break
    case 'hip':
      x=.018
      y=seated?-.244:-.349
      z=seated?.194:.084
      dx=-.44
      dy=-.76
      dz=.48
      nx=-1
      nz=0
      break
    case 'open':
    case 'palms':
    case 'shrug':
      x=kind==='open'?-.044+.142*arc:.132+.053*arc
      y=(kind==='shrug'?-.164+.109*arc:-.182+.054*beat)+(seated?.06:0)
      z=kind==='shrug'?.287:.34+.074*arc
      dx=kind==='open'?-.39+.52*arc:.28
      dy=.19+.19*beat
      dz=1
      ny=1
      nz=0
      break
  }
  goal.palm.set(s*x,y,z)
  goal.fingers.set(s*dx,dy,dz).normalize()
  goal.normal.set(s*nx,ny,nz)
  goal.weight=weight
}

// Zielhöhe und Drehwinkel beziehen sich auf die tatsächlich gezeichnete
// Figur. Beim Vorbeigehen den Blick lösen, bevor die Seite umspringen kann.
export function gesturePose(pose,origin,yaw,eyes,hand=pose.hand,quiet=false) {
  const {target,walking,seated}=pose
  const t=clamp(pose.progress??0,0,1),weight=clamp(pose.weight??1,0,1)
  const strength=clamp(pose.intensity??1,.32,1.32)
  const x=target?target.x-origin.x:0,z=target?target.z-origin.z:0
  const distance=Math.hypot(x,z)
  const angle=distance>.02?Math.atan2(x*cos(yaw)-z*sin(yaw),z*cos(yaw)+x*sin(yaw)):0
  const pitch=Math.atan2(eyes-(target?.y??eyes),Math.max(.38,distance))
  const focus=(pose.focus??smoothstep(t,0,.21)*(1-smoothstep(t,.79,1)))*weight
  const beat=smoothstep(t,.03,.37)*(1-smoothstep(t,.66,.995))*weight
  let kind=pose.gesture
  // Auf der Bank und im engen Paar mit der offenen Hand andeuten.
  // Die ausgestreckte Hand würde dort bis zur anderen Schulter reichen.
  if(kind==='point' && distance<1.18) kind='open'
  if(quiet || hand==='none') {
    if(hands.has(kind)) kind=kind==='refuse'||kind==='angry'?'shake':'nod'
  } else if(kind==='fold' && (walking || hand && hand!=='both')) kind='open'
  const pass=1-smoothstep(Math.abs(angle),1.88,2.84)
  const gaze=focus*pass
  const side=hand==='left'?1:-1
  const turn=kind==='away'?angle*(1-beat)-Math.sign(angle||1)*.77*beat:angle
  const nod=sin(PI*smoothstep(t,.19,.8))*weight*strength*(quiet?.56:1)
  motion.focus=gaze
  motion.quiet=quiet
  motion.turn=quiet?0:clamp(turn*.24,-.37,.37)*gaze
  motion.lean=quiet?0:clamp(pitch*.17,-.116,.083)*gaze+
    (kind==='lean'?.119:kind==='refuse'?-.083:kind==='angry'?.092:kind==='thanks'?.063:0)*beat
  motion.roll=quiet?0:(kind==='shift'?.102:kind==='hip'?.071:kind==='wave'?.037:.014)*side*beat*(walking?.44:1)
  motion.yaw=clamp(turn,-1.4,1.4)+(kind==='shake'?.31*sin(4*PI*t)*beat:0)
  motion.pitch=clamp(pitch,-.77,.48)+(kind==='away'?.138*beat:0)
  motion.nod=(kind==='nod'?.26:kind==='thanks'?.19:kind==='lean'?.093:kind==='bye'?.125:0)*nod
  motion.raise=kind==='shrug'?.043*nod:0
  motion.right.weight=motion.left.weight=0
  if(beat && hands.has(kind)) {
    const both=(!hand || hand==='both') && paired.has(kind)
    const amplitude=beat*Math.min(1,.76+.24*strength)
    if(side<0 || both) gestureArm(motion.right,-1,kind,t,strength,amplitude,angle-motion.turn,pitch,seated)
    if(side>0 || both) gestureArm(motion.left,1,kind,t,strength,amplitude,angle-motion.turn,pitch,seated)
  }
  return motion
}

function atRest(state) {
  return !state || (state.mode==='sit' || state.mode==='edge') && state.progress>=.999 && !state.lie
}

export function npcGesture(h,origin,yaw,eyeOffset,car=false) {
  if(!h?.socialPose || !h.hp || h.active || h.reaction || h.counter || h.fall || h.crossing ||
    h.notice?.alarm>.03 || h.pose.blend || h.pose.gesture || !atRest(h.pose.interaction)) return null
  const {prop,activity}=h.pose
  if(activity==='drink') return null
  const hand=h.socialPose.hand==='none'?'none':h.inSeat?'right':prop?'left':h.socialPose.hand
  return gesturePose(h.socialPose,origin,yaw,origin.y+eyeOffset,hand,
    car || occupied.has(activity))
}

export function citizenGesture(person,origin,yaw,eyeOffset) {
  if(!person.health.socialPose || person.exit || person.evasion || person.crossing || person.looking ||
    person.departure || person.bus || Math.abs(person.car?.speed)>.1) return null
  return npcGesture(person.health,origin,yaw,eyeOffset,!!person.car)
}

export function playerGesture(player,root,eyes) {
  if(!player.socialPose || !player.grounded || player.punch || player.guard || player.down || player.hurt ||
    player.ride || player.crash || player.righting || player.swimming || player.parachute ||
    player.approach || !atRest(player.interaction)) return null
  return gesturePose(player.socialPose,root.position,root.rotation.y+PI,eyes)
}

export function gestureTorso(m,chest,face,forward=1) {
  if(!m) return
  if(!m.quiet) {
    chest.y=clamp(chest.y*(1-.64*m.focus)+m.turn,-.58,.58)
    chest.x=clamp(chest.x+forward*m.lean,-.41,.51)
    chest.z=clamp(chest.z+forward*m.roll,-.31,.31)
  }
  face.y=lerp(face.y,clamp(m.yaw-chest.y,-1.12,1.12),m.focus)
  face.x=clamp(lerp(face.x,forward*m.pitch-chest.x,m.focus)+forward*m.nod,-.72,.66)
}

const start=new Vector3(),end=new Vector3(),bend=new Vector3(),axis=new Vector3()
const up=new Vector3(0,1,0),down=new Vector3(0,-1,0)
const q=new Quaternion(),inv=new Quaternion(),blend=new Quaternion(),matrix=new Matrix4()
const dx=new Vector3(),dy=new Vector3(),dz=new Vector3()

// Die Handflächen des Blender-Passanten zeigen in der Ruhepose nach
// innen. Beim Spieler ist die Fingerachse +Y und die Handfläche −Z.
export function palmRotation(out,goal,s,player=false) {
  dy.copy(goal.fingers)
  if(player) {
    dy.x*=-1
    dy.z*=-1
    dz.set(goal.normal.x,-goal.normal.y,goal.normal.z)
    dx.crossVectors(dy,dz).normalize()
    dz.crossVectors(dx,dy)
  } else {
    dy.negate()
    dx.copy(goal.normal).multiplyScalar(-s)
    dz.crossVectors(dx,dy).normalize()
    dx.crossVectors(dy,dz)
  }
  return out.setFromRotationMatrix(matrix.makeBasis(dx,dy,dz))
}

// Die Grundpose auf dem Schoss darf ihre Beugung behalten. Verhindern,
// dass der Arm beim Anheben noch stärker im Handgelenk abknickt.
export function turnPalm(hand,rotation,weight,player=false) {
  const normal=player?up:down
  const limit=Math.max(.86,normal.angleTo(axis.copy(normal).applyQuaternion(hand.quaternion)))
  hand.quaternion.slerp(rotation,weight)
  const angle=normal.angleTo(axis.copy(normal).applyQuaternion(hand.quaternion))
  if(angle>limit) {
    inv.setFromAxisAngle(dx.crossVectors(axis,normal).normalize(),angle-limit)
    hand.quaternion.premultiply(inv)
  }
}

// Lokale Zweigelenk-IK. Bei der Dame liegt das Handzentrum bereits
// vor dem Ellbogen, beim Mitarbeiter starr am Ende des Unterarms.
export function gestureJoint(m,s,arm,elbow,hand=null,palm=down,length=.291,forward=1) {
  const goal=s>0?m.left:m.right
  if(!goal.weight) return
  const a=-elbow.position.y,b=hand?-hand.position.y:length
  const k=(a+b+(hand?.092:0))/.635
  start.copy(arm.position)
  end.copy(goal.palm).multiplyScalar(k)
  if(hand) end.addScaledVector(goal.fingers,-.092)
  end.x*=forward
  end.z*=forward
  end.add(start)
  interactionJoint(bend,start,end,a,b,s*forward*.62,-1,-.27*forward)
  inv.setFromUnitVectors(down,axis.subVectors(bend,start).normalize())
  arm.quaternion.slerp(inv,goal.weight)
  axis.subVectors(end,bend).normalize().applyQuaternion(inv.invert())
  q.setFromUnitVectors(palm,axis)
  elbow.quaternion.slerp(q,goal.weight)
  if(hand) {
    inv.premultiply(q.invert())
    palmRotation(q,goal,s).premultiply(inv)
    turnPalm(hand,q,goal.weight)
  }
}

// Das Motorradmodell und die entfernten Figuren zeichnen keine Knochen,
// sondern verbinden die Positionen der sichtbaren Gelenke direkt.
export function gestureSegment(m,s,shoulder,elbow,hand,palm) {
  const goal=s>0?m.left:m.right
  if(palm) palm.quaternion.identity()
  if(!goal.weight) return
  // Die ursprünglichen Längen beibehalten. Lineare Interpolation der
  // Handposition würde beim Winken den Unterarm vorübergehend verkürzen.
  const a=elbow.distanceTo(shoulder),b=hand.distanceTo(elbow)
  end.copy(goal.palm).multiplyScalar((a+b)/.635).add(shoulder)
  interactionJoint(bend,shoulder,end,a,b,.62*s,-1,-.27)
  const upper=inv.setFromUnitVectors(down,dx.subVectors(elbow,shoulder).normalize())
  dy.subVectors(hand,elbow).normalize().applyQuaternion(upper.invert())
  const dest=q.setFromUnitVectors(down,dx.subVectors(bend,shoulder).normalize())
  dz.subVectors(end,bend).normalize().applyQuaternion(dest.invert())
  upper.invert().slerp(dest.invert(),goal.weight)
  elbow.copy(down).applyQuaternion(upper).multiplyScalar(a).add(shoulder)
  q.setFromUnitVectors(dy,dz)
  dy.applyQuaternion(blend.identity().slerp(q,goal.weight)).applyQuaternion(upper)
  hand.copy(dy).multiplyScalar(b).add(elbow)
  if(palm) palm.quaternion.slerp(q.setFromUnitVectors(up,goal.fingers),goal.weight)
}

