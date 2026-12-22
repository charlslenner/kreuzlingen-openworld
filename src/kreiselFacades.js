import { elevation, stairway } from './landmarks.js'
import { dreispitzFacades, cornerBalconies, handrail } from './dreispitzFacades.js'
import { pane,sheet,roof,historic,modern,shops,sign } from './hauptFacades.js'

const white=0xf8f6eb,cream=0xf3e9ce,iron=0x333637,zinc=0x929995,stone=0xc6bfb2
const red=0x953e37,green=0x325849,tile=0x744637,beam=0x732c2a,dark=0x23292a

// Wie auf der nördlichen Hauptstrasse sind Eckpunkt, Eckenzahl und Höhe
// gemeinsam der Schlüssel. Kleinere Dachpolygone liegen auf den Haupthäusern.
const plots=[
  [761.47,260.58,22,15,'ceha',16,10.5,10.5,0xbab6ac],
  [713.9,315.5,13,19,'abschluss',1,10.91,14.72,white,3,green,13.3],
  [712.24,313.52,9,20,'hofNord',2,11,11.24,white],
  [726.06,355.02,5,13,'terrasse',0,7.72,13,white,2,0,11.51],
  [729.76,358.15,4,7,'wintergarten',0,4.54,4.78,dark],
  [737.48,378.88,9,11,'giebelWest',0,7.43,11,cream,2,0,8.6],
  [748.68,393.11,15,11,'rot',0,10.49,11,white,3,red],
  [746.75,397.17,5,14,'dachRot',0,11,14,white,0,0,7.5],
  [751.39,406.31,4,8,'zwischenbau',0,7.75,8,stone],
  [752.23,407.9,5,14,'gruen',0,10.82,15.3,white,3,green,11.29],
  [751.87,409.92,4,17,'mansarde',0,11.81,12.02,tile],
  [750.81,416.37,4,21,'kamin',0,17.6,17.85,cream],
  [770.96,470.99,5,15,'fachwerk',0,6.93,15,white,2,0,13.39],
  [788.11,480.66,5,15,'ladenSued',0,10.8,15,0xf4edda,3,0x698063,11.7],
  [799.55,487.24,7,14,'giebelSued',0,10.13,14,white,3,red,11.4],
  [816.3,497.32,6,15,'bandSued',0,11.26,15,0xf3f1e7,3,0,11.42]
]

export function kreiselFacades(buildings,project) {
  dreispitzFacades(buildings,project)
  const specs=new Map(plots.map(([x,z,n,h,...row])=>[[...project([x,z]),n,h].join(),row]))
  for(const house of buildings) {
    if(house.site||house.frontage||house.v) continue
    const {p,h}=house,row=specs.get([...p[0],p.length,h].join())
    if(!row) continue
    const [id,edge,eave,top,color,floors,shutters,depth]=row
    const site={id,street:id==='abschluss'?'Hauptstrasse':'Löwenkreisel–Bärenkreisel',top,labels:[],solids:[]}
    const style={id,edge,eave,color,floors,shutters,depth}
    const faces=p.map((pt,i)=>elevation(pt,p[(i+1)%p.length]))
    if(id==='ceha') centre(site,p,faces)
    else if(id==='abschluss') neuroth(site,p,faces,style)
    else if(id==='fachwerk'||id==='terrasse') restaurant(site,p,faces,style)
    else neighbours(site,p,faces,style)
    site.extent=p.concat(...site.solids.map(o=>o.p))
    house.frontage=site
  }
}

function plaster(b,p,h,color,base=-.04) {
  const start=b.positions.length
  b.prism(p,base,h,color,0x6b6761)
  b.plasterFrom(start)
}

function table(f,x,d,y) {
  f.pole(x,d,y+.39,.069,.78,iron)
  f.pole(x,d,y+.78,.48,.075,cream)
  for(const j of [-1,1]) {
    f.box(x+j*.81,d,y+.46,.47,.5,.082,0xa68158)
    f.box(x+j*1.03,d,y+.68,.068,.49,.49,iron)
    for(const u of [-.18,.18]) for(const v of [-.18,.18])
      f.box(x+j*.81+u,d+v,y+.22,.042,.048,.45,iron)
  }
}

