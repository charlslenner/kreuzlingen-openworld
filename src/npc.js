import { attend, sees } from './attention.js'
import { terrain } from './terrain.js'
import * as T from 'three'
import { Batch,canvasTexture,panel,randomSequence } from './geometry.js'
import { MELEE, STATION, WORLD } from './config.js'
import { DAY, LADY } from './npcRoutineConfig.js'
import { face, step } from './meleePath.js'
import { angle } from './scooterRoute.js'
import { NpcHealth } from './combat.js'
import { memoryGaze,memoryPose } from './npcMemoryReaction.js'
import { gestureJoint,gestureTorso,npcGesture } from './npcGesturePose.js'
import { personalities } from './personality.js'
import { impactPose, supportImpact } from './impactPose.js'
import { counterJoints, counterSleeve, counterTorso, fightingStance, sideStep } from './counterPose.js'

export const seat=Object.freeze({x:STATION.pylon.x-.95,z:STATION.pylon.z-1.94,yaw:-1.52})
export const inRange=({x,z},origin=seat)=>(x-origin.x)**2+(z-origin.z)**2<WORLD.npcRange**2

// Die Sitzfläche endet bei +.205 m, das Schild beginnt bei +.577 m.
// Erst das Gewicht über die Schuhe bringen, dann über die Seitenstrebe
// steigen. Nur in dieser Passage bleibt der eigene Rollator ausgenommen.
const front=.383,sideExit=.745
const cos=Math.cos(seat.yaw),sin=Math.sin(seat.yaw)

const shop={x:0,z:.56}
const observing={
  rider:'Motorradfahrer beobachten',vehicle:'Verkehr beobachten',employee:'Mitarbeiter beobachten',
  passer:'Passanten beobachten',shop:'Zum Shop schauen',relax:'Entspannen',smoke:'Rauchen'
}

// Ein Blickziel hat eine kurze Lebensdauer. Nach Ablauf oder verlorenem
// Sichtkontakt bleibt keine Referenz an einen früheren Besucher zurück.
function seatedDay(health,world,seed=DAY.seed) {
  const p=health.pose,fallback=randomSequence(seed^0x1a93bc1)
  const day={time:0,weight:0,gaze:0,phase:0,restHand:0,exhale:false}
  let nextLook=0,nextCheck=0,nextWeight=0,weight=0,target=null,owner=null,kind='relax',rate=1
  const random=()=>health.routine?.random()??fallback()
  const range=([a,b])=>T.MathUtils.lerp(a,b,random())
  const bearing=q=>angle(Math.atan2(q.x-p.x,q.z-p.z)-p.yaw)
  function visible(q,ignore) {
    const d=Math.hypot(q.x-p.x,q.z-p.z)
    return d<LADY.sensor && Math.abs(bearing(q))<LADY.field && sees(world,p,q,d,ignore,1.19)
  }
  function choose(session) {
    const previous=target
    target=owner=null
    kind='relax'
    if(!session || random()<LADY.lookAround) return
    let best=0
    function consider(q,type,priority,ignore) {
      if(!q || Math.abs(q.x-p.x)>LADY.sensor || Math.abs(q.z-p.z)>LADY.sensor) return
      const score=priority*(.45+random())*(q===previous?.19:1)/(7+Math.hypot(q.x-p.x,q.z-p.z))
      if(score<=best || !visible(q,ignore)) return
      best=score
      target=q
      owner=ignore
      kind=type
    }
    consider(shop,'shop',1.8)
    consider(session.employee?.health.pose,'employee',2.3)
    consider(session.bike?.owner?.target?.pose,'rider',3.2)
    for(const q of session.people?.walkers??[]) consider(q,'passer',1)
    for(const v of session.vehicles??[]) if(Math.abs(v.speed)>.28)
      consider(v.position,v===session.bike?'rider':'vehicle',v===session.bike?3.8:1.35,v.owner??v)
  }
  day.update=(dt,session)=>{
    if(!dt || health.active || !health.inSeat) return
    day.time+=dt
    // Bei Anspannung die Zigarette kurz unten lassen. Ein schon
    // ausgeatmeter Rauchstoss steigt unabhängig davon weiter auf.
    const attentive=memoryGaze(health)
    const previous=day.phase
    day.restHand=T.MathUtils.damp(day.restHand,health.socialPose?1:0,11,dt)
    if(day.phase>=5.65 || !(attentive?.brace>.23)) day.phase+=dt*rate
    if(previous<5.65 && day.phase>=5.65) day.exhale=day.restHand<.25
    if(day.phase>=LADY.smoke) {
      rate=range(LADY.breath)
      day.phase=-range(LADY.rest)*rate
    }
    if(day.time>=nextWeight) {
      weight=random()*2-1
      nextWeight=day.time+range(LADY.shift)
    }
    if(day.time>=nextLook) {
      choose(session)
      nextLook=day.time+range(LADY.gaze)
      nextCheck=day.time+LADY.scan
    } else if(target && day.time>=nextCheck) {
      nextCheck=day.time+LADY.scan
      if(!visible(target,owner)) {
        target=owner=null
        kind='relax'
      }
    }
    day.gaze=T.MathUtils.damp(day.gaze,target?bearing(target):.29*Math.sin(day.time*.73),LADY.turn,dt)
    p.gaze=day.gaze
    day.weight=T.MathUtils.damp(day.weight,weight,2,dt)
    p.activity=day.phase>3.2 && day.phase<7?'smoke':kind
    if(health.routine) health.routine.activity=observing[p.activity]
  }
  return day
}

