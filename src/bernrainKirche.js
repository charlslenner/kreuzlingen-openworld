import { stairway } from './landmarks.js'
import arcades from './arcades.json' with {type:'json'}

// St. Stefan. Die zwölf Teile aus der Basiskarte haben keine eigene EGID.
// Ersten Eckpunkt, Eckenzahl und Höhe vor dem gemeinsamen Aufbau prüfen.
const parts=[
  [-365.33,446.21,4,12,'SakristeiNord',annex,1],
  [-369.85,460.78,6,12,'SakristeiSued',annex,-1],
  [-327.61,456.63,4,16,'FrontNord',front,1],
  [-331.35,469.98,4,16,'FrontSued',front,-1],
  [-346.8,445.8,10,18,'Nordwand',flank,1],
  [-346.8,445.8,3,18,'Nordgesims',cornice],
  [-350.45,444.67,44,18,'Chor',choir],
  [-352.84,445.93,28,22,'Langhaus',nave],
  [-350.04,445.07,7,26,'QuerhausNord',transept,1],
  [-359.14,471.39,8,26,'QuerhausSued',transept,-1],
  [-353.38,458,8,32,'Dachreiter',lantern],
  [-332.73,461.97,5,53,'Turm',tower]
]

const wall=0xe8d8bc,ochre=0xeab376,stone=0xc1b9a6,light=0xf7efdc,
  rim=0xaaa594,plinth=0x928d80,mortar=0x746e64,shadow=0x534e48,
  roof=0x64524a,lead=0x445655,copper=0x677d77,dark=0x273739,
  glass=0x496270,gold=0xf0cb72,wood=0x674733
const sides=[-1,1],pi=Math.PI,half=pi/2

// Lokales X verläuft an der Front nach Norden, +Z zur Bernrainstrasse.
// Sowohl die Stufen als auch ihre Kollisionsflächen nutzen diesen Rahmen.
function frame([x,z],yaw) {
  const c=Math.cos(yaw),s=Math.sin(yaw)
  const point=(u,v)=>[x+c*u+s*v,z-s*u+c*v]
  const rect=(u,v,w,d)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>point(u+i*w/2,v+j*d/2))
  return {point,rect,yaw}
}

export function bernrainKirche(buildings,project,axis) {
  const matches=new Map(parts.map(([x,z,n,h,...args])=>[[...project([x,z]),n,h].join(),args]))
  const found=new Map()
  for(const b of buildings) {
    const part=matches.get([...b.p[0],b.p.length,b.h].join())
    if(!part) continue
    if(b.site||b.frontage||b.v||found.has(part)) throw Error('Mehrfachzuordnung bei St. Stefan')
    found.set(part,b)
  }
  if(found.size!==parts.length) throw Error('Teilgrundrisse von St. Stefan prüfen')
  const {p}=[...found.values()].find(b=>b.h===53)
  const [x,z]=p[2],[u,v]=p[3]
  const f=frame([(x+u)/2,(z+v)/2],Math.atan2(v-z,x-u))
  const [s,d]=axis.local(f.point(0,0))
  if(Math.abs(s-161.32)>.1||Math.abs(d-16.03)>.1||Math.abs(Math.hypot(x-u,z-v)-7.62)>.08)
    throw Error('Ausrichtung des Kirchenportals zur Bernrainstrasse prüfen')

  // Das Gebäude steht quer zum Gefälle. Gleicher Besitzerabschnitt, gleiche
  // Traufenhöhe und gemeinsamer Sockel auch beim Wechsel der Detailstufe.
  const extent=f.rect(0,-21.9,32,57.6),datum={foot:f.point(-.25,6.4),fraction:0}
  for(const [[name,draw,side],b] of found) {
    const site=b.frontage={id:'stStefan'+name,street:'Bernrainstrasse',
      extent,solids:[],labels:[],top:b.h}
    // Der Kirchsteig verläuft unter dem südlichen Querhaus. Die vier
    // vorhandenen Stützen und die Konturen der beiden Überbauten erhalten.
    if(draw===choir||draw===transept&&side<0) {
      const key=b.p.flat().map(v=>Math.round(v*100)).join()
      const supports=arcades.find(a=>a.key===key)?.parts
      if(supports?.length!==(draw===choir?3:1)) throw Error('Durchgang am Kirchsteig prüfen')
      site.base=3.1
      site.reference=datum.foot
      for(const p of supports) site.solids.push({p,top:site.base})
    }
    if(draw===tower) {
      // Der Kirchplatz liegt 68 cm über dem höchsten Fundament des Turms.
      b.lift=.68
      entry(site,f)
    }
    site.draw=function* (batch,building,lod) {
      const start=batch.positions.length
      if(site.base) for(const {p,top} of site.solids) batch.prism(p,-.15,top,plinth,stone)
      yield* draw(painter(batch,f,lod),side,site)
      // Die übrigen Gebäudeteile verwenden denselben Höhenanker wie der
      // Treppenantritt. Ihre Sockel reichen je bis zur eigenen Geländeunterkante.
      if(draw!==tower&&!site.base) batch.groundFrom(start,datum)
    }
  }
}

