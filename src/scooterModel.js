import { terrain } from './terrain.js'
import * as T from 'three'
import { beforeImpact, blendImpact } from './interactionRecovery.js'
import { Batch } from './geometry.js'
import { SCOOTER } from './config.js'
import { motorcycle } from './motorcycle.js'
import { impactPose, supportImpact } from './impactPose.js'
import { counterLeg, counterSleeve, counterTorso, fightingStance, sideStep } from './counterPose.js'
import { interactionJoint, interactionPose, riderRestRig } from './interactionPose.js'
import { activityPose } from './npcActivityPose.js'
import { memoryGaze,memoryPose } from './npcMemoryReaction.js'
import { gestureSegment,gestureTorso,npcGesture } from './npcGesturePose.js'
import { holdProp, releaseProp } from './npcProps.js'
import { column, helmetShell, seatY, riderSeatZ, footPoint, gripPoint } from './motorcyclePose.js'
export { riderSeatZ, scooterGrip } from './motorcyclePose.js'

const skin=0x754630, skinLight=0x8a563c, denim=0x345779, shirt=0xf3f1e9
const dark=0x201c1c

function smoothShape(geometry) {
  const shape=geometry.toNonIndexed()
  geometry.dispose()
  return shape
}

function man(root,b,oval,cylinder) {
  const torso=new T.Group(), head=new T.Group()
  root.add(torso)
  torso.add(head)
  const helmet=helmetShell(head)
  const ellipsoid=(...args)=>b.shape(oval,...args)
  ellipsoid(0,.013,0,.176,.123,.124,denim)
  ellipsoid(0,.265,.003,.202,.277,.122,shirt)
  ellipsoid(0,.386,.008,.225,.155,.133,shirt)
  b.shape(cylinder,0,.512,.016,.126,.136,.122,skinLight)
  b.flush(torso,false)
  head.position.set(0,.631,.023)
  ellipsoid(0,0,0,.086,.119,.091,skinLight)
  ellipsoid(0,-.059,.015,.074,.065,.079,skin)
  ellipsoid(0,.061,-.011,.091,.074,.088,dark)
  ellipsoid(0,.084,.006,.085,.056,.083,dark)
  ellipsoid(0,-.012,.087,.02,.033,.027,skinLight)
  ellipsoid(0,-.062,.088,.031,.006,.01,0x4e2b26)
  for(const side of [-1,1]) {
    ellipsoid(side*.087,-.01,0,.018,.028,.021,skin)
    ellipsoid(side*.035,.013,.086,.017,.008,.009,0xbaa299)
    ellipsoid(side*.035,.013,.093,.007,.007,.004,dark)
    b.box(side*.035,.031,.085,.03,.008,.009,dark)
  }
  b.flush(head,false)

  const up=new T.Vector3(0,1,0),delta=new T.Vector3()
  // Die abgerundeten Glieder spannen jeweils zwischen zwei Gelenken.
  function segment(radius,colour,sleeve=false,name='') {
    b.shape(oval,0,0,0,radius,.54,radius,colour)
    if(sleeve) b.shape(oval,0,.24,0,radius*1.24,.32,radius*1.24,shirt)
    const mesh=b.flush(root,false)
    mesh.name=name
    return (a,c)=>{
      delta.subVectors(a,c)
      mesh.position.lerpVectors(a,c,.5)
      mesh.scale.y=delta.length()+.055
      mesh.quaternion.setFromUnitVectors(up,delta.normalize())
    }
  }
  const joint=()=>new T.Vector3()
  const hip=joint(), shoulder=joint(), knee=joint(), ankle=joint(), elbow=joint(), hand=joint()
  const local=new T.Vector3(), axis=new T.Vector3()
  const limbs=[-1,1].map(side=>{
    const thigh=segment(.091,denim), shin=segment(.065,denim,false,'Unterschenkel '+side)
    const upperArm=segment(.051,skin,true), forearm=segment(.04,skinLight)
    ellipsoid(0,0,.032,.058,.048,.124,0x23262b)
    ellipsoid(0,-.038,.038,.056,.021,.119,0x17191b)
    const shoe=b.flush(root,false)
    shoe.name='Schuh '+side
    ellipsoid(0,0,0,.043,.047,.043,skinLight)
    const palm=b.flush(root,false)
    palm.name='Hand '+side
    return {side,thigh,shin,upperArm,forearm,shoe,palm}
  })
  const mix=T.MathUtils.lerp
  const impact={}
  const contacts=[[torso,0,0,0,.125],[torso,0,.38,0,.13],[head,0,.04,0,.098]]
  for(const {shoe,palm} of limbs) {
    contacts.push([shoe,0,-.037,-.056,.024],[shoe,0,-.037,.136,.024],[palm,0,0,0,.044])
  }

  return ({phase,gait,blend,swing,steer=0,idle,side:mountSide=-1,surprised=0},speed,health,lean=0)=>{
    const {flail=0,reaction:r,notice:n}=health??{}
    const hit=!blend && impactPose(health,impact)
    if(hit) gait*=hit.motion
    const w=(r?.weight??0)*(1-blend)
    surprised=Math.max(surprised,(1-blend)*Math.max(r?.guard??0,n?.alarm??0))
    const curve=lean*blend
    torso.position.set(-curve*.085,mix(.95+.026*gait*Math.cos(phase*2),seatY+.101,blend),0)
    torso.rotation.set(mix(.02*gait,.622+.1*Math.abs(steer)+.12*Math.abs(curve),blend),
      .17*steer*blend-.22*curve,.14*curve,'YXZ')
    torso.rotation.x+=hit?.lean??w*(r?.lean??0)
    torso.rotation.y+=w*(r?.twist??0)
    torso.rotation.z+=w*(r?.tilt??0)
    if(hit) torso.position.y-=hit.sink
    head.rotation.x=hit?hit.nod:-torso.rotation.x*.81
    head.rotation.y=idle*.21*(1-blend)+steer*.65*blend-.53*curve
    head.rotation.y+=w*(r?.head??0)+(1-blend)*(n?.look??0)
    head.rotation.z=-.52*curve
    helmet.visible=blend>.82
    const counter=!blend && health?.counter
    const ready=fightingStance(counter,gait)
    torso.position.y-=.028*ready
    if(counter?.guard) counterTorso(torso,head,counter)
    const rest=!blend && !hit && !counter && !health?.fall &&
      interactionPose(riderRestRig,health?.pose?.interaction)
    if(rest) {
      torso.position.lerp(local.set(rest.x,rest.y,0),rest.blend)
      torso.rotation.set(rest.pitch,rest.twist,rest.roll,'YXZ')
      head.rotation.set(rest.nod,rest.gaze,-rest.roll*.5,'YXZ')
    }
    const social=!blend && npcGesture(health,root.position,root.rotation.y,torso.position.y+.644)
    const gaze=!social && !blend && !rest && memoryGaze(health)
    memoryPose(gaze,torso,head)
    if(!social?.quiet) gestureTorso(social,torso.rotation,head.rotation)
    const action=health?.pose && !blend && !hit && !counter && !health.active && !health.fall &&
      activityPose(health.pose,torso,head,0,1,1,0,true)
    if(social?.quiet) gestureTorso(social,torso.rotation,head.rotation)
    if(!action?.type) releaseProp(root)
    for(const {side,thigh,shin,upperArm,forearm,shoe,palm} of limbs) {
      const stride=Math.sin(phase)*side*gait
      const lift=Math.max(0,Math.cos(phase)*side)*gait
      hip.set(side*.106+torso.position.x,torso.position.y-.029,0)
      const step=side===mountSide?0:swing
      footPoint(local,side,speed,step)
      const reach=Math.max(blend,step)
      ankle.set(mix(side*.113+sideStep(counter,side,stride*.295),local.x,reach),
        mix(.069+.105*lift,local.y,reach),mix(stride*.295*(counter?.forward??1)-side*.12*ready,local.z,reach))
      ankle.x+=side*.15*flail
      ankle.y+=.23*flail
      const suffix=side>0?'L':'R'
      if(hit) {
        const support=r?.['step'+suffix]??0
        ankle.x+=side*.065*health.fall+support*(r?.side??0)
        ankle.y+=.105*w*(r?.['knee'+suffix]??0)+.29*hit.tuck+(r?.['lift'+suffix]??0)
        ankle.z+=.21*w*(r?.['hip'+suffix]??0)-.043*health.fall+support*(r?.forward??0)
      }
      const load=counterLeg(local,counter,side,.045,.141)
      if(load && counter.id===7) ankle.lerp(local,load)
      if(rest) {
        const leg=rest.legs[side>0?1:0]
        ankle.lerp(local.set(leg.x,leg.y,leg.z),rest.blend)
      }
      knee.lerpVectors(hip,ankle,.5)
      // Das Knie zeigt seitlich am Tank vorbei. Beim Aufsteigen öffnet es
      // sich nach aussen, während der gegenüberliegende Fuss den Boden hält.
      const bend=Math.sqrt(Math.max(0,.418**2-hip.distanceToSquared(ankle)/4))
      local.set(side*(.47*blend+3*step),load,1-step)
      axis.subVectors(hip,ankle).normalize()
      local.addScaledVector(axis,-local.dot(axis)).normalize()
      knee.addScaledVector(local,bend)
      if(load && counter.id===6) {
        counterLeg(local,counter,side,.045,.141)
        knee.lerp(local,load)
        ankle.lerp(local.add(axis.set(0,-.356,-.219)),load)
      }
      local.set(side*.211,.389+(social?.raise??0),0).applyEuler(torso.rotation)
      shoulder.copy(local).add(torso.position)
      gripPoint(local,side,steer)
      hand.set(mix(side*.247,local.x,blend),mix(.818+.05*Math.abs(stride),local.y,blend),
        mix(-stride*.24,local.z,blend))
      if(gaze) {
        hand.y+=.06*gaze.brace
        hand.z+=.103*gaze.brace
      }
      if(hit) {
        const raise=w*(r?.['shoulder'+suffix]??0),flex=w*(r?.['elbow'+suffix]??0)
        hand.y+=.14*raise+.16*flex-hit.sink
        hand.z+=.24*raise+.08*flex+.3*hit.lean
        hand.x+=side*.13*hit.spread
      }
      elbow.lerpVectors(shoulder,hand,.51)
      const flex=Math.sqrt(Math.max(.002,.26**2-shoulder.distanceToSquared(hand)/4))
      local.set(side*.59,-blend,-.6)
      axis.subVectors(shoulder,hand).normalize()
      local.addScaledVector(axis,-local.dot(axis)).normalize()
      elbow.addScaledVector(local,flex)
      elbow.x+=side*.13*surprised
      hand.x+=side*(.18*surprised+.33*flail)
      hand.y+=.37*surprised+.42*flail
      hand.z+=.16*surprised
      if(counter?.guard) counterSleeve(counter,side,shoulder,elbow,hand)
      if(rest) {
        const wrist=rest.arms[side>0?1:0]
        hand.lerp(local.set(wrist.x-.08*Math.sin(wrist.yaw),wrist.y-.08*Math.sin(wrist.pitch),
          wrist.z+.08*Math.cos(wrist.yaw)),rest.arm)
        interactionJoint(elbow,shoulder,hand,.26,.26,.5*side,-1,-.23)
      }
      if(action) {
        const goal=side<0?action.right:action.left
        if(goal.weight) {
          hand.lerp(goal.palm,goal.weight)
          hand.sub(shoulder).clampLength(.12,.575).add(shoulder)
          interactionJoint(elbow,shoulder,hand,.285,.291,.56*side,-1,-.22)
          if(side<0 && action.type) {
            local.copy(hand)
            local.x+=action.offset
            local.z+=action.insert
            holdProp(root,action.type,local,action.tilt)
          }
        }
      }
      if(social) gestureSegment(social,side,shoulder,elbow,hand,palm)
      else palm.quaternion.identity()
      thigh(hip,knee)
      shin(knee,ankle)
      shoe.position.copy(ankle)
      shoe.rotation.x=rest?rest.legs[side>0?1:0].pitch:load?load*counter.pitch:.12*blend+.63*step
      upperArm(shoulder,elbow)
      forearm(elbow,hand)
      palm.position.copy(hand)
    }
    if(hit) supportImpact(root,health,hit,torso.position.y,contacts)
  }
}

