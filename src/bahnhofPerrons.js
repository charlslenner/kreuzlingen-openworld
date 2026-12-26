import { elevation } from './landmarks.js'
import { openings } from './bahnhofAccess.js'

const steel=0x394148,aluminium=0x9ca5a9,white=0xf6f5ed
const paving=0xb2ada3,concrete=0xd4d1c8,timber=0x866246
export const islandEdge=42.5
const west=-48,east=168,south=35.15,north=islandEdge,axis=38.82
const cuts=openings.filter(q=>q.id.startsWith('insel')).sort((a,b)=>a.west-b.west)
const level=cuts[0].height
const quad=[0,1,2,0,2,3]

// Die örtliche Querkoordinate misst den Abstand zur jeweiligen Kante.
// Das Geländeraster unterteilt auch den Belag und interpoliert die Fugen.
export function pavement(b,frame,[a,t,l,r],h,edge) {
  const start=b.positions.length
  frame.draw(b).surface([[a,l,h],[t,l,h],[t,r,h],[a,r,h]],quad,paving)
  b.pavingFrom?.(start,frame,edge)
}

function lip(f,a,t,v,reverse) {
  for(const [bottom,top,color] of [[-.04,.09,aluminium],[.09,.135,steel],[.135,level,concrete]])
    f.surface([[a,v,bottom],[t,v,bottom],[t,v,top],[a,v,top]],quad,color,reverse)
}

function endFace(f,s,l,r,reverse) {
  f.surface([[s,l,-.04],[s,r,-.04],[s,r,level],[s,l,level]],quad,concrete,reverse)
}

// Gelände- und Deckenausschnitt haben genau dieselbe Begrenzung.
// Zusammenhängende Rechtecke statt einer Deckplatte mit unsichtbarer Sperre.
function deck(site,frame) {
  const parts=[]
  function span(a,b,l,r) {
    parts.push([a,b,l,r])
    site.solids.push({p:frame.rect((a+b)/2,(l+r)/2,b-a,r-l),top:level,step:true,local:true})
  }
  let start=west
  for(const q of cuts) {
    span(start,q.west,south,north)
    span(q.west,q.east,south,q.v-q.w)
    span(q.west,q.east,q.v+q.w,north)
    start=q.east
  }
  span(start,east,south,north)
  return b=>{
    const start=b.positions.length,f=frame.draw(b)
    for(const [a,t,l,r] of parts) {
      if(l<axis) pavement(b,frame,[a,t,l,Math.min(r,axis)],level,south)
      if(r>axis) pavement(b,frame,[a,t,Math.max(axis,l),r],level,north)
    }
    lip(f,west,east,south,false)
    lip(f,west,east,north,true)
    endFace(f,west,south,north,true)
    endFace(f,east,south,north,false)
    b.groundFrom(start)
  }
}

export function threshold(b,frame,q) {
  const start=b.positions.length
  const s=q.top+(q.top===q.east?.23:-.23)
  const f=frame.draw(b),w=q.w+.35
  // Der zweite Teil der Platzöffnung führt nicht zur Treppe.
  const left=q.v-w,right=q.id==='platz'?q.v:q.v+w
  for(let i=-2;i<=2;i++) {
    const u=s+i*.073,h=q.height+.027
    f.surface([[u-.031,left,h],[u+.031,left,h],[u+.031,right,h],[u-.031,right,h]],quad,white)
  }
  b.groundFrom(start)
}