function passSeat(dt,world,blocked,player) {
  const p=this.pose,back=this.returning
  if(!back && !this.stand) return true
  face(p,seat.yaw,MELEE.cautious.turn,dt)
  if(Math.abs(angle(p.yaw-seat.yaw))>.02) return true
  const u=cos*(p.x-seat.x)-sin*(p.z-seat.z),v=sin*(p.x-seat.x)+cos*(p.z-seat.z)
  if(!back && !this.exitSide) {
    // Die von der Spielfigur freie Seite bevorzugen. Ist eine davon
    // versperrt, darf die Dame auch auf der anderen Seite aufstehen.
    const prefer=cos*(player.x-seat.x)-sin*(player.z-seat.z)>0?-1:1
    for(const side of [prefer,-prefer]) {
      const x=seat.x+cos*sideExit*side+sin*front,z=seat.z-sin*sideExit*side+cos*front
      if(Math.hypot(x-player.x,z-player.z)<MELEE.spacing || !this.clear(world,x,z,blocked)) continue
      this.exitSide=side
      break
    }
    if(!this.exitSide) {
      this.stand=0
      return true
    }
  }
  // Bei wenig Platz vor dem Sitz schon etwas früher zur Seite treten.
  const across=back?Math.abs(u)>.001:this.stand===1 && (v>=front-.001 ||
    v>.305 && (Math.abs(u)>.001 || Math.hypot(player.x-p.x,player.z-p.z)<MELEE.spacing+.07))
  if(!across && back && v<.001) return false
  if(across && !back && Math.abs(u)>=sideExit-.001) {
    this.inSeat=false
    this.remember()
    return false
  }
  const gap=across?(back?0:sideExit*this.exitSide)-u:(back?0:front*this.stand)-v
  const yaw=seat.yaw+(across?Math.PI/2:0)+(gap<0?Math.PI:0)
  step(this,world,blocked,yaw,Math.min(Math.abs(gap),1.32*dt),dt)
  p.gait=0
  return true
}

function plaque() {
  return canvasTexture(512,128,ctx=>{
    ctx.fillStyle='#131617'
    ctx.fillRect(0,0,512,128)
    ctx.fillStyle='#ffcf19'
    ctx.fillRect(9,9,494,110)
    ctx.fillStyle='#101518'
    for(const x of [18,434]) for(let i=0;i<3;i++) for(let j=0;j<4;j++)
      if((i+j)%2===0) ctx.fillRect(x+i*20,24+j*20,20,20)
    ctx.font='italic 1000 83px Arial Black,Arial'
    ctx.textAlign='center'
    ctx.fillText('FAKE TAXI',256,93,337)
  })
}

