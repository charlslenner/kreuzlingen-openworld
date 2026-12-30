import { MathUtils } from 'three'
import { MELEE } from './config.js'
import { angle } from './scooterRoute.js'
import { pedestrianFloor } from './pedestrianSafety.js'
import { terrain, worldY } from './terrain.js'

const {clamp}=MathUtils
const directions=[[0,1],[1,0],[0,-1],[-1,0],[1,1],[1,-1],[-1,-1],[-1,1]]

export function face(p,yaw,rate,dt) {
  p.yaw+=clamp(angle(yaw-p.yaw),-rate*dt,rate*dt)
}

// Die Suche darf weder die eigene Ausgangsposition verschieben noch
// Lücken zwischen Kollisionsprüfungen als begehbaren Weg auffassen.
function available(npc,world,blocked,from,x,z) {
  const q=npc.encounter?.player.position
  if(q && (q.x-x)**2+(q.z-z)**2<MELEE.spacing**2 &&
    (q.x-x)**2+(q.z-z)**2<=(q.x-from.x)**2+(q.z-from.z)**2) return
  const y=pedestrianFloor(world,x,z,from.y)
  if(Math.abs(y+terrain(x,z)-(from.y??0)-terrain(from.x,from.z))>MELEE.maxRise) return
  if(npc.clear(world,x,z,blocked,y)) return y
}

export function freeStep(npc,world,blocked,yaw,distance) {
  if(distance<=0) return true
  const p=npc.pose,n=Math.ceil(distance/MELEE.stride)
  const dx=Math.sin(yaw)*distance/n,dz=Math.cos(yaw)*distance/n
  for(let i=1;i<=n;i++)
    if(available(npc,world,blocked,p,p.x+i*dx,p.z+i*dz)===undefined) return false
  return true
}

export function step(npc,world,blocked,yaw,distance,dt) {
  const e=npc.encounter
  if(e) distance=Math.min(distance,MELEE[npc.personality.type].pursue-
    Math.hypot(npc.pose.x-e.homeX,npc.pose.z-e.homeZ))
  if(!(distance>0)) return 0
  const p=npc.pose,n=Math.ceil(distance/MELEE.stride),h=distance/n
  const dx=Math.sin(yaw)*h,dz=Math.cos(yaw)*h
  let i=0
  for(;i<n;i++) {
    const x=p.x+dx,z=p.z+dz,y=available(npc,world,blocked,p,x,z)
    if(y===undefined) break
    p.x=x
    p.z=z
    if('y' in p) p.y=y
  }
  const moved=i*h
  if(!moved) return 0
  // Der Oberkörper bleibt zum Gegner gedreht. Den Schritt im lokalen
  // Koordinatensystem der Figur an die Beinanimation weitergeben.
  if(npc.counter) {
    npc.counter.forward=Math.cos(yaw-p.yaw)
    npc.counter.across=Math.sin(yaw-p.yaw)
  }
  p.phase=(p.phase+moved*5.4)%(2*Math.PI)
  p.gait=Math.min(1,p.gait+dt*10,Math.max(.35,moved/(1.35*dt)))
  return moved
}

// Kleine, örtlich begrenzte A*-Suche erst bei versperrtem Direktweg.
// Eine Diagonale darf keine Ecke abschneiden. Die tatsächliche Bewegung
// prüft jeden Teilschritt nochmals, auch gegen inzwischen bewegte Autos.
function detour(npc,world,blocked,x,z,stop,low) {
  const p=npc.pose,h=MELEE.pathCell
  const start={x:p.x,z:p.z,y:p.y,i:0,j:0,cost:0,score:0}
  const open=[start],seen=new Map([[0,0]])
  let best=start,gap=Math.hypot(x-p.x,z-p.z)
  for(let count=0;open.length && count<MELEE.pathNodes;count++) {
    let next=0
    for(let i=1;i<open.length;i++) if(open[i].score<open[next].score) next=i
    const [node]=open.splice(next,1)
    const d=Math.hypot(x-node.x,z-node.z)
    if(d<=stop+h*.48) {
      // Bei Sicht über die Motorhaube erst auf der freien Seite des
      // Hindernisses anhalten. Blosse Nähe reicht hier nicht aus.
      const e=npc.encounter
      if(!low || e.group.combat.waistClear(npc,x-node.x,z-node.z,
          worldY(e.player.position)+1.34-worldY(node),node)) { best=node; break }
    }
    if(d<gap && !low) { best=node; gap=d }
    for(const [u,v] of directions) {
      const i=node.i+u,j=node.j+v,k=i*512+j
      const cost=node.cost+(u && v?Math.SQRT2:1)*h
      if(seen.get(k)<=cost) continue
      const a=p.x+i*h,b=p.z+j*h
      const y=available(npc,world,blocked,node,a,b)
      if(y===undefined) continue
      if(u && v && (available(npc,world,blocked,node,node.x,b)===undefined ||
                    available(npc,world,blocked,node,a,node.z)===undefined)) continue
      seen.set(k,cost)
      open.push({x:a,z:b,y,i,j,cost,score:cost+1.14*Math.hypot(x-a,z-b),parent:node})
    }
  }
  const path=[]
  for(let n=best;n.parent;n=n.parent) path.push(n)
  return path
}