function centre(site,p,faces) {
  const front=faces[16],corner=faces[14],side=faces[13]
  const brands=(e,x,dir)=>{
    sign(site,e,x,.081,8.67,7.67,2.88,'ceha!','transparent','#ef383b','italic 900 106px Arial')
    site.labels.at(-1).labels[0].decal=true
    sign(site,e,x+dir*8.46,.081,8.37,7.73,1.51,'MIGROS','transparent','#ff751e','900 96px Arial')
    site.labels.at(-1).labels[0].decal=true
    sign(site,e,x+dir*15.72,.17,8.29,4.85,1.13,'DENNER','#ba222c')
  }
  brands(front,4.2,1)
  brands(side,side.length-4.2,-1)
  sign(site,corner,4.6,1.12,4.26,5.93,.81,'ceha!','#23292a','#ef4441','italic 900 92px Arial')
  for(const e of [front,corner,side]) {
    const w=e.length
    site.solids.push({p:e.rect(w/2,.52,w,1.12),base:3.73,top:4.73})
    if(e!==corner) sign(site,e,w*.58,1.13,4.26,4.26,.62,'MIGROS','#24282a','#ff8b28')
  }
  const cafe=[3.3,5.75,8.2]
  const entry=stairway(site.solids,side,8,j=>[9.3,.19+j*.354,4.4,.354,(8-j)*.055])
  const terrace=faces[11]
  site.solids.push({p:terrace.rect(6.83,1.52,13.66,3.04),top:.39,step:true})
  site.solids.push({p:terrace.rect(6.83,3,13.66,.1),top:1.36})
  const descent=elevation(terrace.point(0,0),terrace.point(0,3.04))
  const steps=stairway(site.solids,descent,12,j=>[1.52,.17+j*.34,3.04,.34,(12-j)*.0325])
  for(const x of cafe) site.solids.push({p:corner.rect(x,1.46,2.16,1.04),top:.98,local:true})
  site.draw=function* (b,house,lod) {
    plaster(b,p,10.39,0xc1bdb3)
    b.prism(p,10.39,10.5,zinc,0x686b68)
    entry(side.draw(b),stone)
    const walk=terrace.draw(b)
    walk.box(6.83,1.52,.185,13.66,3.04,.41,0xaaa69a)
    walk.box(6.83,3,1.35,13.66,.069,.072,zinc)
    for(let j=0;j<=12;j++) walk.box(j*1.135,3,.86,.062,.064,.99,iron)
    if(!lod) for(let j=0;j<76;j++) walk.box(j*.179,3,.86,.025,.03,.91,zinc)
    steps(descent.draw(b),stone,step=>{ if(lod<2) handrail(b,descent,step,1,.193) })
    yield
    for(const [i,e] of faces.entries()) {
      if(e.length<1.7) continue
      const f=e.draw(b),w=e.length,count=Math.ceil(w/2.13),dx=w/count
      const retail=i>=11&&i<=16||i===20
      f.box(w/2,.022,3.46,w,.14,6.94,dark)
      f.box(w/2,.047,6.98,w,.22,.14,stone)
      if(retail) {
        f.box(w/2,.51,4.23,w,1.17,.91,dark)
        f.box(w/2,.56,3.78,w,1.15,.066,zinc)
      }
      if(lod===2) continue
      for(let j=0;j<count;j++) {
        const x=(j+.5)*dx
        f.face(x,.107,5.81,dx-.064,2.12,0x3f4a50,true)
        f.face(j*dx,.035,8.71,.033,3.24,0x797d7a)
        if(!retail) continue
        const door=i===15||i===16&&j>=10&&j<13||i===13&&Math.abs(x-9.3)<2.1||i===11&&j===3
        f.face(x,.119,1.91,dx-.09,3.52,[0x344345,0x465658,0x344142][j%3],true)
        f.box(x,.144,3.12,dx,.073,.081,iron)
        if(door) {
          f.box(x,.179,1.53,.084,.123,3.04,zinc)
          f.face(x,.19,1.35,dx,.083,white)
          f.face(x,.188,2.76,dx-.22,.14,0xe8ce91)
        } else if(!lod) {
          f.face(x,.163,.42,dx,.15,iron)
          for(let a=0;a<3;a++) f.face(x+.21,.168,1.01+a*.46,dx*.49,.047,0xbaa98c)
          if(j%4===1) f.face(x,.175,1.64,.76,1.16,0xc29956)
        }
      }
      if(i===14) {
        const start=b.positions.length
        for(const x of cafe) table(f,x,1.46,0)
        b.groundFrom(start)
      }
      yield
    }
  }
}