export function contactShadow(root,width,length,tyres=false,spec=SCOOTER) {
  const steps=16, vertices=[], colors=[]
  const axle=spec.wheelbase/2
  const pivot=spec.rider?.column??column
  function spot(z,w,d,opacity) {
    for(let i=0;i<steps;i++) {
      vertices.push(0,0,z)
      colors.push(1,1,1,opacity)
      for(const j of [i+1,i]) {
        const a=j*2*Math.PI/steps
        vertices.push(w*Math.cos(a),0,z+d*Math.sin(a))
        colors.push(1,1,1,0)
      }
    }
  }
  spot(0,width,length,tyres?.26:.19)
  if(tyres) {
    spot(-axle,.208,.31,.5)
    spot(axle,.165,.26,.46)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,4))
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({
    color:0x16191d,vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1
  }))
  mesh.position.y=.018
  root.add(mesh)
  if(!tyres) return mesh

  // Der vordere Kontaktpunkt schwenkt mit der Gabel. Nur bei
  // Lenkwinkeländerungen den letzten Teil des Puffers versetzen.
  const points=geo.attributes.position.setUsage(T.DynamicDrawUsage)
  let last=0,previousFall=0
  return (steer,fall=0)=>{
    if(last===steer && previousFall===fall) return
    mesh.scale.x=1+.49*fall
    mesh.material.opacity=1-.23*fall
    previousFall=fall
    const dx=(axle-pivot)*(Math.sin(steer)-Math.sin(last))
    const dz=(axle-pivot)*(Math.cos(steer)-Math.cos(last))
    for(let i=2*steps*3;i<points.count;i++)
      points.setXYZ(i,points.getX(i)+dx,0,points.getZ(i)+dz)
    points.needsUpdate=true
    last=steer
  }
}

