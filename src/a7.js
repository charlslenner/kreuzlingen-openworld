import data from './a7Roads.json' with {type:'json'}
import { a7Elevation } from './a7Height.js'
import { A7 } from './config.js'
import { project, centre, rotation } from './area.js'
import { terrain, datum } from './terrain.js'
import { passages } from './passages.js'

const c=Math.cos(rotation),s=Math.sin(rotation)
export function a7Ground(x,z) {
  const u=x-centre[0],v=z-centre[1]
  const h=a7Elevation(c*u+s*v,c*v-s*u)
  return h===null?null:h-datum
}
const lerp=(a,b,t)=>a+(b-a)*t
const clamp=t=>Math.max(0,Math.min(1,t))
const ease=t=>clamp(t)**2*(3-2*clamp(t))
const key=(x,z)=>Math.floor(x/A7.grid)*65536+Math.floor(z/A7.grid)
const grid=new Map()
const distance=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1])

// Schnitte senkrecht zur Tangente. Derselbe Querschnitt speist Grafik,
// Reifen, Spielgrenze, Ausstieg und die Kollisionen der Seitenwände.
export function roadPoint(f,d=0,h=0) {
  return [f.x-f.dz*d,f.h+h,f.z+f.dx*d]
}
function index(span) {
  const {a,b}=span
  const m=9
  for(let i=Math.floor((Math.min(a.x,b.x)-m)/A7.grid);i<=Math.floor((Math.max(a.x,b.x)+m)/A7.grid);i++)
    for(let j=Math.floor((Math.min(a.z,b.z)-m)/A7.grid);j<=Math.floor((Math.max(a.z,b.z)+m)/A7.grid);j++) {
      const id=i*65536+j
      if(!grid.has(id)) grid.set(id,[])
      grid.get(id).push(span)
    }
}

