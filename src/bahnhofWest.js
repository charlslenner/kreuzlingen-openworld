import { bahnhof } from './area.js'
import { randomSequence } from './geometry.js'
import { terrain } from './terrain.js'

const yellow=0xffcb36,white=0xf8f6eb,metal=0x697474
const quad=[0,1,2,0,2,3]

// Dasselbe selbst gezeichnete Velo liegt auf dem Asphalt und auf dem Signal.
// Alle Striche werden direkt in die Geometrie des Abschnitts geschrieben.
function symbol(b,point,color) {
  function stroke(path,w) {
    for(let i=1;i<path.length;i++) {
      const [x,y]=path[i-1],[u,v]=path[i]
      const k=w*.5/Math.hypot(u-x,v-y),dx=(y-v)*k,dy=(u-x)*k
      b.triangles([point(x-dx,y-dy),point(u-dx,v-dy),point(u+dx,v+dy),point(x+dx,y+dy)],quad,color)
    }
  }
  function circle(x,y,r,width=0,n=12) {
    const at=(i,d)=>point(x+d*Math.cos(2*Math.PI*i/n),y+d*Math.sin(2*Math.PI*i/n))
    for(let i=0;i<n;i++) {
      if(width) b.triangles([at(i,r),at(i+1,r),at(i+1,r-width),at(i,r-width)],quad,color)
      else b.triangles([point(x,y),at(i,r),at(i+1,r)],[0,1,2],color)
    }
  }
  function bike() {
    for(const x of [-.55,.55]) circle(x,-.2,.32,.063)
    stroke([[-.55,-.2],[-.26,.24],[.36,.24],[-.05,-.2],[-.55,-.2]],.063)
    stroke([[-.05,-.2],[-.31,.37]],.074)
    stroke([[-.45,.37],[-.16,.37]],.083)
    stroke([[.55,-.2],[.3,.46],[.53,.46]],.069)
  }
  return {stroke,circle,bike}
}

// An der Diagonale des Belags knickt auch die Markierung. Ohne den
// Zwischenschnitt verschwände sie in der geneigten Kurve im Asphalt.
export function markLine(batch,{a,b,w},left,right,h,color) {
  const vertex=(f,d)=>{
    const [x,z]=f.point(d)
    return [x,f.height(d)+h,z]
  }
  const p=vertex(a,-w),q=vertex(b,w)
  const cut=d=>p.map((v,i)=>v+(q[i]-v)*(d+w)/(2*w))
  batch.triangles([vertex(a,left),vertex(a,right),cut(right),cut(left),vertex(b,right),vertex(b,left)],
    [0,1,2,0,2,3,3,2,4,3,4,5],color)
}

// In der engen Gegenkurve weichen die Sehnen vom Spline ab. Jeder Farbpunkt
// benutzt deshalb die zwei tatsächlich gezeichneten Dreiecke des Belags.
function marking(b,route,s,dir) {
  const {spans,w}=route
  const at=(t,d)=>{
    const {a,b}=spans.find(span=>span.b.s>=t)
    const u=(t-a.s)/(b.s-a.s),v=(d+w)/(2*w)
    const p=a.point(-w),q=b.point(w),r=u<v?a.point(w):b.point(-w)
    const x=Math.min(u,v),y=Math.abs(u-v)
    const coord=i=>p[i]+x*(q[i]-p[i])+y*(r[i]-p[i])
    const h=a.height(-w)*(1-x-y)+b.height(w)*x+(u<v?a.height(w):b.height(-w))*y
    return [coord(0),h+.012,coord(1)]
  }
  symbol(b,(x,y)=>at(s+dir*y*1.1,.8+dir*x*.78),yellow).bike()
  for(const side of [-1,1]) {
    const t=s+side*1.46,d=.8+side*.62
    const p=(x,y)=>at(t+side*y,d+side*x)
    b.triangles([p(-.05,-.77),p(.05,-.77),p(.05,.33),p(-.05,.33)],quad,yellow)
    b.triangles([p(-.17,.32),p(.17,.32),p(0,.78)],[0,1,2],yellow)
  }
}

function signal(b,lod,frame,dir,x,z,y) {
  b.pole(x,y+1.23,z,.048,2.46,metal)
  const face=(u,h,d=.083)=>[x-dir*(frame.dz*u+frame.dx*d),y+2.19+h,z+dir*(frame.dx*u-frame.dz*d)]
  symbol(b,(u,v)=>face(-u,v,.052),metal).circle(0,0,.41,0,20)
  symbol(b,(u,v)=>face(u,v,.054),white).circle(0,0,.41,0,20)
  symbol(b,(u,v)=>face(u,v,.067),0x155ba6).circle(0,0,.373,0,20)
  if(lod) return
  symbol(b,(u,v)=>face(dir*.184+u*.17,v*.17),white).bike()
  symbol(b,face,white).stroke([[0,-.37],[0,.37]],.018)
  // Erwachsene Person und Kind an der Hand.
  for(const [u,k] of [[-.12,1],[-.254,.56]]) {
    const person=symbol(b,(x,h)=>face(dir*u+x*k,-.173+h*k),white)
    person.circle(0,.322,.035)
    person.stroke([[0,.28],[0,.118]],.067)
    person.stroke([[-.047,0],[0,.127],[.047,0]],.033)
    person.stroke([[-.084,.145],[0,.25],[.084,.145]],.028)
  }
}