// Fassaden direkt ins Abschnittsnetz schreiben. Bögen und Zifferblätter
// bestehen aus ebenen Fächern, die Gesimse werfen echte Schatten.
function painter(b,f,lod) {
  const {point,yaw}=f
  function box(x,y,z,w,h,d,c,tilt=0) {
    const [u,v]=point(x,z)
    b.box(u,y,v,w,h,d,c,yaw,tilt)
  }
  function face(x,y,z,w,h,c) {
    const [u,v]=point(x,z)
    b.face(u,y,v,w,h,c,yaw)
  }
  function orb(x,y,z,r,c) {
    const [u,v]=point(x,z)
    b.oval(u,y,v,r,r,r,c,yaw)
  }
  function panel(p,z,c) {
    const vertices=p.map(([x,y])=>{const [u,v]=point(x,z);return [u,y,v]})
    const indices=[]
    for(let i=1;i<p.length-1;i++) indices.push(0,i,i+1)
    b.triangles(vertices,indices,c)
  }
  function arc(x,y,z,r,h,c) {
    const p=[[x-r,y],[x+r,y]],n=lod===2?4:lod?6:12
    for(let i=0;i<=n;i++) p.push([x+r*Math.cos(pi*i/n),y+h+r*Math.sin(pi*i/n)])
    panel(p,z,c)
  }
  function disc(x,y,z,r,c) {
    const n=lod===2?8:lod?12:20
    panel(Array.from({length:n},(_,i)=>[x+r*Math.cos(2*pi*i/n),y+r*Math.sin(2*pi*i/n)]),z,c)
  }
  function taper(x,y,z,r,q,h,c,n=8) {
    const vertices=[],indices=[]
    for(let i=0;i<n;i++) {
      const a=(2*i+1)*pi/n,dx=Math.sin(a),dz=Math.cos(a)
      const [u,v]=point(x+r*dx,z+r*dz),[j,k]=point(x+q*dx,z+q*dz)
      vertices.push([u,y,v],[j,y+h,k])
      const p=i*2,t=(p+2)%(n*2)
      indices.push(p,t,p+1,p+1,t,t+1)
      if(i>0&&i<n-1) indices.push(0,t,p,1,p+1,t+1)
    }
    b.triangles(vertices,indices,c)
  }
  function roofLine(x,z,y,w,d,h) {
    const pts=[]
    for(const a of sides) for(const [dx,dy] of [[-w/2,0],[0,h],[w/2,0]]) {
      const [u,v]=point(x+dx,z+d*a/2)
      pts.push([u,y+dy,v])
    }
    b.triangles(pts,[0,1,2,3,5,4,0,3,1,1,3,4,1,4,2,2,4,5,0,2,3,2,5,3],roof)
  }
  function body(x,z,w,d,h) {
    const start=b.positions.length
    box(x,h/2-.1,z,w,h+.2,d,wall)
    b.plasterFrom?.(start)
    box(x,.51,z,w+.19,1.86,d+.19,plinth)
    box(x,h-.03,z,w+.65,.21,d+.65,shadow)
    if(lod<2) {
      box(x,1.61,z,w+.26,.42,d+.26,stone)
      box(x,h-.26,z,w+.55,.32,d+.55,light)
    }
  }
  function at(x,z,a=0) {return painter(b,frame(point(x,z),yaw+a),lod)}
  return {b,f,lod,box,face,orb,panel,arc,disc,taper,roofLine,body,at}
}