const frame=0xb52942,steel=0xbecad0,rubber=0x253039,skin=0xe9ad8b,
  coat=0x893665,trim=0xab507b,skirt=0x343054,hair=0xc8c6c5,scarf=0xf0aa48

function walker(root) {
  const b=new Batch()
  const wheel=new T.CylinderGeometry(1,1,1,12).rotateZ(Math.PI/2).toNonIndexed()
  for(const side of [-1,1]) {
    const x=.355*side
    for(const z of [-.22,.59]) {
      b.shape(wheel,x,.119,z,.062,.119,.119,rubber)
      b.shape(wheel,x,.119,z,.066,.079,.079,steel)
      b.shape(wheel,x,.119,z,.076,.04,.04,frame)
      b.pole(x,.215,z,.022,.21,steel)
    }
    b.box(x,.282,.185,.054,.055,.84,frame)
    b.pole(x,.51,-.17,.029,.49,frame)
    b.pole(x,.827,-.17,.021,.24,steel)
    b.box(x,.95,-.115,.065,.058,.23,rubber)
    b.box(x,.894,-.08,.029,.018,.14,rubber)
    b.pole(x,.427,.194,.027,.33,frame)
    b.pole(x,.34,.59,.021,.28,steel)
    b.box(x,.58,.024,.046,.048,.45,frame)
    b.box(x,.75,-.14,.065,.04,.13,rubber)
  }
  wheel.dispose()
  b.box(0,.57,0,.68,.082,.41,rubber)
  b.box(0,.755,-.195,.71,.104,.064,rubber)
  b.box(0,.36,.607,.78,.208,.06,rubber)
  b.box(0,.47,.607,.8,.025,.074,frame)
  b.flush(root,true)
  panel(root,0,.36,.639,.77,.194,plaque())
}