function neuroth(site,p,faces,style) {
  const front=faces[1],e=faces[2],x=e.length/2
  sign(site,e,x,.39,3.48,3.17,.61,'NEUROTH','#454448','#f9f8ee')
  sign(site,front,front.length-4,.39,3.48,6.31,.6,'NEUROTH','#454448')
  sign(site,faces[3],3.61,.39,3.48,5.47,.6,'NEUROTH','#454448')
  for(const y of [3.91,7.29]) site.solids.push({p:e.rect(x,.49,2.54,1.01),base:y-.16,top:y+1})
  site.draw=function* (b,house,lod) {
    plaster(b,p,style.eave,white)
    roof(front.draw(b),front.length,style.depth,style.eave,site.top,site.id,white,lod)
    yield
    for(const i of [1,2,3,8]) {
      const face=faces[i],w=face.length,f=face.draw(b)
      shops(f,w,{id:'ciao'},lod)
      f.box(w/2,.134,3.48,w,.47,.61,iron)
      if(i!==2) historic(f,w,style.eave,3,style,lod,true)
      else for(const y of [3.91,7.29]) {
        f.box(x,.51,y,2.55,1.1,.16,stone)
        f.box(x,.064,y+1.27,1.55,.16,2.44,green)
        f.box(x,1.03,y+1,2.47,.063,.074,iron)
        for(const k of [-1,1]) f.box(x+k*1.21,.54,y+1,.068,1,.071,iron)
        if(lod<2) for(let j=-6;j<=6;j++) f.box(x+j*.2,1.03,y+.52,.034,.04,.98,iron)
      }
      yield
    }
  }
}

// Ziegeldach mit durchgehendem First und einzeln gedeckten Giebelgauben.
function gable(f,w,d,h,top,count,lod,color=white) {
  const rise=top-h
  for(const x of [0,w]) sheet(f,[[x,0,h],[x,-d,h],[x,-d/2,top]],color)
  for(const v of [.43,-d-.43]) {
    sheet(f,[[-.37,v,h],[w+.37,v,h],[w+.37,-d/2,top],[-.37,-d/2,top]],tile)
    f.box(w/2,v,h,w+.86,.18,.22,0x493e35)
    if(!lod) for(let j=1;j<rise*3;j++) {
      const t=j/(rise*3)
      f.box(w/2,v*(1-t)-d*t/2,h+t*rise,w+.68,.047,.047,0x915d44)
    }
  }
  f.box(w/2,-d/2,top,w+.83,.26,.22,0x563729)
  for(let j=0;j<count;j++) {
    const x=w*(j+1)/(count+1),a=count===3?1.03:.78,v=count===3?-1.06:-.45
    const base=h+(.43-v)*rise/(d*.5+.43)-.05,y=base+1.58
    const back=v-2.25*(d*.5+.43)/rise
    f.box(x,(v+back)/2,(base+y)/2,a*2,v-back,1.58,color)
    sheet(f,[[x-a,v,y],[x+a,v,y],[x,v,y+.58]],color)
    for(const k of [-1,1]) {
      const u=x+k*(a+.18)
      sheet(f,[[u,v+.27,y-.043],[u,back,y-.043],[x,back,y+.61],[x,v+.27,y+.61]],0x5f3a2b)
    }
    if(lod<2) pane(f,x,v,y-.78,a*1.45,1.18,!lod,white)
  }
}

