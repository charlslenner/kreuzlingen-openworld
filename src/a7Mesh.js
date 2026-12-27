import { Color } from 'three'
import { a7, roadPoint, a7Position } from './a7.js'
import { fieldHeight, roadDistance } from './a7Landscape.js'
import { A7 } from './config.js'
import { drawTunnel } from './a7Tunnels.js'
import { drawSign, signSolids } from './a7Signs.js'

const indices=[0,1,2,0,2,3],lamp=new Color(3.5,3.25,2.7)
const quad=(batch,a,b,c,d,color,flip=false)=>batch.triangles([a,b,c,d],indices,color,flip)
const concrete=0xb0b2b1,steel=0x859094,asphalt=0x535658,white=0xf6f4e9

function strip(batch,a,b,l,r,y,color,flip=false,u=l,v=r) {
  quad(batch,roadPoint(a,l,y),roadPoint(a,r,y),roadPoint(b,v,y),roadPoint(b,u,y),color,flip)
}
function face(batch,a,b,d,e,y,h,color,flip=d>0) {
  quad(batch,roadPoint(a,d,y),roadPoint(b,e,y),roadPoint(b,e,h),roadPoint(a,d,h),color,flip)
}
function barrier(batch,a,b,d,e) {
  const side=Math.sign(d),v=side*.17
  // Die zwei Wellen der Schutzplanke fangen auch bei flachem
  // Sonnenstand das Licht ein. Tragpfosten sitzen auf der Rückseite.
  const ridge=(y,h,x,u,color)=>quad(batch,roadPoint(a,d+v*x,y),roadPoint(b,e+v*x,y),
    roadPoint(b,e+v*u,h),roadPoint(a,d+v*u,h),color,d>0)
  ridge(.395,.445,.5,0,0x6c787e)
  ridge(.445,.56,0,.38,0x9caaaf)
  ridge(.56,.655,.38,0,0x7e8a90)
  ridge(.655,.74,0,.48,0xc4cdd1)
  face(batch,a,b,d+v,e+v,.4,.74,0x687375,d<0)
  strip(batch,a,b,Math.min(d+.48*v,d+v),Math.max(d+.48*v,d+v),.74,0xc0c9cc,false,
    Math.min(e+.48*v,e+v),Math.max(e+.48*v,e+v))
  const angle=Math.atan2(a.dx,a.dz)
  batch.box(...roadPoint(a,d+.96*v,.34),.107,.76,.13,0x727e84,angle)
  if(Math.floor(a.s/20)!==Math.floor(b.s/20))
    batch.box(...roadPoint(a,d-side*.024,.563),.078,.085,.142,lamp,angle)
}

// An der Verzweigung Grüneck beginnt die fahrbare einspurige Rampe.
// Bodenpfeile auf den kurzen Sehnen zeichnen, damit sie auch im Gefälle
// aufliegen. Positive Querabstände zeigen in Fahrtrichtung nach rechts.
function rampArrows(batch,a,b) {
  const {off,turn,on}=a7.route
  for(const [s,d,side] of [[off-260,1.78,1],[off-158,1.78,1],[off-63,1.62,1],
    [turn-70,0,-1],[turn-28,0,-1],[turn+60,0,-1],[on-54,0,-1]]) {
    if(s<a.s||s>=b.s) continue
    const pt=(r,t)=>{
      const {x,h,z}=a7.at(s+r,d+t*side)
      return [x,h+.028,z]
    }
    quad(batch,pt(-4,-.095),pt(-4,.095),pt(.6,.095),pt(.6,-.095),white,side<0)
    quad(batch,pt(.48,-.095),pt(.6,.095),pt(2,.525),pt(2,.291),white,side<0)
    batch.triangles([pt(1.36,-.23),pt(1.38,.78),pt(4.09,1.05)],[0,1,2],white,side<0)
  }
}