function lady(root) {
  const torso=new T.Group(),head=new T.Group(),hand=new T.Group()
  root.add(torso)
  torso.add(head,hand)
  torso.position.y=.6
  head.position.set(0,.643,.105)
  const b=new Batch()
  const legs=[-1,1].map(s=>{
    const thigh=new T.Group(), shin=new T.Group()
    root.add(thigh)
    thigh.add(shin)
    thigh.position.set(.104*s,.636,0)
    shin.position.set(.016*s,-.04,.314)
    b.oval(.104*s,.636,.144,.146,.122,.285,skirt)
    b.flush(thigh,false).position.set(-.104*s,-.636,0)
    b.oval(.12*s,.318,.347,.07,.24,.072,0xbc8b76)
    b.oval(.128*s,.088,.393,.089,.074,.152,0x4c2e33)
    b.box(.128*s,.032,.39,.147,.038,.245,rubber)
    b.oval(.128*s,.138,.321,.076,.048,.086,skirt)
    b.flush(shin,false).position.set(-.12*s,-.596,-.314)
    return {s,thigh,shin}
  })
  b.box(0,.581,.327,.436,.215,.16,skirt)
  b.oval(0,.62,.314,.245,.145,.137,skirt)
  const skirtFront=b.flush(root,false)

  b.oval(0,.236,.027,.256,.32,.181,coat)
  b.oval(0,.412,.04,.253,.139,.159,trim)
  b.oval(0,.514,.086,.091,.126,.096,skin)
  b.oval(0,.494,.082,.186,.07,.145,scarf)
  b.box(.056,.393,.206,.077,.198,.029,scarf,0,.26)
  for(let i=0;i<4;i++) b.oval(0,.144+.073*i,.202,.014,.014,.009,0xffde9c)
  b.flush(torso,false)
  // Separate Drehpunkte am bisherigen Ärmel. In der Sitzpose behalten
  // alle drei Teile ihre ursprünglichen Koordinaten.
  const arm=new T.Group(),forearm=new T.Group(),palm=new T.Vector3(.082,.002,.262)
  const freeHand=palm.clone().normalize()
  torso.add(arm)
  arm.add(forearm)
  arm.position.set(-.229,.414,.079)
  forearm.position.y=-.24
  forearm.name='Unterarm -1'
  b.oval(-.229,.303,.079,.085,.192,.096,coat)
  b.flush(arm,false).position.copy(arm.position).negate()
  b.oval(-.205,.174,.201,.078,.069,.169,trim)
  b.oval(-.147,.176,.341,.069,.045,.079,skin)
  b.flush(forearm,false).position.set(.229,-.174,-.079)

  b.oval(0,0,0,.146,.176,.143,skin)
  b.oval(0,.074,-.024,.174,.147,.157,hair)
  b.oval(0,.134,-.149,.105,.104,.092,0x918f93)
  b.oval(0,.006,.137,.029,.037,.036,skin)
  b.box(0,-.047,.138,.049,.009,.007,0xa44b52)
  const ring=new T.TorusGeometry(.047,.005,4,12).toNonIndexed()
  for(const side of [-1,1]) {
    b.oval(side*.142,.033,-.016,.036,.094,.083,0xaba9ad)
    b.oval(side*.059,.132,.082,.087,.069,.071,0xe1dfdc)
    b.oval(side*.136,-.021,.009,.027,.045,.026,skin)
    b.oval(side*.145,-.067,.02,.015,.021,.016,0xffd268)
    b.oval(side*.057,.031,.126,.011,.013,.009,0x412b28)
    b.box(side*.058,.063,.122,.058,.009,.013,0x847577,0,-side*.11)
    b.shape(ring,side*.056,.022,.151,1,.88,1,0x452c40)
  }
  ring.dispose()
  b.box(0,.03,.154,.025,.006,.006,rubber)
  b.flush(head,false)
  b.oval(.03,0,0,.049,.057,.068,skin)
  for(let i=0;i<3;i++) b.oval(.005,.024-i*.018,.007,.024,.011,.047,skin)
  hand.name='Hand 1'
  b.flush(hand,false)
  b.box(0,.018,.039,.01,.011,.119,0xfff7ed)
  b.box(0,.018,.1,.011,.012,.012,0xff6733)
  const cigarette=b.flush(hand,false)
  cigarette.name='Zigarette'

  const shoulder=new T.Vector3(.208,.414,.043),elbow=new T.Vector3()
  const axis=new T.Vector3(0,1,0),delta=new T.Vector3()
  function sleeve(color,r) {
    b.oval(0,0,0,r,1,r,color)
    const mesh=b.flush(torso,false)
    return (a,c)=>{
      delta.subVectors(c,a)
      mesh.position.lerpVectors(a,c,.5)
      mesh.scale.y=delta.length()*.5+.04
      mesh.quaternion.setFromUnitVectors(axis,delta.normalize())
    }
  }
  const upper=sleeve(coat,.083),lower=sleeve(trim,.067)
  const puff=new T.DodecahedronGeometry(1,0)
  const smoke=Array.from({length:3},()=>{
    const cloud=new T.Mesh(puff,new T.MeshBasicMaterial({color:0xf0f2f3,transparent:true,depthWrite:false}))
    torso.add(cloud)
    return cloud
  })
  const impact={}
  const contacts=[[torso,0,.035,0,.14],[torso,0,.25,.025,.182],[head,0,.13,-.15,.1],
    [head,0,.07,-.024,.156],[hand,0,0,0,.058]]
  for(const {s,shin,thigh} of legs)
    contacts.push([shin,.08*s,-.56,-.033,.024],[shin,.08*s,-.56,.178,.024],
      [shin,.008*s,-.505,.08,.087],[thigh,0,0,.144,.14],[torso,s*.218,.304,.072,.091])
  return (time,active,health,day)=>{
    const hit=impactPose(health,impact)
    const fall=health?.fall ?? 0,recoil=hit?0:health?.recoil ?? 0
    const stand=hit?.fromSeat?T.MathUtils.smoothstep(fall,0,.86):health?.stand??0
    const gait=(health?.pose.gait??0)*(hit?.motion??1), phaseWalk=health?.pose.phase ?? 0
    const phase=day?.phase??0
    const social=active && health?.inSeat && npcGesture(health,root.position,root.rotation.y,1.274)
    const gaze=!social && active && health?.inSeat && memoryGaze(health)
    const lift=(health?.active?0:1-(gaze?.brace??0))*(1-(day?.restHand??0))*T.MathUtils.smoothstep(phase,3.2,4.35)*
      (1-T.MathUtils.smoothstep(phase,5.85,7))
    const r=health?.reaction,n=health?.notice,w=r?.weight??0
    const free=active && health?.inSeat && !health.active?(1-lift)*(1-T.MathUtils.smoothstep(n?.alarm??0,0,.2)):0
    const shift=free*(day?.weight??0),look=free*(day?.gaze??0)*(1-(gaze?.focus??0))
    const guard=Math.max(r?.guard??0,n?.alarm??0)
    const brace=hit?.fromSeat?0:Math.sin(stand*Math.PI)
    const a=health?.inSeat?null:health?.counter,ready=fightingStance(a,gait)
    const rise=.29*stand+.024*Math.abs(Math.sin(phaseWalk))*gait-(hit?.sink??0)*stand-.023*ready
    const lateral=health?.inSeat?cos*(health.pose.x-seat.x)-sin*(health.pose.z-seat.z):0
    torso.position.y=.6+rise
    torso.rotation.x=.13*gait-.23*recoil+(hit?.lean??w*(r?.lean??0)*.72)+.24*brace-.035*shift
    torso.rotation.y=w*(r?.twist??0)*.69+.22*look
    torso.rotation.z=-.14*recoil+w*(r?.tilt??0)+.05*shift
    skirtFront.position.y=rise-.17*stand
    skirtFront.position.z=-.242*stand
    for(const {s,thigh,shin} of legs) {
      const stride=s*Math.sin(phaseWalk)*gait
      thigh.position.y=.636+rise
      const bend=a?.29*Math.max(0,s*Math.cos(phaseWalk))*gait+.36*ready:.53*Math.max(0,-stride)
      const walk=a?-.27*stride*a.forward-.58*bend+.12*s*ready:.43*stride
      thigh.rotation.x=1.42*stand+walk-.32*(health?.flail??0)
      thigh.rotation.z=sideStep(a,s,.24*stride)/.86
      shin.rotation.x=-1.42*stand+bend+.61*(health?.flail??0)
      if(lateral && !fall) {
        const rail=Math.abs(Math.abs(lateral+.125*s)-.355)
        const over=1-T.MathUtils.smoothstep(rail,.05,.21)
        thigh.rotation.x-=1.34*over
        shin.rotation.x+=1.97*over
      }
      if(hit) {
        // Die Oberschenkel liegen anfangs auf dem Sitz. Die Knie tragen
        // das Gewicht erst beim Aufstehen, der Rollator bleibt separat.
        const suffix=s>0?'L':'R'
        const step=r?.['step'+suffix]??0
        const knee=hit.bend*stand+(.12+.38*stand)*w*(r?.['knee'+suffix]??0)+4*(r?.['lift'+suffix]??0)
        thigh.rotation.x-=.58*knee+.31*w*(r?.['hip'+suffix]??0)+step*(r?.forward??0)
        shin.rotation.x+=knee
      }
    }
    torso.scale.y=1+.009*Math.sin(time*2.05)
    head.rotation.y=.78*look+.058*free*Math.sin(time*1.2)
    head.rotation.y+=(n?.look??0)+w*(r?.head??0)
    head.rotation.x=.035*Math.sin(time*1.5)-lift*.03+(hit?.nod??0)
    memoryPose(gaze,torso,head)
    gestureTorso(social,torso.rotation,head.rotation)
    const swing=Math.sin(phaseWalk)*gait
    hand.position.set(.209-.195*lift,.182+.397*lift-.20*stand,.386-.123*lift-.16*stand+.18*swing)
    hand.position.x+=.25*(health?.flail??0)+.037*shift
    hand.position.y+=.49*(health?.flail??0)+.25*guard+.034*Math.abs(shift)+.062*(gaze?.brace??0)
    hand.position.z+=.093*guard-.038*shift
    elbow.set(.272+.014*lift,.16+.128*lift,.137+.15*lift-.1*stand+.10*swing)
    if(hit) {
      elbow.y+=.12*w*(r?.shoulderL??0)
      elbow.z+=.1*w*(r?.shoulderL??0)
      hand.position.y+=.13*w*(r?.elbowL??0)
      hand.position.z-=.12*w*(r?.elbowL??0)
    }
    arm.quaternion.identity()
    forearm.quaternion.identity()
    forearm.rotation.set(-.14*Math.abs(shift),.13*shift,0)
    if(social) gestureJoint(social,-1,arm,forearm,null,freeHand,palm.length())
    const counter=health?.counter
    cigarette.visible=!counter
    if(counter?.guard) {
      counterTorso(torso,head,counter)
      counterJoints(counter,-1,arm,forearm,palm)
      counterSleeve(counter,1,shoulder,elbow,hand.position,torso)
      hand.position.x-=.03*counter.guard
    }
    upper(shoulder,elbow)
    lower(elbow,hand.position)
    if(hit && (health.punchFall || stand>=.85)) supportImpact(root,health,hit,torso.position.y,contacts)
    smoke.forEach((cloud,i)=>{
      const t=(phase-5.65-i*.32)/1.88
      cloud.visible=active && day?.exhale && !health?.active && !fall && t>0 && t<1
      if(!cloud.visible) return
      cloud.position.set(-.09*t+.032*Math.sin(7*t+i),.61+t*.49,.305+.29*t)
      cloud.scale.setScalar(.027+.095*t)
      cloud.material.opacity=.31*Math.sin(Math.PI*t)
    })
  }
}