function birch(b,lod,x,z,y,h) {
  b.pole(x,y+h*.34,z,.117,h*.68,0xe3ddd2)
  b.plant(x,y+h*.76,z,1.58,h*.338,1.68,0x698443,0,'crown')
  if(lod===2) return
  for(let i=0;i<6;i++) {
    const u=x+Math.cos(i*2.4)*1.23,v=z+Math.sin(i*2.4)*1.23
    const t=y+h*(.48+i*.049)
    b.limb([x,t-.85,z],[u,t,v],.052,0x958a7b)
    b.plant(u,t,v,.84,1.38,.86,i%2?0x678641:0x819846,i,'crown')
    if(!lod) b.plant(u,t-1.1,v,.43,1.14,.38,0x7c963f,i)
  }
  if(!lod) for(let j=1;j<16;j++) {
    const t=j*2.42+h
    b.box(x+.104*Math.sin(t),y+j*.264,z+.104*Math.cos(t),.145,.026+(j%4)*.015,.036,0x655f56,t,.15)
  }
}

function verge(b,lod,a,c,d) {
  const rand=randomSequence(Math.round(a.s*1000)),side=Math.sign(d)
  const vertex=(frame,r,h)=>{
    const [x,z]=frame.point(d+side*r)
    return [x,terrain(x,z)+h,z]
  }
  const width=frame=>(side>0?.65:1.17)+.19*Math.cos(2*frame.s)
  const left=vertex(a,.145,.028),right=vertex(c,.145,.028)
  const p=vertex(a,width(a),.012),q=vertex(c,width(c),.012)
  b.triangles([left,p,q,right],quad,side>0?0xa69c69:0xb2a674,side<0)
  if(lod) return
  for(let i=0;i<12;i++) {
    const t=rand(),r=.26+rand()*(width(a)-.16)
    const [x,z]=a.point(d+side*r),[u,v]=c.point(d+side*r)
    const px=x+t*(u-x),pz=z+t*(v-z),h=.075+.132*rand()
    b.plant(px,terrain(px,pz)+h,pz,.28,h,.24,i%2?0xc7ae6a:0xbda770,i,'grass')
  }
  // Drahtfüllung im vorhandenen Geländer. Keine zweite Kollisionswand.
  if(side>0) {
    const [x,z]=a.point(d),[u,v]=c.point(d)
    for(let j=1;j<6;j++){
      const t=j/6
      b.box(x+(u-x)*t,left[1]+(right[1]-left[1])*t+.54,z+(v-z)*t,.018,.97,.018,metal)
    }
    for(const h of [.23,.76]) b.limb([x,left[1]+h,z],[u,right[1]+h,v],.021,metal)
  }
}

export function addWest(owner,route) {
  function add([x,z],draw,r=0,top=0) {
    const cell=owner(x,z),y=terrain(x,z)
    cell.streetObjects??=[]
    cell.streetObjects.push({absolute:true,draw:(b,lod)=>draw(b,lod,x,z,y),
      solids:r?[{p:[[x-r,z-r],[x+r,z-r],[x+r,z+r],[x-r,z+r]],base:y-.05,top:y+top,absolute:true}]:[]})
  }
  const {frame,w,spans,length}=route
  for(const [s,dir] of [[9.3,1],[length-8,-1]]) {
    const f=frame(dir>0?2.45:length-3.6)
    add(f.point(-w-.44),(b,lod,...p)=>signal(b,lod,f,dir,...p),.066,2.61)
    add(frame(s).point(),(b,lod)=>{if(!lod) marking(b,route,s,dir)})
  }
  for(const span of spans) {
    const {a,b:c,covered}=span
    if(covered) continue
    add(a.point(),(b,lod)=>{
      if(lod===2) return
      if(a.s>3&&c.s<19) for(const side of [-1,1]) verge(b,lod,a,c,side*w)
      if(Math.floor(a.s/3.2)%2===0 || a.s<2 || c.s>length-2) return
      if(a.s<length-7.35&&c.s>length-8.65) return
      markLine(b,span,.74,.86,.01,yellow)
    })
  }
  // Der vorhandene Baumbestand säumt die Strassenseite. Die ergänzten
  // Birken stehen zwischen Zaun und Hausperron, ausserhalb der Öffnung.
  for(const [s,v,h] of [[-23.5,22.7,7.5],[-20.2,23.36,8.2],[-15.6,23.75,7.7]])
    add(bahnhof.point(s,v),(b,lod,x,z,y)=>birch(b,lod,x,z,y,h),.129,h*.67)
}
