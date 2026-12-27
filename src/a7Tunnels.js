import { Color, CylinderGeometry } from 'three'
import { a7, roadPoint } from './a7.js'
import { A7 } from './config.js'
import { drawPortal } from './a7Portals.js'

const indices=[0,1,2,0,2,3]
const mirrored=[0,2,1,0,3,2]
const quad=(batch,a,b,c,d,color,flip=false)=>batch.triangles([a,b,c,d],indices,color,flip)
const lamp=new Color(5.7,5.35,4.45),white=new Color(3.6,3.85,3.8)
const green=new Color(.025,1.65,.62),night=0x293036
const panel=new Color(0,.59,.25)
const concrete=new Color(0xd5d4ce)
const smooth=x=>x<0?0:x>1?1:x*x*(3-2*x)

// Beide Stadtachsen zeigen südwärts. Röhre Ost und neue Rückfahrt
// erhalten dieselbe Stationierung und dieselbe linke Fluchtseite.
function section(f) {
  const {s,tunnel:id}=f
  const [from,to]=a7.route.portals[id]
  const girsberg=id===0||id===7
  const north=id===0?s-from:to-s
  const south=id===0?to-s:s-from
  const mouth=Math.min(s-from,to-s)
  // Rundung im Fels und gedrungene Tagbaudecken. Im alten Trog muss
  // die Verkleidung unter dem begehbaren Stadtraster bleiben.
  const arch=girsberg?smooth((north-435)/46)*smooth((south-38)/52):0
  const h=girsberg?4.86+(A7.clearance-4.86)*smooth((north-406)/60):A7.clearance
  const cap=h+arch*1.76
  return {f,w:f.left,h,cap,arch,girsberg,mouth,id}
}

// Eine Halbschale vom erhöhten Bankett bis zum Scheitel. Die senkrechten
// Wandpartien bleiben bis über die Fahrgastkamera frei. Sichtbare Rippen
// liegen ausserhalb der beiden Fahrstreifen.
function profile({f,w,h,cap,arch},side) {
  const p=(x,y)=>roadPoint(f,side*x,y)
  return [
    p(w-.215,-.04),p(w-.215,.124),p(w,.124),
    p(w,.49),p(w,.56),p(w,1.06),p(w,2.55),p(w,3.27),
    p(w,3.35),p(w,4.43),p(w-.09,h-.3+arch*.08),
    p(w-.46,h+arch*.36),p(w-1.22,h+arch*1.09),
    p((w-1.22)*.58,cap-.21*arch),p(0,cap)
  ]
}
const finish=[0x616566,0xb0ada1,0x555c60,0xe2ddd2,0xadb0ae,concrete,
  0xc4c6bf,0x696d6c,0x777b7b,0x65696b,0x5a5e61,0x55595b,0x4c5055,0x464b4f]

// Ein leichtes Helligkeitsgefälle an den Wänden bleibt im Vertexpuffer.
// Das Licht wandert dadurch auch beim Abschnittswechsel nicht mit der Kamera.
function lining(batch,a,b,side) {
  const p=profile(a,side),q=profile(b,side)
  const light=f=>1+.155*Math.cos(2*Math.PI*f.s/12.5)
  const u=light(a.f),v=light(b.f)
  for(let i=0;i<finish.length;i++) {
    const start=batch.colors.length
    quad(batch,p[i],q[i],q[i+1],p[i+1],finish[i],side>0)
    if(i<4||i>6) continue
    for(let k=0;k<6;k++) {
      const index=side<0?indices[k]:mirrored[k]
      const j=start+3*k
      const factor=(index===1||index===2?v:u)*(i===4&&index<=1?.71:1)
      batch.colors[j]*=factor
      batch.colors[j+1]*=factor
      batch.colors[j+2]*=factor
    }
  }
}

// Einbauteile auf die Steigung des Abschnitts ausrichten. Die Stationswerte
// bilden halboffene Intervalle, damit jede Lampe nur einem Feld gehört.
function fitting(a,b,s) {
  const t=(s-a.f.s)/(b.f.s-a.f.s)
  const mix=(x,y)=>x+t*(y-x)
  const dir=Math.sign(b.f.s-a.f.s)
  const dx=dir*mix(a.f.dx,b.f.dx),dz=dir*mix(a.f.dz,b.f.dz)
  const x=mix(a.f.x,b.f.x),z=mix(a.f.z,b.f.z),h=mix(a.f.h,b.f.h)
  const slope=(b.f.h-a.f.h)/(b.f.s-a.f.s)
  const point=(d,y,l=0)=>[x-dz*d+dx*l,h+y+slope*l,z+dx*d+dz*l]
  const angle=Math.atan2(dx,dz)
  return {point,angle,w:mix(a.w,b.w),height:mix(a.h,b.h),
    cap:mix(a.cap,b.cap),arch:mix(a.arch,b.arch),mouth:mix(a.mouth,b.mouth)}
}