function timber(f,w,lod,front) {
  const n=Math.round(w/3.34),pitch=w/n
  for(const y of [.58,3.19,3.65,4.59,6.62]) f.box(w/2,.093,y,w,.2,.196,beam)
  for(let j=0;j<=n;j++) {
    f.box(j*pitch,.095,3.57,.193,.216,6.73,beam)
    if(j===n) break
    const x=(j+.5)*pitch
    const entrance=front&&j===Math.floor(n/2)
    for(const k of [-1,1]) {
      f.box(x,.105,4.13,Math.hypot(pitch-.13,.99),.154,.143,beam,k*Math.atan2(.99,pitch-.13))
      if(j%2===0&&!entrance) f.box(x,.085,1.85,Math.hypot(pitch,2.51),.153,.154,beam,k*Math.atan2(2.51,pitch))
    }
    if(entrance) {
      f.box(x,.18,1.42,1.79,.19,2.86,beam)
      f.face(x,.289,1.42,1.53,2.66,dark)
      f.face(x,.307,1.77,1.29,1.76,0x435557,true)
      f.box(x-.53,.36,1.19,.052,.091,.51,cream)
    }
    if(lod===2) continue
    for(const y of [1.91,5.63]) {
      if(j%2===0&&y<3) continue
      pane(f,x,.19,y,1.78,1.63,!lod,white)
      for(const k of [-1,1]) {
        f.box(x+k*1.26,.22,y,.49,.117,1.72,0x796b60)
        if(!lod) for(let i=-3;i<=3;i++) f.face(x+k*1.26,.291,y+i*.21,.44,.032,0x504943)
      }
    }
  }
}

function patio(f,lod) {
  for(const x of [3.24,8.31,13.38]) {
    f.pole(x,3.94,1.57,.054,3.13,iron)
    for(let i=0;i<8;i++) {
      const q=j=>[x+2.46*Math.sin(j*Math.PI/4),3.94+2.27*Math.cos(j*Math.PI/4),2.44]
      sheet(f,[q(i),q(i+1),[x,3.94,3.19]],0xffefc9)
      sheet(f,[q(i),q(i+1),[...q(i+1).slice(0,2),2.29],[...q(i).slice(0,2),2.29]],cream)
    }
    if(lod<2) for(const k of [-1,1]) table(f,x+1.2*k,3.94,0)
  }
  for(let i=0;i<7;i++) {
    const x=1.1+i*2.38
    f.pole(x,6.56,.29,.47,.59,0x8c8176)
    f.pole(x,6.56,.56,.51,.123,stone)
    f.foliage(x,6.56,.96,.69,.68,.63,i%2?0x899c48:0x607d36)
    if(!lod) for(let j=0;j<12;j++) f.foliage(x+.53*Math.sin(j*2.4),6.56+.5*Math.cos(j*2.4),
      1.31+.28*Math.sin(j),.118,.124,.123,i%2?0xb67fbc:0xffeaba,'flower')
  }
  for(let i=0;i<=8;i++) {
    const x=.2+i*2.01
    f.pole(x,7.92,.42,.058,.84,zinc)
    f.pole(x,7.92,.84,.083,.066,iron)
    if(i===8||i===3||lod===2) continue
    for(let j=0;j<6;j++) {
      const y=t=>.74-.31*Math.sin(t*Math.PI/6)
      f.box(x+(j+.5)*.335,7.92,(y(j)+y(j+1))/2,.38,.033,.038,iron,Math.atan2(y(j)-y(j+1),.335))
    }
  }
}

