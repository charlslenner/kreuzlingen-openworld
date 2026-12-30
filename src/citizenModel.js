import * as T from 'three'
import { worldY } from './terrain.js'
import { angle } from './scooterRoute.js'
import { TRAFFIC_DETAIL, WORLD, PEOPLE_DETAIL } from './config.js'
import { citizenRigs, handPose } from './citizenRig.js'
import { citizenStyle } from './citizenStyle.js'
import { impactPose } from './impactPose.js'
import { punchWeight } from './strike.js'
import { counterLeg, fightingStance, sideStep } from './counterPose.js'
import { interactionPose,simpleRestRig } from './interactionPose.js'
import { memoryGaze } from './npcMemoryReaction.js'

const {lerp,smoothstep}=T.MathUtils
const tops=[0x9d4336,0x32546b,0xe5b350,0x737682,0x52877d,0x961f42,0x333c46,0xe4e1cc,0x546647,0x8b7099,0xd27950]
const trousers=[0x344767,0x232a36,0x435869,0x756553,0x52414b,0x4e6894,0x312f2d]
const tones=[0xb97755,0xe4ac8a,0x734328,0xc1926b,0xf0bf99,0x8d5942,0xd19573]
const hair=[0xa86b40,0x262020,0xd8b37b,0x734735,0x382b24,0x473732,0x242122,0xa9a5a2]
const shoes=[0xede8e0,0x634638,0x262b32,0x822d34,0x27292b]
const black=0x211e21, white=0xf6f0e5
const sides=[-1,1]

// Kurze Gesten laufen auf der Spieluhr. Sie ändern weder die Wegphase
// noch die Wartezeit und verbrauchen keine Zufallszahlen aus dem Verkehr.
function relaxed(person) {
  return !person.car && !person.exit && !person.crossing && !person.looking &&
    !person.health.active && !person.health.notice && person.pose.alarm<.04
}

function upperBody(out,person,friend,time) {
  const {id,pose:p,health,walkBack}=person
  const counter=out.counter=person.car?null:health.counter
  out.lean=out.turn=out.pitch=out.watch=out.gesture=out.brace=0
  out.look=p.look
  if(counter) {
    const {guard,age,id}=counter
    out.extension=punchWeight(Math.max(0,age),id)
    const push=guard*out.extension
    out.lean=.064*guard+(id>=6?-.21:.18)*push
    out.turn=(id>=6?-counter.side:id%2?-1:1)*.53*push-.05*(guard-push)
    out.look=p.look*(1-guard)-out.turn*.5
    return
  }
  if(p.gesture && !health.active) {
    out.gesture=p.gesture
    out.turn=.19*p.gesture
    return
  }
  const gaze=memoryGaze(health)
  if(gaze && !person.car && !p.interaction) {
    out.turn=.22*gaze.look
    out.look=T.MathUtils.clamp(lerp(p.look,0,gaze.focus)+.89*gaze.look,-1.14,1.14)
    out.lean=.04*gaze.relax-.071*gaze.brace
    out.pitch=.058*gaze.brace
    out.brace=gaze.brace
    return
  }
  if(!relaxed(person) || person.bus || person.glance || person.departure || p.activity || p.prop) return
  // Kurz vor dem Weitergehen an einer Haltestelle oder dem Rückweg
  // zum parkierten Wagen den linken Unterarm heben und aufs Handgelenk sehen.
  const wait=walkBack&&!walkBack.returning?walkBack.pause:
    person.route?.[person.node]?.stop?person.wait:0
  if(wait>0) {
    const watch=out.watch=smoothstep(wait,.22,.79)*(1-smoothstep(wait,1.62,2.28))*(1-p.gait)
    out.look=lerp(p.look,.28,watch)
    out.lean=.107*watch
    out.pitch=.74*watch
    return
  }
  // Der Blick auf ein nahendes Fahrzeug hat Vorrang vor einem Seitenblick.
  const free=p.gait*(1-smoothstep(Math.abs(p.look),.025,.21))*(1-smoothstep(Math.abs(p.turn),.12,.55))
  if(!free) return
  if(friend && relaxed(friend)) {
    const q=friend.pose,x=q.x-p.x,z=q.z-p.z
    const close=1-smoothstep(x*x+z*z,1,2.1**2)
    if(close && Math.abs(angle(q.yaw-p.yaw))<1.1) {
      // Beim Paar wechseln sich Handzeichen und ein kurzes Nicken ab.
      const t=(time+.23)%5.8
      const speaker=Math.floor((time+.23)/5.8)%2===id%2
      const weight=free*close*smoothstep(t,.28,.82)*(1-smoothstep(t,2.58,3.14))
      const side=T.MathUtils.clamp((x*Math.cos(p.yaw)-z*Math.sin(p.yaw))/.62,-1,1)
      out.turn=.22*side*weight
      out.look+=.88*side*weight
      if(speaker) out.gesture=side*weight*(.83+.17*Math.sin(6.8*t))
      else out.pitch=.2*weight*Math.sin(Math.PI*smoothstep(t,1.42,2.12))
      return
    }
  }
  const period=7.8+.47*(id%7),clock=time+3.71*id,t=clock%period
  const glance=free*smoothstep(t,0,.54)*(1-smoothstep(t,1.2,1.75))*
    ((Math.floor(clock/period)+id)%2?-.72:.72)
  out.look+=glance
  out.turn=.17*glance
}