export function seek(npc,nav,world,blocked,x,z,speed,dt,stop=0,turned=false) {
  const p=npc.pose
  nav.wait=Math.max(0,(nav.wait??0)-dt)
  const distance=Math.hypot(x-p.x,z-p.z)
  const toGo=nav.low?distance:distance-stop
  if(toGo<=.001) return 0
  let yaw=Math.atan2(x-p.x,z-p.z),gap=toGo
  if(nav.path?.length && Math.hypot(nav.x-x,nav.z-z)>1 && !nav.wait) nav.path=null
  if(!nav.path?.length && !nav.wait && (nav.low || nav.jammed || !freeStep(npc,world,blocked,yaw,Math.min(gap,.27)))) {
    nav.wait=MELEE.repath
    nav.x=x
    nav.z=z
    nav.path=detour(npc,world,blocked,x,z,stop,nav.low)
  }
  while(nav.path?.length) {
    const point=nav.path.at(-1)
    gap=Math.hypot(point.x-p.x,point.z-p.z)
    if(gap<.045) { nav.path.pop(); gap=toGo; continue }
    yaw=Math.atan2(point.x-p.x,point.z-p.z)
    break
  }
  const rate=MELEE[npc.personality.type].turn
  if(!npc.encounter || distance>2 || nav.path?.length) {
    if(!turned) face(p,yaw,rate,dt)
    if(Math.abs(angle(yaw-p.yaw))>1.05) return 0
  }
  const moved=step(npc,world,blocked,yaw,Math.min(gap,speed*dt),dt)
  nav.jammed=!moved
  if(!moved) nav.path=null
  return moved
}

function reached(npc) {
  npc.trail.pop()
  npc.returnRoute=null
  if(npc.trail.length===1 && npc.exitSide) npc.inSeat=true
}

// Dem tatsächlichen Hinweg rückwärts folgen. Auch bei der Rückkehr
// bleiben die Spielfigur und inzwischen parkierte Autos Hindernisse.
export function followTrail(npc,dt,world,blocked,player) {
  const {pose:p,trail}=npc
  const occupied=npc.neighbours?(x,z)=>blocked?.(x,z) ||
    (x-player.x)**2+(z-player.z)**2<MELEE.spacing**2 &&
    (x-player.x)**2+(z-player.z)**2<=(p.x-player.x)**2+(p.z-player.z)**2:blocked
  if(trail.length===1 && npc.inSeat && npc.passSeat?.(dt,world,occupied,player)) return
  const [x,z,yaw]=trail.at(-1)
  const gap=Math.hypot(x-p.x,z-p.z)
  if(gap<=.001 && trail.length===1) {
    if(!npc.clear(world,x,z,occupied)) return
    p.x=x
    p.z=z
    face(p,yaw,8,dt)
    if(npc.seated) npc.stand=Math.max(0,npc.stand-dt*2.5)
    if(Math.abs(angle(yaw-p.yaw))<.025 && (!npc.seated || !npc.stand)) {
      p.yaw=yaw
      npc.resume()
    }
    return
  }
  if(gap<.055 && trail.length>1) return reached(npc)
  // Besetzte Zwischenpunkte überspringen. Den Zugang zum Rollator
  // und den Sitz selbst muss die Dame dagegen wirklich erreichen.
  if(trail.length>(npc.exitSide?2:1) && !npc.clear(world,x,z,occupied)) return reached(npc)
  const nav=npc.returnRoute??={stopped:0}
  const moved=seek(npc,nav,world,occupied,x,z,MELEE.returnSpeed,dt)
  nav.stopped=moved?0:nav.stopped+dt
  if(nav.stopped>MELEE.blocked && !npc.seated) {
    if(trail.length>1) reached(npc)
    // Ein längs parkierter Lieferwagen kann auch die letzten Meter
    // belegen. Den Alltag vom letzten freien Schritt aus fortsetzen.
    else if(npc.clear(world,p.x,p.z,occupied)) npc.resume()
  }
}