// Beide Leserichtungen teilen sich die Rückplatte und den Schilderatlas.
// Die Ziffer steht immer aussen, unmittelbar am zugehörigen Gleis.
export function railSign(labels,e,y,w,h,name,local=false) {
  const sign=e.label(0,0,y,w,h,name,'roadside')
  sign.local=local
  const face=sign.labels[0]
  function paint(text) {
    const sector=/^[1-3ABC] [1-3ABC]$/.test(text)
    return c=>{
      c.fillStyle='#123977'
      c.fillRect(0,0,512,96)
      c.fillStyle='#fff'
      c.textBaseline='middle'
      c.textAlign='center'
      c.font='bold '+(sector?76:68)+'px Arial'
      if(sector) {
        c.fillRect(254,3,4,90)
        c.scale(2.5,1)
        c.fillText(text[0],51.2,52,76)
        c.fillText(text[2],153.6,52,76)
      } else {
        const k=512*h/(96*w)
        c.scale(k,1)
        c.fillText(text,256/k,51,482/k)
      }
    }
  }
  face.paint=paint(name)
  const reverse=/^[1-3ABC] [1-3ABC]$/.test(name)?[...name].reverse().join(''):name
  sign.labels.push({...face,name:reverse,yaw:face.yaw+Math.PI,decal:true,paint:paint(reverse)})
  labels.push(sign)
}

export function clock(f,u,v,y) {
  f.box(u,v,y+.62,.07,.1,.52,steel)
  for(const [r,d,c] of [[.5,.1,steel],[.455,.12,white]]) {
    const pt=i=>[u+r*Math.cos(i*Math.PI/12),v+d,y+r*Math.sin(i*Math.PI/12)]
    for(let i=0;i<24;i++) f.surface([[u,v+d,y],pt(i+1),pt(i)],[0,1,2],c)
  }
  for(let i=0;i<12;i++) {
    const t=i*Math.PI/6
    f.box(u+.382*Math.sin(t),v+.14,y+.382*Math.cos(t),.035,.024,.098,steel,-t)
  }
  f.box(u+.09,v+.17,y+.1,.055,.034,.31,steel,-.72)
  f.box(u-.14,v+.19,y+.1,.042,.038,.39,steel,1.03)
  f.box(u,v+.21,y-.169,.021,.028,.43,0xd52e27)
}

export function bench(f,s,v,h,lod) {
  f.box(s,v,h+.46,2.84,.52,.112,timber)
  f.box(s,v+.23,h+.71,2.84,.112,.45,timber)
  for(const i of [-1,1]) f.box(s+i,v,h+.204,.13,.5,.41,steel)
  if(!lod) for(const i of [-1,1]) {
    f.box(s,v+i*.09,h+.515,2.84,.011,.008,steel)
    f.box(s,v+.17,h+.73+i*.056,2.84,.012,.018,steel)
  }
}

export function machine(site,e,h) {
  site.solids.push({p:e.rect(0,0,.93,.65),top:h+2.01,local:true})
  const badge=e.label(0,.27,h+1.79,.84,.24,'Billette','roadside')
  badge.local=true
  badge.labels[0].paint=c=>{
    c.fillStyle='#0e4593'
    c.fillRect(0,0,512,96)
    c.fillStyle='white'
    c.font='bold 70px Arial'
    c.fillText('Billette',65,72,390)
  }
  site.labels.push(badge)
  return (b,lod)=>{
    const start=b.positions.length,f=e.draw(b)
    f.box(0,0,h+.16,.88,.59,.32,aluminium)
    f.box(0,0,h+1.13,.93,.6,1.76,0x11418c)
    f.box(0,.291,h+.969,.87,.06,1.392,0xd7d7d0)
    f.box(-.096,.348,h+1.247,.535,.109,.441,0xc63232)
    f.face(-.096,.405,h+1.25,.437,.312,0x27384b,true)
    f.face(.29,.328,h+1.29,.126,.33,steel)
    f.box(0,.34,h+.71,.461,.09,.147,steel)
    if(!lod) for(const y of [1.2,1.29,1.38]) f.face(.293,.331,h+y,.088,.024,white)
    b.groundFrom(start)
  }
}

