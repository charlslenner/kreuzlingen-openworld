import { CylinderGeometry, Group, MathUtils, Quaternion, Sphere, SphereGeometry, Vector3 } from 'three'
import { terrain } from './terrain.js'
import { beforeImpact, blendImpact } from './interactionRecovery.js'
import { Batch } from './geometry.js'
import { impactPose, supportImpact } from './impactPose.js'
import { counterJoints, counterTorso, fightingStance, sideStep } from './counterPose.js'
import { employeeRestRig, interactionPose, jointRestPose } from './interactionPose.js'
import { activityPose, employeeGesture } from './npcActivityPose.js'
import { memoryGaze,memoryPose } from './npcMemoryReaction.js'
import { gestureJoint,gestureTorso,npcGesture } from './npcGesturePose.js'

const jacket=0x20354d, seams=0x192a3d, denim=0x365476, shoes=0x222427
const skin=0xc38f73, beard=0x766056

export function createEmployeeModel(root) {
  const rounded=new SphereGeometry(1,12,8).toNonIndexed()
  const scalp=new SphereGeometry(1,12,6,0,2*Math.PI,0,1.13).toNonIndexed()
  const b=new Batch()
  const oval=(...args)=>b.shape(rounded,...args)
  function taper(x,y,z,top,bottom,length,depth,color) {
    const geometry=new CylinderGeometry(top,bottom,length,10).toNonIndexed()
    b.shape(geometry,x,y,z,1,1,depth,color)
    geometry.dispose()
  }
  function joint(parent,x,y,z) {
    const group=new Group()
    group.position.set(x,y,z)
    parent.add(group)
    return group
  }
  let body=joint(root,0,.92,0)
  oval(0,-.019,0,.174,.106,.111,denim)
  taper(0,.23,0,.205,.166,.416,.65,jacket)
  taper(0,.468,0,.104,.205,.061,.65,jacket)
  taper(0,.03,0,.172,.167,.052,.66,seams)
  taper(0,.505,0,.08,.091,.067,.91,seams)
  taper(0,.558,.008,.06,.065,.105,.87,skin)
  b.box(0,.245,.127,.011,.388,.009,seams)
  b.box(0,.419,.135,.015,.027,.008,0x778392)
  for(const side of [-1,1]) b.box(side*.105,.165,.113,.075,.011,.009,seams,side*.22,side*.34)
  b.flush(body,false)

  let head=joint(body,0,.616,.013)
  oval(0,.085,-.012,.098,.151,.105,skin)
  b.shape(scalp,0,.085,-.013,.099,.152,.107,0xa37e69)
  oval(0,.032,.032,.084,.078,.082,skin)
  oval(0,-.013,.055,.07,.036,.064,beard)
  oval(0,.023,.108,.038,.008,.011,beard)
  oval(0,.013,.117,.027,.006,.005,0x9f675a)
  oval(0,.061,.112,.018,.03,.024,0xbd846b)
  for(const side of [-1,1]) {
    oval(side*.092,.048,-.008,.015,.031,.023,skin)
    oval(side*.038,.08,.084,.019,.01,.013,0xb88369)
    oval(side*.038,.081,.094,.013,.005,.005,0x5d453a)
    oval(side*.037,.084,.098,.005,.005,.003,0x332d29)
    b.box(side*.039,.103,.087,.031,.006,.01,beard,side*.2,side*.1)
  }
  b.flush(head,false)

  let limbs=[-1,1].map(side=>{
    const thigh=joint(body,side*.092,-.012,0), shin=joint(thigh,0,-.425,0)
    const arm=joint(body,side*.198,.407,0), forearm=joint(arm,0,-.283,0)
    forearm.name='Unterarm '+side
    taper(0,-.205,0,.091,.069,.435,1.14,denim)
    b.flush(thigh,false)
    oval(0,0,0,.069,.07,.078,denim)
    taper(0,-.182,0,.07,.052,.378,1.11,denim)
    oval(0,-.416,.05,.065,.055,.135,shoes)
    oval(0,-.459,.051,.065,.018,.134,0x1a1d20)
    b.flush(shin,false)
    oval(0,-.035,0,.073,.082,.079,jacket)
    taper(0,-.149,0,.07,.051,.286,1.03,jacket)
    b.flush(arm,false)
    taper(0,-.117,0,.052,.044,.252,1.06,jacket)
    taper(0,-.239,0,.044,.041,.038,1,seams)
    oval(0,-.291,.006,.038,.059,.033,skin)
    b.flush(forearm,false)
    arm.rotation.z=side*.1
    return {side,thigh,shin,arm,forearm,shoulder:arm.position.y}
  })
  rounded.dispose()
  scalp.dispose()

  const impact={}
  const hips=new Quaternion(),palm=new Vector3(0,-.291,.006)
  const contacts=[[body,0,0,0,.113],[body,0,.37,0,.134],[head,0,.095,-.01,.106]]
  for(const {shin,forearm} of limbs) {
    contacts.push([shin,0,-.457,-.056,.021],[shin,0,-.457,.15,.021],
      [forearm,0,0,0,.053],[forearm,0,-.29,0,.047])
  }
  let studio
  // Das Blender-Skelett übernimmt den laufenden Schritt, die Blickrichtung
  // und eine allfällige Abwehrbewegung derselben Person.
  function install(asset) {
    if(studio) return
    const mesh=asset.scene.getObjectByName('Studiocharakter')
    const bone=name=>mesh.skeleton.getBoneByName(name)
    body.removeFromParent()
    body.traverse(part=>part.geometry?.dispose())
    studio=mesh
    body=bone('Body')
    head=bone('Head')
    limbs=[-1,1].map(side=>{
      const suffix=side>0?'L':'R'
      const arm=bone('Arm'+suffix)
      return {side,thigh:bone('Thigh'+suffix),shin:bone('Shin'+suffix),
        arm,shoulder:arm.position.y,forearm:bone('Elbow'+suffix)}
    })
    mesh.boundingSphere=new Sphere(new Vector3(0,.92,0),1.24)
    mesh.receiveShadow=true
    root.add(body,mesh)
    impact.restYaw=null
    contacts.length=0
    contacts.push([body,0,.04,0,.15],[body,0,.36,0,.14],[head,0,.109,0,.102])
    for(const {side,shin,forearm} of limbs) {
      contacts.push([shin,side*.04,-.462,-.059,.021],[shin,side*.055,-.462,.168,.021],
        [forearm,0,0,0,.052],[forearm,0,-.29,0,.047])
    }
  }

  function animate(health,time) {
    const source=beforeImpact(root,health)
    const {pose,fall,impactYaw,lift:rise,tumble,flail,reaction:r,notice:n,balance=0}=health
    const hit=impactPose(health,impact)
    const {x,z,yaw,phase}=pose
    const gait=pose.gait*(hit?.motion??1),recoil=hit?0:health.recoil
    const w=r?.weight??0
    let guard=Math.max(r?.guard??0,n?.alarm??0,hit?0:balance)
    const brace=Math.sin(fall*Math.PI)
    const ground=terrain(x,z)
    root.position.set(x,ground+.17*fall+rise,z)
    root.rotation.set(-1.56*fall,impactYaw??yaw,tumble,'YXZ')
    body.position.x=0
    head.rotation.z=0
    body.position.y=.92-.019*gait+.027*gait*Math.abs(Math.sin(phase))
    body.rotation.set(.07*gait-.22*recoil+(hit?.lean??(.12*fall+w*(r?.lean??0)+.32*brace)),
      .055*gait*Math.sin(phase)+w*(r?.twist??0),.17*recoil+(hit?.tilt??w*(r?.tilt??0)))
    // Erreicht der Mitarbeiter die Scheibe erst beim Ausgleichsschritt,
    // die engere Deckung aus der bereits angehobenen Armhaltung mischen.
    let tight=0
    if(hit && r?.blocked) {
      if(impact.blockAt==null || r.age<impact.blockAt) impact.blockAt=r.age
      tight=r.travel?MathUtils.smoothstep(r.age,impact.blockAt,impact.blockAt+.09):1
      guard*=.75+.25*tight
      body.rotation.y*=1-.42*tight
      body.rotation.x-=.16*tight*w*r.lean
    } else {
      impact.blockAt=null
    }
    const ready=fightingStance(health.counter,gait)
    body.position.y-=.075*brace+.045*guard+.023*ready
    // In der engen Endlage klappt die Brust über die angezogenen Knie.
    if(hit?.tuck) {
      body.rotation.x+=.32*hit.tuck
      // Die breiteren Ärmel aus der Scheibe drehen und die längeren
      // Schuhe mit stärker gebeugten Knien zurückziehen.
      if(studio) body.rotation.y+=.54*Math.sin(yaw-impactYaw)*hit.tuck
    }
    body.scale.y=1+.004*Math.sin(time*2)
    head.rotation.y=.17*(1-gait)*(1-fall)*Math.sin(time*.75)
    head.rotation.x=-.05*gait+.12*recoil+(hit?.nod??-.17*brace)
    head.rotation.y+=w*(r?.head??0)+(n?.look??0)
    const gaze=!health.socialPose && !pose.interaction && memoryGaze(health)
    if(gaze) {
      hips.copy(body.quaternion)
      memoryPose(gaze,body,head)
      hips.invert().multiply(body.quaternion).invert()
    }
    for(const {side,thigh,shin,arm,forearm,shoulder:height} of limbs) {
      arm.position.y=height
      const swing=side*Math.sin(phase)*gait
      const lift=Math.max(0,side*Math.cos(phase))*gait
      thigh.position.set(side*.092,-.012,0)
      thigh.rotation.set(-.38*swing*(health.counter?.forward??1)-.15*lift-.13*fall+(.135*side-.18)*ready,
        0,sideStep(health.counter,side,.29*swing)/.84)
      shin.rotation.set(.42*lift+.17*fall+.59*flail+.36*ready,0,0)
      arm.rotation.set(.28*swing+.21*recoil-.46*flail,0,0)
      const suffix=hit?(side>0?'L':'R'):(side<0?'L':'R')
      thigh.rotation.x-=.24*brace+.17*guard
      shin.rotation.x+=.5*brace+.32*guard
      const shoulder=w*(r?.['shoulder'+suffix]??0)
      arm.rotation.x-=shoulder*(1-.87*tight)+(.58-.57*tight)*guard
      arm.rotation.z=side*(.1+.28*fall+.78*flail)
      forearm.rotation.set(-.12-.23*lift-.42*recoil-.51*flail-1.13*guard-.61*brace,0,0)
      if(gaze) {
        // Bei Gesten übernimmt employeeGesture die Gegenrotation der Beine.
        if(!pose.activity || n?.alarm) thigh.quaternion.premultiply(hips)
        forearm.rotation.x-=.29*gaze.brace
        arm.rotation.z+=side*.053*gaze.brace
      }
      if(hit) {
        // Die Beine hängen am Oberkörper. Dessen Schlagdrehung an der
        // Hüfte ausgleichen, sonst heben beide Schuhe gleichzeitig ab.
        const step=r?.['step'+suffix]??0
        const knee=hit.bend+.56*w*(r?.['knee'+suffix]??0)+5*(r?.['lift'+suffix]??0)
        const hip=.38*w*(r?.['hip'+suffix]??0)+step*(r?.forward??0)/.84
        thigh.quaternion.copy(body.quaternion).invert()
        if(step) thigh.rotateZ(step*r.side/.84)
        // Beim Zusammenklappen die Knie mit der freien Fallrichtung
        // eindrehen, statt die Schuhe zum Spieler vorzustrecken.
        if(hit.tuck) thigh.rotateY((studio ? .91 : .55)*Math.sin(impactYaw-yaw)*Math.min(1,hit.tuck*5))
        thigh.rotateX(-.38*swing-.15*lift-.51*knee-hip-.19*hit.tuck)
        shin.rotation.x=.42*lift+knee+(studio ? .68 : .39)*hit.tuck
        // In der Nische die Deckung aus dem Ellbogen aufbauen und
        // die Hände am eigenen Oberkörper halten.
        arm.rotation.z=side*(.1+.16*guard+.28*hit.spread+.38*tight*shoulder)
        const elbow=w*(r?.['elbow'+suffix]??0)
        forearm.rotation.x=Math.max(-2.24,forearm.rotation.x-elbow-tight*(1.25*guard+1.33*elbow))
      }
    }
    if(hit) supportImpact(root,health,hit,body.position.y,contacts)
    const {counter}=health
    if(studio) studio.morphTargetInfluences[studio.morphTargetDictionary.Faust]=
      Math.max(guard,counter?.guard??0,hit?.tuck?Math.sin(Math.PI*hit.tuck):0)
    const rest=!hit && !fall && !counter && interactionPose(employeeRestRig,pose.interaction)
    if(rest) {
      body.scale.y=1
      jointRestPose(rest,body,body,head,limbs,1)
    } else if(pose.activity && !hit && !fall && !counter && !health.active && !n?.alarm) {
      const action=activityPose(pose,body,head)
      employeeGesture(action,body,limbs)
    }
    const social=npcGesture(health,root.position,yaw,body.position.y+head.position.y+.08)
    if(social) {
      hips.copy(body.quaternion)
      gestureTorso(social,body.rotation,head.rotation)
      hips.invert().multiply(body.quaternion).invert()
      for(const {side,thigh,arm,forearm} of limbs) {
        thigh.position.applyQuaternion(hips)
        thigh.quaternion.premultiply(hips)
        arm.position.y+=social.raise
        gestureJoint(social,side,arm,forearm)
      }
    }
    if(counter?.guard) {
      // Die Schuhe bleiben an ihren Stützpunkten, auch wenn sich die
      // Schlagseite nach vorne dreht. Die Bodenanpassung ist schon erfolgt.
      hips.copy(body.quaternion)
      counterTorso(body,head,counter)
      hips.invert().multiply(body.quaternion).invert()
      for(const {side,thigh,arm,forearm} of limbs) {
        thigh.position.applyQuaternion(hips)
        thigh.quaternion.premultiply(hips)
        counterJoints(counter,side,arm,forearm,palm,ground-root.position.y)
      }
    }
    blendImpact(source,health)
  }
  return {animate,install}
}
