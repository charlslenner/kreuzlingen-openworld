import fs from 'node:fs'
import clipping from 'polygon-clipping'
import { box, signedArea } from './seams.mjs'
import { origin } from './tiles.mjs'

const round=n=>Math.round(n*100)/100
const area=p=>Math.abs(signedArea(p))

// Sample the top of the actual wall at both ends of each window bay.
// A low extension must not hide the windows of the main building.
function facadeHeights(p,v,wall) {
  return p.map(([x,z],i)=>{
    const [u,w]=p[(i+1)%p.length],dx=u-x,dz=w-z,len=Math.hypot(dx,dz)
    const n=Math.floor(len/2.9)
    if(!n) return 0
    const edges=[]
    for(let j=0;j<wall.length;j+=3) for(let k=0;k<3;k++) {
      const [a,b,h]=v[wall[j+k]],[c,d,y]=v[wall[j+(k+1)%3]]
      if(Math.abs((a-x)*dz-(b-z)*dx)>.04*len || Math.abs((c-x)*dz-(d-z)*dx)>.04*len) continue
      const t=((a-x)*dx+(b-z)*dz)/len,r=((c-x)*dx+(d-z)*dz)/len
      if(t<r) edges.push({t,r,h,y})
      else if(r<t) edges.push({t:r,r:t,h:y,y:h})
    }
    let limit=Infinity
    for(let j=0;j<n;j++) for(const offset of [-.8,0,.8]) {
      const at=(j+.5)*len/n+offset
      let top=0
      for(const {t,r,h,y} of edges)
        if(t<=at && r>=at) top=Math.max(top,h+(y-h)*(at-t)/(r-t))
      limit=Math.min(limit,top)
    }
    return round(limit)
  })
}

// The swisstopo CityGML 2.0 export contains a solid AND triangulated
// semantic surfaces. Read only the latter to keep the roof overhangs.
export function model(xml) {
  const terrain=Number(xml.match(/name="GELAENDEPUNKT">\s*<gen:value>([^<]+)/)?.[1])
  if(!Number.isFinite(terrain)) return
  const ground=[],v=[],wall=[],roof=[],indices=new Map()
  for(const [,kind,body] of xml.matchAll(/<bldg:(\w+Surface) [^>]*>([\s\S]*?)<\/bldg:\1>/g)) {
    for(const [,list] of body.matchAll(/<gml:posList>([^<]+)/g)) {
      const xyz=list.trim().split(/\s+/).map(Number)
      if(xyz.length!==12) throw Error('CityGML ohne Triangulierung')
      const triangle=[]
      for(let i=0;i<9;i+=3) {
        const x=round(xyz[i]-origin[0]), z=round(origin[1]-xyz[i+1])
        const y=Math.max(-.06,round(xyz[i+2]-terrain))
        if(kind==='GroundSurface') triangle.push([x,z])
        else {
          const point=[x,z,y], key=String(point)
          if(!indices.has(key)) { indices.set(key,v.length); v.push(point) }
          triangle.push(indices.get(key))
        }
      }
      if(kind==='GroundSurface') ground.push([triangle])
      else if(new Set(triangle).size===3)
        (kind==='RoofSurface'?roof:wall).push(...triangle)
    }
  }
  if(!wall.length || !roof.length || !ground.length) return
  const rings=clipping.union(...ground)
  if(rings.length!==1 || rings[0].length!==1) return
  const p=rings[0][0].slice(0,-1)
  const h=Math.max(...v.map(pt=>pt[2]))
  if(area(p)<3 || h<2) return
  const eave=Math.min(...roof.map(i=>v[i][2]))
  const egid=xml.match(/name="EGID">\s*<gen:value>(\d+)</)?.[1]
  return {egid,p,h,eave,facades:facadeHeights(p,v,wall),v,wall,roof}
}

export async function* members(path,radius) {
  let tail=''
  for await(const data of fs.createReadStream(path,{encoding:'utf8',highWaterMark:2**21})) {
    const parts=(tail+data).split('</bldg:Building>')
    tail=parts.pop()
    for(const xml of parts) {
      const pt=xml.match(/<gml:posList>(\S+) (\S+)/)
      if(pt && Math.hypot(pt[1]-origin[0],pt[2]-origin[1])<radius+150) yield xml
    }
  }
  if(!tail.includes('</core:CityModel>')) throw Error('CityGML unvollständig')
}

function overlap(a,b) {
  const [l,t,r,d]=box(a), [L,T,R,D]=box(b)
  if(r<=L || d<=T || R<=l || D<=t) return 0
  return clipping.intersection([a],[b]).reduce((sum,[ring])=>sum+area(ring),0)
}

// Replace whole groups of overlapping footprints. If a generalised outline
// straddles the test boundary, keep the entire group on its original LOD.
export async function city(paths,base,radius,egids) {
  const candidates=base.buildings.filter(b=>b.p.some(pt=>Math.hypot(...pt)<radius+150))
  const models=[]
  for(const path of paths) for await(const xml of members(path,radius)) {
    const m=model(xml)
    if(!m || egids && !egids.has(m.egid)) continue
    const [l,t,r,b]=box(m.p)
    if(Math.hypot((l+r)/2,(t+b)/2)>radius) continue
    if([base.shop,base.canopy].some(s=>overlap(s.p,m.p)>1)) continue
    const matches=candidates.filter(c=>overlap(c.p,m.p)>.12*Math.min(area(c.p),area(m.p)))
    if(matches.length) models.push({m,matches})
  }
  let changed=true
  while(changed) {
    changed=false
    for(const c of candidates) {
      const parts=models.filter(entry=>entry.matches.includes(c))
      if(!parts.length) continue
      const covered=parts.reduce((sum,{m})=>sum+overlap(c.p,m.p),0)
      if(covered<area(c.p)*.55) {
        for(const part of parts) models.splice(models.indexOf(part),1)
        changed=true
      }
    }
  }
  // Coordinates instead of array indices so a reordered base import is safe.
  const replaced=[...new Set(models.flatMap(entry=>entry.matches))].map(c=>c.p)
  return {replaced,models:models.map(entry=>entry.m)}
}
