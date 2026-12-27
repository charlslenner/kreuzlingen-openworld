import { canvasTexture, panel } from './geometry.js'
import { project } from './area.js'
import { terrain } from './terrain.js'
import { roadPoint, a7Ground } from './a7.js'
import roads from './a7Roads.json' with {type:'json'}

// Wegweisung für die spielbare Verbindung. Die Ziffer im roten Feld
// bezeichnet die Autobahn, die schwarze auf Weiss den Anschluss.
const through=(name,next)=>({kind:'through',name,next,w:7.4,h:2.56,overhead:true})
const tunnel=(name,metres)=>({kind:'tunnel',name,metres,w:3.86,h:2.42})
const junction=(name,number,distance)=>({kind:'junction',name,number,distance,w:number===5?5.8:6.44,h:2.25})
const exit=(distance)=>({kind:'exit',name:'Müllheim',number:5,distance,w:7.2,h:2.64,overhead:true})
const left=(distance)=>({kind:'left',name:'Kreuzlingen',distance,w:4.46,h:1.66})
const chevron={kind:'chevron',w:1.24,h:1.1}
const green='#006b46',white='#fffef5',black='#101921',blue='#005995'

function approach(points,i,sign) {
  const [x,z]=project(points[i]),[u,v]=project(points[i+1]),l=Math.hypot(u-x,v-z)
  const a={x,z,dx:(u-x)/l,dz:(v-z)/l,h:terrain(x,z),left:3.9,right:3.9}
  return {a,b:a,city:true,signOnly:true,sign}
}

export function placeSigns({spans,step,tunnels,off,on,turn,length}) {
  const set=(s,sign)=>{
    const span=spans[Math.round(s/step)]
    if(!span||span.tunnel) throw Error('A7-Tafel im Portal bei '+s)
    span.sign=sign
  }
  // Die kurzen Überdeckungen sind Wildtierquerungen. Die Tafeln
  // tragen den Bauwerksnamen, keine Ankündigung einer Autobahnausfahrt.
  for(const [i,name,metres] of [[1,'Junkholz',50],[2,'Fuchswies',200],[3,'Aspiholz',140]]) {
    for(const j of [i,7-i]) set(tunnels[j][0]-85,tunnel(name,metres))
  }
  set(tunnels[7][0]-96,tunnel('Girsberg',1725))
  set(1255,through('Frauenfeld','Müllheim'))
  set(27225,through('Kreuzlingen Nord','Zoll'))
  set(27043-1000,junction('Kreuzlingen Süd',6,1000))
  set(27043-500,junction('Kreuzlingen Süd',6,500))
  // Wegweiser zur Verzweigung Grüneck. Nur die fahrbare Rampe erhält
  // einen Abzweigpfeil. Der Abstand bezieht sich auf deren Anfang.
  set(off-1500,junction('Grüneck',5,1500))
  set(off-1000,exit(1000))
  set(off-500,exit(500))
  set(off-98,exit(0))
  set(turn-150,left(150))
  set(turn+52,left(0))
  for(const d of [-10,0,10,20,94,104,114]) set(turn+d,chevron)
  set(on+195,through('Kreuzlingen','Zoll'))

  // Die Entfernungen folgen dem Streckenverlauf inklusive des
  // städtischen Abschnitts bis zum Kreisel, auf Kilometer gerundet.
  for(const s of [2250,5650,9500,15340,18750,22800]) {
    const back=s>turn,km=t=>Math.round((t-s)/1000)
    const rows=back?[['Kreuzlingen Nord',km(length+1260)],['Kreuzlingen Süd',km(27043)]]:
      [['Müllheim',km(turn)],['Grüneck',km(off)]]
    set(s,{kind:'distance',rows,w:back?5.9:4.68,h:2.24})
  }
  return [
    approach(roads.outbound,35,through('Frauenfeld','Müllheim')),
    approach(roads.outbound,44,tunnel('Girsberg',1770)),
    approach(roads.inbound,287,junction('Kreuzlingen Nord',7,500)),
    approach(roads.inbound,294,through('Kreuzlingen Nord','Zoll'))
  ]
}

