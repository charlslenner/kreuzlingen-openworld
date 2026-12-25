import { tyreEdge } from './kerbProfile.js'
import { widths } from './markings.js'
import { elevation } from './landmarks.js'

const white=0xfcfaf2, cream=0xfff7e3, yellow=0xffd137, metal=0x727978, dark=0x333e44
const kerb=widths.secondary/2
const ends=[-9,-238.52]

// Nur die zusammenhängenden Segmente an der Bahnhofzufahrt. Die Ringsegmente
// und die Fortsetzung Richtung Thai Express behalten ihre bisherigen Linien.
export function konstanzerAxis(roads) {
  const segments=roads.filter(({kind,p:[[x,z],[u,v]]})=>kind==='secondary' &&
    Math.min(x,u)>ends[1]-.02 && Math.min(x,u)<ends[0] && Math.abs(x-u)>5 &&
    Math.abs(z-34)<1.5 && Math.abs(v-34)<1.5)
  const section=new Set(segments)
  function zAt(x) {
    const road=segments.find(({p:[[a],[b]]})=>x>=Math.min(a,b)-.01 && x<=Math.max(a,b)+.01)
    if(!road) throw Error('Konstanzerstrasse bei x='+x+' nach Kartenimport prüfen')
    const [[a,z],[b,v]]=road.p
    return z+(v-z)*(x-a)/(b-a)
  }
  function keep(strip,road,emit) {
    if(!section.has(road)) return emit(strip)
    const {x,ux,uz,length}=strip
    const dx=Math.abs(ux)*length/2
    if(x+dx<=ends[0]) return
    if(x-dx>=ends[0]) return emit(strip)
    const shift=(ends[0]-x+dx)/2
    emit({...strip,x:x+shift,z:strip.z+shift*uz/ux,length:length-2*shift/Math.abs(ux)})
  }
  const surface=[ends[0],...segments.map(({p:[[a],[b]]})=>Math.min(a,b)).sort((a,b)=>b-a)]
    .map(x=>[x,zAt(x)])
  return {segments,zAt,keep,surface}
}

