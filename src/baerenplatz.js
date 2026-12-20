import { elevation } from './landmarks.js'
import { shelterGlass, platformClock, platformPosts } from './kreiselDetails.js'
import { edges } from './baerenStops.js'

const yellow=0xffcc35,white=0xf4f2e7,steel=0x858f90,dark=0x3e494e
const glyphs=[
  [[0,0],[0,1],[.75,1],[1,.86],[1,.64],[.75,.5],[0,.5],[.75,.5],[1,.38],[1,.13],[.75,0],[0,0]],
  [[0,1],[0,.14],[.22,0],[.78,0],[1,.14],[1,1]],
  [[1,.92],[.8,1],[.22,1],[0,.88],[0,.65],[1,.35],[1,.12],[.78,0],[.2,0],[0,.08]]
]

export function baerenplatz({platform:e,main},{add,detail,owner,plot,line}) {
  const at=e.point,rect=e.rect
  // Dieselbe Bodentextur wie die Hauptstrasse. Offene Zufahrten an
  // beiden Enden lassen Raum für die Schleppkurven der langen Fahrzeuge.
  plot({p:[[9,-10],[9,-.4],[12,.94],[18,6.33],[25,6.62],[31,5.65],
    [74,5.65],[82,6.85],[88,6.85],[95,2.55],[101,.08],[102,-10]]
    .map(p=>at(...p)),roadway:true,color:'#73716d'})
  for(const s of [21,88]) for(let i=0;i<11;i++) {
    const d=5.25+i*.94
    line(main.at(s-1.85,d),main.at(s+1.85,d),.49,yellow)
  }
  for(let s=32;s<73;s+=2) line(at(s,5.45),at(s+1.8,5.45),.15,white)
  for(let s=26;s<84;s+=5) line(at(s,-5.06),at(s+2.38,-5.06),.13,yellow)
  for(const {d} of edges) for(const s of [36,73]) {
    const dir=Math.sign(d)
    for(const [i,points] of glyphs.entries()) {
      const pt=([x,y])=>at(s+dir*(y-.5)*2.8,d-dir*((i-1)*.72+(x-.5)*.48))
      for(let j=1;j<points.length;j++) line(pt(points[j-1]),pt(points[j]),.122,yellow)
    }
  }
  for(const side of [-1,1]) for(let j=0;j<2;j++) {
    const ramp=rect(55+side*(25.375+j*.75),0,.75,j?3.2:3.6),top=j ? .05 : .105
    add(ramp[0],b=>b.prism(ramp,-.018,top,steel,0xbdb9ae),[{p:ramp,top,step:true}])
  }
  const p=rect(55,0,50,4)
  add(at(55,0),(b,lod)=>{
    const f=e.draw(b)
    b.prism(p,-.02,.16,0x807e76,0xa7a299)
    for(const side of [-1,1]) {
      f.box(55,side*1.88,.094,50,.24,.15,0xd4cfc2)
      if(lod===2) continue
      for(let i=0;i<5;i++) f.box(55,side*(1.38+i*.068),.168,49.9,.039,.014,white)
      for(const s of [31,49.04,60.96,79]) {
        if(s===49.04&&side>0 || s===60.96&&side<0) continue
        for(let i=-6;i<=6;i++) f.box(s+i*.075,side*1.06,.17,.043,.59,.015,white)
      }
      if(!lod) for(let i=31;i<80;i++) f.box(i,side*1.88,.17,.023,.24,.005,steel)
    }
  },[{p,top:.16,step:true}])

  const solids=[{p:rect(55,0,24,3.94),base:2.99,top:3.54}]
  const solid=(s,d,w,t,top,base=.16)=>solids.push({p:rect(s,d,w,t),top,base})
  detail(at(55,0),shelterGlass,e)
  detail(at(55,0),platformClock,e)
  solid(55,0,.14,1.21,3.1,2.5)
  for(const s of platformPosts) solid(s,0,.118,.14,3.2)
  for(const s of [47,52,58,63]) {
    solid(s,0,4,.075,2.79)
    solid(s,s<55?-.29:.29,2.56,.49,1.07)
  }
  for(const s of [34,76]) {
    solid(s,0,.18,.18,8.1)
    solid(s+1,0,.52,.44,1.39)
    solid(s-1,0,.45,.45,1.04)
  }
  add(at(55,0),(b,lod)=>{
    const f=e.draw(b)
    f.box(55,0,2.75,.14,1.21,.5,0x192126)
    for(const side of [-1,1]) {
      for(const h of [3.08,3.5]) f.box(55,side*1.81,h,24.18,.105,.104,steel)
      if(!lod) for(let i=0;i<40;i++) f.box(43.3+i*.6,side*1.81,3.29,.74,.057,.055,steel,i%2?.61:-.61)
    }
    for(let s=43;s<=67;s+=2) f.box(s,0,3.15,.096,3.93,.124,dark)
    for(const s of [34,76]) {
      f.pole(s,0,4.11,.078,7.96,steel)
      f.box(s,0,8.13,.36,1.65,.15,dark)
      f.box(s,0,8.05,.29,1.56,.04,white)
      f.box(s+1,0,.75,.46,.4,1.18,0x175797)
      f.box(s+1,0,1.23,.52,.44,.29,0x276fb5)
      f.pole(s-1,0,.58,.22,.84,steel)
      f.pole(s-1,0,1,.236,.06,dark)
    }
    if(lod===2) return
    for(const s of [47,52,58,63]) {
      for(const h of [.34,1,1.37,1.52,2.12,2.8]) f.box(s,0,h,4,.084,.05,0xc2cacc)
      const dir=s<55?-1:1
      for(const j of [-1,1]) f.box(s+j,dir*.29,.38,.11,.45,.44,dark)
      for(let i=0;i<4;i++) f.box(s,dir*(.11+.122*i),.63,2.55,.112,.082,0xaa7849)
      for(const h of [.85,1.02]) f.box(s,dir*.098,h,2.55,.085,.13,0x90603b)
    }
    for(const s of [42,68]) {
      f.pole(s,0,1.58,.064,2.84,steel)
      f.box(s,0,1.64,1.1,.17,1.44,dark)
      f.box(s,0,1.64,1.01,.19,1.35,white)
      if(!lod) for(const side of [-1,1]) for(let j=0;j<13;j++) {
        f.box(s,side*.1,2.19-j*.092,.89,.012,.032,j%4?steel:0x327cb0)
      }
    }
  },solids)
  for(const s of [42,68]) {
    solid(s,0,1.1,.17,2.97)
    const label=e.label(s,0,2.58,1.95,.39,'Bärenplatz','streetName')
    const face=label.labels[0]
    face.paint=board('Bärenplatz','#12649d','#ffffff')
    label.labels.push({...face,yaw:face.yaw+Math.PI,decal:true})
    owner(...at(s,0)).signs.push(label)
  }
  for(const {d,destination} of edges) {
    const side=Math.sign(d)
    for(const s of [45,65]) {
      const cross=elevation(at(s,side*.94),at(s,side*.94-Math.sign(55-s)))
      const sign=cross.label(0,0,2.78,1.66,.35,destination,'led')
      sign.labels[0].paint=board(destination,'#151d20','#ff812f')
      sign.labels.push({...sign.labels[0],yaw:sign.labels[0].yaw+Math.PI,decal:true})
      owner(...at(s,0)).signs.push(sign)
      solid(s,side*.94,.11,1.66,3.05,2.58)
    }
  }
}

function board(text,bg,fg) {
  return ctx=>{
    ctx.fillStyle=bg
    ctx.fillRect(0,0,512,96)
    ctx.textAlign='center'
    ctx.font='bold 72px Arial'
    ctx.fillStyle=fg
    ctx.fillText(text,256,73,484)
  }
}
