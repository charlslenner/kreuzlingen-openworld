import { buildings, project, roads } from './area.js'
import { elevation } from './landmarks.js'
import { frame, length } from './underpass.js'
import { buildUnderpass } from './underpassMesh.js'

const grey=0x858b8b, steel=0x515b62, cream=0xf6f3e5, yellow=0xffcb31
const blue=0x155ba3, dark=0x292e34
// Mittelpunkte aus den Extrema der beiden swisstopo-Achsringe in Szenenmetern.
export const rings=[
  {x:-252.25,z:36.44,r:8.95,axis:14},
  {x:-348.35,z:291.15,r:7.15,axis:12}
]
export const ringRoads=new Set(roads.filter(({kind,p})=>kind==='secondary' &&
  rings.some(({x,z,axis})=>p.every(([u,v])=>Math.abs(Math.hypot(u-x,v-z)-axis)<1.6))))
const approachStart=String(project([139.36,-197.93]))
const approach=roads.find(r=>r.kind==='secondary' && String(r.p[0])===approachStart)
const station=elevation(...approach.p)
const hallCorner=String(project([-128.28,-415.89]))
export const hall=buildings.find(b=>!b.site && !b.frontage && String(b.p[1])===hallCorner)
if(!hall) throw Error('Grundriss der Lebert-Halle nach Kartenimport prüfen')
const facade=elevation(hall.p[1],hall.p[2])

function circle(x,z,r,n=40) {
  return Array.from({length:n},(_,i)=>[x+r*Math.cos(i*2*Math.PI/n),z+r*Math.sin(i*2*Math.PI/n)])
}
function label(name,yaw,y,w,h,bg,fg,font='bold 69px Arial') {
  return {name,yaw,y,w,h,paint(ctx) {
    ctx.fillStyle=bg
    ctx.fillRect(0,0,512,96)
    ctx.fillStyle=fg
    ctx.font=font
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    if(w<3) {
      ctx.strokeStyle=fg
      ctx.lineWidth=4
      ctx.strokeRect(7,6,498,84)
      ctx.beginPath()
      ctx.moveTo(450,19)
      ctx.lineTo(490,48)
      ctx.lineTo(450,77)
      ctx.fill()
    }
    ctx.fillText(name,w<3?229:256,52,w<3?418:490)
  }}
}

export function* lebertHall(batch,building,lod) {
  batch.prism(building.p,-.05,building.h,0xd1d4d3,0x868b8b)
  const f=facade.draw(batch)
  f.box(35.5,.17,14.8,71,.38,.54,grey)
  f.box(35.5,.18,2.7,71,.42,5.4,steel)
  f.box(35.5,.87,5.62,71,1.9,.34,dark)
  if(lod===2) return
  for(let i=0;i<14;i++) {
    const u=3.3+4.93*i
    f.box(u,.48,2.91,4.15,.56,4.65,dark)
    f.face(u,.79,3.03,3.52,3.89,0xa4a8a7)
    f.box(u,.94,.69,4.26,1.56,1.38,grey)
    if(!lod) {
      for(let j=0;j<6;j++) f.face(u,.81,1.73+j*.54,3.52,.045,steel)
      for(const s of [-1,1]) f.pole(u+s*1.91,1.01,1.34,.079,2.62,yellow)
      f.face(u,.83,3.37,3,.48,0x374754)
    }
    if(i%4===0) yield
  }
}

// Statische Kulisse in zwei Laderampen, Teil der zusammengefassten Halle.
function lorry(batch,lod,u) {
  const f=facade.draw(batch)
  f.box(u,7.55,2.57,2.55,11.9,2.86,0xe6e7e4)
  f.box(u,8.76,1.06,2.37,14.2,.45,dark)
  f.box(u,14.99,2.15,2.48,2.68,2.76,0xf2f1eb)
  f.box(u,15.12,2.82,2.54,2.56,1.06,0x344650)
  f.box(u,16.37,1.48,2.02,.1,.82,dark)
  f.box(u,16.37,.81,2.53,.15,.3,grey)
  if(lod===2) return
  for(const s of [-1,1]) {
    f.box(u+s*1.02,16.42,1.12,.37,.08,.21,cream)
    f.box(u+s*1.28,7.55,1.46,.04,11.9,.19,blue)
    for(const v of [3.2,4.4,5.6,11.8,14.9]) {
      f.box(u+s*1.07,v,.54,.45,1,1,dark)
      f.box(u+s*1.31,v,.54,.08,.52,.52,grey)
    }
  }
}

