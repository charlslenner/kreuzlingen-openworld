import { elevation } from './landmarks.js'
import { board } from './bahnhofFacades.js'
import { sculpture, fittings } from './bahnhofDetails.js'

const iron=0x41494b,white=0xf6f4e6,yellow=0xffcd2e,stone=0xb9b6ad,metal=0x93999a,grey=0x8f8c85
const paving='#b8b3a7',red='#bc5e54'
const horizontal=([x,z],y)=>[x,y,z]

export function bahnhofPlatz(axis,owner,emit,plot) {
  const {frame,point,lane,ring,guards}=axis
  const {bar,bicycles,finish}=fittings(owner)
  function add(p,draw,solids=[]) {
    const cell=owner(...p)
    cell.streetObjects??=[]
    cell.streetObjects.push({draw,solids})
  }
  function sign(e,...args) {
    const s=board(e,...args)
    owner(s.x,s.z).signs.push(s)
    return s.labels[0]
  }
  function line([x,z],[u,v],width=.12,color=white,y=-.003) {
    const length=Math.hypot(u-x,v-z)
    emit({x:(x+u)/2,z:(z+v)/2,ux:(u-x)/length,uz:(v-z)/length,length,width,color,y})
  }
  function slab(a,b,l,r,color,roadway=true) {
    plot({p:frame.rect((a+b)/2,(l+r)/2,b-a,r-l),color,roadway})
  }
  function strip(a,b,w,color) {
    const e=elevation(a,b)
    plot({p:e.rect(e.length/2,0,e.length+.6,w),color,roadway:true})
  }
  function solid(a,b,w,top,draw) {
    const e=elevation(a,b)
    add(e.point(e.length/2,0),(batch,lod)=>draw(e.draw(batch),e.length,lod),
      [{p:e.rect(e.length/2,0,e.length,w),top}])
  }
  function post([x,z],h,r=.078,color=iron) {
    add([x,z],b=>b.pole(x,h/2,z,r,h,color),[{p:frame.rect(...axis.local([x,z]).slice(0,2),2*r,2*r),top:h}])
  }
  function fence(a,b,h=1.07) {
    solid(a,b,.11,h,(f,w,lod)=>{
      f.box(w/2,0,h,w,.086,.085,iron)
      f.box(w/2,0,.14,w,.065,.058,metal)
      if(lod===2) return
      for(let x=0;x<w;x+=lod?1.4:.32) f.box(x,0,h/2,.052,.06,h,metal)
    })
  }
  function hedge(a,b,w=.93,h=.57) {
    solid(a,b,w,h,(f,length,lod)=>{
      f.box(length/2,0,h*.43,length,w,h*.86,0x536b33)
      if(lod===2) return
      for(let x=.44;x<length;x+=.91)
        f.foliage(x,0,h*.78,.72,h*.29,w*.61,x%2<1?0x758b40:0x667d3c)
    })
  }
  function parkingSign(u,v,dir=1) {
    const p=point(u,v)
    post(p,2.93)
    sign(elevation(p,point(u,v-dir)),0,.09,2.49,.81,.92,'P','#165c9b','white')
  }

  // Plätze und Zufahrten überdecken die schmalen, generalisierten Wege.
  slab(13,253,-10,26,paving)
  slab(181,310,-12,6,paving)
  slab(244,308,4,27,paving)
  slab(72,146,-15,-8,paving,false)
  slab(16,78,5.4,25.9,'#898681')
  slab(141,250,7,24.3,'#98958e')
  slab(284,311,5,18,'#85817a')
  for(const [s,offset] of [[72.8,1.24],[132.4,0],[191.1,.71]]) {
    strip(point(s,-1),point(s+offset,-15),6.4)
    if(s!==72.8) slab(s-3.34,s+3.6,-8.9,-6.4,red)
  }
  strip(point(288,23.5),point(309,23.5),8.6)
  slab(287,310,-3.35,3.35)
  const stations=[13.1,82,110,137,163,232,242.7]
  for(let i=1;i<stations.length;i++) {
    const a=stations[i-1],b=stations[i]
    strip(lane(a),lane(b),8.6)
  }
  strip(axis.east.at(-1),point(307.4,23.42),8.7)
  const disk=Array.from({length:64},(_,i)=>ring.at(i*Math.PI/32,16.22))
  plot({p:disk,roadway:true})
  for(const [path,w] of [[axis.west.slice(0,4),8.75],[axis.east,8.7],[axis.south,6.65]]) {
    for(let i=1;i<path.length;i++) strip(path[i-1],path[i],w)
    for(const p of path.slice(1,-1)) {
      const [s,v]=axis.local(p)
      plot({p:Array.from({length:16},(_,i)=>point(s+w/2*Math.cos(i*.393),v+w/2*Math.sin(i*.393))),roadway:true})
    }
  }
  slab(287,291,-3.38,3.38,red)
  for(const v of [-2.34,-1.25]) line(point(286,v),point(295,v),.09)
  const crossings=[78,140,235]
  for(let t=15;t<230;t+=7) {
    if(crossings.some(s=>Math.abs(s-t-1.5)<4)) continue
    line(lane(t),lane(t+3),.155)
  }
  for(const s of crossings) for(const dir of [-1,1]) for(let i=0;i<4;i++) {
    const d=dir*(.53+i*.97+(s===235?.48:0))
    line(lane(s-1.84,d),lane(s+1.84,d),.5,yellow)
  }
  for(const side of [-1,1]) {
    for(let t=14;t<242;t+=2) {
      if(side<0&&[73,132,191].some(x=>Math.abs(t+1-x)<4.6)) continue
      if(side>0&&[73,147,225].some(x=>Math.abs(t+1-x)<4.4)) continue
      const a=lane(t,side*4.32),b=lane(t+2,side*4.32)
      const low=crossings.some(x=>Math.abs(t+1-x)<3)
      add(a,(batch,lod)=>{if(lod<2) batch.wall(a,b,low?-.01:.019,low?.038:.082,.18,stone)})
    }
    for(const s of [78,140]) {
      const p=lane(s+side*2.58,side*4.78)
      post(p,3.12)
      for(const dir of [-1,1]) {
        const e=elevation(p,lane(s+side*2.58,side*4.78+dir))
        sign(e,0,.09,2.6,.82,.82,'Fussgängerstreifen').paint=pedestrian
      }
    }
  }
  for(const [a,b,v] of [[22,35,-1],[37,50,-1],[52,63,-1],[91,105,-1],[161,178,-1],[201,217,-1],[154,219,1]]) {
    const pt=(s,d)=>lane(s,d*v)
    strip(pt(a,5.62),pt(b,5.62),2.29,'#8b887e')
    line(pt(a,4.47),pt(b,4.47))
    const count=Math.round((b-a)/6)
    for(let i=0;i<=count;i++) {
      const t=a+(b-a)*i/count
      line(pt(t,4.44),pt(t,6.69),.097,white)
    }
  }
  for(let t=86;t<104;t+=3.1) line(lane(t,4.56),lane(t+1.63,4.56),.1,yellow)
  for(const d of [-7.5,-9.72]) line(point(220,d),point(285,d),.09)
  for(let i=221;i<284;i+=4) line(point(i,-8.59),point(i+1.76,-8.59),.09,yellow)
  for(const [a,b] of [[44,67],[20,43],[287,307]]) for(const d of a>280?[6,17]:[7,23]) {
    for(let t=a;t<=b;t+=2.56) line(point(t,d),point(t,d+(d>11?-4.8:4.8)),.1)
    line(point(a,d),point(b,d),.12)
  }
  for(const s of [153,173,193,213,233]) {
    line(point(s-8.5,16.39),point(s+8.5,16.39),.14,yellow)
    line(point(s+8.5,16.39),point(s+8.5,12),.15,yellow)
  }
  for(const [u,v] of [[70,6],[18,6],[153,6],[289,17]]) parkingSign(u,v)
  for(const [a,b] of [[18,41],[44,68]]) hedge(point(a,5.96),point(b,5.96))
  fence(point(17,25.5),point(74,25.5))
  fence(point(173.5,-10.8),point(186,-10.8))
  for(const u of [126,137]) {
    for(const v of [-7.5,-9.9]) post(point(u,v),.91,.092)
    solid(point(u-1.9,-11.8),point(u+1.9,-11.8),.76,.48,
      (f,w)=>f.box(w/2,0,.24,w,.76,.48,0x85827c))
  }
  for(const p of guards) add(p,(batch,lod)=>{
    const [s,d]=axis.local(p),e=elevation(p,point(s+1,d))
    const f=e.draw(batch)
    f.box(0,0,.013,1.32,1.29,.05,0x736457)
    if(lod) return
    for(const side of [-1,1]) {
      for(const v of [-.48,.48]) f.box(side*.48,v,.84,.046,.046,1.68,iron)
      f.box(side*.48,0,1.65,.05,1,.05,iron)
      f.box(0,side*.48,1.65,1,.05,.05,iron)
    }
  },[{p:frame.rect(...axis.local(p).slice(0,2),1,1),top:1.67}])

  // Hängelampen auf zwei versetzten Seilzügen, unabhängig von der Fahrleitung.
  for(let s=152;s<240;s+=15) {
    for(const v of [-7.16,7.16]) {
      const p=point(s,v)
      post(p,7.43)
      if(s<227) bar(p,7.32,point(s+7.5,0),6.77,.032,iron)
      if(s>152) bar(p,7.32,point(s-7.5,0),6.77,.032,iron)
    }
    if(s<227) {
      const u=s+7.5
      const p=point(u,0)
      add(p,(b,lod)=>{
        if(lod===2) return
        const f=frame.draw(b)
        f.pole(u,0,6.62,.075,.31,iron)
        f.pole(u,0,6.47,.32,.12,iron)
        f.pole(u,0,6.39,.26,.059,0xfff2d8)
      })
    }
  }
  for(const s of [23,49,69,89,109,127,145]) {
    const v=s%2?-4.86:4.86,p=lane(s,v)
    post(p,6.91)
    add(p,b=>{
      const f=frame.draw(b),d=axis.local(p)[1]
      f.box(s,d-Math.sign(v)*.71,6.86,.11,1.5,.12,iron)
      f.box(s,d-Math.sign(v)*1.64,6.84,.33,.87,.16,iron)
      f.box(s,d-Math.sign(v)*1.64,6.74,.27,.73,.05,white)
    })
  }

  // Verkehrsinseln an den drei Armen. Die Querung im Westen bleibt ebenerdig.
  function splitter(e,names,half=2.6,facing=-1) {
    const p=[[-half+.34,-.58],[half-.34,-.58],[half,-.26],[half,.26],
      [half-.34,.58],[-half+.34,.58],[-half,.26],[-half,-.26]].map(q=>e.point(...q))
    const x=half-.45
    add(e.point(0,0),b=>{
      b.prism(p,-.03,.14,stone,0x88857b)
      const f=e.draw(b)
      f.pole(x,0,.68,.135,1.08,iron)
      for(const y of [.38,.72,1.06]) f.pole(x,0,y,.14,.16,yellow)
    },[{p,top:.14},{p:e.rect(x,0,.29,.29),top:1.23}])
    if(!names.length) return
    post(e.point(0,0),4,.074,metal)
    const face=elevation(e.point(0,0),e.point(0,facing))
    names.forEach((name,i)=>sign(face,0,.1,4-i*.49,2.32,.44,name,
      i<2?'#175699':'#faf7ed',i<2?'white':'#252b2d'))
  }
  splitter(elevation(point(241,0),point(240,0)),['Zentrum →','Karussell →','Polizei →'])
  splitter(elevation(point(231.6,0),point(232.6,0)),[],1.18)
  splitter(elevation(point(287,22.74),point(288,22.98)),['Transit →','St. Gallen →','Romanshorn →'],2.12,1)
  for(const [s,v,dx,dv] of [[253,3,1,.46],[283.5,21.6,-1,-.35],[282.3,3.63,-1,.53]]) {
    const e=elevation(point(s,v),point(s+dx,v+dv))
    for(let i=0;i<6;i++) {
      const d=-.61-i*.57
      const triangle=[e.point(0,d-.24),e.point(0,d+.24),e.point(-.62,d)].map(p=>horizontal(p,.004))
      add(e.point(0,d),b=>b.triangles(triangle,[0,1,2],white))
      line(e.point(0,-d-.18),e.point(0,-d+.18),.19)
    }
  }
  for(let i=0;i<72;i++) line(ring.at(i*Math.PI/36,7.65),ring.at((i+1)*Math.PI/36,7.65),.15)
  sculpture(axis,owner,add)
  hedge(point(249,-5.86),point(280,-5.86),1.51)
  hedge(point(285,5.57),point(304,5.57),1.1)
  hedge(point(284,6),point(287,16.5),.95)
  for(const [s,v] of [[252,-5.9],[261.8,-5.9],[267,-5.9],[275,-5.9],[286,9],[288,15],[297,6],[304,6],[253,19],[246,12]]) {
    const p=point(s,v)
    add(p,(b,lod)=>{
      const f=frame.draw(b)
      for(const x of [-.21,.19]) {
        f.box(s+x,v,2.36,.15,.15,4.73,0xe3dccb,x*.34)
        if(!lod) for(let i=0;i<6;i++) f.box(s+x+(i*.55-1.5)*x*.34,v,1+i*.55,.16,.16,.077,iron,x*.34)
      }
      for(let j=0;j<(lod?3:9);j++)
        f.foliage(s+Math.cos(j*2)*.83,v+Math.sin(j*2)*.66,8.24-j*.33,1.18,1.68,1.17,
          [0x7e9b47,0x557339,0x749348][j%3])
    },[{p:frame.rect(s,v,.63,.26),top:4.6}])
  }

  // Stützmauer mit gelben Füllungen und ansteigender Seitenrampe.
  solid(point(294,-5),point(311,-5),.44,2.79,(f,w)=>{
    f.box(w/2,0,.69,w,.42,1.42,0x787267)
    for(let i=0;i<7;i++) {
      f.box(i*2.42,0,2.08,.22,.45,1.55,grey)
      f.box(i*2.42+1.21,0,2,2.23,.29,1.16,0xe2c585)
    }
    f.box(w/2,0,2.66,w,.42,.12,iron)
  })
  const ramp=elevation(point(283,-10.3),point(294,-10.3))
  add(ramp.point(5,1.4),b=>{
    const f=ramp.draw(b)
    f.box(5.5,1.46,.51,11.1,2.9,.34,0xba9c76,-.119)
    for(let i=0;i<9;i++) f.box(i*1.36,2.9,.49+i*.16,.07,.07,1.07,iron)
    f.box(5.5,2.9,1.64,11.1,.08,.08,iron,-.119)
  },[{p:ramp.rect(5.5,1.46,11,2.9),top:1.36}])

  // Offene Velodächer mit beidseitigen Bügelreihen.
  for(const [a,b,v] of [[18,44,14.28],[241,251,23.4]]) {
    const w=b-a,u=(a+b)/2,posts=[]
    for(let s=a+.7;s<b;s+=4.11) posts.push(s)
    add(point(u,v),batch=>{
      const f=frame.draw(batch)
      f.box(u,v,2.91,w,5.21,.18,iron)
      f.box(u,v,2.98,w+.19,5.38,.072,metal)
      for(const s of posts) {
        f.box(s,v,1.41,.14,.15,2.82,iron)
        f.box(s,v,2.73,.13,5.12,.19,metal)
      }
    },[{p:frame.rect(u,v,w,5.3),base:2.61,top:3.03},...posts.map(s=>({p:frame.rect(s,v,.16,.18),top:2.72}))])
    for(const side of [-1,1]) {
      const d=v+side*1.21
      bicycles(elevation(point(a+.57,d),point(a+1,d)),Math.floor((w-.6)/.81))
      solid(point(a+.27,d),point(b-.38,d),1.81,1.08,(f,len)=>f.box(len/2,0,.12,len,.15,.16,metal))
    }
  }
  bicycles(elevation(point(139,-10),point(140,-10)),6)
  solid(point(138.7,-10),point(143.5,-10),1.94,1.1,(f,w)=>f.box(w/2,0,.15,w,.17,.19,iron))

  // Bestehende Portalreihe endet bei s=53.4. Die Schienenköpfe sitzen
  // genau über den importierten Gleisstreifen, auch in den Weichen.
  for(const [[a,d],[b,h]] of axis.rails) {
    const t=Math.max(53.4,Math.min(a,b)),end=Math.min(315,Math.max(a,b))
    if(end-t<.01) continue
    const at=s=>point(s,d+(h-d)*(s-a)/(b-a))
    for(let start=t;start<end;start+=24) {
      const p=at(start),q=at(Math.min(start+24,end)),e=elevation(p,q)
      bar(p,6.45,q,6.45,.041,iron)
      bar(p,7.04,q,7.04,.029,iron,0)
      for(const side of [-.72,.72]) bar(e.point(0,side),.074,e.point(e.length,side),.074,.105,metal,1,.11)
      for(let i=.35;i<e.length;i+=.81) bar(e.point(i,-1.27),.007,e.point(i,1.27),.007,.21,0x524c44,0,.046)
    }
  }
  for(let s=82.4;s<316;s+=29) {
    const foot=s>250?30:26.3
    for(const d of [foot,51.5]) post(point(s,d),8.24,.13,metal)
    for(const y of [7.57,8.07]) bar(point(s,foot),y,point(s,51.5),y,.155,iron,2)
    for(let d=foot;d<51;d+=1.37) bar(point(s,d),7.55,point(s,d+.78),8.08,.094,iron)
    for(const [[a,d],[b,h]] of axis.rails) if(s>=Math.min(a,b)&&s<Math.max(a,b)) {
      const p=point(s,d+(h-d)*(s-a)/(b-a))
      bar(p,6.45,p,7.57,.073,iron)
    }
  }
  // Niedrige Sträucher und lockere Baumgruppen hinter dem Gleisfeld.
  for(let s=180;s<315;s+=5.9) {
    const d=54.5+Math.sin(s)*1.34
    add(point(s,d),(b,lod)=>{
      const f=frame.draw(b)
      f.foliage(s,d,1.19,3.72,1.56,2.18,0x698442)
      if(Math.cos(s*.86)<-.24) return
      f.pole(s,d,1.96,.18,3.92,0x755c46)
      f.foliage(s,d,5.18,3.11,3.54,2.71,0x58733d)
      if(!lod) f.foliage(s+1.83,d-.74,5.56,2.08,2.78,2.18,0x73964a)
    },[{p:frame.rect(s,d,3.9,2.5),top:2.51}])
  }
  solid(point(243,27.25),point(307,30),.31,1.04,(f,w)=>{
    f.box(w/2,0,.52,w,.31,1.04,stone)
    f.box(w/2,0,1.03,w,.36,.084,grey)
  })
  solid(point(289,30),point(317,30.92),.24,3.23,(f,w)=>{
    f.box(w/2,0,1.58,w,.19,3.21,0xd7d9d6)
    for(let s=0;s<w;s+=3.5) f.box(s,0,1.62,.14,.26,3.3,metal)
  })
  finish()
}

function pedestrian(c) {
  c.scale(512/96,1)
  c.fillStyle='#145698'
  c.fillRect(0,0,96,96)
  c.fillStyle='white'
  c.beginPath()
  c.moveTo(48,7)
  c.lineTo(92,85)
  c.lineTo(4,85)
  c.fill()
  c.strokeStyle='#161f2a'
  c.lineWidth=5
  c.beginPath()
  c.moveTo(34,74)
  c.lineTo(48,55)
  c.lineTo(58,74)
  c.moveTo(48,55)
  c.lineTo(51,41)
  c.lineTo(38,52)
  c.moveTo(51,41)
  c.lineTo(60,52)
  c.stroke()
  c.beginPath()
  c.arc(51,34,5,0,Math.PI*2)
  c.fillStyle=c.strokeStyle
  c.fill()
}
