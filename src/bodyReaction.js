import { MathUtils } from 'three'
import { IMPACT } from './config.js'

// Die Wurzel bleibt kollisionsgeführt. Für nahe Treffer folgen die
// Gelenkwinkel einem gedämpften Federpendel mit anatomischen Anschlägen.
const channels=[
  ['lean',-.36,.39],['twist',-.55,.55],['tilt',-.35,.35],['head',-.64,.64],
  ['shoulderL',-.46,.89],['shoulderR',-.46,.89],['elbowL',0,1.12],['elbowR',0,1.12],
  ['hipL',-.34,.47],['hipR',-.34,.47],['kneeL',0,.78],['kneeR',0,.78]
]
const active=new WeakMap()
const {clamp,smoothstep}=MathUtils
export function stopReaction(npc) {
  if(npc.reaction?.punch) npc.balance=npc.recoil=0
  npc.reaction?.pool?.delete(npc)
  npc.reaction=null
}
export function beginReaction(npc,dx,dz,spin,power,variant) {
  stopReaction(npc)
  const {yaw}=npc.pose
  const side=Math.cos(yaw)*dx-Math.sin(yaw)*dz
  const back=Math.sin(yaw)*dx+Math.cos(yaw)*dz
  const twist=MathUtils.clamp(side+.7*spin,-1,1)
  const k=variant%3
  const seated=npc.seated && npc.stand<.6
  const load=Math.min(.8,Math.abs(npc.pose.gait??0)*.66)
  const brace=(1-npc.hp/100)*.37+load
  const kick=[back*6-1,twist*8,-side*6-spin*1.3,spin*7+side*4,
    5-4*twist+k,6+4*twist-k,7+k,9-k,1-3*twist,1+3*twist,4-3*twist,4+3*twist]
  for(let i=8;i<12;i++) kick[i]*=seated?.14:1+brace
  kick[0]*=seated?.72:1+load*.35
  kick[3]+=spin*2.3
  const r=npc.reaction={age:0,weight:0,guard:0,velocity:kick.map(v=>v*power),variant}
  for(const [key] of channels) r[key]=0
}

// Faust und Fahrzeug teilen die Federintegration. Die Bewegung der Faust
// wirkt im lokalen Bezug der getroffenen Person (+Z vorne, +X links).
export function punchReaction(npc,variant,dx,dz,spin,power,load) {
  const {yaw}=npc.pose
  const forward=Math.sin(yaw)*dx+Math.cos(yaw)*dz
  const side=Math.cos(yaw)*dx-Math.sin(yaw)*dz
  const twist=clamp(spin+.55*side,-1,1)
  const seated=npc.seated && npc.stand<.8
  const legs=seated?0:1+.38*load
  const shift=clamp(side+.46*twist,-1,1)
  // Kopf und Brust beginnen gemeinsam, das Standbein federt später.
  const kick=[forward*5.6*(seated?.7:1),twist*7.1,-side*5.1-twist,twist*6.4,
    4.1-2.5*twist,4.1+2.5*twist,6.6+2*twist,6.6-2*twist,
    (1.8+1.5*shift)*legs,(1.8-1.5*shift)*legs,(4+2*shift)*legs,(4-2*shift)*legs,
    forward*4.6]
  // Am Bauch klappt die Brust über die Hüfte. Den längeren Stoss
  // des Fusses fangen die Beine stärker ab als die Arme.
  if(variant===6) {
    kick[0]=-forward*5.8
    kick[12]=-forward*3.7
    kick[6]*=1.3
    kick[7]*=1.3
  } else if(variant===7) {
    kick[10]*=1.32
    kick[11]*=1.32
  }
  const old=npc.reaction
  const r=old?.punch?old:{punch:true,velocity:[],weight:0,guard:0,brace:0}
  if(r!==old) stopReaction(npc)
  // Die aktuelle Pose und einen Teil des Drehimpulses übernehmen, auch
  // wenn die alte Reaktion schon ausblendet. Kein Sprung in die Nullpose.
  for(let i=0;i<kick.length;i++) {
    const key=punchChannels[i][0]
    r[key]=(r[key]??0)*r.weight
    r.velocity[i]=clamp(kick[i]*power+(r.velocity[i]??0)*r.weight*IMPACT.carry,-11,11)
  }
  Object.assign(r,{age:0,variant,weight:1,blocked:false,seated,load,simple:false,followUp:r===old,
    travel:0,stepL:0,stepR:0,liftL:0,liftR:0,leadLeft:Math.abs(side)>.12?side>0:variant%2===0,
    initialGuard:r.guard,initialBrace:r.brace,forward,side,twistForce:twist,power})
  npc.reaction=r
  return r
}

const punchChannels=[...channels,['pitch',-.29,.29]]

