import { Color } from 'three'
import { roadPoint, a7Position } from './a7.js'
import { A7 } from './config.js'
import { canvasTexture, panel } from './geometry.js'

const indices=[0,1,2,0,2,3],lamp=new Color(3.5,3.25,2.7)
const quad=(batch,a,b,c,d,color,flip=false)=>batch.triangles([a,b,c,d],indices,color,flip)
const concrete=0xb0b2b1,steel=0x859094,asphalt=0x535658,white=0xf6f4e9

function strip(batch,a,b,l,r,y,color,flip=false,u=l,v=r) {
  quad(batch,roadPoint(a,l,y),roadPoint(a,r,y),roadPoint(b,v,y),roadPoint(b,u,y),color,flip)
}
function face(batch,a,b,d,e,y,h,color,flip=d>0) {
  quad(batch,roadPoint(a,d,y),roadPoint(b,e,y),roadPoint(b,e,h),roadPoint(a,d,h),color,flip)
}
function barrier(batch,a,b,d,e,post) {
  const side=Math.sign(d),v=side*.17
  face(batch,a,b,d,e,.4,.74,steel)
  face(batch,a,b,d+v,e+v,.4,.74,0x687375,d<0)
  face(batch,a,b,d-side*.015,e-side*.015,.56,.62,0xc1c9c9)
  strip(batch,a,b,Math.min(d,d+v),Math.max(d,d+v),.74,0xc0c9cc,false,Math.min(e,e+v),Math.max(e,e+v))
  if(post) batch.box(...roadPoint(a,d+v/2,.38),.12,.76,.13,0x717d82,Math.atan2(a.dx,a.dz))
}

// Wandstreifen und Leuchtflächen bleiben im selben Geometriepuffer.
function tube(batch,a,b,span) {
  const h=span.city?4.86:A7.clearance
  // Der ältere Betontrog hat eine etwas tiefere Decke. Über der
  // Durchfahrt den Höhenversatz beider Röhren lichtdicht schliessen.
  if(!span.city && (a.s===0 || span.end)) {
    const f=a.s===0?a:b
    quad(batch,roadPoint(f,-f.left,4.86),roadPoint(f,f.right,4.86),
      roadPoint(f,f.right,h),roadPoint(f,-f.left,h),0x424648,a.s===0)
  }
  const l=a.left,r=b.left
  strip(batch,a,b,-l,l,h,0x4b5054,true,-r,r)
  for(const side of [-1,1]) {
    const d=l*side,e=r*side
    face(batch,a,b,d,e,-.06,h,0xaeb4b3)
    face(batch,a,b,d-side*.025,e-side*.025,0,.63,0x596468)
    face(batch,a,b,d-side*.026,e-side*.026,.64,.77,0xc69952)
    face(batch,a,b,d-side*.026,e-side*.026,3.22,h,0x737a7c)
    const band=side*2.25
    strip(batch,a,b,band-.14,band+.14,h-.04,0x34373c,true)
    if(span.i%(span.city?5:2)===0) strip(batch,a,b,band-.092,band+.092,h-.065,lamp,true)
    if(span.i%(span.city?16:7)===0) {
      const angle=Math.atan2(a.dx,a.dz)
      batch.box(...roadPoint(a,d-side*.06,1.55),.07,2.9,.042,0x7a8080,angle)
      batch.box(...roadPoint(a,d-side*.105,.87),.09,.12,.08,lamp,angle)
    }
  }
  if(span.entrance||span.exit) {
    const f=span.entrance?a:b,angle=Math.atan2(f.dx,f.dz)
    batch.box(...roadPoint(f,0,h+1.31),14,2.63,1.12,concrete,angle)
    batch.box(...roadPoint(f,0,h+.21),14.2,.36,1.27,0x949c9d,angle)
    batch.box(...roadPoint(f,0,h+2.65),14,.2,1.34,0x838a75,angle)
    for(const side of [-1,1]) {
      batch.box(...roadPoint(f,side*(f.left+1.35),h/2),2.72,h,1.05,concrete,angle)
      // Flügelmauer und begrünter Hang auf der Aussenseite des Portals.
      if(side===1) {
        const outside=span.entrance?-1:1
        const point=(u,d,y)=>{
          const [x,v,z]=roadPoint(f,d,y)
          return [x+u*outside*f.dx,v,z+u*outside*f.dz]
        }
        const p=point(0,6.8,7.8),q=point(9,9,.9)
        quad(batch,point(0,6.8,-1),point(9,9,-1),q,p,concrete,!span.entrance)
        quad(batch,p,q,point(6,20,-2),point(-5,24,-2),0x839353,span.entrance)
      }
    }
  }
}

