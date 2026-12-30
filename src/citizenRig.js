import {
  BufferGeometry, Color, Euler, MathUtils, MeshLambertMaterial, Quaternion,
  Skeleton, SkinnedMesh, Sphere, Vector3
} from 'three'
import { worldY, terrain } from './terrain.js'
import { floorHeight } from './roadSurface.js'
import { angle } from './scooterRoute.js'
import { PEOPLE_DETAIL } from './config.js'
import { citizenStyle } from './citizenStyle.js'
import { beforeImpact, blendImpact } from './interactionRecovery.js'
import { occupantMotion,wheelPoint } from './cabin.js'
import { impactPose } from './impactPose.js'
import { counterHand, counterLeg, fightingStance, sideStep } from './counterPose.js'
import { citizenRestRig, interactionPose } from './interactionPose.js'
import { activityPose, npcGait } from './npcActivityPose.js'
import { citizenGesture, gestureJoint, gestureTorso } from './npcGesturePose.js'
import { holdProp, releaseProp } from './npcProps.js'

const {clamp,lerp,smoothstep}=MathUtils
const tau=Math.PI*2
const jackets=[0x9c604d,0x756087,0x347478,0x445369,0x883540,0x455b42,0xcfaa72,0xa94937,
  0x4a655b,0x697b91,0x973543,0xb5783c,0x535c7a,0x357285,0x815744,0xb49c7e,0x315853,0x5f5459,
  0xb45c35,0x57859a]
const trousers=[0x4b5164,0x292c38,0x495a77,0x665645,0x384452,0x364d64,0x3c3432]
const sides=[-1,1]
const down=new Vector3(0,-1,0)
const axis=new Vector3(),bend=new Vector3(),target=new Vector3(),direction=new Vector3()
const inverse=new Quaternion(),turn=new Quaternion(),rotation=new Euler()
const armBase=new Quaternion(),elbowBase=new Quaternion(),handBase=new Quaternion()
const palm=new Vector3(),legGoal=new Vector3()

// Gemeinsames Ziel der Hand in beiden Detailstufen und im Ersatzmodell.
// Die Gegenwehr blickt nach +Z. Die Höhe der Faust wird ab Boden gemessen.
export function handPose(out,upper,s,width,height,stance,shift) {
  const {counter,watch,gesture}=upper
  if(counter) {
    counterHand(out,counter,s)
    out.set((out.x-shift)/width,out.y/height-stance,out.z)
    return counter.guard
  }
  if(s>0 && watch) {
    out.set(.002,.321,.336)
    return watch
  }
  if(s*gesture>0) {
    out.set(s*.224,.066+.18*s*gesture,.407)
    return s*gesture
  }
  return 0
}

// +1 färbt das Oberteil, -1 die Hose, 0 belässt das Original. Alle
// Detailstufen verwenden dieselben Farben und die gleichen Knochen.
function outfit(source,id) {
  if(id<12) return source
  const top=new Color(jackets[id-12]),jeans=new Color(trousers[id%trousers.length])
  const geometry=new BufferGeometry()
  geometry.index=source.index
  const mask=source.attributes._kleidung
  const colours=source.attributes.color.clone()
  for(let i=0;i<mask.count;i++) {
    const value=mask.getX(i)
    if(!value) continue
    const c=value>0?top:jeans,k=Math.abs(value)
    colours.setXYZ(i,c.r*k,c.g*k,c.b*k)
  }
  geometry.attributes={...source.attributes,color:colours}
  return geometry
}