// Gemeinsame Strichphase über die Kartenknoten hinweg. Die beiden Enden
// jedes Strichs liegen auf der versetzten Achse, auch im leichten Knick.
export function konstanzerStreet(axis,owner,emit) {
  const {zAt}=axis
  function line(from,to,offset,width,color,y=-.002) {
    const z=zAt(from)+offset, end=zAt(to)+offset
    const length=Math.hypot(to-from,end-z)
    emit({x:(from+to)/2,z:(z+end)/2,ux:(to-from)/length,uz:(end-z)/length,length,width,color,y})
  }
  for(let x=-20;x>=-198;x-=7) line(x,x-3,0,.14,cream)
  line(-202,-218,0,.14,cream)
  for(const sign of [-1,1]) {
    for(let x=sign<0?-33:-41;x>=-216;x-=5) line(x,x-2.35,sign*2.96,.115,yellow)
    for(let x=-225;x>-233;x-=5) line(x,x-2.5,sign*3.38,.115,yellow)
    // Abgesenkte Ränder an den Einmündungen und Einfahrten.
    const breaks=sign<0?[[9,25],[32,109],[119,138],[158,190],[194,234]]:
      [[9,40],[49,60],[66,104],[112,138],[152,170],[177,234]]
    for(const [a,b] of breaks) for(let x=a;x<b;x+=7) {
      const stop=Math.min(x+7,b)
      // Das Trottoir selbst liegt im Höhenraster. Die Kante an den
      // dokumentierten Abschnitten erhält ein lokales Reifenprofil.
      tyreEdge(owner,[-x,zAt(-x)+sign*kerb],[-stop,zAt(-stop)+sign*kerb],.032,.064,.22)
      line(-x,-stop,sign*kerb,.22,0xccc8b9,.002)
      line(-x,-stop,sign*(kerb-.15),.065,0x5a5955,.002)
      for(let u=x+1;u<stop;u++) line(-u,-u-.027,sign*kerb,.224,0x928e84,.006)
    }
  }
  // Die erste Querung wird weiterhin aus SWISSIMAGE auf die Achse projiziert.
  for(const side of [-1,1]) for(let i=0;i<4;i++)
    line(-220,-223.6,side*(.96+i*.89),.47,0xffda3f,.005)

  // Wegweiser an die Hinterkante des Trottoirs setzen.
  for(const x of [-33,-51,-177]) {
    const sign=owner(x,zAt(x)+5).signs.find(s=>s.kind==='street' && Math.abs(s.x-x)<1)
    if(sign) sign.z=zAt(sign.x)+6.03
  }
  function add(x,z,draw,boxes=[]) {
    const cell=owner(x,z)
    cell.streetObjects??=[]
    cell.streetObjects.push({draw,boxes})
  }
  function island(x) {
    const z=zAt(x)
    add(x,z,(b,lod)=>{
      const rim=(w,d)=>[[-d+.32,-w],[d-.32,-w],[d,-w+.32],[d,w-.32],
        [d-.32,w],[-d+.32,w],[-d,w-.32],[-d,-w+.32]].map(([u,v])=>[x+u,z+v])
      b.prism(rim(.63,1.59),-.018,.122,0xb7b3a5,0xe1dfcd)
      b.prism(rim(.51,1.47),.12,.132,metal,0xbab8aa)
      if(lod===2) return
      b.pole(x,.89,z,.044,1.77,metal)
      b.pole(x,.61,z,.129,.96,0x292e32)
      for(let i=0;i<3;i++) b.pole(x,.28+.29*i,z,.132,.133,yellow)
      b.box(x,2.16,z,.076,.91,.79,0x1a5996)
      for(const sign of [-1,1]) {
        const f=elevation([x,z-.4*sign],[x,z+.4*sign]).draw(b)
        f.surface([[.05,.041,1.95],[.4,.041,2.53],[.75,.041,1.95]],[0,1,2],white)
        f.box(.4,.064,2.17,.068,.02,.19,dark,.18)
        f.face(.42,.078,2.32,.082,.088,dark)
        for(let i=-2;i<=2;i++) f.face(.4+i*.104,.08,1.989,.075,.043,dark)
        for(const s of [-1,1]) f.box(.4+.047*s,.068,2.069,.04,.014,.16,dark,-s*.54)
      }
    },[[x,z,3.03,1.18,.12],[x,z,.26,.26,2.64]])
    const start=x-1.64
    for(const s of [-1,1]) {
      const end=x-4.31
      const dx=end-start,dz=zAt(end)-zAt(start)-s*.59,length=Math.hypot(dx,dz)
      emit({x:(start+end)/2,z:(zAt(start)+zAt(end)+s*.59)/2,length,ux:dx/length,uz:dz/length,width:.11,color:cream})
    }
  }
  island(-15.57)
  island(-225.37)

  for(const [x,side] of [[-47,-1],[-84,1],[-106,-1],[-155,1],[-191,-1],[-214,1]]) {
    const z=zAt(x)+side*6.12
    add(x,z,(b,lod)=>{
      if(lod===2) return
      b.pole(x,3.76,z,.075,7.53,metal)
      b.box(x,7.58,z-side*.93,.082,.083,1.99,metal)
      b.box(x,7.55,z-side*2.03,.35,.115,.86,0x646d70)
      b.box(x,7.484,z-side*2.03,.3,.037,.76,0xfff6d4)
    },[[x,z,.17,.17,7.6]])
  }
  for(const [x,side] of [[-33,-1],[-36,1],[-54,-1],[-72,1],[-99,1],[-121,-1],[-147,-1],[-169,1],[-205,-1]]) {
    const z=zAt(x)+side*1.8
    add(x,z,(b,lod)=>{
      if(lod!==0) return
      b.pole(x,-.009,z,.335,.029,0x454444)
      b.pole(x,-.004,z,.284,.031,0x74706a)
      const drain=z+side*2.17
      b.box(x,.001,drain,.55,.016,.34,0x554d45)
      for(let i=-3;i<=3;i++) b.box(x+.068*i,.012,drain,.039,.01,.29,0x242524)
    })
  }
  for(const [x,side] of [[-28.7,-1],[-44.56,1]]) {
    const z=zAt(x)+side*6.53
    for(const d of [.32,1.02,1.72]) {
      const u=x+d*side
      emit({p:[[u-.285,z],[u+.285,z],[u,z+side*.44]],color:cream})
    }
    emit({p:elevation([x,z],[x+side,z]).rect(1.06,.21,2.28,.13),color:cream})
  }
  // Signalpaar vor der Einfahrt, im letzten Bild vor dem Ring sichtbar.
  const x=-231.5, z=zAt(x)-6
  add(x,z,(b,lod)=>{
    if(lod===2) return
    b.pole(x,1.48,z,.042,2.96,metal)
    const f=elevation([x,z],[x,z+1]).draw(b)
    for(const [r,v,col] of [[.61,.06,0xbb292f],[.468,.074,white]])
      f.surface([[-r,v,3.38],[r,v,3.38],[0,v,3.38-r*1.73]],[0,1,2],col)
    const circle=Array.from({length:16},(_,i)=>[.39*Math.cos(i*Math.PI/8),.06,1.87+.39*Math.sin(i*Math.PI/8)])
    f.surface(circle,Array.from({length:14},(_,i)=>[0,i+2,i+1]).flat(),0x155397)
    for(let i=0;i<3;i++) {
      const a=i*2*Math.PI/3
      const point=(u,h)=>[u*Math.cos(a)-h*Math.sin(a),.077,1.87+u*Math.sin(a)+h*Math.cos(a)]
      f.surface([point(-.16,.16),point(.08,.2),point(.08,.24),point(.22,.12),point(.04,.07),point(.04,.12),point(-.16,.1)],
        [0,1,5,0,5,6,2,3,4],white)
    }
  },[[x,z,.14,.14,3.38]])
  gardens(add)
}