function window(g,x,y,h,r) {
  if(g.lod<2) g.arc(x,y-.15,.18,r+.26,h+.15,light)
  g.arc(x,y,.23,r,h,glass)
  if(g.lod) return
  g.box(x,y-.15,.23,r*2+.74,.26,.48,rim)
  g.face(x,y+(h+r)*.5,.26,.11,h+r,light)
  for(const k of [.31,.63,1]) g.face(x,y+h*k,.26,r*2,.09,stone)
  g.box(x,y+h+r+.16,.23,.29,.42,.27,light)
}

function oculus(g,x,y,r) {
  g.disc(x,y,.19,r+.23,light)
  g.disc(x,y,.23,r,glass)
  if(!g.lod) for(let i=0;i<4;i++) g.box(x,y,.25,.07,r*2,.06,stone,i*pi/4)
}

function pier(g,x,h) {
  if(g.lod===2) {
    g.face(x,h/2,.18,.99,h,ochre)
    return
  }
  g.box(x,h/2,.06,1.14,h,.33,stone)
  g.face(x,(h+1.92)/2,.25,.92,h-2.88,ochre)
  if(g.lod) return
  for(const [y,w,t,c] of [[.67,1.38,2.09,plinth],[2.05,1.21,.7,stone],[2.47,1.41,.19,light],[h-.33,1.45,.32,light]])
    g.box(x,y,.14,w,t,.54,c)
}

function pediment(g,y,r,h) {
  g.panel([[-r,y],[r,y],[0,y+h]],.31,wall)
  for(const s of sides) {
    const a=s*Math.atan(h/r),w=Math.hypot(r,h)
    g.box(-s*r/2,y+h/2,.28,w+.24,.28,.82,light,a)
    if(g.lod<2) g.box(-s*r/2,y+h/2+.19,.3,w+.41,.13,.96,lead,a)
  }
}

function* annex(g,s) {
  g.body(s*7.77,-41.11,4.28,4.59,9.99)
  g.box(s*7.79,10.85,-41.11,4.96,.44,5.18,roof,-s*.44)
  window(g.at(s*9.91,-41.11,s*half),0,2.7,4.25,.8)
}

function* front(g,s) {
  const a=g.at(s*6.94,-2.21)
  pier(a,s*2.35,15.22)
  window(a,0,2.74,5.54,1.19)
  oculus(a,0,11.67,1)
}

function* flank(g,s) {
  const a=g.at(s*10,-2.21,s*half)
  for(const t of [3.42,9.52,15.62,33.69]) window(a,s*t,3.4,6.47,1.23)
  if(g.lod<2) for(const t of [.69,6.47,12.57,18.52,30.93,35.98]) pier(a,s*t,15.05)
}

function* nave(g) {
  g.body(0,-20.51,20,36.6,15.22)
  g.roofLine(0,-20.51,15.22,20.84,37.4,6.81)
  g.body(.68,-27.25,28.54,11.92,15.44)
  g.at(0,-27.25,half).roofLine(0,0,15.45,12.82,30.22,6.35)
  yield
  yield* flank(g,-1)
}

function* choir(g) {
  g.body(0,-41.2,11.8,5.8,14.48)
  g.taper(0,-.24,-43.86,6.3,6.3,14.63,wall)
  g.taper(0,14.36,-43.86,6.58,0,6.43,roof)
  if(g.lod<2) g.taper(0,14.1,-43.86,6.53,6.53,.33,rim)
  for(const a of [pi*.75,pi,pi*1.25]) {
    const side=g.at(Math.sin(a)*5.84,-43.86+Math.cos(a)*5.84,a)
    window(side,0,3.84,6.45,.95)
  }
}