// Ausrichtung wie die lokale Strassennormale. In den beiden Linkskurven
// zeigen die Leitpfeile von der Aussenseite in den ankommenden Verkehr.
function frame({a,sign}) {
  const {w,h,kind,overhead}=sign,curve=kind==='chevron'
  const angle=Math.atan2(-a.dx,-a.dz)-(overhead?0:curve?.59:.1)
  const c=Math.cos(angle),s=Math.sin(angle)
  const x0=overhead?0:a.right+w/2+(curve?.33:.56)
  const [x,y,z]=roadPoint(a,x0,overhead?5.48+h/2:curve?1.63:1.67+h/2)
  const at=(u,v,t)=>[x+c*u+s*t,y+v,z-s*u+c*t]
  const posts=overhead?[-a.left-.51,a.right+.51]:curve?[0]:[-w*.29,w*.29]
  return {x,y,z,angle,at,posts}
}

// Selbe Koordinaten für Mast, Fundament, Blech, Rückseite und Sperrflächen.
// Nur das Schildblatt benötigt ein eigenes Material und eine Textur.
function structure(span,box) {
  const {sign:{w,h,overhead,kind},a,city}=span
  const {y,at,angle,posts}=frame(span)
  const steel=0x889397,rim=0xc4cdca
  box(at(0,0,0),w+.04,h+.04,.1,steel,angle,true)
  for(const v of [-.33*h,.33*h]) box(at(0,v,-.09),w-.14,.085,.11,rim,angle)
  const postWidth=overhead?.26:.115
  for(const u of posts) {
    const [x,,z]=at(u,0,-.24)
    const ground=city?terrain(x,z):a7Ground(x,z)??a.h
    const base=Math.min(a.h-.14,ground-1.15)
    const top=y+(overhead?.42:h*.39)
    box([x,(top+base)/2,z],postWidth,top-base,postWidth,steel,angle,true)
    if(kind!=='chevron') {
      const w=overhead?.58:.32
      box([x,(a.h+base)/2,z],w,a.h-base+.23,w,0xb0b4ae,angle,true)
    }
  }
  if(!overhead) return
  const mid=(posts[0]+posts[1])/2,l=posts[1]-posts[0]
  for(const v of [-.36,.36]) box(at(mid,v,-.32),l+.3,.16,.28,steel,angle)
  for(let i=0;i<9;i++) {
    const u=posts[0]+l*(i+.5)/9
    box(at(u,0,-.32),.115,.75,.15,rim,angle)
  }
}

export function signSolids(world,span,release) {
  structure(span,([x,y,z],w,h,d,color,angle,solid)=>{
    if(!solid) return
    const c=Math.cos(angle),s=Math.sin(angle)
    const pt=(u,v)=>[x+c*u+s*v,z-s*u+c*v]
    const p=[pt(-w/2,-d/2),pt(w/2,-d/2),pt(w/2,d/2),pt(-w/2,d/2)]
    release.push(world.add(p,y+h/2,y-h/2,null,false,0,true))
  })
}

export function drawSign(batch,span) {
  structure(span,(p,w,h,d,color,angle)=>batch.box(...p,w,h,d,color,angle))
  if(span.sign.kind!=='chevron') return
  const {at,angle}=frame(span)
  batch.face(...at(0,0,.056),1.24,1.1,0x171b1d,angle)
  // Die Leitpfeile sind Teil des Geometriepuffers der Rampe.
  for(const t of [-1,1]) {
    const p=[[-.48,0],[-.02,0],[.49,t*.465],[.03,t*.465]].map(([x,y])=>at(x,y,.068))
    batch.triangles(p,[0,1,2,0,2,3],0xfffefa,t<0)
  }
}

export function signPanel(mesh,span) {
  if(typeof document==='undefined'||span.sign.kind==='chevron') return
  const {w,h}=span.sign,{angle,at}=frame(span)
  const map=canvasTexture(Math.round(w*96),Math.round(h*96),ctx=>{
    ctx.scale(ctx.canvas.width/w,ctx.canvas.height/h)
    paint(ctx,span.sign)
  })
  panel(mesh,...at(0,0,.082),w,h,map,angle)
}

