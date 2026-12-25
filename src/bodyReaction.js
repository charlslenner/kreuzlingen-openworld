import { MathUtils } from 'three'

// Die Wurzel bleibt kollisionsgeführt. Für nahe Treffer folgen die
// Gelenkwinkel einem gedämpften Federpendel mit anatomischen Anschlägen.
const channels=[
  ['lean',-.36,.39],['twist',-.55,.55],['tilt',-.35,.35],['head',-.64,.64],
  ['shoulderL',-.46,.89],['shoulderR',-.46,.89],['elbowL',0,1.12],['elbowR',0,1.12],
  ['hipL',-.34,.47],['hipR',-.34,.47],['kneeL',0,.78],['kneeR',0,.78]
]
const active=new WeakMap()
export function stopReaction(npc) {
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
export function animateReaction(npc,world,dt,viewer,visible) {
  const r=npc.reaction
  if(!r) return
  r.age+=dt
  const p=npc.pose
  if(r.age>=1.16) return stopReaction(npc)
  if(r.age<.25 && !r.pool && (viewer.x-p.x)**2+(viewer.z-p.z)**2<24**2 && visible(p)) {
    if(!active.has(world)) active.set(world,new Set())
    const pool=active.get(world)
    if(pool.size<4) {
      pool.add(npc)
      r.pool=pool
    }
  }
  const fade=1-MathUtils.smoothstep(r.age,.52,1.16)
  r.guard=npc.hp && !npc.impulse?.down ? MathUtils.smoothstep(r.age,.07,.21)*fade : 0
  if(!r.pool) return
  r.weight=fade*MathUtils.smoothstep(r.age,0,.045)
  const steps=Math.max(1,Math.ceil(dt*90)),h=dt/steps
  for(let j=0;j<steps;j++) for(let i=0;i<channels.length;i++) {
    const [key,lo,hi]=channels[i]
    const spring=i<4?85:54
    r.velocity[i]-=h*(spring*r[key]+9.1*r.velocity[i])
    const q=r[key]+h*r.velocity[i]
    r[key]=MathUtils.clamp(q,lo,hi)
    if(q!==r[key]) r.velocity[i]*=-.14
  }
  const flight=npc.impulse
  if(flight && flight.down && !npc.lift && flight.elapsed>.24 && !r.landed) {
    r.landed=true
    r.velocity[0]+=2
    r.velocity[10]+=3
    r.velocity[11]+=1.5
  }
}