function* cornice(g) {
  g.box(14.98,15.02,-27.25,.78,.38,12.57,light)
  if(g.lod<2) g.box(14.99,14.73,-27.25,.64,.22,12.54,stone)
}

function* transept(g,s) {
  const a=g.at(s*14.95,-27.25,s*half)
  if(s<0) {
    // Die Untersicht beginnt auf derselben Höhe wie der Kollisionskörper.
    a.box(0,9.27,-.68,11.92,12.34,1.36,wall)
    a.box(-.11,3.37,.01,6.14,.54,2.22,light)
    a.box(0,15.02,.03,12.57,.38,.78,light)
  }
  for(const k of sides) {
    if(g.lod<2) {
      if(s>0) pier(a,k*5.03,15.37)
      else a.box(k*5.03,9.27,.06,1.14,12.34,.33,ochre)
    }
    window(a,k*3.34,3.39,6.25,.78)
    if(g.lod<2) window(a.at(k*5.96,-2.47,k*half),0,3.4,6.22,1)
  }
  window(a,0,3.89,7.15,1.29)
  yield
  a.box(0,19.97,-.5,4.6,8.97,1.13,light)
  for(const k of sides) {
    a.box(k*2.86,17.86,-.49,1.23,5.64,1.04,light)
    if(g.lod) continue
    a.box(k*1.72,21.83,.11,.49,4.13,.26,stone)
    a.orb(k*3,20.63,.03,.48,stone)
  }
  pediment(a,15.3,6.25,2.76)
  oculus(a.at(0,.26),0,15.01,.85)
  a.arc(0,19.26,.21,.78,2.87,shadow)
  pediment(a,24.19,2.62,1.44)
}

function finial(g,h,r) {
  g.box(0,h+.87*r,0,.092*r,2.24*r,.092*r,lead)
  if(g.lod<2) g.orb(0,h+.24*r,0,.19*r,gold)
  g.box(0,h+1.5*r,0,.88*r,.083*r,.083*r,gold)
}

function* lantern(g) {
  const a=g.at(0,-27.25)
  a.taper(0,20.19,0,1.96,1.44,3.89,lead)
  if(g.lod===2) a.taper(0,24,0,1.41,1.32,2.3,dark)
  else for(let i=0;i<8;i++) a.box(1.27*Math.cos(i*pi/4),25.17,1.27*Math.sin(i*pi/4),.24,2.31,.24,copper)
  a.taper(0,26.21,0,2.09,.82,1.74,copper)
  a.taper(0,27.95,0,.82,.08,2.31,lead)
  finial(a,30.21,.89)
}

function clock(g) {
  const y=34.48
  g.disc(0,y,.45,1.52,gold)
  g.disc(0,y,.49,1.4,dark)
  g.disc(0,y,.53,.97,0x91a7ad)
  if(g.lod<2) {
    const hours=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI']
    for(const [i,hour] of hours.entries()) {
      const a=i*pi/6,s=Math.sin(a),c=Math.cos(a)
      if(g.lod) {
        g.box(1.19*s,y+1.19*c,.55,.09,.36,.04,gold,-a)
        continue
      }
      const width=ch=>ch==='I'?.11:.216
      let x=-[...hour].reduce((w,ch)=>w+width(ch),0)/2
      for(const ch of hour) {
        const w=width(ch)
        for(const k of ch==='I'?[0]:sides) {
          const offset=x+w/2+(ch==='V'?k*.035:0)
          g.box(1.19*s+offset*c,y+1.19*c-offset*s,.55+k*.004,.051,.331,.04,gold,-a-k*(ch==='V'?.22:.41))
        }
        x+=w
      }
    }
  }
  for(const [a,h] of [[.54,.76],[-.12,1.16]])
    g.box(-Math.sin(a)*h*.45,y+Math.cos(a)*h*.45,.63,.12,h*1.16,.1,gold,a)
  if(!g.lod) g.disc(0,y,.73,.147,gold)
}