function createRig(id,styles,material) {
  const style=citizenStyle(id)
  const [close,medium]=styles[style]
  const hips=close.skeleton.getBoneByName('Hips').clone()
  const joints={}
  hips.traverse(bone=>{ joints[bone.name]=bone })
  const bones=close.skeleton.bones.map(bone=>joints[bone.name])
  const skeleton=new Skeleton(bones,close.skeleton.boneInverses)
  const near=outfit(close.geometry,id)
  const middle=outfit(medium.geometry,id)
  const palette=close.userData.palette.slice()
  if(id>=12) {
    palette[0]=jackets[id-12]
    palette[1]=trousers[id%trousers.length]
  }
  const mesh=new SkinnedMesh(near,material)
  mesh.name='Passant '+id
  mesh.userData.citizen=true
  mesh.receiveShadow=true
  mesh.add(hips)
  mesh.bind(skeleton,close.bindMatrix)
  // Auch ausgestreckte Hände und Füsse beim Fallen liegen in der Hülle.
  mesh.boundingSphere=new Sphere(new Vector3(),1.32)
  mesh.rotation.order='YXZ'
  const limbs=sides.map(side=>{
    const suffix=side<0?'R':'L'
    const arm=joints['Arm'+suffix]
    return {side,suffix,arm,shoulder:arm.position.y,elbow:joints['Elbow'+suffix],
      hand:joints['Hand'+suffix],thigh:joints['Thigh'+suffix],
      calf:joints['Calf'+suffix],foot:joints['Foot'+suffix]}
  })
  const back=[.14,.14,.293,.178,.14,.194,.14,.293,.14,.216,.14,.183][style]
  return {mesh,limbs,head:joints.Head,chest:joints.Chest,style,near,middle,palette,back,motion:{},impact:{},
    height:.918+(id*7%15)*.011,width:.94+(id*11%9)*.016,next:0}
}

// Zweigliedrige Kette. Ziel und Beugeebene liegen im Koordinatensystem
// des Elternknochens. Die beiden Segmentlängen bleiben auch am Anschlag fest.
function reach(upper,lower,end,poleX,poleY,poleZ) {
  axis.subVectors(end,upper.position)
  const a=-lower.position.y,b=-lower.children[0].position.y
  const length=clamp(axis.length(),Math.abs(a-b)+.07,a+b-.0006)
  axis.normalize()
  bend.set(poleX,poleY,poleZ)
  bend.addScaledVector(axis,-axis.dot(bend)).normalize()
  const along=(a*a+length*length-b*b)/(2*length)
  bend.multiplyScalar(Math.sqrt(Math.max(0,a*a-along*along))).addScaledVector(axis,along)
  direction.copy(axis).multiplyScalar(length).sub(bend).normalize()
  upper.quaternion.setFromUnitVectors(down,bend.normalize())
  inverse.copy(upper.quaternion).invert()
  lower.quaternion.setFromUnitVectors(down,direction).premultiply(inverse)
}

function place(rig,person,stance,shift,hit) {
  const {car,exit,pose:p,health}=person
  const {mesh,height,width}=rig
  const {fall,lift,tumble,impactYaw}=health
  const pos=mesh.position
  if(car) {
    const {seatX,seatY,seatZ}=car.spec
    const t=exit?.progress??0,leaving=smoothstep(t,.085,.925)
    const bank=(car.bank+(car.bodyRoll||0))*(1-leaving)
    const pitch=(car.pitch+(car.bodyPitch||0))*(1-leaving)
    // Auch im Sitz bleibt die Körpergrösse gleich. Grosse Lenker sitzen
    // tiefer im Polster und lehnen sich leicht nach vorne.
    const sink=Math.max(0,height-.96)*.66
    const wreck=car.rollover
    pos.set(seatX,seatY-sink,seatZ).applyEuler(rotation.set(wreck?car.pitch:pitch,car.yaw,wreck?car.bank:bank,'YXZ'))
    pos.x+=car.position.x+(wreck?.offsetX??0)
    pos.z+=car.position.z+(wreck?.offsetZ??0)
    pos.y+=car.contact
    let yaw=car.yaw+Math.PI
    if(exit) {
      const q=exit.point,s=Math.sin(car.yaw),c=Math.cos(car.yaw)
      yaw-=q.side*Math.PI/2*smoothstep(t,0,.63)
      // Erst seitlich durch die Öffnung, dann neben der Tür aufrichten.
      const back=((q.x-car.position.x)*s+(q.z-car.position.z)*c-seatZ)*(smoothstep(t,.42,.97)-leaving)
      pos.x=lerp(pos.x,q.x,leaving)+s*back
      pos.z=lerp(pos.z,q.z,leaving)+c*back
      pos.y=lerp(pos.y,worldY(q)+stance*height,smoothstep(t,wreck?.12:.407,.95))
    }
    mesh.rotation.set(-pitch,yaw,-bank)
    mesh.scale.set(width,height,1)
    return 1-leaving
  }
  let yaw=p.yaw
  if(hit) yaw=hit.yaw
  else if(impactYaw!=null) yaw+=angle(impactYaw-yaw)*fall
  const pitch=hit?.pitch??-Math.PI*.5*fall
  const y=stance*height*Math.cos(pitch)-rig.back*Math.sin(pitch)
  pos.set(p.x+Math.cos(yaw)*shift,worldY(p)+y+lift+(p.evadeLift??0),p.z-Math.sin(yaw)*shift)
  if(hit) {
    pos.x+=hit.dx
    pos.z+=hit.dz
  }
  mesh.rotation.set(pitch,yaw,tumble)
  mesh.scale.set(width,height,1)
  return 0
}