function lighting(batch,f,n,girsberg) {
  const {point:p,w,height,arch,mouth}=f
  const lampY=height+.96*arch-.16
  for(const side of [-1,1]) {
    const x=side*2.12
    // Langfeldleuchten mit dunklem Rand, zur Öffnung dichter gestaffelt.
    const inset=(d,y,run,color)=>{
      quad(batch,p(x-d,y,-run),p(x-d,y,run),p(x+d,y,run),p(x+d,y,-run),color)
    }
    inset(.176,lampY,1.25,night)
    inset(.115,lampY-.018,1.17,girsberg?lamp:white)
    if(n%2) continue
    // Blockfugen und weisse optische Leitpunkte beidseits des Banketts.
    const wall=side*(w-.012)
    quad(batch,p(wall,.123,-.024),p(wall,.123,.024),p(wall,4.4,.024),p(wall,4.4,-.024),0x737475,side>0)
    const d=side*(w-.09)
    batch.box(...p(d,.215),.122,.16,.19,0x444c52,f.angle)
    batch.box(...p(d,.235),.091,.065,.206,white,f.angle)
    if(girsberg&&mouth>34&&n%8===0) {
      batch.box(...p(d,1.42),.12,.76,.22,0x4f5658,f.angle)
      batch.box(...p(d-side*.055,1.42),.046,.58,.17,lamp,f.angle)
    }
  }
}

function raceway(batch,a,b,side) {
  const p=(f,x,y)=>roadPoint(f.f,side*(2.12+x),f.h+.96*f.arch+y)
  const rail=(a1,h1,a2,h2,color)=>quad(batch,p(a,a1,h1),p(b,a1,h1),p(b,a2,h2),p(a,a2,h2),color,side<0)
  rail(-.125,-.122,.125,-.122,0x32383c)
  rail(-.125,-.122,-.125,.38,0x595f61)
  rail(.125,.38,.125,-.122,0x565e60)
}

// Schablonen aus wenigen farbigen Flächen. Das Schild, die Nische und die
// Tür benutzen die gleiche Geometrie wie das Gewölbe, ohne Canvas pro Schild.
function emergency(batch,f,door) {
  const {point:p,w}=f,side=door?-1:1
  const face=(l,y,b,h,inset,color)=>{
    const d=side*(w-inset)
    quad(batch,p(d,y,l-b/2),p(d,y,l+b/2),p(d,y+h,l+b/2),p(d,y+h,l-b/2),color,side>0)
  }
  const trim=door?0x14865b:0xf2842d
  face(0,.13,door?4.7:2.68,3.13,.018,trim)
  face(0,.13,1.48,2.36,.033,night)
  face(0,.16,1.23,2.21,.042,door?0x88b0a3:0xba5c22)
  face(0,.25,1.07,1.22,.051,door?0x49796e:0xb54b23)
  face(0,1.56,1.07,.68,.051,0x244047)
  face(0,1.05,.96,.075,.067,0xc6cecb)
  face(0,2.57,1.6,.091,.049,white)
  if(door) {
    for(const i of [-1,1]) face(i*.92,.15,.09,2.35,.043,green)
  } else {
    for(const i of [-1,1]) face(i*.24,1.58,.23,.53,.064,0xed4336)
  }
  // Zur Fahrbahn vorspringendes Leuchtfeld mit stilisiertem Notausgang
  // bzw. Telefonhörer. Auf dieser Höhe ist die Aussenkante frei.
  const x=side*(w-.38),y=3.23
  batch.box(...p(x,y),.77,.76,.109,night,f.angle)
  const sign=(u,v,b,h,color,l=-.066)=>quad(batch,
    p(x+u-b/2,y+v-h/2,l),p(x+u+b/2,y+v-h/2,l),p(x+u+b/2,y+v+h/2,l),p(x+u-b/2,y+v+h/2,l),color)
  sign(0,0,.68,.66,door?panel:white)
  const ink=door?white:0x293541
  const stroke=(u,v,a,b,r)=>{
    const l=Math.hypot(u-a,v-b),du=(v-b)*r/l,dv=(a-u)*r/l
    const q=(u,v)=>p(x+u,y+v,-.095)
    quad(batch,q(u-du,v-dv),q(a-du,b-dv),q(a+du,b+dv),q(u+du,v+dv),ink)
  }
  if(door) {
    sign(-.21,0,.062,.46,ink,-.082)
    sign(-.035,.18,.085,.085,ink,-.082)
    stroke(.038,-.03,-.027,.085,.05)
    stroke(-.12,.028,-.032,.083,.03)
    stroke(.022,.089,.153,.01,.03)
    stroke(.041,-.015,.185,-.15,.035)
    stroke(.041,-.014,-.079,-.121,.035)
    stroke(-.079,-.121,-.089,-.224,.035)
  } else {
    stroke(-.16,.15,.16,-.15,.066)
    stroke(-.16,.124,-.077,.238,.071)
    stroke(.14,-.15,.239,-.065,.07)
  }
}