function* tower(g,_,site) {
  const a=g.at(0,-3.8)
  a.body(0,0,7.6,7.6,34.78)
  a.box(0,25.39,0,8.53,.47,8.53,rim)
  a.box(0,25.61,0,8.78,.16,8.78,lead)
  for(let i=0;i<4;i++) {
    const side=a.at(0,0,i*half).at(0,3.8)
    for(const k of sides) {
      pier(side,k*3.17,24.91)
      if(g.lod<2) side.box(k*3.17,29.81,.08,1.13,7.81,.36,stone)
      side.face(k*3.17,29.86,.3,.94,6.88,ochre)
      if(!g.lod) for(const y of [26.34,33.33,33.65,34.38])
        side.box(k*3.17,y,.22,1.38,.22,.54,light)
    }
    if(i!==2) {
      window(side,0,10.18,5.54,1.09)
      oculus(side,0,19.31,.81)
      if(g.lod<2) side.arc(0,21.61,.13,.18,.98,dark)
    }
    if(g.lod<2) side.arc(0,26.44,.19,1.7,4.35,stone)
    side.arc(0,26.71,.29,1.38,4.11,0x332925)
    if(!g.lod) {
      for(let k=0;k<14;k++) {
        const h=k*.36,r=Math.sqrt(1.24**2-Math.max(0,h-3.84)**2)
        side.box(0,27.03+h,.35,2*r,.16,.18,0x735849)
      }
      side.box(0,26.52,.26,3.69,.18,.61,light)
    }
    pediment(side,34.48,4.1,2.97)
    clock(side)
    yield
  }
  // Oktogonale Haube mit offener Laterne und schlanker Spitze.
  const profile=[[34.6,4.38,lead],[37.07,4.2,copper],[38.19,4.02,copper],[38.91,3.68,copper],
    [39.45,2.87,lead],[40.15,1.82,dark],[40.5,2.13]]
  if(g.lod===2) profile.splice(2,3,[38.91,3.68,copper])
  for(let i=1;i<profile.length;i++) {
    const [y,r,c]=profile[i-1],[end,q]=profile[i]
    a.taper(0,y,0,r,q,end-y,c)
  }
  if(g.lod===2) a.taper(0,40.5,0,1.71,1.56,3,dark)
  else {
    for(let i=0;i<8;i++) {
      const t=i*pi/4+pi/8
      a.box(1.57*Math.sin(t),41.98,1.57*Math.cos(t),.31,3.13,.31,copper)
      if(i%2===0&&!g.lod) {
        a.taper(1.93*Math.cos(t),43.3,1.93*Math.sin(t),.15,.05,1.64,lead)
        a.orb(1.93*Math.cos(t),45.02,1.93*Math.sin(t),.115,gold)
      }
    }
    a.taper(0,41.15,0,.77,.42,1.76,wood)
  }
  a.taper(0,43.36,0,2.13,1.37,1.2,lead)
  a.taper(0,44.56,0,1.37,.77,2.1,copper)
  a.taper(0,46.66,0,.77,.07,4.3,lead)
  finial(a,51.01,1)
  yield
  portal(g)
  yield
  site.stairs(g)
}

