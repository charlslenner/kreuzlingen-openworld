import { CatmullRomCurve3, Vector3, MathUtils } from 'three'
import { project, roads } from './area.js'

// Anker in area.json (Ost, Süd). An beiden Portalen endet der Linienzug
// des Kartenimports. Nur die Lücke zwischen diesen beiden Enden ergänzen.
const secondary=roads.filter(r=>r.kind==='secondary')
const same=(a,b)=>a[0]===b[0] && a[1]===b[1]
export const replacedRoads=new Set()
function trace(start,end) {
  const points=[project(start)], target=project(end)
  while(!same(points.at(-1),target)) {
    const next=secondary.find(r=>!replacedRoads.has(r) && same(r.p[1],points.at(-1)))
    if(!next) throw Error('Achse der Bahnunterführung nach Kartenimport prüfen')
    replacedRoads.add(next)
    points.push(next.p[0])
  }
  return points
}
const nodes=[
  ...trace([85.12,-226.07],[-20.61,-267.55]),
  ...trace([-29.11,-305.94],[-93.78,-404.99])
]
const axis=new CatmullRomCurve3(nodes.map(([x,z])=>new Vector3(x,0,z)))
axis.arcLengthDivisions=1200
export const length=axis.getLength()
export const width=4.68, soffit=-.86
const clamp=t=>MathUtils.clamp(t,0,1)

// Stationierung ab CONSTANCIA. Positive Versätze liegen in Fahrtrichtung rechts.
function section(s) {
  const t=clamp(s/length),{x,z}=axis.getPointAt(t)
  const {x:dx,z:dz}=axis.getTangentAt(t)
  return {x,z,dx,dz,s,point:(d=0)=>[x-d*dz,z+d*dx]}
}

// Äusserste Gleise an beiden Trogrändern schneiden. Die Brückenkanten
// stehen quer zur Fahrbahn und umfassen auch den schrägen Gleisverlauf.
function crossings() {
  const stations=[]
  const lo=Math.min(...nodes.map(p=>p[1]))-width-1
  const hi=Math.max(...nodes.map(p=>p[1]))+width+1
  const rails=roads.filter(({kind,p})=>kind==='rail' &&
    Math.min(p[0][1],p[1][1])<=hi && Math.max(p[0][1],p[1][1])>=lo)
  let a=section(0)
  for(let i=1;i<=100;i++) {
    const b=section(length*i/100)
    for(const d of [-width,0,width]) {
      const [x,z]=a.point(d),[u,v]=b.point(d)
      for(const {p:[[l,m],[r,n]]} of rails) {
        const det=(u-x)*(n-m)-(v-z)*(r-l)
        if(!det) continue
        const t=((l-x)*(n-m)-(m-z)*(r-l))/det
        const f=((l-x)*(v-z)-(m-z)*(u-x))/det
        if(t>=0 && t<1 && f>=0 && f<=1) stations.push(a.s+t*(b.s-a.s))
      }
    }
    a=b
  }
  if(!stations.length) throw Error('Gleislage der Unterführung prüfen')
  return [Math.floor(Math.min(...stations)-2),Math.ceil(Math.max(...stations)+2)]
}
export const [entry,exit]=crossings()
export const start=18,end=length-15

// Lokales Spielprofil, keine vermessenen Höhen. Ausrundung an beiden
// Rampenenden, konstante Steigung dazwischen und ebene Durchfahrt.
function ramp(t) {
  const k=.2
  return (t<k ? t*t/(2*k) : t>1-k ? 1-k-(1-t)**2/(2*k) : t-k/2)/(1-k)
}
export function frame(s) {
  const f=section(s)
  const t=clamp(Math.min((s-start)/(entry-start-2),(end-s)/(end-exit-2)))
  f.y=-5.9*ramp(t)
  return f
}

const grid=new Map()
const key=(x,z)=>Math.floor(x/12)*1024+Math.floor(z/12)
export const spans=[]
const sections=[]
for(const stop of [0,start,entry,exit,end,length]) {
  const from=sections.at(-1)?.s??0
  const n=Math.ceil((stop-from)/2.6)
  for(let i=1;i<n;i++) sections.push(frame(from+(stop-from)*i/n))
  sections.push(frame(stop))
}
export const cut=sections.filter(f=>f.s>=start && f.s<=end).map(f=>f.point(-width-.16))
  .concat(sections.filter(f=>f.s>=start && f.s<=end).reverse().map(f=>f.point(width+.16)))

// Dieselben Querschnitte wie im Mesh. Die signierten Abstände von beiden
// Schnitten liefern auch in der Kurve eine stetige Interpolation.
for(let i=1;i<sections.length;i++) {
  const a=sections[i-1], b=sections[i]
  const span={a,b,trench:a.s>=start && b.s<=end,bridge:a.s>=entry && b.s<=exit}
  spans.push(span)
  if(!span.trench) continue
  for(let x=Math.floor((a.x-9)/12);x<=Math.floor((a.x+9)/12);x++)
    for(let z=Math.floor((a.z-9)/12);z<=Math.floor((a.z+9)/12);z++) {
      const id=x*1024+z
      if(!grid.has(id)) grid.set(id,[])
      grid.get(id).push(span)
    }
}

export function roadHeight(x,z,y=0) {
  const list=grid.get(key(x,z))
  if(!list) return 0
  for(let i=0;i<list.length;i++) {
    const {a,b,bridge}=list[i]
    const u=(x-a.x)*a.dx+(z-a.z)*a.dz
    if(u< -1e-8) continue
    const v=(b.x-x)*b.dx+(b.z-z)*b.dz
    if(v< -1e-8) continue
    const t=u/(u+v)
    const lateral=(1-t)*((z-a.z)*a.dx-(x-a.x)*a.dz)+t*((z-b.z)*b.dx-(x-b.x)*b.dz)
    if(Math.abs(lateral)>width+.16) continue
    return bridge && y>=soffit ? 0 : a.y+(b.y-a.y)*t
  }
  return 0
}

// Lokale Neigung entlang der Achsen des Modells, auch bei Schrägfahrt.
export function alignVehicle(vehicle,wheelbase) {
  const {x,y,z}=vehicle.position
  vehicle.pitch=vehicle.bank=0
  if(!grid.has(key(x,z))) return
  const c=Math.cos(vehicle.yaw),s=Math.sin(vehicle.yaw)
  const slope=(dx,dz,span)=>(roadHeight(x+dx*span/2,z+dz*span/2,y)-
    roadHeight(x-dx*span/2,z-dz*span/2,y))/span
  vehicle.pitch=-Math.atan(slope(s,c,wheelbase))
  vehicle.bank=Math.atan(slope(c,-s,.5))
}
