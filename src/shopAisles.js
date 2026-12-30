import { MathUtils } from 'three'
import { STATION, MELEE } from './config.js'
import { angle } from './scooterRoute.js'
import { layout } from './shopLayout.js'
import { SHOP } from './npcRoutineConfig.js'
import { memoryGaze } from './npcMemoryReaction.js'

export const shopGate=Object.freeze({x:0,z:4.9,y:0})
const centre=STATION.pumps[1],edge=STATION.row-STATION.islandLength/2
const {clamp,smoothstep}=MathUtils
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const aisle={...SHOP.aisle,radius:MELEE.radius+.02}
const nodes=[]
function row(z,...xs) {
  for(const x of xs) nodes.push({x,z})
}
// Je zwei Spuren am Eingang, in beiden Hauptgängen und im Vorraum
// vor den Zapfsäulen. Der enge Gang hinter dem Rollwagen führt zur Kasse.
const {counter,coolers,trolley,islands}=layout
const cashier=counter.left-.56
row(counter.z,cashier)
row((counter.back+trolley.front)/2,cashier,-6.43,-5.38,-4,-3,-1.93,-.73)
// Zwei seitliche Ausweichpunkte an der zurückversetzten Kaffeezeile.
// Bei Gegenverkehr im Kühlgang erst zur Bakery treten können.
row(layout.coffee.front+.49,-.08,.56)
row(coolers.front+.44,-5.12,-4.2,-3.1,-1.96,-.76,.14)
row(islands[0].z,-6.08,-5.44,-3.15,-.84,.09)
row(islands[0].front+.37,-6.07,-5,-3.15,-1.65,-.7,.56,1.57)
row(-1.28,-6.15,-4.85,-3.11,-1.73,-.72,.77)
row(-.37,-.79,0,.79)
row(.91,-.79,0,.79)
row(2.3,-3.32,-1.93,-.82,.14,.98,2.54,4.12,5.7)
row(3.66,-3.53,-2.09,-.85,.23,1.29,2.77,4.14,5.8)
row(shopGate.z,-3.55,-2.06,-.88,0,1.29,2.8,4.14,5.8)
row(edge-.52,centre,-2.35,-1.09,.64)
const neighbours=nodes.map(a=>nodes.filter(b=>a!==b && distance(a,b)<=aisle.link))

// Das 13 cm hohe Inselende ist begehbar. Nur die mittlere Insel hat
// vor dem Abfallfach keine Getränkekiste. Keine Freigabe für die Säule.
function floor(x,z) {
  return Math.abs(x-centre)<STATION.islandWidth/2 && z>edge-.5 ?
    .13*smoothstep(z,edge-.5,edge-.28) : 0
}

export function face(p,yaw,dt) {
  p.gait=Math.max(0,p.gait-7*dt)
  p.yaw+=clamp(angle(yaw-p.yaw),-aisle.turn*dt,aisle.turn*dt)
  return Math.abs(angle(yaw-p.yaw))<.06
}

export class ShopAisles {
  constructor(session) {
    this.session=session
    this.world=session.world
    this.edges=new Map()
  }

  blocked(p,x,z) {
    const {people,player,driving,employee,scooterNPC}=this.session
    if(people?.clear && !people.clear(p,x,z,this.session,true)) return true
    const close=(q,radius=.58)=>q && q!==p && Math.abs((p.y??0)-(q.y??0))<1.5 &&
      (q.x-x)**2+(q.z-z)**2<radius**2 && (q.x-x)**2+(q.z-z)**2<(q.x-p.x)**2+(q.z-p.z)**2
    // Auch bei ruhendem Dienst den Abstand aus scooterNPC.pedestrianAt
    // einhalten. Sonst ist beim Rückruf selbst der erste Schritt gesperrt.
    const rider=p===scooterNPC?.health?.pose
    if(!driving && close(player?.position) || close(employee?.health.pose,rider?.65:.58)) return true
    for(const q of people?.obstacles??[]) if(close(q)) return true
    return false
  }

