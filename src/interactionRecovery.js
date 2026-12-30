import { MathUtils } from 'three'
import { NPC_INTERACTIONS as cfg } from './interactionConfig.js'

const previous=new WeakMap()

// Die Reservierung endet bereits beim Treffer. Nur am sichtbaren Modell
// die zuletzt gezeichnete Haltung kurz in die Trefferreaktion überblenden.
// Bei regulärem Aufstehen übernimmt der normale Verlauf diese Bewegung.
export function beforeImpact(root,health) {
  const action=health?.pose?.interaction
  if(action?.progress) {
    previous.set(root,action.mode)
    return
  }
  const last=previous.get(root)
  if(!last) return
  const age=health?.reaction?.age
  if(action || !(age<cfg.impactBlend)) {
    previous.delete(root)
    return
  }
  if(typeof last!=='string') return last
  const source={joints:[],seated:last==='sit'}
  root.traverse(joint=>{
    if(joint===root || joint.isGroup || joint.isBone)
      source.joints.push({joint,p:joint.position.clone(),q:joint.quaternion.clone()})
  })
  previous.set(root,source)
  return source
}

export function blendImpact(source,health) {
  if(!source) return
  const weight=1-MathUtils.smoothstep(health.reaction.age,0,cfg.impactBlend)
  for(const {joint,p,q} of source.joints) {
    joint.position.lerp(p,weight)
    joint.quaternion.slerp(q,weight)
  }
  // Das Knie beschreibt einen Bogen. Die geradlinige Beckenbahn allein
  // würde die Sohlen in der Mitte der Streckung durch den Boden führen.
  if(source.seated) source.joints[0].joint.position.y+=.095*Math.sin(weight*Math.PI)
}