// Perrons und Stufen liefert der Kollisionskörper, während floorHeight
// die durchgehende Strasse darunter abtastet. Nur kleine Absätze ergänzen.
function stepOffset(p) {
  if(!p.y) return 0
  const step=p.y-floorHeight(p.x,p.z,p.y)
  return Math.abs(step)<.33?step:0
}

// Nur während einer Reaktion die tiefsten Kontaktpunkte nachführen.
// Die vom Kollisionssystem berechnete Flughöhe bleibt erhalten.
function supportBody(rig,p,lift,hit) {
  const {mesh,head,chest,limbs,back}=rig
  mesh.updateMatrixWorld(true)
  const base=worldY(p),step=stepOffset(p)
  let offset=hit?-Infinity:0
  function sample(part,x,y,z) {
    const q=target.set(x,y,z).applyMatrix4(part.matrixWorld)
    const height=terrain(q.x,q.z)+floorHeight(q.x,q.z,p.y)+step
    offset=Math.max(offset,clamp(height,base-.19,base+.19)+lift-q.y)
  }
  sample(head,0,.112,-.115)
  if(back>.14) sample(head,0,.029,-Math.min(.183,back))
  if(rig.style===1) sample(head,0,.204,-.206)
  sample(chest,0,.187,-back)
  if(hit) sample(mesh,0,0,-.1)
  for(const {side:s,foot,elbow,hand} of limbs) {
    sample(chest,s*.169,.323,-.089)
    sample(elbow,0,-.01,-.059)
    sample(hand,0,-.106,-.041)
    sample(foot,0,-.078,-.078)
    sample(foot,0,-.083,.179)
    sample(foot,s*.039,-.083,-.074)
    sample(foot,-s*.057,-.08,-.057)
    sample(foot,s*.057,-.08,-.057)
  }
  mesh.position.y+=offset+.002
}