  segment(a,b,avoid,staticOnly=false) {
    const steps=Math.ceil(distance(a,b)/aisle.sample)
    for(let i=1;i<=steps;i++) {
      const x=a.x+(b.x-a.x)*i/steps,z=a.z+(b.z-a.z)*i/steps
      if(avoid?.(x,z) ||
          !this.world.clearBox(x,z,0,aisle.radius,aisle.radius,1.75,null,floor(x,z),staticOnly)) return false
    }
    return true
  }

  // Kleine A*-Suche. Nur die Geometrie der festen Gänge zwischenspeichern.
  // Beim Ausweichen und vor jedem einzelnen Schritt die aktuelle Belegung prüfen.
  route(start,end,avoid) {
    if(avoid?.(end.x,end.z)) return null
    if(this.segment(start,end,avoid)) return [end]
    const open=new Set([start]),cost=new Map([[start,0]]),prev=new Map()
    while(open.size) {
      let best=Infinity,a
      for(const q of open) {
        const f=cost.get(q)+distance(q,end)
        if(f<best) { best=f; a=q }
      }
      if(distance(a,end)<aisle.link && this.segment(a,end,avoid)) {
        const path=[end]
        while(a!==start) { path.push(a); a=prev.get(a) }
        return path.reverse()
      }
      open.delete(a)
      const i=nodes.indexOf(a)
      for(const b of i<0?nodes:neighbours[i]) {
        const d=distance(a,b),g=cost.get(a)+d
        if(d>aisle.link || g>=(cost.get(b)??Infinity)) continue
        if(i<0 || avoid) {
          if(!this.segment(a,b,avoid)) continue
        } else {
          const j=nodes.indexOf(b),key=Math.min(i,j)*nodes.length+Math.max(i,j)
          if(!this.edges.has(key)) this.edges.set(key,this.segment(a,b,null,true))
          if(!this.edges.get(key)) continue
        }
        cost.set(b,g)
        prev.set(b,a)
        open.add(b)
      }
    }
    return null
  }

  walk(health,task,target,dt,speed,occupied) {
    const p=health.pose
    if(task.target!==target || task.blocked===undefined) {
      task.target=target
      task.path=null
      task.blocked=task.retry=0
    }
    if(distance(p,target)<.012) return true
    const blocked=(x,z)=>occupied?.(x,z) || this.blocked(p,x,z)
    const gaze=memoryGaze(health)
    if(gaze?.spacing>.24 && task.memoryAt!==gaze.start && distance(p,gaze)<4) {
      // Genau einmal eine etwas grössere Ausweichdistanz versuchen.
      // Bei einer Engstelle bleiben bisheriger Weg und Pflichtziel gültig.
      task.memoryAt=gaze.start
      const radius=Math.min(.63+.73*gaze.spacing,distance(p,gaze),distance(target,gaze))
      if(radius>.63) {
        const safer=this.route(p,target,(x,z)=>(x-gaze.x)**2+(z-gaze.z)**2<radius**2 || blocked(x,z))
        if(safer) task.path=safer
      }
    }
    if(!task.path?.length && (task.retry-=dt)<=0) {
      task.path=this.route(p,target,task.blocked>=aisle.wait?blocked:null)
      task.retry=aisle.retry
    }
    const q=task.path?.[0]
    if(q) {
      const yaw=Math.atan2(q.x-p.x,q.z-p.z),d=distance(p,q)
      if(d<.012) {
        task.path.shift()
        return false
      }
      if(Math.abs(angle(yaw-p.yaw))>.79) {
        face(p,yaw,dt)
        return false
      }
      const step=Math.min(speed*dt,d),y=p.y
      p.y=floor(p.x+step*Math.sin(yaw),p.z+step*Math.cos(yaw))
      if(health.move(dt,yaw,step/dt,this.world,blocked)) {
        if(step>=d) task.path.shift()
        task.blocked=0
        return false
      }
      p.y=y
    }
    p.gait=Math.max(0,p.gait-6*dt)
    task.blocked+=dt
    if(q && task.blocked>=aisle.wait) task.path=null
    return false
  }
}