export function createNPC(scene,world) {
  const root=new T.Group(), rollator=new T.Group()
  root.position.set(seat.x,terrain(seat.x,seat.z),seat.z)
  root.rotation.y=seat.yaw
  rollator.position.copy(root.position)
  rollator.rotation.y=seat.yaw
  scene.add(root,rollator)
  walker(rollator)
  const animate=lady(root)
  const pose={...seat,gait:0,phase:0}
  const health=new NpcHealth(pose,seat,{ignore:rollator,seated:true,personality:personalities.lady})
  health.passSeat=passSeat
  const c=Math.cos(seat.yaw),s=Math.sin(seat.yaw)
  world.add([[-.41,-.32],[.41,-.32],[.41,.71],[-.41,.71]].map(([u,v])=>
    [seat.x+c*u+s*v,seat.z-s*u+c*v]),.98,0,rollator)
  let day=seatedDay(health,world),awake=false,simulated=false
  animate(0,false)
  return {
    health,
    resetDay(seed) {
      day=seatedDay(health,world,seed)
      pose.gaze=0
      pose.activity=null
    },
    update(dt,position,visible,blocked,chunks,session) {
      simulated=true
      attend(health,dt)
      health.update(dt,position,world,visible,blocked,
        !health.active || !chunks || chunks.ready(pose.x,pose.z,1))
      if(health.active || !health.inSeat) pose.gaze=0
      if(inRange(position,pose)) day.update(dt,session)
    },
    draw(dt,position) {
      const distance=Math.hypot(position.x-pose.x,position.z-pose.z)
      root.visible=distance<WORLD.medium
      rollator.visible=Math.hypot(position.x-seat.x,position.z-seat.z)<WORLD.medium
      root.position.set(pose.x,terrain(pose.x,pose.z)+.30*health.fall+health.lift,pose.z)
      root.rotation.set(0,health.impactYaw===null?pose.yaw:health.impactYaw+Math.PI/2,
        1.55*health.fall+health.tumble,'YXZ')
      if(inRange(position,pose)) {
        if(!simulated) day.update(dt)
        animate(day.time,true,health,day)
        awake=true
      } else if(awake && !health.active) {
        animate(0,false,health)
        awake=false
      }
    }
  }
}