export function createScooterModels(scene) {
  const scooter=new T.Group(), bike=new T.Group(), rider=new T.Group()
  scooter.name='Thai Express · Sportmotorrad'
  rider.name='Thai Express · Fahrer'
  scene.add(scooter,rider)
  scooter.add(bike)
  const shadow=contactShadow(scooter,.55,1.22,true)
  const feetShadow=contactShadow(rider,.34,.31)
  const batch=new Batch()
  const oval=smoothShape(new T.SphereGeometry(1,12,9))
  const cylinder=smoothShape(new T.CylinderGeometry(.5,.5,1,10))
  const drawBike=motorcycle(bike)
  const drawMan=man(rider,batch,oval,cylinder)
  oval.dispose()
  cylinder.dispose()
  return {
    scooter, rider,
    draw(bikePose,riderPose,health) {
      scooter.position.copy(bikePose.position)
      scooter.position.y=bikePose.contact
      scooter.rotation.set(bikePose.pitch,bikePose.yaw,bikePose.bank,'YXZ')
      if(scooter.visible) {
        drawBike(bikePose)
        shadow(bikePose.steer,bikePose.fall)
      }
      if(!rider.visible) return
      const source=beforeImpact(rider,health)
      const fall=health?.fall ?? 0,recoil=health?.recoil ?? 0
      rider.position.set(riderPose.x,riderPose.y+.35*fall+(health?.lift??0)+T.MathUtils.lerp(terrain(riderPose.x,riderPose.z),
        bikePose.contact-riderSeatZ*Math.sin(bikePose.pitch),riderPose.blend),riderPose.z)
      const yaw=health?.impactYaw!=null?health.impactYaw+Math.PI/2:riderPose.yaw
      rider.rotation.set(bikePose.pitch*riderPose.blend-.18*recoil,yaw,
        (bikePose.lean+bikePose.bank)*riderPose.blend+1.55*fall+.16*recoil+(health?.tumble??0),'YXZ')
      feetShadow.visible=riderPose.blend<.2 && !fall
      drawMan(riderPose,bikePose.speed,health,bikePose.lean)
      blendImpact(source,health)
    }
  }
}
