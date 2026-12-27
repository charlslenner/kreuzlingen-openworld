import data from './a7Roads.json' with {type:'json'}
import scenery from './a7Scenery.json' with {type:'json'}
import { project } from './area.js'
import { a7, a7Ground, a7Position } from './a7.js'

// Ein grober Index für die Böschungen. Geometrie und Höhenabfrage der
// befahrbaren Strecke selbst verwenden die feinen, exakten Querschnitte.
const terrainIndex=new Map()
const key=(i,j)=>i*65536+j
function register(a,b,w) {
  const dx=b.x-a.x,dz=b.z-a.z,den=dx*dx+dz*dz
  if(!den) return
  const piece={a,b,dx,dz,den,w}
  for(let i=Math.floor((Math.min(a.x,b.x)-36)/32);i<=Math.floor((Math.max(a.x,b.x)+36)/32);i++)
    for(let j=Math.floor((Math.min(a.z,b.z)-36)/32);j<=Math.floor((Math.max(a.z,b.z)+36)/32);j++) {
      const k=key(i,j)
      if(!terrainIndex.has(k)) terrainIndex.set(k,[])
      terrainIndex.get(k).push(piece)
    }
}

function survey(x,z,ground) {
  let d=Infinity
  const list=terrainIndex.get(key(Math.floor(x/32),Math.floor(z/32)))
  if(list) for(const {a,b,dx,dz,den,w} of list) {
    const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/den))
    const r=Math.sqrt((x-a.x-t*dx)**2+(z-a.z-t*dz)**2)-w
    d=Math.min(d,r)
    if(ground!=null&&r<22) {
      const height=a.h+(b.h-a.h)*t
      ground=Math.min(ground,height-.52+Math.max(0,r-12)*.68)
    }
  }
  return ground===undefined?d:ground
}
export const roadDistance=(x,z)=>survey(x,z)
export const fieldHeight=(x,z)=>survey(x,z,a7Ground(x,z))

// Bei Brücken liefert das Geländemodell die untere Ebene. Die Stützpunkte
// neben dem Widerlager sowie die Durchfahrtshöhe bestimmen das Modellmass.
function bridgeLevel(a,b) {
  let level=-Infinity
  const count=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/2)
  for(let i=0;i<=count;i++) {
    const t=i/count
    const road=a7Position(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t)
    if(road) level=Math.max(level,road.h+6.5)
  }
  return level
}
function path({p,bridges,id},w,add) {
  const line=p.map(q=>{
    const [x,z]=project(q)
    return {x,z,h:a7Ground(x,z)}
  })
  for(const [l,r] of bridges) {
    const a=line[l],b=line[r]
    const min=bridgeLevel(a,b)
    if(!Number.isFinite(min)) continue
    a.h=Math.max(a.h,min)
    b.h=Math.max(b.h,min)
    for(let i=l+1;i<r;i++) line[i].h=a.h+(b.h-a.h)*(i-l)/(r-l)
  }
  // Beim Abzweig liegt die Kulissenfahrbahn etwas unter dem Fahrbelag.
  // Auch der kartierte Abzweig nach Frauenfeld bleibt hinter der Leitplanke.
  for(let i=0;i<line.length;i++) {
    const f=line[i],a=line[Math.max(0,i-1)],b=line[Math.min(i+1,line.length-1)]
    const len=Math.hypot(b.x-a.x,b.z-a.z)
    f.dx=(b.x-a.x)/len
    f.dz=(b.z-a.z)/len
    const crossing=bridges.some(([l,r])=>i>=l&&i<=r)
    if(!crossing) for(const d of [0,-w,w]) {
      const q=a7Position(f.x-f.dz*d,f.z+f.dx*d)
      if(q) f.h=Math.min(f.h,q.h-.35)
    }
    if(!i||a.h===null||f.h===null) continue
    const deck=bridges.some(([l,r])=>i>l&&i<=r)
    if(!deck) register(a,f,w)
    add(a,f,{deck,w,id})
  }
}

export function prepareLandscape(add) {
  terrainIndex.clear()
  const {frames}=a7.route
  for(let i=0;i<frames.length-1;i+=3)
    register(frames[i],frames[Math.min(i+3,frames.length-1)],frames[i].right)
  for(const road of [...data.scenery,...data.south])
    path(road,road.id.startsWith('main')?4.9:road.id==='feeder'?3.6:2.75,add)
  for(const [i,p] of scenery.bridges.entries())
    path({id:'overpass',p,bridges:[[0,1]]},scenery.bridgeWidths[i]/2,add)
}