function rect(ctx,x,y,w,h,r,fill,outline,line=.04) {
  ctx.beginPath()
  ctx.roundRect(x,y,w,h,r)
  if(fill) { ctx.fillStyle=fill;ctx.fill() }
  if(outline) { ctx.strokeStyle=outline;ctx.lineWidth=line;ctx.stroke() }
}
function text(ctx,label,x,y,size,max,align='left',color=white) {
  ctx.fillStyle=color
  ctx.textAlign=align
  ctx.textBaseline='middle'
  // Schrifthöhe in Metern. Den Canvastext für die Rasterung hochskalieren.
  ctx.save()
  ctx.scale(.01,.01)
  ctx.font='bold '+Math.round(size*100)+'px Arial, Helvetica, sans-serif'
  ctx.fillText(label,x*100,y*100,max*100)
  ctx.restore()
}
function arrow(ctx,x,y,angle,size,color=white) {
  ctx.save()
  ctx.translate(x,y)
  ctx.rotate(angle)
  ctx.scale(size,size)
  ctx.fillStyle=color
  ctx.beginPath()
  ctx.moveTo(0,-.5)
  for(const [u,v] of [[.42,-.07],[.28,.07],[.11,-.11],[.11,.5],[-.11,.5],[-.11,-.11],[-.28,.07],[-.42,-.07]])
    ctx.lineTo(u,v)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}
function route(ctx,x,y) {
  rect(ctx,x,y,.85,.68,.1,'#c82438',white,.046)
  text(ctx,'7',x+.425,y+.385,.63,.55,'center')
}
function badge(ctx,n,x,y) {
  rect(ctx,x,y,1.52,.81,.08,white)
  text(ctx,n,x+1.15,y+.45,.71,.5,'center',black)
  if(n===5) {
    arrow(ctx,x+.315,y+.33,-.67,.49,black)
    arrow(ctx,x+.616,y+.33,.67,.49,black)
  } else {
    ctx.fillStyle=black
    ctx.fillRect(x+.2,y+.09,.125,.63)
    arrow(ctx,x+.523,y+.344,.78,.59,black)
  }
  ctx.fillStyle=black
  if(n===5) ctx.fillRect(x+.4,y+.41,.13,.31)
}

function portal(ctx,x,y) {
  rect(ctx,x,y,1.27,1.52,.05,white)
  ctx.fillStyle=black
  ctx.beginPath()
  ctx.moveTo(x+.086,y+1.25)
  ctx.lineTo(x+.086,y+.69)
  ctx.arc(x+.635,y+.69,.549,Math.PI,2*Math.PI)
  ctx.lineTo(x+1.184,y+1.25)
  ctx.fill()
  ctx.fillStyle=white
  ctx.beginPath()
  ctx.moveTo(x+.16,y+1.26)
  ctx.lineTo(x+.56,y+.86)
  ctx.lineTo(x+.71,y+.86)
  ctx.lineTo(x+1.11,y+1.26)
  ctx.fill()
  ctx.fillStyle=black
  ctx.fillRect(x+.605,y+1.04,.06,.218)
}

function paint(ctx,sign) {
  const {kind,w,h,name,next,distance,metres,rows,number}=sign
  const background=kind==='tunnel'?blue:green
  ctx.fillStyle=background
  ctx.fillRect(0,0,w,h)
  rect(ctx,.065,.065,w-.13,h-.13,.105,null,white,.055)
  if(kind==='tunnel') {
    portal(ctx,.23,.45)
    text(ctx,name,2.62,.92,.525,2.03,'center')
    text(ctx,metres+' m',2.62,1.62,.43,2.03,'center')
  } else if(kind==='through') {
    route(ctx,.31,.28)
    text(ctx,name,w/2+.19,.71,.91,w-2.38,'center')
    text(ctx,next,w/2,1.65,.81,3.83,'center')
    for(const d of [-2.64,2.64]) arrow(ctx,w/2+d,1.72,Math.PI,1.03)
  } else if(kind==='junction') {
    badge(ctx,number,.24,.23)
    text(ctx,name,1.97,.71,.71,w-2.22)
    text(ctx,distance+' m',w/2,1.63,.7,w-.4,'center')
  } else if(kind==='exit') {
    badge(ctx,number,.27,.27)
    text(ctx,name,1.96,.77,.91,3.42)
    text(ctx,distance?distance+' m':'Grüneck',1.96,1.88,.82,3.27)
    arrow(ctx,6.14,1.29,.67,1.62)
  } else if(kind==='left') {
    arrow(ctx,.77,.78,-Math.PI/2,.92)
    text(ctx,name,1.37,distance?.53:.88,.57,2.85)
    if(distance) text(ctx,distance+' m',1.37,1.16,.45,2.85)
  } else {
    route(ctx,.23,.23)
    rows.forEach(([label,n],i)=>{
      text(ctx,label,1.24,.67+i*.94,.59,w-2.29)
      text(ctx,n,w-.24,.67+i*.94,.59,.63,'right')
    })
  }
}