function build() {
  // Die beiden bisherigen Stadt-Tunnelstücke bleiben bis zu ihrem
  // letzten Querschnitt im Stadtmodell. Die Ost-Röhre rückwärts lesen.
  const [west,east]=passages.filter(p=>p.kind==='motorway')
  const join=(r,p)=>p.findIndex(q=>{
    const [x,z]=project(q),f=r.sections.at(-1)
    return Math.hypot(x-f.x,z-f.z)<.01
  })
  const start=join(west,data.outbound),end=join(east,data.inbound)
  if(start<0||end<0) throw Error('A7-Anschluss im Girsberg prüfen')
  const pts=data.outbound.slice(start).concat(data.inbound.slice(1,end+1))
  const reverse=data.outbound.length-1-start
  const metres=[0]
  for(let i=1;i<pts.length;i++) metres.push(metres[i-1]+distance(pts[i-1],pts[i]))
  const length=metres.at(-1),turn=metres[reverse]
  const off=metres[data.ramps.outbound-start],on=metres[data.ramps.inbound+reverse]
  const ranges=spans=>[...spans.outbound.map(([a,b])=>[metres[Math.max(0,a-start)],metres[b-start]]),
    ...spans.inbound.map(([a,b])=>[metres[a+reverse],metres[Math.min(pts.length-1,b+reverse)]])]
  const tunnels=ranges(data.tunnels),bridges=ranges(data.bridges)
  const first=west.sections.at(-1),last=east.sections.at(-1)
  const n=Math.ceil(length/A7.sample),step=length/n
  const line=[]
  let k=1
  for(let i=0;i<=n;i++) {
    const t=i*step
    while(k<pts.length-1&&metres[k]<t) k++
    const f=(t-metres[k-1])/(metres[k]-metres[k-1])
    const [x,z]=project(pts[k-1].map((v,j)=>lerp(v,pts[k][j],f)))
    const h=a7Ground(x,z)
    if(h===null) throw Error('Höhenlücke auf der A7 bei '+t)
    line.push({x,z,h,s:t})
  }
  // swissALTI3D zeigt über der Röhre die Kuppe und unter einer Brücke
  // die untere Strasse. Zwischen den Auflagern das Längsprofil schliessen.
  line[0].h=first.height()
  line[n].h=last.height()
  const interpolate=(a,b)=>{
    const i=Math.max(0,Math.floor(a/step)),j=Math.min(n,Math.ceil(b/step))
    for(let l=i+1;l<j;l++) line[l].h=lerp(line[i].h,line[j].h,(l-i)/(j-i))
  }
  for(const [a,b] of [...tunnels,...bridges]) interpolate(a-12,b+12)
  // Die vier kurzen Überführungen in Müllheim fehlen in der
  // Brückensignatur. Gegen die Senken im Höhenmodell abgrenzen.
  for(const [x,r] of [[-12137,26],[-12255,39]]) {
    let from
    for(let i=0;i<=n;i++) {
      const v=line[i],dx=c*(v.x-centre[0])+s*(v.z-centre[1])
      if(Math.abs(dx-x)<r) from??=i
      else if(from!==undefined) {
        interpolate((from-1)*step,v.s)
        from=undefined
      }
    }
  }

  // Die generalisierten Kartenlinien auf gleich lange Sehnen verteilen.
  // Auf den engen Rampen die Glättung auf wenige Meter reduzieren.
  const frames=line.map(({s:t},i)=>{
    const ramp=ease((t-off+80)/120)*ease((on+80-t)/120)
    const curve=lerp(6,2,ramp)
    let h=0,x=0,z=0,weight=0,total=0
    for(let j=-16;j<=16;j++) {
      const q=line[Math.min(n,Math.max(0,i+j))]
      const a=Math.exp(-.5*(j/curve)**2),b=Math.exp(-.5*(j/7)**2)
      x+=q.x*a; z+=q.z*a; weight+=a
      h+=q.h*b;total+=b
    }
    x/=weight; z/=weight; h/=total
    const endDistance=Math.min(t,length-t)
    if(endDistance<80) {
      const f=t<turn?first:last,u=ease(endDistance/80)
      x=lerp(f.x+f.dx*endDistance,x,u)
      z=lerp(f.z+f.dz*endDistance,z,u)
      h=lerp(f.height()+.055*endDistance,h,u)
    }
    const tunnel=tunnels.findIndex(([a,b])=>t>=a&&t<=b)
    const mouth=Math.min(...tunnels.map(([a,b])=>Math.max(0,a-t,t-b)))
    const open=ease(mouth/45)
    const w=lerp(west.w,A7.tunnel,ease(endDistance/72))
    const left=lerp(lerp(w,A7.inside,open),A7.ramp,ramp)
    const right=lerp(lerp(w,A7.outside,open),A7.ramp,ramp)
    return {x,z,h,s:t,left,right,w:left,ramp,tunnel}
  })
  const spans=[]
  for(let i=0;i<=n;i++) {
    const f=frames[i],p=frames[Math.max(0,i-1)],q=frames[Math.min(n,i+1)]
    const len=Math.hypot(q.x-p.x,q.z-p.z)
    f.dx=(q.x-p.x)/len
    f.dz=(q.z-p.z)/len
    if(i===0) { f.dx=first.dx;f.dz=first.dz }
    if(i===n) { f.dx=-last.dx;f.dz=-last.dz }
    if(!i) continue
    const span={a:p,b:f,i,end:i===n,tunnel:p.tunnel>=0&&p.tunnel===f.tunnel,
      entrance:p.tunnel>=0&&frames[i-2]?.tunnel===-1,
      exit:f.tunnel>=0&&frames[i+1]?.tunnel===-1}
    spans.push(span)
    index(span)
  }
  const extensions=[]
  for(const path of [west,east]) {
    let a
    for(const f of path.sections) {
      if(f.s<path.entry) continue
      const b={x:f.x,z:f.z,h:f.height(),dx:f.dx,dz:f.dz,left:path.w,right:path.w,ramp:0,
        s:path===west?f.s-path.length:length+path.length-f.s,tunnel:path===west?0:tunnels.length-1}
      if(a) {
        const span={a,b,city:true,tunnel:true,i:Math.round(f.s/1.7)}
        index(span)
        extensions.push(span)
      }
      a=b
    }
  }
  function at(t,d=0) {
    const v=clamp(t/length)*n,i=Math.min(n-1,Math.floor(v))
    const a=frames[i],b=frames[i+1]
    const get=k=>lerp(a[k],b[k],v-i)
    const dx=get('dx'),dz=get('dz'),m=Math.hypot(dx,dz)
    const x=get('x')-dz*d,z=get('z')+dx*d,h=get('h')
    return {x,y:h-terrain(x,z),z,h,dx:dx/m,dz:dz/m,w:get('w'),tunnel:a.tunnel>=0}
  }
  const portals=tunnels.map(([start,end])=>[start,end])
  portals[0][0]=west.entry-west.length
  portals.at(-1)[1]+=east.length-east.entry
  return {length,turn,off,on,step,spans,frames,tunnels,bridges,at,extensions,portals}
}

