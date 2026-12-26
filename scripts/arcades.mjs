import clipping from 'polygon-clipping'
import { gradingBuildings as buildings, roads, centre, project } from '../src/area.js'
import { WORLD } from '../src/config.js'
import { inside } from './seams.mjs'
import { replacedRoads } from '../src/underpass.js'

// Einzelne generische Vollkörper überdecken in der Karte ganze Wege.
// Nur bei echter Überschneidung der Achse den Durchgang im EG ausnehmen.
// Die oberen Geschosse und alle individuell modellierten Häuser bleiben.
export function arcades(bridges) {
  const upper=new Set()
  for(const {p} of bridges) for(let i=1;i<p.length;i++)
    upper.add(String([project(p[i-1]),project(p[i])]))
  const links=new Map()
  function nearby(l,t,r,b,fn) {
    for(let i=Math.floor(l/32);i<=r/32;i++)
      for(let j=Math.floor(t/32);j<=b/32;j++) fn(i*1024+j)
  }
  for(const road of roads) {
    const {p,kind}=road
    if(kind==='rail'||upper.has(String(p))||replacedRoads.has(road)) continue
    const [[x,z],[u,v]]=p
    const n=Math.hypot(u-x,v-z),dx=(u-x)/n,dz=(v-z)/n
    const small=['footway','path','track'].includes(kind)
    const width=small?1:kind==='primary'?4:2.12
    const step=small?.65:1.7
    const point=(s,d)=>[x+s*dx-d*dz,z+s*dz+d*dx]
    const link={small,point,n,cut:[point(-step,width),point(n+step,width),point(n+step,-width),point(-step,-width)]}
    nearby(Math.min(x,u)-6,Math.min(z,v)-6,Math.max(x,u)+6,Math.max(z,v)+6,k=>{
      if(!links.has(k)) links.set(k,[])
      links.get(k).push(link)
    })
  }
  const result=[]
  for(const house of buildings) {
    const {p,h,site,frontage,v,solar}=house
    if(site||frontage||v||solar||h<4||String(p[1])===String(project([-128.28,-415.89]))) continue
    if(!p.some(([x,z])=>Math.hypot(x-centre[0],z-centre[1])<=WORLD.radius+5)) continue
    const xs=p.map(q=>q[0]),zs=p.map(q=>q[1])
    const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...zs),bottom=Math.max(...zs)
    const near=new Set()
    nearby(left,top,right,bottom,k=>links.get(k)?.forEach(r=>near.add(r)))
    const cuts=[]
    for(const {small,point,n,cut} of near) {
      const count=Math.ceil(n/.5)
      for(let i=0;i<=count;i++) {
        const s=n*i/count
        const [x,z]=point(s,0)
        if(x<left-1||x>right+1||z<top-1||z>bottom+1) continue
        const d=small?.32:.85
        if(!inside(p,[x,z])&&!inside(p,point(s,d))&&!inside(p,point(s,-d))) continue
        cuts.push([cut])
        break
      }
    }
    if(!cuts.length) continue
    const pieces=clipping.difference([p],...cuts)
    if(!pieces.length||pieces.some(part=>part.length>1)) continue
    result.push({key:p.flat().map(v=>Math.round(v*100)).join(),parts:pieces.map(([outline])=>outline.slice(0,-1))})
  }
  return result
}