// Kleine Wegweiser zeigen zum nächsten dargestellten Querschlag oder Portal.
// Die Abstandsziffern sind in Metern aus dem Modell berechnet.
const digits=[119,36,93,109,46,107,123,37,127,111]
function escapeSign(batch,{point:p,w},id,s) {
  const [from,to]=a7.route.portals[id]
  const prev=Math.floor(s/250)*250,next=prev+250
  const back=s-(prev<from+50?from:prev),ahead=(next>to-50?to:next)-s
  const dir=back<ahead?-1:1
  const rect=(u,v,width,height,c=white,inset=.062)=>{
    const x=inset-w,lo=1.42+v-height/2,hi=lo+height
    const l=u-width/2,r=u+width/2
    quad(batch,p(x,lo,l),p(x,lo,r),p(x,hi,r),p(x,hi,l),c)
  }
  rect(0,0,1.48,.47,0xd8e3dc,.024)
  rect(0,0,1.43,.424,panel,.04)
  rect(.31*dir,0,.3,.063)
  const q=(u,h)=>p(.064-w,h+1.42,u*dir)
  batch.triangles([q(.43,-.132),q(.63,0),q(.43,.132)],[0,1,2],white,dir<0)
  const text=String(Math.round(Math.min(back,ahead)))
  for(let i=0;i<text.length;i++) {
    const x=(i-(text.length-1)/2)*.153-.294*dir-.114
    const bits=digits[text[i]]
    for(let j=0;j<3;j++) if(bits&(1<<(j*3))) rect(x,.116*(1-j),.119,.026)
    for(let j=0;j<2;j++) for(let k=0;k<2;k++)
      if(bits&(2<<(3*j+k))) rect(x+.052*(2*k-1),.058*(1-2*j),.025,.104)
  }
  for(let j=0;j<3;j++) rect(-.294*dir+.135+.059*j,-.052,.022,.135)
  rect(-.294*dir+.194,.014,.134,.021)
}

const casing=new CylinderGeometry(.46,.46,3.24,12,1,true).rotateX(Math.PI/2).toNonIndexed()
const rim=new CylinderGeometry(.486,.486,.12,12).rotateX(Math.PI/2).toNonIndexed()
const hub=new CylinderGeometry(.401,.401,.135,12).rotateX(Math.PI/2).toNonIndexed()
function fans(batch,{point:p,angle,cap}) {
  const y=cap-.85
  for(const d of [-.81,.81]) {
    batch.shape(casing,...p(d,y),1,1,1,0x8b9698,angle)
    for(const sign of [-1,1]) {
      batch.box(...p(d,y+.49,sign),.18,.7,.14,0x666d70,angle)
      // Die Ventilatoren hängen waagrecht unter dem ansteigenden Gewölbe.
      const [x,h,z]=p(d,y)
      const u=x+1.58*Math.sin(angle)*sign,v=z+1.58*Math.cos(angle)*sign
      batch.shape(rim,u,h,v,1,1,1,0xbfc5c1,angle)
      batch.shape(hub,u,h,v,1,1,1,night,angle)
      const grille=(x,y)=>[u-x*Math.cos(angle)+.077*sign*Math.sin(angle),
        h+y,v+x*Math.sin(angle)+.077*sign*Math.cos(angle)]
      for(let j=-2;j<=2;j++) {
        const y=.133*j,r=Math.sqrt(.39*.39-y*y)
        quad(batch,grille(-r,y-.012),grille(r,y-.012),grille(r,y+.012),grille(-r,y+.012),0x839193,sign>0)
      }
    }
  }
}

export function drawTunnel(batch,{a,b,entrance,exit}) {
  const u=section(a),v=section(b)
  for(const side of [-1,1]) {
    lining(batch,u,v,side)
    raceway(batch,u,v,side)
  }
  const lo=Math.min(a.s,b.s),hi=Math.max(a.s,b.s)
  for(let n=Math.ceil(lo/6.25);n*6.25<hi;n++) {
    const q=fitting(u,v,n*6.25)
    if(q.mouth<1.35) continue
    if(!u.girsberg||q.mouth<126||!(n%2)) lighting(batch,q,n,u.girsberg)
    if(!u.girsberg||q.mouth<50) continue
    if(n%40===0) emergency(batch,q,true)
    if((n-10)%20===0) emergency(batch,q,false)
    if((n-4)%8===0) escapeSign(batch,q,u.id,n*6.25)
    if(q.arch>.97&&(n-16)%48===0) fans(batch,q)
  }
  if(entrance||exit) drawPortal(batch,entrance?u:v,entrance)
}
