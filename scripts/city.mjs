import fs from 'node:fs'
import clipping from 'polygon-clipping'
import { box, signedArea } from './seams.mjs'
import { origin } from './tiles.mjs'

const round=n=>Math.round(n*100)/100
const area=p=>Math.abs(signedArea(p))

// Sample the top of the actual wall at both ends of each window bay.
// A low extension must not hide the windows of the main building.
function facadeHeights(p,v,wall,continuous=false) {
  return p.map(([x,z],i)=>{
    const [u,w]=p[(i+1)%p.length],dx=u-x,dz=w-z,len=Math.hypot(dx,dz)
    const n=Math.floor(len/2.9)
    if(!n) return 0
    const edges=[]
    for(let j=0;j<wall.length;j+=3) for(let k=0;k<3;k++) {
      const [a,b,h]=v[wall[j+k]],[c,d,y]=v[wall[j+(k+1)%3]]
      if(Math.abs((a-x)*dz-(b-z)*dx)>.04*len || Math.abs((c-x)*dz-(d-z)*dx)>.04*len) continue
      if(continuous) {
        const [u,w]=v[wall[j+(k+2)%3]]
        if(Math.abs((u-x)*dz-(w-z)*dx)>.04*len) continue
      }
      const t=((a-x)*dx+(b-z)*dz)/len,r=((c-x)*dx+(d-z)*dz)/len
      if(t<r) edges.push({t,r,h,y,j})
      else if(r<t) edges.push({t:r,r:t,h:y,y:h,j})
    }
    let limit=Infinity
    for(let k=0;k<n;k++) for(const offset of continuous?[-.84,-.42,0,.42,.84]:[-.8,0,.8]) {
      const at=(k+.5)*len/n+offset
      let top=0
      const spans=[]
      for(const {t,r,h,y,j} of edges) {
        if(t>at || r<at) continue
        const height=h+(y-h)*(at-t)/(r-t)
        if(!continuous) top=Math.max(top,height)
        else {
          const last=spans.at(-1)
          if(last?.j===j) {
            last.low=Math.min(last.low,height)
            last.high=Math.max(last.high,height)
          } else spans.push({j,low:height,high:height})
        }
      }
      // Ein rückversetztes Obergeschoss oder ein freier Giebel über
      // einem Anbau darf keine Fenster in den freien Raum setzen.
      if(continuous) for(const {low,high} of spans.sort((a,b)=>a.low-b.low)) {
        if(low>top+.01) break
        top=Math.max(top,high)
      }
      limit=Math.min(limit,top)
    }
    return round(limit)
  })
}

// Gerundete Grunddreiecke können an gemeinsamen Kanten zentimeterschmale,
// lange Spitzen bilden. Nur den unmittelbar zurücklaufenden Teil entfernen.
function cleanRing(ring) {
  const p=ring.map(q=>q.map(round))
  for(let i=0;i<p.length && p.length>=3;) {
    const [x,z]=p[i],[l,t]=p.at(i-1),[r,b]=p[(i+1)%p.length]
    const dx=l-x,dz=t-z,ux=r-x,uz=b-z
    const n=Math.hypot(dx,dz),m=Math.hypot(ux,uz)
    if(!n || !m || (dx*ux+dz*uz>.99*n*m && Math.abs(dx*uz-dz*ux)<.02*Math.max(n,m))) {
      p.splice(i,1)
      i=0
    } else i++
  }
  return p
}

// The swisstopo CityGML 2.0 export contains a solid AND triangulated
// semantic surfaces. Read only the latter to keep the roof overhangs.
export function model(xml,{district=false}={}) {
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
  let rings=clipping.union(...ground)
  // Auf Zentimeter gerundete Teilflächen können an einer geteilten
  // Kante schmale Splitter hinterlassen. Keine echten Innenhöfe füllen.
  if(district) {
    rings=rings.filter(([p])=>area(p)>.001)
    if(rings.length===1) rings[0]=rings[0].filter(p=>area(p)>.01)
  }
  if(rings.length!==1 || rings[0].length!==1) return
  let p=rings[0][0].slice(0,-1)
  if(district) {
    p=cleanRing(p)
    if(p.length<3 || new Set(p.map(String)).size!==p.length) return
  }
  const h=Math.max(...v.map(pt=>pt[2]))
  if(area(p)<3 || h<2) return
  const eave=Math.min(...roof.map(i=>v[i][2]))
  const egid=xml.match(/name="EGID">\s*<gen:value>(\d+)</)?.[1]
  const building={egid,p,h,eave,facades:facadeHeights(p,v,wall,district),v,wall,roof}
  if(district) building.surveyLevel=terrain
  return building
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