// Die städtische Szene benötigt beim Start noch keine Autobahngeometrie.
let route
export const a7={
  get route(){ return route??=build() },
  get length(){return this.route.length},
  get turn(){return this.route.turn},
  at(t,d){return this.route.at(t,d)}
}

export function a7Position(x,z) {
  const r2=(x-centre[0])**2+(z-centre[1])**2
  if(r2<840**2) return
  if(!route) route=build()
  const spans=grid.get(key(x,z))
  if(!spans) return
  let best
  for(const span of spans) {
    const {a,b}=span
    const u=(x-a.x)*a.dx+(z-a.z)*a.dz,v=(b.x-x)*b.dx+(b.z-z)*b.dz
    if(u< -1e-6||v< -1e-6) continue
    const t=u/(u+v)
    const d=lerp((z-a.z)*a.dx-(x-a.x)*a.dz,(z-b.z)*b.dx-(x-b.x)*b.dz,t)
    const edge=d>0?lerp(a.right,b.right,t)-d:lerp(a.left,b.left,t)+d
    if(edge< -3 || best&&edge<=best.edge) continue
    best={span,d,edge,h:lerp(a.h,b.h,t),s:lerp(a.s,b.s,t),dx:lerp(a.dx,b.dx,t),dz:lerp(a.dz,b.dz,t)}
  }
  return best
}

// Nur auf Strassenniveau durch die Kreisgrenze. Oberhalb der Röhren
// gilt weiterhin die Stadtgrenze. Die eigentlichen Wände stehen im Raster.
export function motorwayFits(x,z,yaw,w,d,y) {
  const p=a7Position(x,z)
  if(!p || Math.abs(p.h-terrain(x,z)-y)>2.6) return false
  const c=Math.cos(yaw),s=Math.sin(yaw)
  for(const u of [-w,w]) for(const v of [-d,d]) {
    const a=x+c*u+s*v,b=z-s*u+c*v
    if((a7Position(a,b)?.edge??-1)<-.4) return false
  }
  return true
}

export function limitToMotorway(pos,radius) {
  const p=a7Position(pos.x,pos.z)
  if(!p||Math.abs(p.h-terrain(pos.x,pos.z)-pos.y)>3.3) return false
  if(p.edge<radius) {
    const d=(radius-p.edge)*Math.sign(p.d)
    pos.x+=d*p.dz
    pos.z-=d*p.dx
  }
  return true
}

export function motorwayName(p,length=a7.length) {
  const {s,tunnel}=p.span.a
  if(tunnel===0||tunnel===7) return 'A7 · Girsbergtunnel'
  if(tunnel===1||tunnel===6) return 'A7 · Junkholz'
  if(tunnel===2||tunnel===5) return 'A7 · Fuchswies'
  if(tunnel===3||tunnel===4) return 'A7 · Aspiholz'
  if(s>=a7.route.off&&s<=a7.route.on) return 'Müllheim · Anschluss'
  const back=s>a7.turn
  return 'A7 · '+(back?'Kreuzlingen':'Müllheim')+' · '+((back?length-s+670:a7.turn-s)/1000).toFixed(1)+' km'
}