function portal(g) {
  if(g.lod===2) {
    g.arc(0,1.29,.39,2.31,4.12,light)
    g.arc(0,1.4,.44,1.82,3.89,wood)
    return
  }
  g.arc(0,1.25,.29,2.76,4.57,stone)
  g.arc(0,1.29,.39,2.31,4.12,light)
  g.arc(0,1.29,.51,1.89,4.12,shadow)
  g.arc(0,1.37,.61,1.63,3.97,glass)
  g.box(0,3.34,.59,3.53,4.03,.95,shadow)
  for(const s of sides) {
    const x=s*.82
    g.box(x,3.34,1.06,1.58,3.88,.12,wood)
    if(!g.lod) {
      for(const [y,h] of [[2.21,1.15],[4.05,1.94]]) {
        g.box(x,y,1.14,1.27,h,.12,0x977357)
        g.face(x,y,1.22,1.12,h-.16,0x52392a)
        g.face(x,y,1.24,.89,h-.37,wood)
      }
      g.orb(s*.21,2.79,1.34,.086,gold)
      for(let k=0;k<9;k++) g.face(s*3.38,2.93+.57*k,.35,.76,.034,rim)
    }
    const cx=s*2.72
    g.taper(cx,2.11,.76,.38,.31,5.87,light)
    g.box(cx,1.64,.73,1.04,1.21,1,stone)
    if(g.lod===2) continue
    for(const y of [2.19,7.87,8.08]) g.taper(cx,y-.1,.76,.56,.56,.21,stone)
    if(!g.lod) for(const a of sides) g.orb(cx+a*.35,7.89,1.18,.19,stone)
  }
  g.box(0,8.25,.67,6.91,.38,1.59,stone)
  pediment(g.at(0,1.02),8.46,3.62,1.44)
}

function entry(site,f) {
  const add=(x,z,w,d,top,step=false)=>site.solids.push({p:f.rect(x,z,w,d),top,step})
  const porch=[0,.58,20,5.60,1.24],sill=[0,.57,7.19,2.99,1.44]
  add(...porch,true)
  add(...sill,true)
  add(0,.65,3.55,1.31,5.36)
  for(const s of sides) {
    add(s*2.72,.73,1.04,1,8.12)
    add(s*4.24,4.83,.53,3.39,1.64)
    add(s*5.41,4.73,2.04,3.11,4.62)
  }
  // Die Podestkante bildet den achten Anstieg. Der Antritt folgt dem
  // Geländeraster, die letzte Stufe schliesst an die horizontale Fläche an.
  const steps=stairway(site.solids,f,7,k=>[0,3.38+.43*(k+.5),8.1,.43,(7-k)*.155])
  site.stairs=g=>{
    const {box,lod}=g
    for(const [x,z,w,d,h] of [porch,sill]) {
      box(x,h/2-.28,z,w,h+.4,d,stone)
      box(x,h-.04,z,w,.08,d,rim)
    }
    steps({tread(t,c){
      const start=g.b.positions.length
      box(t.u,t.top/2-.29,t.v,t.w,t.top+.42,t.d,c)
      box(t.u,t.top-.04,t.v,t.w,.08,t.d,stone)
      g.b.groundFrom(start,t)
    }},mortar)
    for(const s of sides) {
      const x=s*4.24
      box(x,.42,4.83,.42,1.92,3.27,plinth)
      box(x,1.39,4.83,.53,.12,3.39,stone)
      for(const z of [3.39,6.28]) {
        box(x,1.52,z,.47,.17,.47,rim)
        if(lod<2) g.orb(x,1.73,z,.21,stone)
      }
      if(!lod) {
        for(const [z,y] of [[3.07,1.24],[6.1,.155]]) box(s*3.91,y+.47,z,.061,.94,.061,lead)
        g.at(s*3.91,4.65,-half).box(0,1.625,0,3.47,.076,.074,lead,-.344)
      }
      box(s*5.41,.41,4.73,1.99,1.79,3.04,plinth)
      box(s*5.41,1.3,4.73,2.04,.12,3.11,stone)
      box(s*5.41,1.41,4.72,1.96,.25,3.02,0x486234)
      g.taper(s*5.38,1.43,4.91,1.15,.53,2.24,0x34512e)
      g.taper(s*5.38,3.59,4.91,.61,.092,1.08,0x507038)
      if(!lod) for(let j=0;j<6;j++)
        g.orb(s*5.41+.63*Math.sin(j*2.39),1.55,4.72+.98*Math.cos(j*2.39),.36,j%2?0x759444:0x557334)
    }
  }
}