export function drawSpan(batch,span) {
  const {a,b,tunnel,i}=span
  strip(batch,a,b,-a.left,a.right,0,tunnel?0x55585c:asphalt,false,-b.left,b.right)
  for(const side of [-1,1]) {
    const d=side*(side<0?a.left:a.right),e=side*(side<0?b.left:b.right)
    const line=f=>side*Math.min(f.left-.38,A7.lane-.5*f.ramp)
    const l=line(a),r=line(b)
    strip(batch,a,b,l-.085,l+.085,.016,white,false,r-.085,r+.085)
    if(tunnel) continue
    const edge=d+side*.6,end=e+side*.6
    strip(batch,a,b,Math.min(d,edge),Math.max(d,edge),-.018,0x898679,false,Math.min(e,end),Math.max(e,end))
    face(batch,a,b,edge,end,-2.6,0,0x77765f,side<0)
    barrier(batch,a,b,d,e,true)
    if(side===1&&i%10===0) {
      const angle=Math.atan2(a.dx,a.dz)
      batch.box(...roadPoint(a,d+.25,.54),.15,1.08,.1,white,angle)
      batch.box(...roadPoint(a,d+.25,.88),.16,.22,.12,0x252c30,angle)
      batch.box(...roadPoint(a,d+.25,.88),.07,.14,.13,lamp,angle)
    }
  }
  if(a.ramp<.62) {
    // Die Sehnen sind kürzer als ein Strich. Auf die exakten 6 m
    // schneiden, damit 12 m Lücke auch über Kachelgrenzen erhalten bleiben.
    const from=Math.min(a.s,b.s),to=Math.max(a.s,b.s)
    const start=Math.floor((from+12)/18)*18
    const lo=Math.max(start,from),hi=Math.min(start+6,to)
    if(hi>lo) {
      const at=(s,d)=>{
        const t=(s-a.s)/(b.s-a.s),p=roadPoint(a,d,.018),q=roadPoint(b,d,.018)
        return p.map((v,j)=>v+t*(q[j]-v))
      }
      quad(batch,at(lo,-.078),at(lo,.078),at(hi,.078),at(hi,-.078),white,b.s<a.s)
    }
  }
  if(tunnel) tube(batch,a,b,span)
  if(span.sign) {
    const angle=Math.atan2(a.dx,a.dz)
    for(const d of [-a.left-.26,a.right+.26]) batch.box(...roadPoint(a,d,3.3),.24,6.6,.24,steel,angle)
    batch.box(...roadPoint(a,(a.right-a.left)/2,6.2),a.right+a.left+.9,.28,.18,steel,angle)
    batch.box(...roadPoint(a,0,6.32),6.45,1.98,.24,0x27554a,angle)
  }
}

export function signPanel(mesh,{a,sign:[name,sub]}) {
  if(typeof document==='undefined') return
  const map=canvasTexture(768,232,ctx=>{
    ctx.fillStyle='#00664b'
    ctx.fillRect(0,0,768,232)
    ctx.strokeStyle=ctx.fillStyle='#fcfffa'
    ctx.lineWidth=6
    ctx.strokeRect(7,7,754,218)
    ctx.font='bold 76px Arial'
    ctx.fillText(name,35,101,700)
    ctx.font='bold 62px Arial'
    ctx.fillText(sub,35,190,700)
  })
  panel(mesh,a.x-a.dx*.16,a.h+6.32,a.z-a.dz*.16,6.42,1.95,map,Math.atan2(-a.dx,-a.dz))
}

export function placeSigns(route) {
  const {spans,step,off,turn,length}=route
  for(const [s,name,sub] of [
    [1220,'Kreuzlingen Süd','↑  Müllheim'],
    [4570,'A7   Müllheim','↑  9 km'],
    [off-950,'Müllheim','↗  1 km'],
    [off-380,'Müllheim','↗  400 m'],
    [off-92,'Müllheim','↗  Ausfahrt'],
    [turn-160,'Kreuzlingen','↶  150 m'],
    [turn+51,'A7   Kreuzlingen','←  Einfahrt'],
    [turn+630,'Kreuzlingen','↑  14 km'],
    [length-2040,'Kreuzlingen Süd','↑  Kreuzlingen Nord'],
    [length-1290,'Girsbergtunnel','↑  Kreuzlingen Nord']
  ]) spans[Math.round(s/step)].sign=[name,sub]
}

// Die A7 ist zwischen Kreuzlingen und Müllheim durchgehend befahrbar.
// Die übrigen Anschlüsse liegen ausserhalb der durch Leitplanken begrenzten Fahrbahn.
export function drawSideRoad(batch,{a,b,deck,w,id}) {
  strip(batch,a,b,-w,w,0,0x68696a)
  if(deck) strip(batch,a,b,-w,w,-.77,0x757977,true)
  for(const side of [-1,1]) {
    const d=side*w
    strip(batch,a,b,d-side*.36-.065,d-side*.36+.065,.017,0xe1dfd7)
    face(batch,a,b,d,d,deck?-.77:-2.2,0,concrete,side<0)
    if(deck) {
      face(batch,a,b,d,d,.07,.69,concrete,side<0)
      face(batch,a,b,d,d,.07,.69,concrete)
      const p=roadPoint(a,d,.99),q=roadPoint(b,d,.99)
      batch.limb(p,q,.065,steel)
    }
  }
  if(deck&&id==='overpass') for(const f of [a,b]) {
    if(a7Position(f.x,f.z)) continue
    batch.box(...roadPoint(f,0,-4),w*2+.55,8,1.8,concrete,Math.atan2(f.dx,f.dz))
  }
}

export function motorwaySolids(world,{a,b,city,tunnel},release) {
  if(city) return
  const low=Math.min(a.h,b.h),high=Math.max(a.h,b.h)
  const add=(l,r,u,v,base,top)=>{
    const xz=(f,d)=>[f.x-d*f.dz,f.z+d*f.dx]
    release.push(world.add([xz(a,l),xz(a,r),xz(b,v),xz(b,u)],top,base,null,false,0,true))
  }
  for(const side of [-1,1]) {
    const d=side<0?-a.left:a.right,e=side<0?-b.left:b.right
    add(d,d+.18*side,e,e+.18*side,low-.25,high+(tunnel?A7.clearance:.79))
  }
  if(tunnel) add(-a.left,a.right,-b.left,b.right,low+A7.clearance,high+A7.clearance+.4)
}

export function bridgeSolid(world,{a,b,w},release) {
  const xz=(f,d)=>[f.x-d*f.dz,f.z+d*f.dx]
  const p=[xz(a,-w),xz(a,w),xz(b,w),xz(b,-w)]
  release.push(world.add(p,Math.max(a.h,b.h)+1,Math.min(a.h,b.h)-.77,null,false,0,true))
}