// Das vordere Bein setzt über, das andere bleibt zunächst am ursprünglichen
// Ort. Die Fusspunkte sind relativ zum bereits verschobenen Becken.
function catchStep(r) {
  const t=r.age/IMPACT.profiles[r.variant].duration
  const early=smoothstep(t,.05,.59),late=smoothstep(t,.37,1.17)
  const path=r.blocked?r.travel:(r.distance??0)
  const a=clamp(early*path-r.travel,-.14,.095)
  const b=clamp(late*path-r.travel,-.14,.095)
  const height=Math.min(.052,.29*path)
  r.stepL=r.leadLeft?a:b
  r.stepR=r.leadLeft?b:a
  r.liftL=height*Math.sin(Math.PI*(r.leadLeft?early:late))
  r.liftR=height*Math.sin(Math.PI*(r.leadLeft?late:early))
}

function support(npc,r) {
  const t=r.age
  if(npc.hp && !r.seated) catchStep(r)
  const catchWeight=smoothstep(t,IMPACT.supportDelay,.19)*(1-smoothstep(t,.29,.62))
  const hold=1-smoothstep(t,0,.19)
  const onset=r.followUp?1:.22+.78*smoothstep(t,0,IMPACT.takeLoad)
  r.weight=onset*(1-smoothstep(t,IMPACT.recover,IMPACT.release))
  r.brace=Math.max(r.initialBrace*hold,catchWeight*Math.min(1,.68+.32*r.load+(r.blocked?.2:0)))
  r.guard=Math.max(r.initialGuard*hold,npc.hp?
    smoothstep(t,.025,.16)*(1-smoothstep(t,.33,.71))*(r.blocked?1:.69+.25*r.load):0)
  if(!r.pool) {
    // Auch ohne Federplatz bleibt die Richtung sichtbar. Keine Integration
    // im Hintergrund und keine nachträgliche Wiederholung des Impulses.
    const pulse=smoothstep(t,0,.085)*(1-smoothstep(t,.085,.36))*r.power
    r.lean=r.forward*.24*pulse
    r.pitch=r.forward*.18*pulse
    r.tilt=-r.side*.23*pulse
    r.twist=r.twistForce*.31*pulse
    r.head=r.twistForce*.26*pulse
    r.kneeL=r.kneeR=r.seated?0:r.brace*.34
  }
  if(r.blocked) {
    // Kein zweiter Schub in die Scheibe. Mit den Armen abstützen und
    // die verbleibende Auslenkung über die Knie aufnehmen.
    r.lean=clamp(r.lean,-.135,.135)
    r.tilt=clamp(r.tilt,-.135,.135)
    r.pitch=clamp(r.pitch,-.16,.16)
  }
}

export function animateReaction(npc,world,dt,viewer,visible) {
  const r=npc.reaction
  if(!r) return
  r.age+=dt
  const p=npc.pose
  if(r.age>=(r.punch?IMPACT.release:1.16)) return stopReaction(npc)
  const near=(viewer.x-p.x)**2+(viewer.z-p.z)**2<24**2
  if(r.punch && r.pool && !near) {
    r.pool.delete(npc)
    r.pool=null
  }
  if(r.age<.25 && !r.pool && !r.simple && near && visible(p)) {
    if(!active.has(world)) active.set(world,new Set())
    const pool=active.get(world)
    if(pool.size<4) {
      pool.add(npc)
      r.pool=pool
    }
  }
  if(!r.punch) {
    const fade=1-smoothstep(r.age,.52,1.16)
    r.guard=npc.hp && !npc.impulse?.down ? smoothstep(r.age,.07,.21)*fade : 0
    if(!r.pool) return
    r.weight=fade*smoothstep(r.age,0,.045)
  } else if(!r.pool) {
    r.simple=true
    return support(npc,r)
  }
  const joints=r.punch?punchChannels:channels
  const steps=Math.max(1,Math.ceil(dt*90)),h=dt/steps
  for(let j=0;j<steps;j++) for(let i=0;i<joints.length;i++) {
    const [key,lo,hi]=joints[i]
    const legs=r.punch && i>=8 && i<12
    const step=legs?clamp(r.age-dt+(j+1)*h-IMPACT.supportDelay,0,h):h
    if(!step) continue
    const spring=r.punch?(legs?56:i===12?138:i<4?104:69):(i<4?85:54)
    const damping=r.punch?(legs?11:13):9.1
    r.velocity[i]-=step*(spring*r[key]+damping*r.velocity[i])
    const q=r[key]+step*r.velocity[i]
    r[key]=MathUtils.clamp(q,lo,hi)
    if(q!==r[key]) r.velocity[i]*=-.14
  }
  if(r.punch) return support(npc,r)
  const flight=npc.impulse
  if(flight && flight.down && !npc.lift && flight.elapsed>.24 && !r.landed) {
    r.landed=true
    r.velocity[0]+=2
    r.velocity[10]+=3
    r.velocity[11]+=1.5
  }
}
