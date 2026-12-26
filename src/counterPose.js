import { MathUtils, Quaternion, Vector3 } from 'three'
import { COMBAT } from './config.js'
import { fist, punchWeight } from './strike.js'
import { legExtension, legLift, legLoad, legPoint } from './legStrike.js'

const target=new Vector3(),joint=new Vector3(),axis=new Vector3(),bend=new Vector3()
const rotation=new Quaternion(),down=new Vector3(0,-1,0)

// Beim Tritt nur das angreifende Bein aus dem Stand lösen. Der andere
// Fuss bleibt fest am Boden. Seitwärts nie die Füsse überkreuzen.
export function fightingStance(a,gait) {
  return a?a.guard*(1-gait):0
}

export function sideStep(a,s,travel) {
  if(!a) return 0
  return s*MathUtils.clamp(.039*a.guard+s*travel*(a.across??0),-.022,.21)
}

// Die Schlaghand kommt aus der Schulter. Bei kurzer Distanz bleiben
// die Ellbogen stärker angewinkelt und die Brust dreht weniger weit ein.
export function counterTorso(torso,head,{age,id,guard,reach,side}) {
  const push=punchWeight(Math.max(0,age),id)*(.26+.74*MathUtils.smoothstep(reach,.45,COMBAT.counterReach))
  const turn=guard*(-.05-((side??(id%2?1:-1))*.59-.05)*push)
  const lean=guard*(.055+(id>=6?-.22:.24)*push)
  torso.rotation.y+=turn
  torso.rotation.x+=lean
  head.rotation.y=head.rotation.y*(1-guard)-.86*turn
  head.rotation.x-=.76*lean
}

// Die Modelle schauen nach +Z. Die freie Hand bleibt am Anfang ihrer
// eigenen Faustbahn. Beim Fahrer sind die Arme direkt an der Wurzel
// befestigt, die anderen Modelle benötigen Koordinaten relativ zur Brust.
export function counterHand(out,{age,id,hit,reach},side) {
  const hand=side<0?0:1
  const punching=id<6 && id%2===hand && age>=0
  const extension=punching?punchWeight(age,id):0
  fist(out,punching?age:0,punching?id:hand,hit,reach)
  out.z=-out.z
  // In der Deckung beide Hände auf Wangenhöhe. Vor dem Öffnen des
  // Fensters geht die Schlaghand vollständig in die berechnete Bahn über.
  const cover=punching?1-MathUtils.smoothstep(extension,0,.8):1
  out.y+=.142*cover
  out.x-=side*.042*cover
  out.z-=.045*cover
  return out
}

function aim(counter,side,torso,offsetY=0) {
  counterHand(target,counter,side)
  target.y+=offsetY
  if(torso) target.sub(torso.position)
    .applyQuaternion(rotation.copy(torso.quaternion).invert()).divide(torso.scale)
}

// Ziel in lokalen Metern ab Boden. Beim Knie zählt das Gelenk, beim
// Frontkick der Ballen. Die Drehung des Schuhs im Knöchel ausgleichen.
export function counterLeg(out,a,side,sole,toe,height=1) {
  if(!a || a.id<6 || a.age<0 || side!==a.side) return 0
  const {age,id,reach}=a
  const weight=legLoad(age,id),lift=legLift(age,id)
  legPoint(out,age,id,side,reach)
  out.z=-out.z
  a.pitch=id===6?.64*lift:.27*lift-1.05*legExtension(age,id)
  if(id===7) {
    const c=Math.cos(a.pitch),s=Math.sin(a.pitch)
    // Die Figur skaliert den bereits gedrehten Schuh auf ihre Grösse.
    out.y+=(c*sole+s*toe)*height
    out.z+=s*sole-c*toe
  }
  return weight
}

function elbow(shoulder,side,upper,lower) {
  axis.subVectors(target,shoulder)
  const distance=axis.length()||.001
  axis.divideScalar(distance)
  const along=(upper*upper-lower*lower+distance*distance)/(2*distance)
  bend.set(side*.46,-1,-.12)
  bend.addScaledVector(axis,-bend.dot(axis)).normalize()
  joint.copy(shoulder).addScaledVector(axis,along)
    .addScaledVector(bend,Math.sqrt(Math.max(0,upper*upper-along*along)))
}

// Feste Ober- und Unterarme ausschliesslich an ihren Gelenken drehen.
export function counterJoints(counter,side,arm,forearm,palm,offsetY) {
  aim(counter,side,arm.parent,offsetY)
  elbow(arm.position,side,-forearm.position.y,palm.length())
  rotation.setFromUnitVectors(down,axis.subVectors(joint,arm.position).normalize())
  arm.quaternion.slerp(rotation,counter.guard)
  axis.subVectors(target,joint).normalize().applyQuaternion(rotation.invert())
  rotation.setFromUnitVectors(bend.copy(palm).normalize(),axis)
  forearm.quaternion.slerp(rotation,counter.guard)
}

// Beim Fahrer und beim beweglichen Ärmel der Dame werden die Glieder
// bereits zwischen den gegebenen Gelenkpunkten aufgespannt.
export function counterSleeve(counter,side,shoulder,pivot,hand,torso) {
  aim(counter,side,torso)
  elbow(shoulder,side,.27,.28)
  pivot.lerp(joint,counter.guard)
  hand.lerp(target,counter.guard)
}