export function drawSpan(batch,span) {
  if(span.signOnly) return drawSign(batch,span)
  const start=batch.positions.length
  const {a,b,tunnel,i}=span
  strip(batch,a,b,-a.left,a.right,0,tunnel?0x56585b:asphalt,false,-b.left,b.right)
  const surface=batch.positions.length
  for(const side of [-1,1]) {
    const d=side*(side<0?a.left:a.right),e=side*(side<0?b.left:b.right)
    const line=f=>side*Math.min(f.left-.38,A7.lane-.5*f.ramp)
    const l=line(a),r=line(b)
    strip(batch,a,b,l-.085,l+.085,.016,white,false,r-.085,r+.085)
    if(tunnel) continue
    const edge=d+side*.6,end=e+side*.6
    strip(batch,a,b,Math.min(d,edge),Math.max(d,edge),-.018,0x898679,false,Math.min(e,end),Math.max(e,end))
    face(batch,a,b,edge,end,-2.6,0,0x77765f,side<0)
    barrier(batch,a,b,d,e)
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
  if(tunnel) drawTunnel(batch,span)
  else if(a.s>a7.route.off-275&&a.s<a7.route.on) rampArrows(batch,a,b)
  batch.roadSection?.(span,start,surface)
  if(span.sign) drawSign(batch,span)
}

// Der Pfeiler steht seitlich der befahrbaren Strasse. Die Querung über
// beide Richtungen bleibt als freies Feld zwischen den Stützen erhalten.
function support(batch,a,b,t,w,abutment) {
  const x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t
  if(a7Position(x,z)||!abutment&&roadDistance(x,z)<w+1) return
  const base=(fieldHeight(x,z)??a.h-8)-1.5,h=a.h+(b.h-a.h)*t-.77
  if(h<=base) return
  const angle=Math.atan2(b.x-a.x,b.z-a.z)
  const box=(width,y,height,depth,colour)=>batch.box(x,y,z,width,height,depth,colour,angle)
  box(abutment?2*w+.53:1.24*w,(base+h)/2,h-base,abutment?2.1:1.3,0xa5a6a1)
  box(w*1.92,h-.41,.62,1.71,0x8d9597)
  box(w*1.8,h-.093,.185,1.42,0x51595b)
  if(!abutment) return
  // Anschluss an die seitliche Böschung. Überführungen sind nur bis
  // zum Widerlager kartiert, dahinter fällt der Damm zum Gelände ab.
  const f=t===0?a:b,sign=t===0?-1:1
  const point=(u,d,top)=>{
    const px=f.x+sign*(f.dx*u-f.dz*d),pz=f.z+sign*(f.dz*u+f.dx*d)
    const ground=fieldHeight(px,pz)??base
    return [px,top?f.h+(ground-f.h-.25)*u/24:ground-1.2,pz]
  }
  for(let i=0;i<24;i+=6) {
    const j=i+6
    if([-w-5,0,w+5].some(d=>{
      const [u,,v]=point(j,d,true)
      return !!a7Position(u,v)
    })) break
    quad(batch,point(i,-w,true),point(i,w,true),point(j,w,true),point(j,-w,true),0x777976)
    for(const side of [-1,1]) {
      const d=side*w,e=d+side*6.5
      quad(batch,point(i,d,true),point(i,e,false),point(j,e,false),point(j,d,true),
        i===0?0x818952:0x8c9954,side<0)
    }
  }
}

// Die A7 ist zwischen Kreuzlingen und Müllheim durchgehend befahrbar.
// Die übrigen Anschlüsse liegen ausserhalb der durch Leitplanken begrenzten Fahrbahn.
export function drawSideRoad(batch,{a,b,deck,w,id}) {
  strip(batch,a,b,-w,w,0,0x68696a)
  const length=Math.hypot(a.x-b.x,a.z-b.z),angle=Math.atan2(b.x-a.x,b.z-a.z)
  if(deck) {
    strip(batch,a,b,-w,w,-.77,0x757977,true)
    for(const d of [-w*.63,w*.63]) {
      strip(batch,a,b,d-.29,d+.29,-.94,0x666b69,true)
      for(const u of [-.29,.29]) face(batch,a,b,d+u,d+u,-.94,-.77,0x747d7c,u<0)
    }
  }
  for(const side of [-1,1]) {
    const d=side*w
    strip(batch,a,b,d-side*.36-.065,d-side*.36+.065,.017,0xe1dfd7)
    face(batch,a,b,d,d,deck?-.77:-2.2,0,concrete,side<0)
    if(deck) {
      const edge=d+side*.1
      face(batch,a,b,edge,edge,-.53,-.33,0x7e8585,side<0)
      face(batch,a,b,edge,edge,-.33,.18,0xc7c5bd,side<0)
      face(batch,a,b,edge,edge,.18,.31,0x737d7e,side<0)
      strip(batch,a,b,d-.15,d+.15,.31,0xbcbdb9)
      for(const rise of [.57,1.14]) {
        face(batch,a,b,d,d,rise,rise+.08,steel,side<0)
        face(batch,a,b,d,d,rise,rise+.08,steel,side>0)
      }
      const p=roadPoint(a,d,.74),q=roadPoint(b,d,.74),n=Math.ceil(length/1.72)
      for(let j=0;j<n;j++) {
        const t=j/n
        batch.box(p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1]),p[2]+t*(q[2]-p[2]),
          .08,.96,.079,0x586368,angle)
      }
    }
  }
  if(deck) {
    if(id==='overpass') for(const t of [0,1]) support(batch,a,b,t,w,true)
    const n=Math.ceil(length/23)
    for(let j=1;j<n;j++) support(batch,a,b,j/n,w,false)
  }
}

export function motorwaySolids(world,span,release) {
  const {a,b,city,tunnel}=span
  if(span.sign) signSolids(world,span,release)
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
  release.push(world.add(p,Math.max(a.h,b.h)+1.22,Math.min(a.h,b.h)-.94,null,false,0,true))
}