// Die Sitzhöhe ist ein Weltmass. Erst im Gelenkraum die individuellen
// Proportionen herausrechnen, damit auch kleine Personen die Bank berühren.
function restPose(rig,p,pose) {
  const {mesh,height,width,chest,head,limbs}=rig
  const {blend,arm:arms,y,x}=pose
  mesh.position.lerp(target.set(p.x+Math.cos(p.yaw)*x,worldY(p)+y,p.z-Math.sin(p.yaw)*x),blend)
  chest.quaternion.slerp(turn.setFromEuler(rotation.set(pose.pitch,pose.twist,pose.roll,'YXZ')),blend)
  head.quaternion.slerp(turn.setFromEuler(rotation.set(pose.nod,pose.gaze,-pose.roll*.5,'YXZ')),blend)
  for(let i=0;i<2;i++) {
    const {side:s,arm,elbow,hand,thigh,calf,foot}=limbs[i]
    const leg=pose.legs[i],wrist=pose.arms[i]
    armBase.copy(thigh.quaternion)
    elbowBase.copy(calf.quaternion)
    handBase.copy(foot.quaternion)
    target.set((leg.x-x)/width,(leg.y-y)/height,leg.z)
    reach(thigh,calf,target,(.062+.23*leg.cross)*s,.42,1)
    turn.copy(thigh.quaternion).multiply(calf.quaternion).invert()
    foot.quaternion.setFromEuler(rotation.set(leg.pitch,leg.out,0,'YXZ')).premultiply(turn)
    thigh.quaternion.slerp(armBase,1-blend)
    calf.quaternion.slerp(elbowBase,1-blend)
    foot.quaternion.slerp(handBase,1-blend)

    armBase.copy(arm.quaternion)
    elbowBase.copy(elbow.quaternion)
    handBase.copy(hand.quaternion)
    inverse.copy(chest.quaternion).invert()
    target.set((wrist.x-x)/width,(wrist.y-y)/height,wrist.z).sub(chest.position).applyQuaternion(inverse)
    reach(arm,elbow,target,.49*s,-1,-.22)
    turn.copy(chest.quaternion).multiply(arm.quaternion).multiply(elbow.quaternion).invert()
    hand.quaternion.setFromEuler(rotation.set(-Math.PI*.5+wrist.pitch,-wrist.yaw,0,'YXZ')).premultiply(turn)
    arm.quaternion.slerp(armBase,1-arms)
    elbow.quaternion.slerp(elbowBase,1-arms)
    hand.quaternion.slerp(handBase,1-arms)
  }
}

// Erst die reguläre Haltung einschliesslich Tischkontakt aufbauen. Danach
// überschreibt die Beschäftigung nur den jeweils benötigten Arm.
function activity(rig,p) {
  const {mesh,height,width,chest,head,limbs}=rig
  const shift=(mesh.position.x-p.x)*Math.cos(p.yaw)-(mesh.position.z-p.z)*Math.sin(p.yaw)
  const action=activityPose(p,chest,head,worldY(p)-mesh.position.y,width,height,shift)
  if(!action.type) releaseProp(mesh)
  for(const {side:s,arm,elbow,hand} of limbs) {
    const goal=s>0?action.left:action.right
    if(!goal.weight) continue
    armBase.copy(arm.quaternion)
    elbowBase.copy(elbow.quaternion)
    handBase.copy(hand.quaternion)
    rotation.set(goal.angle,goal.yaw,0,'YXZ')
    palm.set(0,-.092,0).applyEuler(rotation)
    inverse.copy(chest.quaternion).invert()
    target.copy(goal.palm).sub(palm).sub(chest.position).applyQuaternion(inverse)
    reach(arm,elbow,target,s*.58,-1,-.22)
    turn.copy(chest.quaternion).multiply(arm.quaternion).multiply(elbow.quaternion).invert()
    hand.quaternion.setFromEuler(rotation).premultiply(turn)
    arm.quaternion.slerp(armBase,1-goal.weight)
    elbow.quaternion.slerp(elbowBase,1-goal.weight)
    hand.quaternion.slerp(handBase,1-goal.weight)
    if(s<0 && action.type) {
      palm.set(0,-.092,0).applyQuaternion(hand.quaternion).add(hand.position)
        .applyQuaternion(elbow.quaternion).add(elbow.position)
        .applyQuaternion(arm.quaternion).add(arm.position)
        .applyQuaternion(chest.quaternion).add(chest.position)
      palm.x+=action.offset/width
      palm.z+=action.insert
      holdProp(mesh,action.type,palm,action.tilt,width,height)
    }
  }
}

function upperPose(rig,person,busy) {
  const {mesh,chest,head,limbs,height}=rig
  const social=citizenGesture(person,mesh.position,mesh.rotation.y,.645*height)
  if(social && !social.quiet) {
    gestureTorso(social,chest.rotation,head.rotation)
    for(const {side,arm,elbow,hand} of limbs) {
      arm.position.y+=social.raise
      gestureJoint(social,side,arm,elbow,hand)
    }
  }
  // Der Griff am Einkauf oder an der Kasse hat das letzte Wort.
  if(busy) activity(rig,person.pose)
  if(social?.quiet) gestureTorso(social,chest.rotation,head.rotation)
}