function furniture(site,frame) {
  const {point}=frame
  const collision=(s,v,w,d,h)=>site.solids.push({p:frame.rect(s,v,w,d),top:h+level,local:true})
  const seats=[-8.5,21,40,60,90],bins=[-4.8,35,98]
  const ramp=cuts.find(q=>!q.stairs),validator=ramp.v-ramp.w-.21
  collision(ramp.top,validator,.26,.265,1.28)
  const machines=[12,102].map(s=>machine(site,elevation(point(s,axis),point(s-1,axis)),level))
  for(const s of seats) collision(s,axis,2.84,.56,.94)
  for(const s of bins) collision(s,axis,.5,.5,1)
  for(const s of [21,60]) {
    collision(s,axis+.425,5.38,.116,2.55)
    site.solids.push({p:frame.rect(s,axis,5.46,1.79),base:level+2.44,top:level+2.55,local:true})
  }
  collision(161,axis,.18,.18,5.12)
  railSign(site.labels,elevation(point(161,axis-.142),point(162,axis-.142)),2.97,2.22,.445,'Kreuzlingen',true)
  return (b,lod)=>{
    const f=frame.draw(b),start=b.positions.length
    f.box(ramp.top,validator,level+.57,.22,.24,1.14,aluminium)
    f.box(ramp.top,validator,level+1.13,.26,.265,.305,0xe2752c)
    f.box(ramp.top-.137,validator,level+1.18,.023,.19,.049,steel)
    f.pole(161,axis,level+2.56,.079,5.12,aluminium)
    f.box(161,axis,level+5.05,.44,1.2,.12,steel)
    f.box(161,axis,level+4.95,.39,1.13,.08,white)
    for(const s of seats) bench(f,s,axis,level,lod)
    for(const s of bins) {
      f.pole(s,axis,level+.44,.246,.88,aluminium)
      f.pole(s,axis,level+.884,.221,.122,steel)
      f.pole(s,axis,level+.974,.256,.067,aluminium)
    }
    for(const s of [21,60]) {
      f.box(s,axis+.425,level+1.31,5.34,.081,2.41,0x94afb3)
      f.box(s,axis,level+2.495,5.46,1.79,.11,steel)
      for(const u of [-2.66,0,2.66]) f.box(s+u,axis+.425,level+1.25,.079,.115,2.5,steel)
      f.box(s,axis+.425,level+1.4,5.34,.095,.06,white)
    }
    b.groundFrom(start)
    for(const draw of machines) draw(b,lod)
  }
}

export function islandPlatform(site,p,frame) {
  const {point}=frame
  const base=site.base=4.38
  site.top=5.06
  site.extent=[...p,...frame.rect((east+west)/2,axis,east-west,north-south)]
  const plate=deck(site,frame),objects=furniture(site,frame)
  const posts=[]
  for(const s of [-32,-22,-15,-4,6,16,26,36,46,56,66,76,86,96,106,115,124,133,142,152]) {
    const opening=cuts.find(q=>q.west<=s&&q.east>=s)
    const offsets=opening?[-opening.w-.17,opening.w+.17]:[0]
    for(const d of offsets) {
      posts.push([s,axis+d])
      site.solids.push({p:frame.rect(s,axis+d,.226,.242),top:base})
    }
  }
  const sectors=[[-30,'A'],[30,'A'],[73,'B'],[122,'B'],[149,'C']]
  for(const [s,letter] of sectors) for(const side of [-1,1]) {
    const v=axis+side*2.68
    railSign(site.labels,elevation(point(s,v),point(s,v+1)),3.33,1.12,.54,
      side>0?'3 '+letter:letter+' 2')
  }
  for(const s of [-4,46,86,152])
    railSign(site.labels,elevation(point(s,axis-.18),point(s+1,axis-.18)),2.37,2.25,.42,'Kreuzlingen')
  return function* (b,house,lod) {
    const f=frame.draw(b)
    b.prism(p,base,site.top,steel,0x76797a)
    b.triangles(p.map(([x,z])=>[x,base,z]),[0,1,2,0,2,3],0x999993)
    plate(b)
    for(const q of cuts) threshold(b,frame,q)
    yield
    for(const side of [-1,1]) {
      f.box(60,axis+side*1.78,4.169,192,.164,.315,steel)
      if(!lod) f.box(60,axis+side*1.78,4.016,192,.234,.046,0x293139)
    }
    for(const [s,v] of posts) {
      f.box(s,v,2.07,.226,.242,4.14,steel)
      if(v<=axis) f.box(s,axis,4.085,.218,4.08,.278,steel)
      if(lod<2) f.box(s,v,3.953,.33,.34,.207,steel)
    }
    for(let s=-36;s<156;s+=lod===2?9:lod?2.4:1.2) {
      f.box(s+.12,axis,4.288,.138,7.94,.184,0x616668)
      if(!lod&&Math.round((s+36)/1.2)%20===0) yield
    }
    if(lod<2) {
      for(let s=-31;s<156;s+=9) for(const d of [-2.24,2.24]) {
        f.box(s,axis+d,4.11,2.61,.196,.19,aluminium)
        f.box(s,axis+d,4.004,2.54,.138,.04,0xfffce8)
      }
      for(const [s] of sectors) for(const side of [-1,1])
        f.box(s,axis+side*2.68,3.935,.07,.085,.68,steel)
      for(const dir of [-1,1]) {
        const v=axis+2.41
        clock(elevation(point(50,v),point(50,v+dir)).draw(b),0,0,3.27)
      }
    }
    yield
    objects(b,lod)
  }
}