// Fernmodelle und Ersatz bei Ladefehlern verwenden drei gemeinsame
// Instanzpuffer. Der Sitzwechsel verändert nur die Pose derselben Person.
export function citizenModel(actors,count) {
  let rigs
  const material=new T.MeshLambertMaterial({flatShading:true})
  function instances(name,geometry,capacity) {
    const mesh=new T.InstancedMesh(geometry,material,count*capacity)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.setColorAt(0,new T.Color())
    mesh.instanceColor.setUsage(T.DynamicDrawUsage)
    mesh.name='Passanten · '+name
    mesh.frustumCulled=false
    mesh.visible=false
    actors.add(mesh)
    return mesh
  }
  const round=instances('Kopf und Gelenke',new T.SphereGeometry(1,8,6),26)
  const cloth=instances('Kleidung',new T.CylinderGeometry(.82,1,1,8),12)
  const block=instances('Schuhe und Zubehör',new T.BoxGeometry(),12)
  const meshes=[round,cloth,block]
  const matrix=()=>new T.Matrix4()
  const root=matrix(),body=matrix(),face=matrix(),part=matrix(),seat=matrix(),foot=matrix()
  const euler=new T.Euler(0,0,0,'YXZ'),colour=new T.Color(),scale=new T.Vector3()
  const up=new T.Vector3(0,1,0),delta=new T.Vector3(),spin=new T.Quaternion()
  const hip=new T.Vector3(),ankle=new T.Vector3(),knee=new T.Vector3()
  const shoulder=new T.Vector3(),hand=new T.Vector3(),elbow=new T.Vector3()
  const pivot=new T.Vector3(),bounds=new T.Sphere()
  const impact={},upper={},goal=new T.Vector3()

  function put(mesh,parent,tint) {
    part.premultiply(parent)
    mesh.setMatrixAt(mesh.count,part)
    mesh.setColorAt(mesh.count++,colour.setHex(tint))
  }
  function shape(mesh,parent,tint,x,y,z,w,h,d,roll=0) {
    part.makeRotationZ(roll).scale(scale.set(w,h,d)).setPosition(x,y,z)
    put(mesh,parent,tint)
  }
  // Die schmalere Öffnung zeigt zum Endgelenk. Eine kleine Überlappung
  // hält Ellbogen und Knie auch beim Drehen geschlossen.
  function segment(a,b,r,tint,shorten=0) {
    delta.subVectors(b,a)
    const len=delta.length()
    spin.setFromUnitVectors(up,delta.normalize())
    const pad=shorten/2
    part.makeRotationFromQuaternion(spin).scale(scale.set(r,len+.055-shorten,r))
      .setPosition((a.x+b.x)*.5-delta.x*pad,(a.y+b.y)*.5-delta.y*pad,(a.z+b.z)*.5-delta.z*pad)
    put(cloth,root,tint)
  }

  function drawPerson(person,distance,time) {
    const {id,pose:p,health,car,exit}=person
    const near=!rigs && distance<WORLD.npcRange
    const profile=rigs?.profile(id),palette=profile?.palette,style=profile?.style??citizenStyle(id)
    const tint=palette?.[0]??tops[id%tops.length],denim=palette?.[1]??trousers[(id*5)%trousers.length]
    const skin=palette?.[2]??tones[(id*3)%tones.length],locks=palette?.[3]??hair[id%hair.length]
    const shoe=palette?.[4]??shoes[id%5]
    const height=profile?.height??(.925+((id*7)%13)*.012)
    const broad=style%2===0, width=profile?.width??((broad?1.03:.87)+(id%5)*.04)
    const long=profile?style!==4&&style!==7&&style!==10:id%4!==1,jacket=id%4===0, blouse=id%4===2
    const {fall,lift,reaction:r}=health
    const hit=impactPose(health,impact)
    const rest=!car && !hit && !fall && !upper.counter && interactionPose(simpleRestRig,p.interaction,height)
    const recoil=hit?0:health.recoil
    const t=exit?.progress??0, leaving=smoothstep(t,.08,.91)
    const seated=car?1-leaving:0
    const gait=p.gait*(hit?.motion??1),phase=p.phase+(profile?Math.PI/2:0),breath=Math.sin(id*7.2+time*(1.52+id%4*.19))
    const weightShift=Math.cos(phase)*gait
    const a=upper.counter,ready=fightingStance(a,gait)
    const stance=.913-.018*gait+.025*gait*Math.abs(Math.sin(phase))+.004*breath-(hit?.sink??0)-.026*ready
    let yaw=p.yaw, bank=0,pitch=0,ground=0
    if(car) {
      const {seatX,seatY,seatZ}=car.spec
      bank=-(car.bank+(car.bodyRoll||0))*seated
      pitch=-(car.pitch+(car.bodyPitch||0))*seated
      const wreck=car.rollover
      seat.makeRotationFromEuler(euler.set(wreck?car.pitch:-pitch,car.yaw,wreck?car.bank:-bank))
      pivot.set(seatX,seatY,seatZ).applyMatrix4(seat)
      pivot.x+=car.position.x+(wreck?.offsetX??0)
      pivot.z+=car.position.z+(wreck?.offsetZ??0)
      pivot.y+=car.contact
      yaw=car.yaw+Math.PI
      if(exit) {
        const q=exit.point,turn=-q.side*Math.PI/2
        yaw+=turn*smoothstep(t,0,.63)
        // Erst durch die Öffnung, dann einen Schritt hinter die Tür. Auf
        // der direkten Diagonale würde der Oberkörper die B-Säule streifen.
        const s=Math.sin(car.yaw),c=Math.cos(car.yaw)
        const back=((q.x-car.position.x)*s+(q.z-car.position.z)*c-seatZ)*(smoothstep(t,.42,.97)-leaving)
        pivot.x=lerp(pivot.x,q.x,leaving)+s*back
        pivot.z=lerp(pivot.z,q.z,leaving)+c*back
        ground=worldY(q)
        pivot.y=lerp(pivot.y,ground+stance*height,smoothstep(t,wreck?.12:.32,.97))
      }
    } else {
      const away=health.impactYaw
      const offset=.022*weightShift
      pivot.set(p.x+Math.cos(yaw)*offset,worldY(p)+lerp(stance*height,.192,fall)+lift+(p.evadeLift??0),p.z-Math.sin(yaw)*offset)
      if(hit) yaw=hit.yaw
      else if(away!==null) yaw+=angle(away-yaw)*fall
      pitch=hit?.pitch??-1.525*fall
      if(hit) {
        pivot.x+=hit.dx
        pivot.z+=hit.dz
        pivot.y+=.12*hit.tuck
      }
      bank=health.tumble
    }
    if(rest) {
      pivot.y=lerp(pivot.y,worldY(p)+rest.y,rest.blend)
      pivot.x+=Math.cos(yaw)*rest.x*rest.blend
      pivot.z-=Math.sin(yaw)*rest.x*rest.blend
    }
    bounds.expandByPoint(pivot)
    const stature=lerp(height,1,seated)
    root.makeRotationFromEuler(euler.set(pitch,yaw,bank))
      .scale(scale.set(width,stature,1)).setPosition(pivot)
    const rise=health.impulse?.elapsed>1.1 && health.hp ? Math.sin(Math.PI*fall) : 0
    const bend=rest?.pitch??(.085*gait-.27*recoil+.43*Math.sin(t*Math.PI)-.11*seated+.58*rise+(hit?.lean??0)+upper.lean)
    const twist=rest?.twist??(.11*gait*Math.sin(phase)+(hit?.twist??0)+upper.turn)
    const sway=rest?.roll??(.1*recoil+.038*weightShift+.16*rise+(hit?.tilt??0))
    euler.set(bend,twist,sway)
    body.makeRotationFromEuler(euler).premultiply(root)
    shape(cloth,body,tint,0,.257,0,.198,.44,.128,Math.PI)
    shape(round,body,tint,0,.432,0,.213,.09,.128)
    shape(round,body,denim,0,-.017,0,.174,.107,.119)
    shape(cloth,body,jacket?tint:denim,0,.036,0,.184,.112,.128)
    if(near&&!jacket&&broad) shape(cloth,body,0x393138,0,.074,0,.174,.035,.125)
    shape(cloth,body,skin,0,.535,0,.064,.116,.063)
    const look=rest?.gaze??(car?T.MathUtils.clamp(car.steer+(car.look??0),-1,1):upper.look)
    face.makeRotationFromEuler(euler.set(rest?.nod??(-.04*gait+.08*recoil+(hit?.nod??0)+upper.pitch-.62*upper.lean),
      (car?1.1:1)*look+.055*breath+(hit && r?r.head*r.weight:0)-upper.turn*.5,.04*breath)).setPosition(0,.652,.014).premultiply(body)
    shape(round,face,skin,0,0,0,.099,.14,.114)
    shape(round,face,locks,0,.065,-.026,.109,.099,.114)
    if(!broad) {
      shape(round,face,locks,0,-.021,-.091,.118,.148,.082)
      if(style===1) shape(round,face,locks,0,.114,-.112,.071,.074,.073)
      else shape(round,face,locks,-.061,-.147,-.13,.064,.132,.08)
    } else if(style%3===0) shape(round,face,locks,.028,.126,.006,.092,.042,.102,-.2)
    if(profile && !car) {
      if(style===2 || style===7) shape(round,body,0x633932,0,.26,-.16,.16,.188,.105)
      if(style===1 || style===11) shape(block,body,0x774131,-.16,.03,.083,.19,.18,.105)
    }
    if(near) {
      for(const s of sides) {
        shape(round,face,skin,s*.097,-.008,-.006,.018,.03,.02)
        shape(round,face,black,s*.039,.01,.106,.011,.01,.006)
        shape(block,face,locks,s*.04,.037,.104,.038,.007,.006,-s*.11)
        if(blouse) shape(block,body,white,s*.046,.465,.119,.087,.048,.018,s*.53)
      }
      shape(round,face,skin,0,-.017,.111,.018,.03,.023)
      shape(round,face,0x834737,0,-.066,.099,.029,.006,.007)
      if(jacket||blouse) shape(block,body,jacket?0x252933:white,0,.245,.125,.018,.41,.011)
      if(id%5===2&&!car) {
        shape(round,body,0x633932,0,.29,-.159,.175,.23,.09)
        shape(block,body,0x86513b,0,.205,-.233,.231,.13,.059)
        for(const s of sides) shape(block,body,0x633932,s*.132,.407,.088,.026,.162,.034,-s*.23)
      } else if(id%5===0&&!car) {
        shape(block,body,0x312e35,-.195,.084,.034,.102,.218,.237)
        shape(block,body,0x443543,0,.296,.13,.028,.56,.018,-.576)
      }
    }
    const shake=health.flail
    for(const s of sides) {
      const swing=s*Math.sin(phase)*gait,step=Math.max(0,s*Math.cos(phase))*gait
      const first=s===exit?.point.side
      const leg=car ? 1-(first?smoothstep(t,.04,.5):smoothstep(t,.39,.9)) : 0
      hip.set(s*.088,0,0)
      const sole=exit?(ground-pivot.y)/stature+.075:-stance+.075
      ankle.set(s*(.109+.104*fall+.17*Math.sin(leg*Math.PI))+sideStep(a,s,.267*swing),
        lerp(sole+.12*step+(.16+.082*s)*fall+.13*shake+.18*rise,-.286,leg),
        lerp(.267*swing*(a?.forward??1)-s*.127*ready-.15*fall+.19*rise,.64,leg))
      if(hit?.tuck) ankle.z+=.19*hit.tuck
      if(rest) {
        const leg=rest.legs[s>0?1:0]
        ankle.lerp(goal.set((leg.x-rest.x)/width,(leg.y-rest.y)/height,leg.z),rest.blend)
      }
      if(exit) {
        ankle.y=Math.max(ankle.y,sole)
        ankle.z+=.24*Math.sin(leg*Math.PI)
      }
      knee.lerpVectors(hip,ankle,.5)
      const flex=Math.sqrt(Math.max(.001,.424**2-hip.distanceToSquared(ankle)/4))
      delta.subVectors(ankle,hip).normalize()
      knee.y+=flex*delta.z
      knee.z-=flex*delta.y
      knee.x+=s*(.04*leg+.078*fall+.105*shake)
      const load=counterLeg(goal,a,s,.054,.16,stature)
      if(load) {
        goal.set((goal.x-.022*weightShift)/width,goal.y/stature-stance,goal.z)
        if(a.id===6) {
          knee.lerp(goal,load)
          ankle.lerp(goal.add(delta.set(0,-.355,-.21)),load)
        } else {
          ankle.lerp(goal,load)
          knee.lerpVectors(hip,ankle,.5)
          knee.y+=load*Math.sqrt(Math.max(0,.424**2-hip.distanceToSquared(ankle)/4))
        }
      }
      segment(hip,knee,.088,denim)
      segment(knee,ankle,.071,denim)
      if(load) foot.makeRotationX(a.pitch*load).setPosition(ankle).premultiply(root)
      const centre=load?delta.set(0,0,0):ankle
      shape(round,load?foot:root,shoe,centre.x,centre.y-.02,centre.z+.046,.066,.054,.13)
      if(near) shape(block,load?foot:root,id%2?white:black,centre.x,centre.y-.06,centre.z+.046,.115,.025,.218)
      shoulder.set(s*.197,.4,0).applyEuler(euler.set(bend,twist,sway))
      hand.set(s*lerp(.243+.26*fall+.23*shake+.115*recoil,.154/width,seated),
        lerp(-.148+.095*step+.23*recoil+.47*fall+.28*shake-.14*rise,.33+s*look*.092,seated),
        lerp(.041-.231*swing+.158*shake-.12*fall+.28*rise,.419,seated))
      elbow.lerpVectors(shoulder,hand,.5)
      if(hit && r) {
        const suffix=s>0?'L':'R'
        elbow.z+=.13*r['shoulder'+suffix]*r.weight
        hand.y+=.34*r.guard+.17*r['elbow'+suffix]*r.weight
        hand.z+=.25*r.guard
      }
      if(rest) {
        const wrist=rest.arms[s>0?1:0]
        hand.lerp(goal.set((wrist.x-rest.x)/width-s*.079*Math.sin(wrist.yaw),
          (wrist.y-rest.y)/height-.079*Math.sin(wrist.pitch),wrist.z+.079*Math.cos(wrist.yaw)),rest.arm)
        elbow.lerpVectors(shoulder,hand,.51)
      }
      elbow.x+=s*(.018+.085*seated+.044*recoil)
      elbow.y-=.207*seated+(rest?.arm??0)*.131
      elbow.z-=.087+.018*step
      const blend=handPose(goal,upper,s,width,height,stance,.022*weightShift)
      if(blend) {
        hand.lerp(goal,blend)
        elbow.lerpVectors(shoulder,hand,.5)
        elbow.y-=Math.sqrt(Math.max(0,.305**2-shoulder.distanceToSquared(hand)*.25))*blend
        elbow.x+=s*lerp(.018,.07,blend)
        elbow.z-=(.087+.018*step)*(1-blend)
      }
      segment(shoulder,elbow,.071,tint)
      segment(elbow,hand,long?.055:.045,long?tint:skin,.056)
      shape(round,root,skin,hand.x,hand.y,hand.z,.043,.062,.049)
    }
  }

  return {
    install(asset) {
      if(!rigs) rigs=citizenRigs(actors,asset,count)
    },
    draw(people,position,time) {
      for(const mesh of meshes) mesh.count=0
      bounds.makeEmpty()
      for(const person of people) {
        const p=person.car?.position??person.pose
        const distance=Math.hypot(p.x-position.x,p.z-position.z)
        const hz=PEOPLE_DETAIL.farHz
        const clock=distance<WORLD.npcRange?time:Math.floor(time*hz+person.id*.17)/hz
        if(distance<=PEOPLE_DETAIL.far) upperBody(upper,person,people[person.friend],clock)
        if(rigs?.draw(person,distance,time,upper)) continue
        if(distance>PEOPLE_DETAIL.far || person.car && !person.car.damage &&
          distance>TRAFFIC_DETAIL.carModel+TRAFFIC_DETAIL.margin) continue
        drawPerson(person,distance,clock)
      }
      bounds.radius+=1.5
      for(const mesh of meshes) {
        mesh.visible=mesh.count>0
        if(!mesh.visible) continue
        // Auch die beiden bewegten Sonnenkarten verwenden diese Hülle.
        mesh.geometry.boundingSphere=bounds
        mesh.boundingSphere=bounds
        for(const attr of [mesh.instanceMatrix,mesh.instanceColor]) {
          attr.clearUpdateRanges()
          attr.addUpdateRange(0,mesh.count*attr.itemSize)
          attr.needsUpdate=true
        }
      }
    },
    dispose() {
      rigs?.dispose()
      for(const mesh of meshes) {
        mesh.removeFromParent()
        mesh.dispose()
        mesh.geometry.dispose()
      }
      material.dispose()
    }
  }
}
