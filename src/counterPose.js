import { MathUtils, Quaternion, Vector3 } from 'three'
import { COMBAT } from './config.js'
import { fist, punchWeight } from './strike.js'

const target=new Vector3(),joint=new Vector3(),axis=new Vector3(),bend=new Vector3()
const rotation=new Quaternion(),down=new Vector3(0,-1,0)

// Die Schlaghand kommt aus der Schulter. Bei kurzer Distanz bleiben
// die Ellbogen stärker angewinkelt und die Brust dreht weniger weit ein.
export function counterTorso(torso,head,{age,id,guard,reach}) {
  const push=punchWeight(Math.max(0,age),id)*(.26+.74*MathUtils.smoothstep(reach,.45,COMBAT.counterReach))
  const turn=(id?1:-1)*guard*(.07-.66*push)
  const lean=guard*(.055+.24*push)
  torso.rotation.y+=turn
  torso.rotation.x+=lean
  head.rotation.y=head.rotation.y*(1-guard)-.86*turn
  head.rotation.x-=.76*lean
}

// Die Modelle schauen nach +Z. Die freie Hand bleibt am Anfang ihrer
// eigenen Faustbahn. Beim Fahrer sind die Arme direkt an der Wurzel
// befestigt, die anderen Modelle benötigen Koordinaten relativ zur Brust.
function aim({age,id,hit,reach},side,torso,offsetY=0) {
  const hand=side<0?0:1
  fist(target,id===hand?Math.max(0,age):0,hand,hit,reach)
  target.z=-target.z
  target.y+=offsetY
  if(torso) target.sub(torso.position)
    .applyQuaternion(rotation.copy(torso.quaternion).invert()).divide(torso.scale)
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
