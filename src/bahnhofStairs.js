import { bahnhof } from './area.js'
import { terrain } from './terrain.js'
import { elevation } from './landmarks.js'
import { board } from './bahnhofFacades.js'

const {point,frame}=bahnhof
const idx=[0,1,2,0,2,3]
const steel=0x384148,aluminium=0xbfc4be,concrete=0xc3c0b5,light=0xf8f5df
const vertex=(s,d,y)=>{
  const [x,z]=point(s,d)
  return [x,y,z]
}
const mix=(x,y,t)=>x+(y-x)*t

function beam(b,a,c,size,color) {
  const [x,y,z]=vertex(...a),[u,h,v]=vertex(...c)
  const l=Math.hypot(u-x,v-z)
  b.box((x+u)/2,(y+h)/2,(z+v)/2,Math.hypot(l,h-y)+.012,size,size,color,
    -Math.atan2(v-z,u-x),Math.atan2(h-y,l))
}

function fence(b,lod,s,d,h,u,v,y) {
  if(lod===2) return
  for(const rise of [.09,.96]) beam(b,[s,d,h+rise],[u,v,y+rise],.052,steel)
  const n=Math.ceil(Math.hypot(u-s,v-d)/(lod?.8:.21))
  for(let i=0;i<n;i++) {
    const t=i/n,[x,z]=point(mix(s,u,t),mix(d,v,t))
    b.box(x,mix(h,y,t)+.48,z,.034,.98,.034,steel)
  }
}

// Unbedruckte Betonflächen mit zwei selbst gezeichneten, abstrakten
// Plakaten am tiefer liegenden Teil des avec-Abgangs.
function posters(f,s,d,y) {
  for(const side of [-1,1]) {
    const v=d+side*.47
    f.box(s+.045,v,y,.08,.85,1.26,steel)
    f.box(s+.09,v,y,.025,.77,1.18,side<0?0xe9b665:0x77b6c0)
    f.box(s+.113,v,y-.32,.015,.77,.41,side<0?0xb45c49:0x34698c)
    f.box(s+.116,v+side*.15,y+.2,.02,.27,.28,light)
    f.box(s+.128,v,y-.42,.012,.77,.14,light)
  }
}

function sign(owner,at,next,y,w,h,text) {
  const label=board(elevation(at,next),0,0,y,w,h,text,'#103778','white')
  label.anchor=0
  owner(...at).signs.push(label)
}