// Der Hausperron reicht über mehrere 64-m-Abschnitte. Rand, Stufen und
// Möblierung werden vor Ort geladen, die Fugen nutzen dieselben Instanzen
// wie die Gleise. Unter dem Busdach bleibt der Vorplatz ebenerdig.
export function housePlatform({frame,point},owner,bar) {
  const begin=-24,end=215,edge=26.9,back=24.2
  for(let a=begin;a<end;a+=16) {
    const t=Math.min(a+16,end),s=(a+t)/2
    const cell=owner(...point(s,back)),solids=[]
    for(const [l,r,top] of [[back,back+.29,level/2],[back+.29,edge,level]])
      solids.push({p:frame.rect(s,(l+r)/2,t-a,r-l),top,step:true})
    cell.streetObjects??=[]
    cell.streetObjects.push({solids,draw(b) {
      const f=frame.draw(b)
      pavement(b,frame,[a,t,back,back+.29],level/2,edge)
      pavement(b,frame,[a,t,back+.29,edge],level,edge)
      lip(f,a,t,edge,true)
      f.surface([[a,back,0],[t,back,0],[t,back,level/2],[a,back,level/2]],quad,concrete)
      f.surface([[a,back+.29,level/2],[t,back+.29,level/2],[t,back+.29,level],[a,back+.29,level]],
        quad,concrete)
      if(a===begin) endFace(f,a,back+.29,edge,true)
      if(t===end) endFace(f,t,back+.29,edge,false)
    }})
  }
  for(const [v,l,r] of [[south-.005,west,east],[north+.005,west,east],[edge+.005,begin,end]]) {
    for(let s=l;s<r;s+=2.4) {
      const p=point(s,v)
      bar(p,.137,p,.279,.017,aluminium,0)
    }
  }
  for(const [s,v,text] of [[-18,24.81,'A 1'],[47,24.81,'Kreuzlingen'],[102,24.81,'B 1']]) {
    const p=point(s,v),cell=owner(...p)
    const parallel=text==='Kreuzlingen'
    railSign(cell.signs,elevation(p,parallel?point(s+1,v):point(s,v+1)),3.31,
      parallel?2.25:1.12,parallel?.42:.54,text,true)
    cell.streetObjects??=[]
    cell.streetObjects.push({solids:[{p:frame.rect(s,v,.136,.136),top:5.26}],draw(b) {
      const f=frame.draw(b)
      f.pole(s,v,2.63,.068,5.26,steel)
      f.box(s,v+.35,5.206,.33,.95,.103,aluminium)
      f.box(s,v+.54,5.135,.275,.58,.051,white)
    }})
  }
}
