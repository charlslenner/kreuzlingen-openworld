import data from './bridges.json' with {type:'json'}
import { project, roads, centre } from './area.js'
import { WORLD } from './config.js'
import { widths } from './markings.js'
import { terrain } from './terrain.js'

// Ein gemeinsames Querprofil an jedem Stützpunkt, auch im Knick.
// Die Schnittgeraden halbieren den Winkel zwischen den beiden Feldern.
export const bridgeRoads=new Set(),lowBridges=new Set()
const links=new Map(roads.map(r=>[String(r.p),r]))
const grid=new Map()
export const spans=[]
const key=(x,z)=>Math.floor(x/16)*1024+Math.floor(z/16)
for(const {p,kind} of data) {
  const path=p.map(project)
  const parts=path.slice(1).map((q,i)=>links.get(String([path[i],q])))
  if(parts.some(r=>!r||bridgeRoads.has(r))) {
    if(path.some(([x,z])=>Math.hypot(x-centre[0],z-centre[1])<WORLD.radius)) throw Error('Brückenzuordnung prüfen '+p[0])
    continue
  }
  const lengths=parts.map(({p:[[x,z],[u,v]]})=>Math.hypot(u-x,v-z))
  const length=lengths.reduce((s,n)=>s+n,0)
  const a=terrain(...path[0]),b=terrain(...path.at(-1))
  const direction=parts.map(({p:[[x,z],[u,v]]},i)=>[(u-x)/lengths[i],(v-z)/lengths[i]])
  function joint(i,j) {
    if(!direction[j]) return 0
    const [x,z]=direction[i],[u,v]=direction[j]
    return (z*u-x*v)/(1+x*u+z*v)
  }
  // Die Passerelle über dem Gleisfeld hat beide Zugänge auf Gleisniveau.
  // Die sieben Gleisachsen kreuzen sie zwischen Laufmeter 25 und 54.
  const tracks=kind==='footway'&&p[0][0]===864.78
  const arch=kind==='footway'&&p[0][0]===-418.72
  function profile(s) {
    const t=s/length
    let h=a+(b-a)*t
    if(tracks) {
      const r=Math.min(s,length-s,23)
      // Die ersten und letzten drei Meter jeder Rampe ausrunden.
      h+=3.1*(r<3?r*r/6:r>20?20-(23-r)**2/6:r-1.5)/20
    }
    if(arch) h+=.33*4*t*(1-t)
    return h
  }
  let start=0
  for(const [i,road] of parts.entries()) {
    bridgeRoads.add(road)
    const [[x,z],[u,v]]=road.p,n=lengths[i]
    const dx=(u-x)/n,dz=(v-z)/n,w=(widths[kind]??3)/2+(kind==='secondary'?1.3:.15)
    const count=Math.ceil(n/(tracks||arch?1.1:10))
    const levels=Array.from({length:count+1},(_,j)=>profile(start+n*j/count))
    function height(s) {
      const t=s*count/n,j=Math.max(0,Math.min(count-1,Math.floor(t)))
      return levels[j]+(levels[j+1]-levels[j])*(t-j)
    }
    const left=joint(i,i-1),right=joint(i,i+1)
    // Stützstellen zwischen den Verkehrsachsen, in Metern ab Feldanfang.
    const supports=tracks ? (i===0?[12]:i===1?[4,16,27,42]:[]) :
      n>120?[6,25,45,70,94,121]:n>55?(kind==='secondary'?[13,24,51,61]:[10,23,49]):[]
    const guard=tracks||arch||n>35&&kind!=='rail'
    // Vor der südwestlichen Fussbrücke endet die Fahrstrasse im
    // Winkel. Das Geländer beginnt am Ende des ebenen Widerlagers.
    const setback=kind==='footway'&&p[0][0]===-565.13?2.55:0
    const span={x,z,n,w,dx,dz,height,count,kind,left,right,guard,supports,road,setback,
      terminal:i===parts.length-1}
    if(length<35) lowBridges.add(road)
    spans.push(span)
    const margin=w*(1+Math.max(Math.abs(left),Math.abs(right)))
    for(let j=Math.floor((Math.min(x,u)-margin)/16);j<=Math.floor((Math.max(x,u)+margin)/16);j++)
      for(let k=Math.floor((Math.min(z,v)-margin)/16);k<=Math.floor((Math.max(z,v)+margin)/16);k++) {
        const id=j*1024+k
        if(!grid.has(id)) grid.set(id,[])
        grid.get(id).push(span)
      }
    start+=n
  }
}

links.clear()