function gardens(add) {
  for(const [x,z,w,d,h] of [
    [-28.7,40.95,20.7,.83,.65],[-54.2,41,9,.96,1.06],[-53.4,26.8,13,1.15,1.73],
    [-97.94,42.41,8,.92,.91],[-156,41.62,6.3,.91,.93],[-187,41.27,15,.91,1.19],
    [-213,42.17,16,1.03,.9],[-32.66,24.07,1.01,5.81,.35]
  ]) {
    add(x,z,(b,lod)=>{
      b.hedge(x,h*.42,z,w,h*.84,d,0x536c38)
      if(lod!==0) return
      const n=Math.ceil(Math.max(w,d)/1.62)
      for(let i=0;i<n;i++) {
        const t=(i+.5)/n-.5
        b.plant(x+(w>d?w*t:0),h*.76,z+(w>d?0:d*t),w>d?1.12:w*.69,
          h*(.36+.068*Math.sin(i*4)),w>d?d*.69:1.09,[0x748e42,0x607e39,0x6b863e][i%3])
      }
    },[[x,z,w,d,h]])
  }
  for(const [x,z] of [[-76,43.6],[-95,44.2],[-51,47.8],[-151.8,42.1],[-183,43.2],[-57,24.8]]) {
    add(x,z,(b,lod)=>{
      if(lod!==0) return
      for(let k=0;k<4;k++) b.plant(x+Math.sin(k*2)*.87,.61,z+Math.cos(k*2)*.51,.79,k%2?.91:.72,.74,k%2?0x788f36:0x657937)
    },[[x,z,2.3,1.36,1.05]])
  }
  add(-52,27.43,(b,lod)=>{
    if(lod===2) return
    for(const y of [.13,1]) b.box(-52,y,27.43,13.2,.055,.058,metal)
    for(let i=0;i<=44;i++) b.face(-58.6+i*.3,.535,27.43,.033,.93,metal,0)
  },[[-52,27.43,13.2,.08,1.03]])
}

// Pflanzflächen und Zufahrten vor dem Strassenauftrag malen. So bleibt der
// Belag der Querstrassen in sämtlichen überlappenden Bodenkacheln erhalten.
export function paintKonstanzer(ctx,{left,top},span) {
  if(left>=-7 || left+span<-237 || top>=65 || top+span<15) return
  ctx.fillStyle='#839755'
  for(const rect of [[-39,40.5,21,2.5],[-78,40,29,9.7],[-104,39.4,24,7],[-60,21,15,6.9],
    [-169,40,15,5],[-220,40,42,4.6],[-34.1,20.6,2.9,6.9]]) ctx.fillRect(...rect)
  ctx.fillStyle='#b5b1a8'
  for(const rect of [[-66,39,6,12],[-80,39,3,9],[-105,25.7,44,4.2],[-124,20.5,18,9],
    [-161.7,20,25,10],[-168.7,39,9,6.4],[-197,39.3,4.5,6],[-32,18,3,10]]) ctx.fillRect(...rect)
  ctx.fillStyle='#91887e'
  ctx.fillRect(-33.93,21.65,2.14,5.7)
}

// Die bestehenden Instanzen und Kollisionen verwenden dieselben Bäume.
export function streetTrees(trees) {
  const heights=[
    [-23.97,44.04,8.4],[-32.47,42.66,9],[-52.21,44.14,10.7],
    [-58.29,22.69,11.8],[-70.1,47.37,12.4],[-177.43,43.83,14.2],
    [-203.93,42.08,10.4],[-205.37,47.89,13.8]
  ]
  for(const [x,z,h] of heights) {
    const point=trees.find(([a,b])=>Math.abs(x-a)<.02 && Math.abs(z-b)<.02)
    if(point) {
      point.height=h
      // Schlankere Ahornvariante mit weniger Dreiecken.
      if(x===-58.29 || x===-177.43) point.species='Maple3'
    }
  }
  // Ein generalisierter Stamm steht auf der Zufahrt.
  const trunk=trees.find(([x,z])=>Math.abs(x+149.52)<.02 && Math.abs(z-44.82)<.02)
  if(trunk) trunk[0]=-152.53
  trees.push(Object.assign([-108,26.52],{height:6.8}))
}
