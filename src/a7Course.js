import { CatmullRomCurve3, Vector3 } from 'three'
import roads from './a7Roads.json' with {type:'json'}
import { A7 } from './config.js'
import { a7, a7Position } from './a7.js'
import { project } from './area.js'
import { passages } from './passages.js'
import { terrain, worldY } from './terrain.js'

// Eine durchgehende Stationierung von der Zollzufahrt bis zur Gegenfahrbahn.
// Die Station 0 liegt wie bei a7.at am Ende des bestehenden Westtunnels.
const grid=new Map(),key=(i,j)=>i*65536+j
const clamp=x=>Math.max(0,Math.min(1,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
const range=(v,d=0)=>Math.floor((v+d)/A7.grid)

function index(a,b,w) {
  for(let i=range(Math.min(a.x,b.x),-5);i<=range(Math.max(a.x,b.x),5);i++)
    for(let j=range(Math.min(a.z,b.z),-5);j<=range(Math.max(a.z,b.z),5);j++) {
      const id=key(i,j)
      if(!grid.has(id)) grid.set(id,[])
      grid.get(id).push({a,b,w})
    }
}

function approach(path,back) {
  const dir=back?-1:1,join=back?a7.length:0
  const road=back?roads.inbound.slice().reverse():roads.outbound
  const stop=road.findIndex(([x,z])=>{
    const [u,v]=project([x,z]),f=path.sections[0]
    return Math.hypot(u-f.x,v-f.z)<.01
  })
  if(stop<1) throw Error('A7-Anschluss vor dem Girsberg prüfen')
  // Dieselben Querstücke wie bei der Kontrollfahrt ab Zoll auslassen.
  const skips=back?[-500.55,-497.72,-477.43,-474.98]:[-483.54,-511.97]
  const points=road.slice(0,stop+1).filter(([x])=>!skips.includes(x)).map(project)
  const curve=new CatmullRomCurve3(points.map(([x,z])=>new Vector3(x,0,z)))
  curve.arcLengthDivisions=points.length*32
  const n=Math.ceil(curve.getLength()/2),step=curve.getLength()/n
  const head=join-dir*path.length,end=head-dir*curve.getLength()
  const frames=curve.getSpacedPoints(n).map(({x,z},i,all)=>{
    const prev=all[Math.max(0,i-1)],next=all[Math.min(n,i+1)]
    const d=Math.hypot(next.x-prev.x,next.z-prev.z)
    const dx=dir*(next.x-prev.x)/d,dz=dir*(next.z-prev.z)/d
    return {x,z,dx,dz,h:terrain(x,z),s:end+dir*step*i}
  })
  frames.pop()
  for(const f of path.sections) frames.push({x:f.x,z:f.z,h:f.height(),s:head+dir*f.s,dx:f.dx*dir,dz:f.dz*dir})
  const entry=n+path.sections.findIndex(f=>f.s===path.entry)
  for(let i=0;i<entry;i++) {
    if(back) index(frames[i+1],frames[i],path.w)
    else index(frames[i],frames[i+1],path.w)
  }
  // Auf den Zu- und Ausfahrten am Kreisel die bestehende Testspur halten.
  // Danach zur Mittellage des gewählten Fahrstreifens überblenden.
  function at(s,lane) {
    const distance=(s-end)*dir
    const d=lane*A7.lane*.5*smooth((distance-355)/105)
    let lo=0,hi=frames.length-1
    while(hi-lo>1) {
      const m=(lo+hi)>>1
      if(dir*(s-frames[m].s)>=0) lo=m
      else hi=m
    }
    const a=frames[lo],b=frames[hi],k=clamp((s-a.s)/(b.s-a.s))
    const get=name=>a[name]+(b[name]-a[name])*k
    const len=Math.hypot(get('dx'),get('dz')),dx=get('dx')/len,dz=get('dz')/len
    const x=get('x')-dz*d,z=get('z')+dx*d
    const ground=terrain(x,z),h=lo<n?ground:get('h')
    return {x,z,h,y:h-ground,dx,dz,w:path.w,tunnel:dir*(s-head)>=path.entry}
  }
  return {at,end}
}

function cityPosition(x,z) {
  const list=grid.get(key(range(x),range(z)))
  if(!list) return
  for(const {a,b,w} of list) {
    const u=(x-a.x)*a.dx+(z-a.z)*a.dz,v=(b.x-x)*b.dx+(b.z-z)*b.dz
    if(u< -1e-6||v< -1e-6) continue
    const k=u/(u+v)
    let dx=a.dx+(b.dx-a.dx)*k,dz=a.dz+(b.dz-a.dz)*k
    const len=Math.hypot(dx,dz)
    dx/=len
    dz/=len
    const d=(z-a.z-k*(b.z-a.z))*dx-(x-a.x-k*(b.x-a.x))*dz
    if(Math.abs(d)<=w) return {dx,dz,d,edge:w-Math.abs(d),s:a.s+k*(b.s-a.s),h:a.h+k*(b.h-a.h)}
  }
}

let tracks
function build() {
  const {length,turn,off,on,portals}=a7.route
  const [west,east]=passages.filter(r=>r.kind==='motorway')
  const out=approach(west,false),back=approach(east,true)
  // Jeweils auf der Geraden in der Schweiz. Der gemeinsame Schnitt in
  // Müllheim liegt zwischen den beiden Kurven unter den A7-Brücken.
  const start=out.end+111,split=turn+55,finish=back.end-40
  const middle=i=>(portals[i][0]+portals[i][1])/2
  const high=(middle(2)+middle(3))/2
  const low=(middle(4)+middle(5))/2
  function sample(s,lane) {
    if(s<0) return out.at(s,lane)
    if(s>length) return back.at(s,lane)
    const d=lane*A7.lane*.5*smooth(Math.max(off-s,s-on)/180)
    return a7.at(s,d)
  }
  function course(direction,from,to,gates) {
    const distance=to-from
    function at(metres,lane=1) {
      const s=Math.max(out.end,Math.min(back.end,from+metres))
      const p=sample(s,Math.max(-1,Math.min(1,lane)))
      p.s=s
      p.yaw=Math.atan2(-p.dx,-p.dz)
      return p
    }
    const checkpoints=gates.map(([name,s])=>Object.freeze({...at(s-from,0),name,distance:s-from}))
    return Object.freeze({direction,from,to,length:distance,at,
      start:checkpoints[0],finish:checkpoints.at(-1),checkpoints:Object.freeze(checkpoints)})
  }
  return {
    outbound:course('outbound',start,split,[
      ['Autobahnzoll Kreuzlingen',start],['Kreuzlingen Nord',start+360],
      ['Girsberg',middle(0)],['Kreuzlingen Süd',1420],['Junkholz',middle(1)],
      ['Fuchswies',middle(2)],['Seerücken',high],['Aspiholz',middle(3)],
      ['Grüneck',off],['Müllheim',split]
    ]),
    inbound:course('inbound',split,finish,[
      ['Müllheim',split],['Grüneck',on],['Aspiholz',middle(4)],['Seerücken',low],
      ['Fuchswies',middle(5)],['Junkholz',middle(6)],['Kreuzlingen Süd',27043],
      ['Girsberg',middle(7)],['Kreuzlingen Nord',finish-360],['Autobahnzoll Kreuzlingen',finish]
    ])
  }
}

export function a7Course(direction) {
  tracks??=build()
  return tracks[direction]
}

export function a7Station(position) {
  tracks??=build()
  const {x,z}=position
  const p=a7Position(x,z)??cityPosition(x,z)
  if(!p || p.edge<0 || Math.abs(p.h-worldY(position))>1.25) return
  // Die ältere Oströhre ist in der Stadt entgegen der Fahrtrichtung erfasst.
  if(p.span&&p.span.b.s<p.span.a.s) return {...p,dx:-p.dx,dz:-p.dz,d:-p.d}
  return p
}