function restaurant(site,p,faces,style) {
  const {id,eave,depth}=style,front=faces[0],w=front.length,bear=id==='fachwerk'
  const solid=(x,v,width,d,top,base=0)=>site.solids.push({p:front.rect(x,v,width,d),base,top,local:bear})
  let stairs
  if(bear) {
    for(const x of [3.24,8.31,13.38]) {
      solid(x,3.94,4.63,1.13,.98)
      solid(x,3.94,.12,.12,3.13)
      solid(x,3.94,4.74,4.35,3.19,2.29)
    }
    for(let i=0;i<7;i++) solid(1.1+i*2.38,6.56,1,1,1.51)
    for(let i=0;i<=8;i++) solid(.2+i*2.01,7.92,.13,.13,.86)
    solid(3.21,7.92,6,.04,.74)
    solid(12.26,7.92,8,.04,.74)
  } else {
    solid(12,2.18,20,4.36,1.275)
    stairs=stairway(site.solids,front,7,j=>[13,4.51+j*.3,2.43,.31,(7-j)*.182])
    for(const x of [6.91,18.1]) solid(x,4.26,7.75,.11,2.31)
  }
  site.draw=function* (b,house,lod) {
    plaster(b,p,eave,white)
    const f=front.draw(b)
    gable(f,w,depth,eave,site.top,bear?3:7,lod)
    yield
    if(bear) {
      for(const i of [0,1,4]) {
        const e=faces[i],side=e.draw(b)
        timber(side,e.length,lod,i===0)
        if(i!==0) {
          for(let j=1;j<=4;j++) {
            const z=j*1.51
            side.box(e.length/2,.08,eave+z,e.length*(1-z/8.07),.16,.18,beam)
          }
          side.box(e.length/2,.1,10.83,.2,.19,7.92,beam)
        }
        yield
      }
      const outside=b.positions.length
      patio(f,lod)
      b.groundFrom(outside)
    } else {
      historic(f,w,eave,2,style,lod,true)
      const side=faces[4].draw(b)
      historic(side,faces[4].length,eave,2,style,lod,false)
      if(lod<2) for(const x of [3,5.82,8.64]) pane(side,x,0,9.09,1.04,1.51,!lod,white)
      for(let i=0;i<7;i++) {
        const x=(i+.5)*w/7
        f.box(x,.05,2.53,3.31,.17,2.79,iron)
        f.face(x,.146,2.57,3.11,2.43,0x52646c,true)
        f.face(x,.157,2.57,.075,2.43,white)
      }
      f.box(12,2.18,.63,20,4.36,1.29,0xbcb4a4)
      stairs(f,stone)
      for(const x of [6.91,18.1]) {
        f.box(x,4.26,2.29,7.75,.072,.064,iron)
        for(let j=-3;j<=3;j++) {
          f.box(x+j*1.1,4.26,1.67,1.08,.038,.74,0x90a8a8)
          f.box(x+j*1.1-.54,4.26,1.78,.045,.055,1.06,iron)
        }
      }
      if(lod<2) for(const x of [4.4,7.2,10.1,16.5,19.6]) table(f,x,3,1.28)
      sheet(f,[[13,.13,4.42],[22,.13,4.42],[22,3.51,3.92],[13,3.51,3.92]],cream)
      f.box(17.5,3.51,3.83,9,.11,.2,white)
    }
  }
}

function neighbours(site,p,faces,style) {
  const {id,eave,color,edge,floors,depth}=style
  const front=faces[edge],w=front.length
  const base={mansarde:11.64,kamin:12.81,dachRot:10.5}[id]
  if(base) site.base=base
  const steps=id==='rot'||id==='gruen'
  const balconies=id==='bandSued'&&cornerBalconies(site,front)
  const door=id==='rot'?w*.625:w/2
  const flight=steps&&stairway(site.solids,front,6,i=>[door,.16+i*.327,2.36,.33,(6-i)*.166])
  if(id==='rot') for(const y of [4.04,7.19])
    site.solids.push({p:front.rect(w/2,.59,3.25,1.26),base:y-.085,top:y+1.08})
  site.draw=function* (b,house,lod) {
    const f=front.draw(b)
    plaster(b,p,eave,color,base)
    if(id==='giebelWest'||id==='dachRot'||id==='gruen')
      gable(f,w,depth,eave,site.top,id==='giebelWest'?2:id==='gruen'?4:1,lod,color)
    else if(depth) roof(f,w,depth,eave,site.top,id==='giebelSued'?'giebel':id,color,lod)
    else b.prism(p,eave,site.top,stone,0x5d5a55)
    yield
    if(id==='wintergarten') {
      for(const e of faces) shops(e.draw(b),e.length,{id:'ciao'},lod)
      return
    }
    if(!floors) return
    for(const [i,e] of faces.entries()) {
      if(e.length<3||i!==edge&&lod===2) continue
      const side=e.draw(b),store=id.endsWith('Sued')||id==='giebelWest'
      if(store) shops(side,e.length,style,lod)
      if(id==='bandSued') modern(side,e.length,eave,{...style,type:'band'},lod,true,true)
      else historic(side,e.length,eave,floors,style,lod,store)
      yield
    }
    if(balconies) balconies(f,lod)
    if(steps) {
      flight(f,stone)
      f.box(door,.32,3.71,2.62,.85,.23,white)
      if(id==='rot') for(const y of [4.04,7.19]) {
        f.box(w/2,.59,y,3.25,1.26,.17,stone)
        for(const j of [-1,1]) f.box(w/2+j*1.56,.61,y+.55,.061,1.21,.97,iron)
        f.box(w/2,1.16,y+1.04,3.2,.079,.063,iron)
        if(!lod) for(let j=-8;j<=8;j++) f.box(w/2+j*.19,1.16,y+.57,.039,.047,.94,iron)
      }
    }
  }
}