function animate(rig,person,time,close,upper) {
  const {mesh,chest,head,limbs,width,height,style}=rig
  const {id,pose:p,car,exit,health}=person
  const {fall,flail,impulse,reaction}=health
  const hit=impactPose(health,rig.impact)
  const relaxed=!car && !exit && !fall && !hit && !upper.counter && !health.active && !person.evasion
  const busy=relaxed && (p.activity || p.prop)
  if(!busy) releaseProp(mesh)
  const rest=!car && !fall && !hit && !upper.counter && interactionPose(citizenRestRig,p.interaction,height)
  if(!close && !busy && rest && rest.blend===1 && rest.arm===1 && time<rig.next && rig.resting) return
  if(rig.resting && !rest) rig.next=0
  rig.resting=!!rest
  const recoil=hit?0:health.recoil
  const rising=impulse?.elapsed>1.1 && health.hp ? Math.sin(Math.PI*fall) : 0
  const reactionWeight=reaction?.weight??0
  const alarm=p.alarm??0,guard=Math.max(alarm*.7,reaction?.guard??0)
  const t=exit?.progress??0,duck=Math.sin(t*Math.PI)
  const gait=car?0:p.gait*(hit?.motion??1-fall),run=(p.running??0)*(hit?.motion??1),phase=p.phase
  const swing=gait*Math.cos(phase),roll=gait*Math.sin(phase)
  const breath=(1-fall)*Math.sin(id*7.2+time*(1.52+id%4*.19))
  const shift=.018*roll+.019*Math.sin(time*.93+id*5.79)*(1-gait)*(1-fall)
  const ready=fightingStance(upper.counter,gait)
  const stance=.941-.019*gait-.059*swing*swing-.019*run+.0018*breath*(1-gait)-.067*rising-.04*alarm-
    (hit?.sink??0)-ready*(.027+.005*breath)
  const seated=place(rig,person,stance,shift,hit)
  if(!close && time<rig.next && !exit && !health.active && !upper.counter && !rest && !busy) return
  rig.next=time+1/PEOPLE_DETAIL.mediumHz
  for(const limb of limbs) limb.arm.position.y=limb.shoulder
  if(rest?.blend===1 && rest.arm===1) {
    restPose(rig,p,rest)
    upperPose(rig,person,busy)
    return
  }
  const a=upper.counter
  const kicking=a && counterLeg(legGoal,a,a.side,.067,.161,height)
  let advance=0
  if(kicking) {
    legGoal.set((legGoal.x-shift)/width,legGoal.y/height-stance,legGoal.z)
    if(a.id===6) {
      // Das Knie kann nur auf dem Bogen des eigenen Oberschenkels
      // liegen. Die fehlenden Zentimeter aus der Hüfte holen und
      // Standfuss sowie Deckung an ihren bisherigen Zielen lassen.
      const {thigh,calf}=limbs[a.side>0?1:0]
      const dx=legGoal.x-thigh.position.x,dy=legGoal.y-thigh.position.y
      const forward=Math.sqrt(Math.max(0,calf.position.y**2-dx*dx-dy*dy))
      advance=clamp(legGoal.z-thigh.position.z-forward,-.05,.05)*smoothstep(upper.extension,.32,.91)
      mesh.position.x+=Math.sin(p.yaw)*advance
      mesh.position.z+=Math.cos(p.yaw)*advance
      legGoal.z-=advance
    }
  }
  const motion=car?occupantMotion(rig.motion,car,time+id):null
  const glance=(person.notice??0)*(1-smoothstep(t,.1,.59))
  const styleWalk=relaxed?npcGait(p):null
  const lean=(.073+(styleWalk?.lean??0))*gait+.145*run+.009*breath-.16*recoil+.523*duck+.94*rising+upper.lean+
    (car?(-.068-motion.pitchBody+.03*motion.brace-.048*glance)*seated:0)
  const guardTurn=car ? (exit?.point.side??0)*duck*.28+.17*glance+.16*motion.look*seated : 0
  const upperTurn=.112*swing+guardTurn+(reaction?.twist??0)*reactionWeight+upper.turn
  const bank=.064*recoil+.037*roll+.15*rising+(p.turn??0)*.09+(car?-motion.rollBody*seated:0)
  chest.rotation.set(clamp(lean+(hit?.lean??(reaction?.lean??0)*reactionWeight),-.48,1),
    clamp(upperTurn,-.63,.63),clamp(bank+(reaction?.tilt??0)*reactionWeight,-.48,.48),'YXZ')
  const look=car?(motion.look-.13*motion.pitchBody)*seated+.94*glance:upper.look
  head.rotation.set(-lean*.62+(styleWalk?.head??0)*gait+.06*recoil+(hit?.nod??.06*fall)+upper.pitch,clamp(look+.045*breath-(hit?.12:.5)*upperTurn+
    (reaction?.head??0)*reactionWeight,-1.15,1.15),.025*breath-bank*.48,'YXZ')
  for(const {side:s,suffix,arm,elbow,hand,thigh,calf,foot} of limbs) {
    // In der Stützphase läuft der Fuss genau gleich weit zurück wie das
    // Becken vorwärts. Der Hermite-Bogen schliesst ohne Temposprung an.
    const cycle=(phase/tau+(s<0?.5:0))%1
    const plant=.532-.166*run
    const stride=p.stride??1.345
    const moving=cycle>plant?(cycle-plant)/(1-plant):0
    const lift=Math.sin(moving*Math.PI)
    const travel=stride*(plant*.5-cycle+moving*moving*(3-2*moving))*gait
    const z=travel*(a?.forward??1)-s*.127*ready
    const toe=.34*lift*Math.cos(moving*Math.PI)*gait
    const first=exit && s===-exit.point.side
    const leg=car ? 1-(first?smoothstep(t,.05,.54):smoothstep(t,.43,.95)) : 0
    const step=Math.sin(Math.PI*leg)
    const x=s*(.098+.096*fall+.16*step)+(sideStep(a,s,travel)-shift)/width
    let floor=.084-stance
    if(exit) floor=.084+(worldY(exit.point)-mesh.position.y)/mesh.scale.y
    else if(close && !car && !fall) {
      const u=x*width+shift,sn=Math.sin(p.yaw),cs=Math.cos(p.yaw)
      const px=p.x+u*cs+z*sn,pz=p.z-u*sn+z*cs
      const support=terrain(px,pz)+floorHeight(px,pz,p.y)+stepOffset(p)
      floor+=clamp((support-worldY(p))/height,-.05,.13)
    }
    const sole=floor+(.128+.135*run)*lift*gait
    const footY=car?((car.spec.seatY>.63?.383:.298)-car.spec.seatY+
      Math.max(0,height-.96)*.66)/height:0
    target.set(x,lerp(sole+.129*flail,footY,leg)+.185*step,lerp(z,.647,leg)+.049*step)
    if(hit) {
      // Ausgleichsschritt vor der Bein-IK, sonst verdreht die nachträgliche
      // Beugung das bereits auf den Boden ausgerichtete Sprunggelenk.
      const support=reaction?.['step'+suffix]??0
      target.x+=support*(reaction?.side??0)/width
      target.z+=support*(reaction?.forward??0)+.27*reactionWeight*(reaction?.['hip'+suffix]??0)
      target.y+=(reaction?.['lift'+suffix]??0)+.115*reactionWeight*(reaction?.['knee'+suffix]??0)
    }
    if(exit) {
      // Der erste Fuss stützt am Schweller. Beim Fahrerwechsel folgt
      // ein eigener Schritt nach aussen, damit der Sitzweg frei wird.
      const q=exit.point
      const advance=exit.takeover && first?smoothstep(t,.606,.904):1
      const dx=q.x-mesh.position.x-q.side*(1-advance)*.774*Math.cos(car.yaw)
      const dz=q.z-mesh.position.z+q.side*(1-advance)*.774*Math.sin(car.yaw)
      const c=Math.cos(mesh.rotation.y),sn=Math.sin(mesh.rotation.y)
      target.x+=(1-leg)*(dx*c-dz*sn)/width
      target.z+=(1-leg)*(dx*sn+dz*c)
      target.y+=.11*Math.sin(Math.PI*advance)
    }
    if(fall) {
      // Beim Aufrichten zuerst die Fersen anziehen. Die Gegenbewegung
      // entlang der Körperachse hält die hintere Sohlenkante am Boden.
      const a=Math.PI*.5*fall
      const bend=(.077+.038*s)*fall+.34*rising
      const contact=smoothstep(fall,0,.15)
      target.y+=bend*Math.sin(a)
      target.z=lerp(target.z,.077-rig.back-bend*height*Math.cos(a),contact)
      if(hit?.tuck) {
        target.y=lerp(target.y,-.43,hit.tuck)
        target.z=lerp(target.z,.08,hit.tuck)
      }
    }
    if(exit) target.y=Math.max(target.y,floor)
    const load=kicking && s===a.side?kicking:0
    target.z-=advance
    if(load && a.id===7) target.lerp(legGoal,load)
    reach(thigh,calf,target,s*(.03+.45*leg+.31*fall),leg+load,1)
    if(load && a.id===6) {
      // Den festen Oberschenkel auf das Knie ausrichten, den Unterschenkel
      // darunter einfalten. Der zweite Fuss bleibt auf seiner Stützfläche.
      turn.setFromUnitVectors(down,legGoal.sub(thigh.position).normalize())
      thigh.quaternion.slerp(turn,load)
      turn.invert()
      inverse.setFromUnitVectors(down,axis.set(0,-1,-.62).normalize()).premultiply(turn)
      calf.quaternion.slerp(inverse,load)
    }
    turn.copy(thigh.quaternion).multiply(calf.quaternion).invert()
    foot.quaternion.setFromEuler(rotation.set(load?lerp(toe,a.pitch,load):toe+.26*leg,
      s*(.078+.35*fall)*(1-load),0,'YXZ')).premultiply(turn)
    if(reactionWeight && !hit) {
      thigh.rotation.x-=clamp((reaction['hip'+suffix]??0)*reactionWeight,-.52,.61)
      calf.rotation.x+=clamp((reaction['knee'+suffix]??0)*reactionWeight,0,.83)
    }
    const gesture=s>0?(health.notice?.wave??0):0
    const armSwing=s*swing*(.38+.032*(style%4)+.24*run)*(styleWalk?.swing??1)-gesture*1.01
    const elbowBend=.25+1.03*run+.099*Math.max(0,-armSwing)+.08*gait
    arm.rotation.set(.113+armSwing+.21*run-.41*guard-(.69+.47*s)*rising-.15*fall-
      (reaction?.['shoulder'+suffix]??0)*reactionWeight,0,s*(.113+.034*roll+.59*(hit?.spread??fall)+.41*flail+.15*recoil))
    elbow.rotation.set(-clamp(elbowBend+1.47*guard+.39*flail+
      (reaction?.['elbow'+suffix]??0)*reactionWeight,.12,2.24),-s*.22*guard,0)
    if(upper.brace) {
      arm.rotation.z+=s*.055*upper.brace
      elbow.rotation.x-=.27*upper.brace
    }
    hand.rotation.set(-.07,.13*s,0)
    if(car) {
      const grip=1-smoothstep(t,first?.015:.125,first?.34:.52)
      wheelPoint(target,car,-s)
      target.set(lerp(s*.255,-target.x/width,grip)+s*.082*duck,
        lerp(-.112,(target.y+Math.max(0,height-.96)*.66)/height+.004,grip),
        lerp(.02,-target.z-.06,grip)+.095*duck)
      inverse.copy(chest.quaternion).invert()
      target.sub(chest.position).applyQuaternion(inverse)
      reach(arm,elbow,target,s*(.5+.34*motion.brace),-1,-.23)
      turn.copy(chest.quaternion).multiply(arm.quaternion).multiply(elbow.quaternion).invert()
      hand.quaternion.setFromEuler(rotation.set(-1.5*grip,s*.11,0)).premultiply(turn)
    } else {
      const blend=handPose(target,upper,s,width,height,stance,shift)
      if(!blend) continue
      target.z-=advance
      armBase.copy(arm.quaternion)
      elbowBase.copy(elbow.quaternion)
      handBase.copy(hand.quaternion)
      // Vom Handziel zum Handgelenk zurück. Die Uhr liegt am linken
      // Unterarm, dafür zeigt die Hand zur Körpermitte statt nach vorn.
      const counter=upper.counter
      const extension=counter?.id<6 && counter.id%2===(s>0?1:0)?upper.extension:0
      if(upper.watch) rotation.set(0,0,-Math.PI*.5)
      else rotation.set(-Math.PI*.5-(counter?1.03*(1-extension):.45),0,0)
      target.sub(palm.set(0,-.104,0).applyEuler(rotation))
      inverse.copy(chest.quaternion).invert()
      target.sub(chest.position).applyQuaternion(inverse)
      reach(arm,elbow,target,s*(upper.watch?.88:.38),-1,-.24)
      turn.copy(chest.quaternion).multiply(arm.quaternion).multiply(elbow.quaternion).invert()
      hand.quaternion.setFromEuler(rotation).premultiply(turn)
      arm.quaternion.slerp(armBase,1-blend)
      elbow.quaternion.slerp(elbowBase,1-blend)
      hand.quaternion.slerp(handBase,1-blend)
    }
  }
  if(rest) restPose(rig,p,rest)
  upperPose(rig,person,busy)
  if(close && !car && (fall || reactionWeight)) {
    if(!health.hp && fall===1 && !reaction && !impulse) {
      // Nach dem Ausrollen die Bodenprüfung erst wiederholen, wenn
      // ein Fahrzeug die liegende Person weitergeschoben hat.
      if(rig.restX===p.x && rig.restZ===p.z && rig.restYaw===mesh.rotation.y)
        mesh.position.y=rig.restY
      else {
        supportBody(rig,p,0,hit)
        rig.restX=p.x
        rig.restZ=p.z
        rig.restYaw=mesh.rotation.y
        rig.restY=mesh.position.y
      }
    } else supportBody(rig,p,health.lift,hit)
  }
}

