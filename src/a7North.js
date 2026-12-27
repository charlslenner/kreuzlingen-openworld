import { Color } from 'three'
import { terrain } from './terrain.js'
import { laneSignal } from './a7Portals.js'

const cement=0xb4b4ae,cap=0xd0cec2,metal=0x59666b,seam=0x717878
const glass=new Color(2.3,2.5,2.4),red=new Color(2.25,.03,.02)
const index=[0,1,2,0,2,3]

// Stirn über der bestehenden Stadtöffnung. Die Signale sitzen auf der
// Blende, oberhalb des bisherigen freien Querschnitts von 4,86 m.
function entrance(batch,f,w,inbound) {
  const angle=Math.atan2(f.dx,f.dz),y=f.height()
  const p=(d,h,t=0)=>[f.x-f.dz*d-f.dx*t,y+h,f.z+f.dx*d-f.dz*t]
  const box=(x,h,t,b,a,l,c)=>batch.box(...p(x,h,t),b,a,l,c,angle)
  const top=Math.max(...[-w,w].map(d=>terrain(...f.point(d))))-y+.16
  box(0,(4.86+top)/2,0,w*2+.3,top-4.86,.57,cement)
  box(0,5.01,.29,w*2+.4,.3,.32,0x777e7c)
  box(0,top-.08,.09,w*2+.43,.18,.79,cap)
  for(const h of [.44,.98]) box(0,top+h,0,2*w+.31,.07,.072,metal)
  for(let i=-3;i<=3;i++) {
    box(w*i/3,top+.48,0,.063,1,.069,metal)
    box(w*i/3,(5.19+top)/2,.301,.026,top-5.18,.03,0x949990)
  }
  for(const side of [-1,1]) {
    const x=side*1.74
    if(!inbound) laneSignal(batch,p,x,5.69,angle)
    else {
      box(x,5.69,.6,.99,.94,.16,0x202932)
      for(const sign of [-1,1]) batch.box(...p(x,5.69,.70),.78,.093,.03,red,angle,sign*.7854)
    }
    box(side*(w-.09),5.58,.48,.11,1.37,.19,0x848983)
    box(side*(w-.34),5.61,.45,.33,.94,.29,0x252b30)
    for(const h of [5.36,5.65,5.93]) box(side*(w-.34),h,.61,.21,.19,.052,0x414247)
    // Abschlüsse der geknickten Deckenränder.
    batch.triangles([p(side*w,4.43),p(side*(w-.09),4.56),p(side*(w-.46),4.86),
      p(side*w,4.86)],[0,1,3,1,2,3],seam,side>0)
  }
  box(0,5.7,.39,1.9,.85,.21,0x363f45)
  for(let i=-3;i<=3;i++) box(0,5.7+i*.104,.51,1.83,.044,.047,0x758080)
}

// Beton im Einschnitt, einschliesslich Handlauf und Entwässerungsrinne.
// Östliche Röhre und Zufahrt sind im Stadtmodell gegen die Fahrt orientiert.
export function drawNorthCut(batch,span,route,lod) {
  const {a,b}=span,{entry,w,length}=route
  const inbound=route.name.endsWith('Ost')
  const point=(f,d,h)=>{const [x,z]=f.point(d);return [x,f.height(d)+h,z]}
  const quad=(p,c,flip=false)=>batch.triangles(p,index,c,flip)
  const strip=(l,r,h,c)=>quad([point(a,l,h),point(a,r,h),point(b,r,h),point(b,l,h)],c)
  const n=Math.round(a.s/1.7)
  strip(-w,w,0,0x585a5c)
  const phase=inbound?length-a.s:a.s-length
  if(((phase%18)+18)%18<6) strip(-.078,.078,.015,0xf6f4e9)
  for(const side of [-1,1]) {
    const d=side*w,angle=Math.atan2(a.dx,a.dz)
    const height=f=>terrain(...f.point(d))+.085-f.height(d)
    const u=height(a),v=height(b)
    const wall=(inset,l,m,h,k,color)=>quad([point(a,d-side*inset,l),point(b,d-side*inset,m),
      point(b,d-side*inset,k),point(a,d-side*inset,h)],color,side>0)
    const edge=side*(w-.38)
    strip(edge-.085,edge+.085,.016,0xf6f4e9)
    wall(0,-.13,-.13,u,v,Math.floor(n/4)%2?cement:0xbdbdb5)
    wall(.023,-.06,-.06,.26,.26,0x676e70)
    strip(Math.min(d,d-.213*side),Math.max(d,d-.213*side),.03,0x89877c)
    if(a.s<3) continue
    wall(.023,u-.18,v-.18,u,v,cap)
    const e=d+side*.21
    quad([point(a,Math.min(d,e),u),point(a,Math.max(d,e),u),
      point(b,Math.max(d,e),v),point(b,Math.min(d,e),v)],cap)
    for(const h of [.46,.96]) wall(0,u+h,v+h,u+h+.056,v+h+.056,metal)
    if(lod===2) continue
    batch.box(...point(a,d,u+.51),.073,1.04,.075,metal,angle)
    if(n%4===0&&u>.48) {
      batch.box(...point(a,d-side*.024,(u+.06)/2),.052,u-.11,.049,seam,angle)
      if(u>1.14) {
        batch.box(...point(a,d-side*.065,.83),.095,.37,.16,0x424d51,angle)
        batch.box(...point(a,d-side*.073,.83),.108,.15,.18,glass,angle)
      }
    }
    for(let h=1.24;h<Math.min(u,v)-.21;h+=1.27) wall(.017,h,h,h+.022,h+.022,0x93968f)
    if(side===1&&entry-a.s>15&&entry-b.s<=15) {
      batch.box(...point(a,d-side*.08,3.8),.17,.32,.2,metal,angle)
      batch.box(...point(a,d-side*.26,3.71),.35,.24,.53,cap,angle)
      batch.box(...point(a,d-side*.26,3.7),.235,.172,.56,0x1a2532,angle)
    }
  }
  if(b.s===entry) entrance(batch,b,w,inbound)
}
