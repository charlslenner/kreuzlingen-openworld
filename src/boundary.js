import clipping from 'polygon-clipping'
import data from './border.json' with {type:'json'}
import { WORLD } from './config.js'

// Alle Tests arbeiten in denselben gedrehten Szenenmetern wie die Geometrie.
export function boundary(project,origin) {
  if(String(origin)!==String(data.origin)) throw Error('Landesgrenze neu aufbereiten')
  const ring=data.outline.map(project)
  const [cx,cz]=project([0,0])
  const edges=ring.map(([x,z],i)=>{
    const [u,v]=ring[(i+1)%ring.length]
    const dx=u-x,dz=v-z
    return {x,z,dx,dz,n:dx*dx+dz*dz,l:Math.min(x,u),r:Math.max(x,u),t:Math.min(z,v),b:Math.max(z,v)}
  })
  const safeRadius=nearest(cx,cz).d
  function inside(x,z) {
    if((x-cx)**2+(z-cz)**2<safeRadius**2) return true
    let hit=false
    for(const e of edges) if(z>=e.t && z<e.b && x<e.x+e.dx*(z-e.z)/e.dz) hit=!hit
    return hit
  }
  function nearest(x,z) {
    let min=Infinity,u,v
    for(const e of edges) {
      const a=Math.max(0,Math.min(1,((x-e.x)*e.dx+(z-e.z)*e.dz)/e.n))
      const dx=e.x+a*e.dx-x,dz=e.z+a*e.dz-z
      const d=dx*dx+dz*dz
      if(d<min) { min=d;u=dx;v=dz }
    }
    return {d:Math.sqrt(min),u,v}
  }
  function nearby(l,t,r,b) {
    return edges.filter(e=>l<=e.r && r>=e.l && t<=e.b && b>=e.t)
  }
  // SAT für die ganze Fahrzeugfläche, auch an nach innen ragenden Grenzknicken.
  function fits(x,z,yaw,w,d) {
    const c=Math.cos(yaw),s=Math.sin(yaw)
    const a=x-cx,b=z-cz
    if((Math.abs(a*c-b*s)+w)**2+(Math.abs(a*s+b*c)+d)**2>WORLD.radius**2) return false
    const reach=w+d
    if(reach<safeRadius && a*a+b*b<(safeRadius-reach)**2) return true
    if(!inside(x,z)) return false
    for(const e of edges) {
      if(x+reach<e.l||x-reach>e.r||z+reach<e.t||z-reach>e.b) continue
      const u=(e.x-x)*c-(e.z-z)*s,v=(e.x-x)*s+(e.z-z)*c
      const du=e.dx*c-e.dz*s,dv=e.dx*s+e.dz*c
      if(Math.abs(2*u+du)<=2*w+Math.abs(du) && Math.abs(2*v+dv)<=2*d+Math.abs(dv) &&
        Math.abs(u*dv-v*du)<=w*Math.abs(dv)+d*Math.abs(du)) return false
    }
    return true
  }

  function roadParts(road,swiss) {
    const [[x,z],[a,b]]=road.p
    const dx=a-x,dz=b-z,ts=[0,1]
    for(const e of edges) {
      const det=dx*e.dz-dz*e.dx
      if(!det) continue
      const t=((e.x-x)*e.dz-(e.z-z)*e.dx)/det
      const u=((e.x-x)*dz-(e.z-z)*dx)/det
      if(t>0&&t<1&&u>=0&&u<=1) ts.push(t)
    }
    if(ts.length===2) return inside((x+a)/2,(z+b)/2)===swiss?[road]:[]
    ts.sort((a,b)=>a-b)
    const point=t=>t===0?road.p[0]:t===1?road.p[1]:[x+t*dx,z+t*dz]
    const parts=[]
    for(let i=1;i<ts.length;i++) if(ts[i]-ts[i-1]>1e-8 && inside(...point((ts[i]+ts[i-1])/2))===swiss)
      parts.push({...road,p:[point(ts[i-1]),point(ts[i])]})
    return parts
  }
  const clipRoad=road=>roadParts(road,true)
  const exteriorRoad=road=>roadParts(road,false)
  function clipBuilding(house) {
    const {p}=house
    const [x,z]=p[0]
    const xs=p.map(q=>q[0]),zs=p.map(q=>q[1])
    if(!nearby(Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)).length)
      return inside(x,z)?[house]:[]
    if(p.every((q,i)=>{
      const edge=[q,p[(i+1)%p.length]]
      return clipRoad({p:edge})[0]?.p===edge
    })) return [house]
    return clipping.intersection([p],[ring]).map(([outline])=>({...house,p:outline.slice(0,-1)}))
  }
  function containsDisc(x,z,r) {
    return (x-cx)**2+(z-cz)**2<(safeRadius-r)**2 || inside(x,z)&&nearest(x,z).d>=r
  }
  return {ring,edges,safeRadius,inside,nearby,nearest,fits,containsDisc,clipRoad,exteriorRoad,clipBuilding}
}

// Teile ein konvexes Vieleck an einer Geraden. Weitere Komponenten
// (Höhe, UV, Farbe usw.) werden an der Schnittkante interpoliert.
export function split(poly,{x,z,dx,dz}) {
  const left=[],right=[]
  let a=poly.at(-1),u=dx*(a[1]-z)-dz*(a[0]-x)
  for(const b of poly) {
    const v=dx*(b[1]-z)-dz*(b[0]-x)
    if(u*v<0) {
      const p=a.map((n,i)=>n+(b[i]-n)*u/(u-v))
      left.push(p);right.push(p)
    }
    if(v>=0) left.push(b)
    if(v<=0) right.push(b)
    a=b;u=v
  }
  return left.length>=3 && right.length>=3 && !left.every(p=>right.includes(p)) ? [left,right] : [poly]
}