export function citizenRigs(actors,{scene},count) {
  const styles=Array.from({length:12},(_,i)=>['nah','mittel'].map(level=>{
    const mesh=scene.getObjectByName('Person'+String(i).padStart(2,'0')+'_'+level)
    if(!mesh?.isSkinnedMesh || !mesh.geometry.attributes._kleidung) throw Error('Passantenmodell fehlt')
    return mesh
  }))
  const material=new MeshLambertMaterial({vertexColors:true})
  const rigs=Array.from({length:count},(_,id)=>createRig(id,styles,material))
  const detail=PEOPLE_DETAIL
  return {
    profile(id) {return rigs[id]},
    draw(person,distance,time,upper) {
      const rig=rigs[person.id],{mesh,near,middle}=rig
      if(distance>detail.medium+(mesh.parent?detail.margin:0)) {
        if(mesh.parent) {
          releaseProp(mesh)
          mesh.removeFromParent()
        }
        return false
      }
      const close=distance<=detail.near+(mesh.parent&&mesh.geometry===near?detail.margin:0)
      if(!mesh.parent) {
        actors.add(mesh)
        rig.next=0
      }
      mesh.geometry=close?near:middle
      const source=beforeImpact(mesh,person.health)
      animate(rig,person,time,close,upper)
      blendImpact(source,person.health)
      return true
    },
    dispose() {
      for(const {mesh,near,middle} of rigs) {
        releaseProp(mesh)
        mesh.removeFromParent()
        mesh.skeleton.dispose()
        near.dispose()
        middle.dispose()
      }
      material.dispose()
      styles[0][0].material.dispose()
    }
  }
}