// Abstand zur unteren Ebene. Das Fahrzeug kann auf oder unter dem Deck
// sein. Eine Abfrage allein nach x/z würde es nach oben teleportieren.
export function deckOffset(x,z) {
  const list=grid.get(key(x,z))
  if(!list) return 0
  let h=0
  for(const f of list) {
    const t=(x-f.x)*f.dx+(z-f.z)*f.dz
    const d=(z-f.z)*f.dx-(x-f.x)*f.dz
    const lo=f.left*d,hi=f.n+f.right*d
    if(t<lo-1e-6||t>hi+1e-6||Math.abs(d)>f.w) continue
    h=Math.max(h,f.height((t-lo)*f.n/(hi-lo))-terrain(x,z))
  }
  return h
}

export function addBridges(owner) {
  for(const {x,z,n,w,dx,dz,height,count,kind,left,right,guard,supports,terminal,setback} of spans) {
    const point=(s,d,h)=>{
      const t=s+d*(left+(right-left)*s/n)
      return [x+t*dx-d*dz,height(s)+h,z+t*dz+d*dx]
    }
    // Kleine Abschnitte behalten die Sichtbarkeit bei Chunk-Wechseln.
    const stations=Array.from({length:count+1},(_,i)=>n*i/count)
    if(setback) stations.splice(1,0,setback)
    for(let i=1;i<stations.length;i++) {
      const a=stations[i-1],b=stations[i]
      const guarded=guard&&a>=setback
      const cell=owner(x+dx*a,z+dz*a)
      cell.streetObjects??=[]
      const solids=[]
      const piers=[]
      for(const s of supports) if(a<=s&&s<b) {
        const [u,top,v]=point(s,0,-.28),base=terrain(u,v)-.18
        if(top-base<.5) continue
        const r=kind==='footway'?.27:.51
        const p=[[u-r,v-r],[u+r,v-r],[u+r,v+r],[u-r,v+r]]
        solids.push({p,base,top,absolute:true})
        piers.push({u,v,top,base,r})
      }
      if(guarded) for(const side of [-1,1]) {
        const d=side*(w-.085)
        const ring=[[a,d-.07],[a,d+.07],[b,d+.07],[b,d-.07]].map(([s,v])=>{
          const [x,,z]=point(s,v,0)
          return [x,z]
        })
        solids.push({p:ring,base:Math.min(height(a),height(b))-.28,top:Math.max(height(a),height(b))+1.03,absolute:true})
      }
      cell.streetObjects.push({absolute:true,solids,draw(batch,lod){
        const quad=(p,color,flip=false)=>batch.triangles(p,[0,1,2,0,2,3],color,flip)
        const band=(l,r,h,color,flip)=>quad([point(a,l,h),point(a,r,h),point(b,r,h),point(b,l,h)],color,flip)
        for(const {u,v,top,base,r} of piers) {
          batch.box(u,(top+base)/2,v,r*2,top-base,r*2,0x9a978e)
          batch.box(u,top-.22,v,1.77*w,.46,r*2+.22,0x858279,Math.atan2(dx,dz))
        }
        band(-w,w,-.009,kind==='rail'?0x847b70:kind==='footway'?0xaca99f:0x606062)
        band(-w,w,-.32,0x777572,true)
        if(kind==='secondary') {
          for(let s=a+1;s<b;s+=6) {
            const end=Math.min(s+2.7,b)
            quad([point(s,-.075,.006),point(s,.075,.006),point(end,.075,.006),point(end,-.075,.006)],0xf1ebdb)
          }
        }
        for(const side of [-1,1]) {
          const d=side*w
          quad([point(a,d,-.32),point(a,d,0),point(b,d,0),point(b,d,-.32)],0x948f86,side>0)
          if(kind==='secondary') band(d*.74-.06,d*.74+.06,.004,0xe4dfca)
          if(guarded) {
            const edge=d-side*.085
            const metal=0x485258
            band(edge-.11,edge+.11,.075,0xc2bdb2)
            for(const h of [.08,.55,1.03]) {
              const panel=[point(a,edge,h-.073),point(a,edge,h),point(b,edge,h),point(b,edge,h-.073)]
              quad(panel,metal)
              quad(panel,metal,true)
              band(edge-.054,edge+.054,h,metal)
            }
            const posts=lod===2?1:Math.ceil((b-a)/1.8)
            for(let j=0;j<posts+(terminal&&i===stations.length-1?1:0);j++) {
              const [x,y,z]=point(a+(b-a)*j/posts,edge,.51)
              batch.box(x,y,z,.084,1.03,.084,metal)
            }
          }
          if(kind==='rail') band(.72*side-.07,.72*side+.07,.004,0x414243)
        }
      }})
    }
  }
}