// Schlanke Pappeln am Bahndamm, Gehölze an der nördlichen Rampe.
export const roadsideTrees=[]
for(const [s,d] of [[30,-8],[39,8],[53,8],[64,-8],[75,8],[110,-9],[166,-9],
  [181,8],[197,8],[207,10],[214,7],[223,9],[231,8],[245,9],[253,8],[263,10],[273,8]]) {
  const point=frame(s).point(d)
  point.height=s<180 ? 13+s%5 : 6+s%4
  if(s<180) point.slender=true
  roadsideTrees.push(point)
}

export function bahnhofStreet(owner,emit) {
  function add([x,z],draw,solids=[]) {
    const cell=owner(x,z)
    cell.streetObjects??=[]
    cell.streetObjects.push({draw,solids})
  }
  function sign([x,z],...labels) {
    owner(x,z).signs.push({x,z,kind:'roadside',labels})
  }
  const post=(p,top)=>({p:circle(...p,.11,6),top})
  function lamp(p,yaw) {
    const [x,z]=p
    add(p,(b,lod)=>{
      if(lod===2) return
      b.pole(x,3.79,z,.077,7.58,grey)
      const at=(d,y,w,h,l,col)=>b.box(x+d*Math.sin(yaw),y,z+d*Math.cos(yaw),w,h,l,col,yaw)
      at(.72,7.59,.095,.11,1.5,steel)
      at(1.52,7.57,.38,.16,.97,steel)
      at(1.52,7.48,.32,.04,.87,cream)
    },[post(p,7.6)])
  }
  function island(p,yaw,half,green=false) {
    const [x,z]=p, c=Math.cos(yaw),s=Math.sin(yaw)
    const outline=(w,d)=>[[-w,.35-d],[.33-w,-d],[w-.33,-d],[w,.35-d],
      [w,d-.35],[w-.33,d],[.33-w,d],[-w,d-.35]].map(([u,v])=>[x+c*u+s*v,z-s*u+c*v])
    const base=outline(green ? .61 : .5,half)
    add(p,b=>{
      b.prism(base,-.02,.126,grey,0xd1ccbc)
      b.prism(outline(green ? .5 : .39,half-.12),.125,.14,grey,green?0x79934b:0x9c978c)
      b.pole(x,.64,z,.136,1,dark)
      for(let i=0;i<3;i++) b.pole(x,.37+i*.285,z,.139,.135,yellow)
    },[{p:base,top:.13},post(p,1.12)])
  }
  function directions(p,yaw,names) {
    add(p,b=>b.pole(p[0],1.83,p[1],.059,3.66,grey),[post(p,3.65)])
    sign(p,...names.map((name,i)=>label(name,yaw,3.7-i*.51,2.54,.45,
      i===0?'#126b49':i===1?'#14559a':'#eeeae0',i===2?'#24323e':'white','bold 66px Arial')))
  }
  function yieldSign(p,yaw) {
    const [x,z]=p
    add(p,(b,lod)=>{
      if(lod===2) return
      b.pole(x,1.48,z,.047,2.96,grey)
      const face=(u,y,v)=>[x+u*Math.cos(yaw)+v*Math.sin(yaw),y,z-u*Math.sin(yaw)+v*Math.cos(yaw)]
      for(const [r,v,color] of [[.56,.05,0xce2c2e],[.421,.06,cream]])
        b.triangles([face(-r,2.81+r*.57,v),face(0,2.81-r*1.14,v),face(r,2.81+r*.57,v)],[0,1,2],color)
      const disk=circle(0,1.68,.408,20).map(([u,y])=>face(u,y,.05))
      for(let i=1;i<19;i++) b.triangles(disk,[0,i,i+1],blue)
      for(let i=0;i<3;i++) {
        const at=(t,r)=>face(Math.cos(t)*r,1.68+Math.sin(t)*r,.063)
        const t=i*2.094
        b.triangles([at(t,.27),at(t,.19),at(t+1,.19),at(t+1,.27),
          at(t+1,.12),at(t+1.62,.235),at(t+1,.34)],[0,2,1,0,3,2,4,6,5],cream)
      }
    },[post(p,3.12)])
  }
  function teeth(p,yaw) {
    const [x,z]=p, c=Math.cos(yaw),s=Math.sin(yaw)
    add(p,b=>{
      const at=(u,v)=>[x+c*u+s*v,.007,z-s*u+c*v]
      for(let u=-1.5;u<=1.5;u+=.59)
        b.triangles([at(u-.24,0),at(u,.62),at(u+.24,0)],[0,1,2],cream)
    })
  }
  buildUnderpass(add)
  for(const [i,{x,z,r}] of rings.entries()) {
    const p=circle(x,z,r)
    add([x,z],(b,lod)=>{
      b.prism(circle(x,z,r+.89),-.016,.007,grey,0xb8ad99)
      b.prism(p,.006,.41,0x817d73,0x9ea285)
      b.prism(circle(x,z,r-.19),.406,.49,0x758449,0x869e53)
      b.bush(x,.42,z,r-.22,.57,r-.22,0x809848)
      if(lod===0) for(const [u,v] of circle(x,z,r,96)) b.pole(u,.23,v,.042,.42,0x5a5b56)
      if(i) {
        b.box(x+2.28,1.25,z+.9,3.63,1.32,.39,0xbcbcb6,1.87)
        b.box(x+1.52,1.25,z-2.63,2.43,1.32,.39,0xa3a59e,1.46)
      } else {
        b.box(x,1.57,z,8.63,1.99,.43,0xa3a5a1,Math.PI)
        b.box(x+4.55,1.36,z+1.54,.41,1.64,3.54,0x939795)
      }
    },[{p,top:.49},{p:circle(x,z,4.7,16),top:i?1.93:2.57}])
    if(!i) sign([x,z-.22],label('CONSTANCIA',Math.PI,2.03,8.26,.93,'#aaada9','#484b4b','55px Arial'))
  }

  // Kurze Bahnhofzufahrt. Die Bucht liegt links in Richtung Kreisel.
  const at=(back,side=0)=>station.point(station.length-back,side)
  const [x,z]=at(0),[u,v]=at(1),yaw=Math.atan2(u-x,v-z)
  const [bx,bz]=at(18,5.59)
  add([bx,bz],b=>{
    b.prism(station.rect(station.length-18,5.59,11.8,2.57),-.03,-.002,grey,0x888681)
    for(const back of [12.2,18,23.8]) {
      const [x,z]=at(back,5.59)
      b.box(x,.003,z,2.54,.009,.118,0x70aaca,yaw)
    }
  })
  for(const side of [-1,1]) for(let i=0;i<4;i++) {
    const [x,z]=at(9.33,side*(.86+i*.92))
    emit({x,z,ux:u-at(2)[0],uz:v-at(2)[1],length:3.55,width:.49,color:yellow,y:.003})
  }
  island(at(4.97),yaw,2.3,true)
  island(at(13.2),yaw,1.4)
  directions(at(4.97),yaw,['St. Gallen','Romanshorn','Bahnhof'])
  yieldSign(at(3,-4.98),yaw)
  teeth(at(1,-2.06),yaw)
  lamp(at(23,7.44),yaw+Math.PI/2)
  for(const [s,dir] of [[12,-1],[length-11,1]]) {
    const f=frame(s),yaw=Math.atan2(-dir*f.dx,-dir*f.dz)
    island(f.point(),yaw,2.32)
    directions(f.point(),dir<0?yaw+Math.PI:yaw,dir<0?['Zürich','Konstanz','Zentrum']:['Konstanz','Frauenfeld','Zentrum'])
    const g=frame(s+dir*4.3)
    yieldSign(g.point(dir*5.33),yaw)
    teeth(g.point(dir*2.07),yaw)
  }
  for(const [s,d] of [[18,1],[49,-1],[82,1],[112,-1],[172,1],[203,-1],[232,1],[263,1],[281,-1]]) {
    const f=frame(s)
    lamp(f.point(d*5.41),Math.atan2(f.dz*d,-f.dx*d))
  }

  // Kronen der Pappeln ergänzen die schlanken Bauminstanzen.
  for(const point of roadsideTrees) if(point.slender) {
    const [x,z]=point,h=point.height
    add(point,(b,lod)=>{
      b.bush(x,h*.61,z,1.39,h*.37,1.37,0x557341)
      if(!lod) b.bush(x+.27,h*.63,z,1.36,h*.29,1.21,0x6a8248)
    })
  }
  for(let s=199;s<270;s+=3.3) {
    const p=frame(s).point(6.84)
    add(p,b=>b.bush(p[0],1.06,p[1],1.87,1.38+(s%1),1.93,0x517138))
  }
  // Bestehende Schienen bleiben auf Geländeniveau. Portalmasten der Fahrleitung.
  const track=elevation(project([87.56,-243.41]),project([-19.57,-275.21]))
  for(let i=-1;i<=4;i++) {
    const s=i*29
    const p=track.point(s,3.1),q=track.point(s,-21.8)
    add(track.point(s,-9),(b,lod)=>{
      for(const [x,z] of [p,q]) b.pole(x,4.1,z,.108,8.2,grey)
      b.wall(p,q,8,.14,.19,steel)
      if(lod===2) return
      b.wall(p,q,7.57,.095,.12,steel)
      for(let j=-21;j<=3;j+=1.5) {
        const [x,z]=track.point(s,j)
        b.pole(x,7.78,z,.043,.42,steel)
      }
      for(const offset of [0,-5,-11,-17]) {
        const t=track.point(s,offset),[x,z]=t
        b.pole(x,7.03,z,.04,1.19,steel)
        if(i<4) b.wall(t,track.point(s+29,offset),6.45,.037,.037,dark)
      }
    },[post(p,8.2),post(q,8.2)])
  }

  const railFence=elevation(track.point(-21,3.67),track.point(22,3.67))
  add(railFence.point(22,0),(b,lod)=>{
    const f=railFence.draw(b)
    f.box(21.5,0,.85,43,.1,.155,grey)
    if(lod===2) return
    for(let i=0;i<=43;i+=2.5) f.pole(i,0,.45,.053,.9,steel)
    for(let i=0;i<42;i+=2) f.foliage(i,1.16,.26,1.2,.56,.43,0x75834f)
  },[{p:railFence.rect(21.5,0,43,.12),top:.93}])

  // Hallenfront und Hof folgen der unveränderten Grundrisskante.
  const lettering=facade.label(16,.32,10.66,21,4.19)
  sign([lettering.x,lettering.z],label('LeBeRT',lettering.labels[0].yaw,
    10.66,21,4.19,'#e2e4e1','#285789','italic bold 77px Arial'))
  add(facade.point(32,10),b=>{
    b.prism(facade.rect(32,10,63,20),-.04,-.009,grey,0x97958d)
  })
  for(const u of [18.09,42.74])
    add(facade.point(u,9),(b,lod)=>lorry(b,lod,u),[{p:facade.rect(u,9,2.66,15),top:4.03}])
  const canopy=elevation(project([-74.74,-437.56]),project([-65.25,-464.3]))
  const roof=canopy.rect(12,7,18,9)
  add(canopy.point(12,7),b=>{
    const f=canopy.draw(b)
    b.prism(roof,5.03,5.83,dark,steel)
    f.box(12,7,5,18.02,9.02,.11,cream)
    f.box(12,7,-.03,21,11,.045,0xa6a6a1)
    for(const u of [6,12,18]) {
      f.box(u,7,2.54,.42,.5,5.08,steel)
      f.box(u,7,1.08,1.44,.86,2.16,cream)
      f.box(u,7,1.54,1.51,.9,.62,dark)
      f.box(u,7,.29,1.53,.92,.58,blue)
    }
  },[{p:roof,base:5,top:5.83},...[6,12,18].map(u=>({p:canopy.rect(u,7,1.52,.92),top:5}))])
  const logo=canopy.label(10,11.52,5.52,6,.96)
  sign([logo.x,logo.z],label('SOCAR',logo.labels[0].yaw,5.52,6,.96,'#222832','white'))
  const front=canopy.point(2.94,7)
  sign(front,label('SOCAR',logo.labels[0].yaw+Math.PI/2,5.66,8.94,1.33,'#222832','white'))
  add(front,b=>{
    const f=canopy.draw(b)
    for(const [i,color] of [0x009c65,0x1d77c5,0xed322d].entries())
      f.box(2.8,10.2+i*.26,6.09+i*.36,.29,.47,1.04,color,-.21)
  })
}