export function addAccess(owner,distribute,q,route,ceiling) {
  const {id,lo,hi,split,dir,end,top,v,w,bottom,length,runs,level,rim,height,stairs}=q
  const s=t=>top+dir*t
  const deck=(u,d)=>terrain(...point(u,d))+height
  const wall=.15
  const rail=(u,d)=>deck(u,d)+.085
  const cap=(u,d)=>terrain(...point(u,d))-.28
  const solids=[]
  const box=(u,d,a,c,base,h)=>solids.push({p:frame.rect(u,d,a,c),base,top:h,absolute:true})
  const cell=owner(...point(s(length/2),v))
  cell.streetObjects??=[]
  distribute(q.cut)
  // Keine Querbrüstung am Einstieg. Der hohe Rand liegt vollständig
  // neben der Lauffläche, auch am Übergang von der Rampe zur Platte.
  for(const d of [lo,hi]) {
    const side=d===lo?-1:1
    box(s(length/2),d+side*wall/2,length,wall,bottom-.12,Math.max(rail(top,d),rail(end,d))+1)
    const far=d===lo?rim[0]:rim.at(-1)
    box((end+far.s)/2,d+side*wall/2,Math.abs(end-far.s),wall,bottom-.12,cap(end,d))
  }
  box(end+dir*.07,v,.14,2*w,Math.min(cap(end,lo),cap(end,hi)),rail(end,v)+1)
  if(split<hi) {
    box(top-.06,(hi+split)/2,.12,hi-split,bottom-.12,rail(top,hi)+1)
    for(const {a,b,t} of runs.slice(0,-1)) {
      box(s((a+b)/2),split,b-a,.13,bottom-.12,level(t,split)+1.03)
    }
  }
  const joins=[]
  for(let i=1;i<rim.length;i++) {
    const a=rim[i-1],b=rim[i]
    const p=[[end,a.v],[a.s,a.v],[b.s,b.v],[end,b.v]]
    const y=[cap(end,a.v),ceiling(a.f,route.w),ceiling(b.f,route.w),cap(end,b.v)]
    joins.push({p,y})
    solids.push({p:p.map(([u,d])=>point(u,d)),base:Math.min(...y),top:Math.max(...y)+.12,absolute:true})
  }
  const title=id==='platz'?'←  Gleis 2 / 3':id==='haus'?'Gleis 2 / 3  →':'↑  Ausgang     1'
  const lintel=cap(end,v)
  sign(owner,point(end-dir*.04,v),point(end-dir*.04,v+dir),lintel+.21,Math.min(2*w-.18,2.5),.33,title)
  // Richtungsangaben in beiden Laufrichtungen vor dem Abzweig.
  for(const [t,forward] of [[q.start-1.35,1],[q.stop+1.35,-1]]) {
    const f=route.frame(t),side=q.side
    const p=f.point(side*(route.w-.045))
    const label=id==='platz'?'avec':id==='haus'?'Gleis 1':'Gleis 2 / 3'
    sign(owner,p,[p[0]+side*f.dx,p[1]+side*f.dz],bottom+1.54,1.85,.33,
      forward*side>0?'←  '+label:label+'  →')
  }
  cell.streetObjects.push({absolute:true,solids,draw(b,lod) {
    const f=frame.draw(b)
    const quad=(p,col,flip=false)=>f.surface(p,idx,col,flip)
    function path(a,c,l,r,y,z,color) {
      quad([[a,l,y(l)],[c,l,z(l)],[c,r,z(r)],[a,r,y(r)]],color,dir<0)
    }
    // Podest bis an die Schnittpunkte der Trogwand. Auch die Decke hat
    // dort die Höhen des jeweiligen Trogquerschnitts.
    for(const {p,y} of joins) {
      quad(p.map(([u,d])=>[u,d,bottom]),0x727375,dir<0)
      quad(p.map(([u,d],i)=>[u,d,y[i]]),0xa7a6a0,dir>0)
    }
    for(const r of runs) {
      const {a,b:c,t,u,pad}=r
      const x=s(a),z=s(c),y=d=>level(t,d),h=d=>level(u,d)
      path(x,z,lo,split,y,stairs?y:h,pad?0xa7a59e:stairs?0xb6b4ad:0x92908c)
      if(stairs&&!pad) {
        quad([[z,lo,h(lo)],[z,split,h(split)],[z,split,y(split)],[z,lo,y(lo)]],0x898982,dir<0)
        if(!lod) {
          path(s(c-.045),z,lo,split,d=>y(d)+.004,d=>y(d)+.004,0xd6d4c7)
          // Auch von unten bleiben die Vorderkanten der oberen Stufen lesbar.
          const n=z+dir*.004
          quad([[n,lo,y(lo)-.024],[n,split,y(split)-.024],[n,split,y(split)],[n,lo,y(lo)]],0xd6d4c7,dir<0)
        }
      }
      if(pad&&u<1) for(let d=lo+.23;d<split-.08;d+=.45) {
        f.box(s(a+.3),d,y(d)+.008,.44,.086,.012,light)
      }
      if(lod===2) continue
      for(const d of [lo,split]) {
        const offset=d===lo?.11:-.11
        beam(b,[x,d+offset,y(d)+.91],[z,d+offset,h(d)+.91],.058,aluminium)
        if(!lod && !pad) {
          beam(b,[x,d+offset,y(d)+.66],[z,d+offset,h(d)+.66],.037,aluminium)
          f.box(x,d+offset/2,y(d)+.86,.04,.14,.08,steel)
        }
      }
    }
    if(split<hi) {
      path(top,end,split,hi,()=>bottom,()=>bottom,0x8c8982)
      f.box(top-.055,(hi+split)/2,(bottom+rail(top,hi))/2,.11,hi-split,rail(top,hi)-bottom,concrete)
      fence(b,lod,top,split,rail(top,split),top,hi,rail(top,hi))
      for(const {a,b:c,t,u} of runs.slice(0,-1)) {
        const y=level(t,split),z=level(u,split)
        f.box(s((a+c)/2),split,(bottom+y)/2,c-a,.13,y-bottom+.14,concrete)
        if(lod<2) {
          beam(b,[s(a),split,y+.97],[s(c),split,z+.97],.06,steel)
          if(!lod) f.box(s(a),split,y+.48,.04,.04,.98,steel)
        }
      }
      posters(f,top,(split+hi)/2,bottom+1.22)
    }
    // Die Betonwangen schliessen die geschnittene Geländehaut und die
    // Perronplatte. Schlanke Pfosten und Fugen nur aus der Nähe zeigen.
    const count=Math.ceil(length/1.55)
    for(const d of [lo,hi]) {
      const side=d===lo?-1:1
      const far=d===lo?rim[0]:rim.at(-1)
      const roof=ceiling(far.f,route.w)
      quad([[end,d,bottom],[far.s,d,bottom],[far.s,d,roof],[end,d,cap(end,d)]],0xa7a6a0,dir*side<0)
      for(let i=0;i<count;i++) {
        const a=s(length*i/count),c=s(length*(i+1)/count)
        const y=rail(a,d),z=rail(c,d),r=d+side*wall
        const flip=dir*side<0
        quad([[a,d,bottom-.08],[c,d,bottom-.08],[c,d,z],[a,d,y]],concrete,flip)
        quad([[a,r,y-.48],[c,r,z-.48],[c,r,z],[a,r,y]],concrete,!flip)
        quad([[a,d,y],[c,d,z],[c,r,z],[a,r,y]],0xdad6c9,flip)
        fence(b,lod,a,d+side*.07,y,c,d+side*.07,z)
        if(lod===0) {
          f.box(a,d-side*.003,(y+bottom)/2,.012,.009,y-bottom,0x95938d)
          for(let j=1;j<=2;j++) f.box((a+c)/2,d-side*.004,bottom+j,.008+length/count,.008,.013,0x95938d)
        }
      }
    }
    const y=rail(end,v)
    f.box(end+dir*.074,v,(y+lintel)/2,.15,2*w+.28,y-lintel+.09,concrete)
    fence(b,lod,end,lo,rail(end,lo),end,hi,rail(end,hi))
    if(lod<2) {
      f.box(end-dir*.02,v,lintel-.015,.16,2*w,.055,steel)
      f.box(end+dir*.23,v,lintel-.06,.17,Math.min(1.5,w),.042,light)
    }
  }})
}
