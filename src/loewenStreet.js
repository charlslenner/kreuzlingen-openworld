import { tyreEdge } from './kerbProfile.js'
import { elevation } from './landmarks.js'
import { sheet } from './hauptFacades.js'

const asphalt='#696865',stone=0xbdbab2,white=0xf8f5e8,yellow=0xffcf30,blue=0x498ace
const iron=0x394043,zinc=0x929997,green=0x617e39
const tau=2*Math.PI

// Aus dem bestehenden Baumkataster nur innerhalb des neu gefassten
// Strassenraums ersetzen. Alle übrigen Stämme und Parkbäume bleiben.
export function loewenTrees({at,local,ring},trees) {
  for(let i=trees.length-1;i>=0;i--) {
    const pt=trees[i]
    if(Math.hypot(pt[0]-ring[0],pt[1]-ring[1])>460) continue
    const [s,d]=local(pt)
    if(s>31&&s<451&&Math.abs(d)<12 || Math.hypot(pt[0]-ring[0],pt[1]-ring[1])<15 ||
      s>31&&s<70&&d>10&&d<30 || s>330&&s<360&&d<0&&d>-19) trees.splice(i,1)
  }
  function row(d,h,ss,species='Maple3') {
    for(const s of ss) trees.push(Object.assign(at(s,d),{height:h+s%3*.46,species}))
  }
  row(-7.63,8.6,[36,45,54,64,73,79,100,109,122,135,147,159,171,183,196,209,220])
  row(-7.85,9,[262,274,291,306,320,362,371,381])
  row(16,10,[32,68,205,210,370])
  row(9,11,[254,367,377])
  row(-11,10,[216])
}

export function loewenStreet(axis,owner,emit,plot,legend) {
  const {at,ring,arms,exits}=axis
  const along=(s,d)=>elevation(at(s,d),at(s+1,d))
  const facing=(s,d,dir=1)=>elevation(at(s,d),at(s,d+dir))
  function add(pt,draw,solids=[]) {
    const cell=owner(...pt)
    cell.streetObjects??=[]
    cell.streetObjects.push({draw,solids})
  }
  function object(e,w,d,top,draw) {
    add(e.point(0,0),(b,lod)=>draw(e.draw(b),lod),[{p:e.rect(0,0,w,d),top}])
  }
  function line([x,z],[u,v],width=.12,color=white) {
    const length=Math.hypot(u-x,v-z)
    emit({x:(x+u)/2,z:(z+v)/2,ux:(u-x)/length,uz:(v-z)/length,length,width,color})
  }
  function stripe(a,b,d,w,c) {
    for(let s=a;s<b;s+=3) line(at(s,d),at(Math.min(s+3,b),d),w,c)
  }
  function band(a,b,l,r,color,roadway=false) {
    const n=Math.ceil((b-a)/2)
    const side=d=>Array.from({length:n+1},(_,i)=>{
      const s=a+(b-a)*i/n
      return at(s,typeof d==='function'?d(s):d)
    })
    plot({p:side(l).concat(side(r).reverse()),color,roadway})
  }
  function disc([x,z],r,color,roadway=false) {
    const p=Array.from({length:48},(_,i)=>[x+r*Math.cos(i*tau/48),z+r*Math.sin(i*tau/48)])
    plot({p,color,roadway})
    return p
  }
  // Sämtliche befahrbaren Flächen sind Farben auf demselben Geländenetz.
  // Das erste Stück schliesst vor der Verjüngung des alten Westarms an.
  band(30,449,-13,11,'#bab5ac')
  band(31,70,7,32,'#939753')
  band(33,68,9,27,'#b3a997')
  band(40,47,5,10,'#a59e90')
  band(86,101,-23,-7,'#adaba3')
  band(91,104,-25,-6,'#8c8985')
  band(96,168,5,12,'#96908a')
  band(157,193,7,21,'#b4aaa0')
  band(168,208,-17,-8,'#b3aca0')
  band(197,214,8,24,'#a5a199')
  band(214,230,-21,-9,'#8b9d5a')
  band(231,255,-22,-5,'#b2ada4')
  band(252,336,6,14,'#b8afa3')
  band(334,362,-21,-6,'#afa99f')
  band(336,382,8,32,'#879d59')
  band(336,353,7,29,'#8d8a82')
  band(381,430,7,27,'#96928e')
  band(425,449,5,15,'#bcb3a7')
  band(414,430,-10,-5,'#88847d')
  const parking=[[32,84],[103,149],[156,208],[256,281],[286,330],[359,385]]
  for(const [a,b] of parking) band(a,b,-7,-4.45,'#837f79')
  const width=s=>s<42?5:s<57?5-(s-42)*.04:s<153?4.4:s<176?4.4+(s-153)*.039:
    s<291?5.3:s<320?5.3-(s-291)*.031:s<393?4.4:s<418?4.4+(s-393)*.036:5.3
  band(37,456,s=>-width(s),width,asphalt,true)
  // Die seitlichen Anschlüsse weiten sich zur Hauptachse hin auf.
  arms.forEach((e,i)=>{
    const n=e.length,w=i===4?5:2.25,m=i===3?5.2:i===4?4.6:2.75
    const row=k=>[[0,m+2],[5,m+1.4],[8,m],[Math.min(15,n),m],[n,w]].map(([u,v])=>e.point(u,k*v))
    const pavement=k=>[[0,m+2.5],[9,m+1.55],[Math.min(15,n),m+1.55],[n,w+1.55]]
      .map(([u,v])=>e.point(u,k*v))
    plot({p:pavement(-1).concat(pavement(1).reverse()),color:'#b5b0a7',roadway:false})
    plot({p:row(-1).concat(row(1).reverse()),color:asphalt,roadway:true})
  })
  disc(ring,16,'#b7afa3')
  disc(ring,14,asphalt,true)
  for(const e of exits) {
    const n=e.length
    for(let j=0;j<5;j++) {
      const d=.53+j*.87
      emit({p:[e.point(14.25,d-.31),e.point(14.25,d+.31),e.point(14.91,d)],color:white})
    }
    plot({p:e.rect(n/2,0,n,12),color:'#b5b0a7',roadway:false})
    plot({p:[e.point(8,-6),e.point(n,-4.3),e.point(n,4.3),e.point(8,6)],color:asphalt,roadway:true})
    // Die südliche Ausfahrt erhält beim Plaza eine geteilte Schutzinsel.
    if(e===exits[0]) for(let s=16;s<n-2;s+=6) line(e.point(s,0),e.point(s+2.35,0))
  }
  const core=disc(ring,6.68,'#92928a',true)
  add(ring,(b,lod)=>{
    b.prism(core,-.04,.13,stone,0x68773c)
    for(let i=0;i<24;i++) {
      const a=i*tau/24,x=Math.cos(a),z=Math.sin(a)
      b.plant(ring[0]+x*5.35,.39,ring[1]+z*5.35,1.09,.48,1.07,i%3?0x766587:0x65557c)
      if(!lod&&i%2) b.plant(ring[0]+x*3.8,.52,ring[1]+z*3.8,1.48,.71,1.41,green)
    }
    b.plant(ring[0],.49,ring[1],3.56,1.3,3.56,0x486333)
  },[{p:core,top:1.6}])

  // Randsteine ausserhalb der Radspuren. Einfahrten und Querungen bleiben eben.
  const gaps=[[ [39,48],[69,78],[93,128],[150,155],[157,178],[197,214],[224,258],[333,365],[379,425] ],
    [ [85,101],[150,155],[209,258],[331,358],[386,396],[409,451] ]]
  for(const side of [1,-1]) for(let s=40;s<432;s+=2) {
    if(gaps[side<0?1:0].some(([a,b])=>s<b&&s+2>a)) continue
    const d=t=>side<0&&parking.some(([a,b])=>t>=a&&t<=b)?-7:side*(width(t)+.07)
    const a=at(s,d(s+1)),b=at(s+2,d(s+1))
    const kerb=tyreEdge(owner,a,b,.016,.065,.17)
    add(a,(batch,lod)=>{if(lod<2) batch.wall(...kerb,s%6?stone:0xaaa59e)})
  }
  for(const [a,b] of parking) {
    const edge=s=>-width(s)-.08
    for(let s=a;s<b;s+=2) {
      const t=Math.min(b,s+2)
      line(at(s,edge(s)),at(t,edge(t)),.12,blue)
    }
    const n=Math.floor((b-a)/6)
    for(let i=0;i<=n;i++) {
      const s=a+i*(b-a)/n
      line(at(s,edge(s)),at(s,i===0||i===n?-6.94:edge(s)-.69),.11,blue)
    }
  }
  for(const [s,n,d,depth,c] of [[34,12,16,-5,white],[34,12,22,5,white],[99.39,6,10.1,-4.7,yellow],
    [343,3,19,5,yellow],[415,5,-9.25,4.4,white]]) {
    for(let i=0;i<=n;i++) line(at(s+i*2.52,d),at(s+i*2.52,d+depth),.107,c)
    stripe(s,s+n*2.52,d,.108,c)
  }
  for(let s=383;s<395;s+=3) line(at(s,4.6),at(s+2,6.66),.1,yellow)
  for(const d of [-1,1]) line(at(29,d*.79),at(54,d*.044))
  for(const d of [1.67,3.74]) line(at(35.6,d),at(33.5,2.71),.15)
  line(at(35.6,1.67),at(35.6,3.74),.15)
  stripe(29,36,4.6,.13,yellow)
  for(let s=31;s<51;s+=3.5) {
    const w=.75*(54-s)/25
    line(at(s,-w),at(s+1.14,w),.42)
  }
  for(const [a,b] of [[55,149],[155,165],[313,344],[364,401],[405,418]])
    for(let s=a;s<b-2;s+=6) stripe(s,s+2.6,0)
  for(const [a,b,sign] of [[170,224,1],[253,312,-1]]) {
    const center=s=>Math.min(1.64,Math.max(0,(sign>0?s-a:b-s)*.083))
    for(const side of [-1,1]) for(let s=a;s<b;s+=3) {
      if(side===-sign && s%6<3 && (sign>0?s<b-14:s>a+14)) continue
      line(at(s,side*center(s)),at(Math.min(s+3,b),side*center(Math.min(s+3,b))))
    }
    for(const s of sign>0?[195,218]:[264,286]) {
      const arrow=(d,left)=>{
        const point=(u,v)=>at(s+sign*u,d+sign*v)
        line(point(-2.4,0),point(left?.65:1.14,0),.21)
        if(left) line(point(.65,0),point(1.43,.68),.21)
        emit({p:(left?[[2.09,.25],[1.01,1.22],[.82,.05]]:[[2.53,0],[1,-.51],[1,.51]]).map(q=>point(...q)),color:white})
      }
      arrow(0,true)
      arrow(-3.38*sign,false)
    }
  }
  for(let s=161;s<176;s+=1.06) line(at(s,4.77),at(s+.52,5.51),.38)
  function zebra(point,s,n,split=false) {
    for(const side of [-1,1]) for(let i=0;i<n;i++) {
      const d=side*((split?1.35:.47)+i*.93)
      line(point(s-1.91,d),point(s+1.91,d),.49,yellow)
    }
  }
  for(const s of [152,227,250]) zebra(at,s,5)
  for(const s of [359,435]) zebra(at,s,4,true)
  const sun=arms[3].point
  zebra(sun,12,4,true)
  line(sun(6.9,.37),sun(6.9,5.15),.46)
  legend('STOP',sun(8.59,2.77),sun(6,2.77))
  for(let i=0;i<7;i++) line(arms[4].point(6.4,-4+i*1.27),arms[4].point(6.4,-3.4+i*1.27),.27)
  function island(point,a,c,r,flowers=false) {
    const p=[]
    for(let i=0;i<20;i++) {
      const t=i*tau/20
      p.push(point((a+c)/2+Math.cos(t)*(c-a)/2,r*Math.sin(t)))
    }
    add(point((a+c)/2,0),(b,lod)=>{
      b.prism(p,-.035,.118,0xada69a,flowers?green:0x92897b)
      if(lod<2) for(let i=0;i<p.length;i++) b.wall(p[i],p[(i+1)%p.length],.105,.06,.13,stone)
      if(flowers) for(let s=a+.69;s<c-.4;s+=.76) {
        const [x,z]=point(s,0)
        b.plant(x,.32,z,.69,.29+.11*Math.cos(s),.58,s%2<1?0x796888:0x61577b)
      }
    },[{p,top:flowers?.62:.14}])
  }
  island(sun,6.2,9.8,.66)
  island(sun,14.3,17,.54)
  island(at,354.2,356.82,.79)
  island(at,361.16,364,.71)
  island(at,426,432.82,.82,true)
  island(at,437.19,440.75,.91,true)
  for(let i=0;i<6;i++) {
    const d=-.57-i*.8
    emit({p:[at(449,d-.31),at(449,d+.31),at(448.26,d)],color:white})
  }
  for(const d of [-1,1]) line(at(419,0),at(426,d*.75))
  line(at(425,-4.76),at(425,-1.21),.17)
  line(at(425,-1.21),at(419,-1.21))
  for(const [e,kind] of [[facing(355.55,0),'pass'],[facing(362.5,0,-1),'pass'],
    [elevation(sun(8,0),sun(8,-1)),'direction'],[facing(448,-6.67),'ring']]) {
    object(e,.19,.19,3.23,(f,lod)=>trafficSign(f,lod,kind))
  }
  for(const s of [57,85,113,144,176,204,217,258,287,316,344,375,396,412]) {
    const d=[85,176,204,396].includes(s)?5.41:-7.27
    object(facing(s,d,-Math.sign(d)),.16,.16,7.25,(f,lod)=>{
      f.pole(0,0,3.09,.074,6.2,iron)
      if(lod===2) return
      for(let i=0;i<5;i++) {
        const a=(i+.5)*Math.PI/10
        f.box(1.3*(1-Math.cos(a)),0,6.17+1.3*Math.sin(a),.095,.096,.455,iron,a)
      }
      f.box(1.62,0,7.47,.95,.32,.15,iron)
      f.box(1.65,0,7.38,.77,.27,.052,white)
    })
  }
  gardens({along,object,add,at,plot})
}

export function trafficSign(f,lod,kind,back=false) {
  const h=kind==='bollard'?1.17:3.04
  f.pole(0,0,h/2,.058,h,zinc)
  if(lod===2) return
  const ring=kind==='ring',y=ring?1.96:1.05
  if(!ring) for(let i=0;i<5;i++) f.pole(0,0,.21+i*.141,.139,.14,i%2?yellow:iron)
  const pt=(i,r,d)=>[r*Math.cos(i*tau/24),d,y+r*Math.sin(i*tau/24)]
  for(let i=0;i<24;i++) {
    sheet(f,[pt(i,.395,.07),pt(i+1,.395,.07),[0,.07,y]],0x17588f)
    if(back) f.surface([pt(i,.396,.047),pt(i+1,.396,.047),[0,.047,y]],[0,1,2],zinc)
    if(ring&&i%8<6) sheet(f,[pt(i,.213,.085),pt(i+1,.213,.085),pt(i+1,.278,.085),pt(i,.278,.085)],white)
    if(ring&&i%8===6) sheet(f,[pt(i,.14,.09),pt(i,.35,.09),pt(i+1,.23,.09)],white)
  }
  if(ring) {
    for(const [r,v,c] of [[.54,.075,0xc63124],[.396,.09,white]])
      sheet(f,[[-r,v,2.92+r*.55],[r,v,2.92+r*.55],[0,v,2.92-r*1.13]],c)
    if(back) f.surface([[-.55,.05,3.22],[.55,.05,3.22],[0,.05,2.3]],[0,2,1],zinc)
  } else {
    f.box(0,.098,y,.53,.027,.083,white,-.79)
    f.face(-.16,.119,y-.16,.21,.054,white)
    f.face(-.24,.121,y-.09,.054,.21,white)
    if(kind==='bollard') return
    if(kind==='direction') for(let j=0;j<3;j++) {
      const x=j%2?-.7:.7,y=2.34+j*.33
      f.box(x,0,y,1.64,.11,.29,j===0?white:0x245189)
      f.box(x,0,y,1.12,.14,.053,j===0?iron:white)
      for(const k of [-1,1]) f.box(x*1.87,0,y+k*.05,.167,.14,.044,j===0?iron:white,k*Math.sign(x)*.68)
    }
    else {
      f.box(0,0,2.66,.69,.14,.69,0x205494)
      for(const side of back?[1,-1]:[1]) {
        sheet(f,[[0,side*.08,2.95],[-.29,side*.08,2.4],[.29,side*.08,2.4]],white)
        f.pole(0,side*.105,2.78,.041,.084,iron)
        f.box(0,side*.099,2.67,.063,.038,.16,iron,.21)
        for(const k of [-1,1]) {
          f.box(k*.053,side*.098,2.52,.043,.044,.17,iron,k*.58)
          f.box(k*.07,side*.098,2.67,.034,.04,.152,iron,k*.91)
        }
      }
    }
  }
}

function gardens({along,object,add,at,plot}) {
  for(const [s,d,h,type] of [
    [37,10,16,0],[49,10,18,0],[54,10,17,0],[59,10,18,0],[64,10,16,0],
    [267,7.43,6,1],[279,7.5,6,1],[291,7.5,6.3,1],[305,7.5,6.8,1],[317,7.4,6,1],
    [338,-12,15,2],[342,-16,13,2]]) {
    const e=along(s,d)
    plot({p:e.rect(0,0,1.78,1.78),color:'#695744',roadway:false})
    object(e,.47,.47,h*.61,f=>{
      f.pole(0,0,h*.31,.216,h*.63,0x695342)
      if(type===1) {
        f.foliage(0,0,.68*h,2.27,2.32,2.25,0x663d47)
        for(const k of [-1,1]) f.foliage(k*1.3,k,.64*h,1.56,1.65,1.58,0x512f41)
      } else for(let i=0;i<4;i++) {
        const r=type===2?5.4-i*1.17:1.46-i*.14
        f.foliage(.17*(i%2),0,h*(.37+i*.16),r,h*.19,r,
          type===2?(i%2?0x45625b:0x34534e):(i%2?0x627b38:0x486533),type===2?'pine':'crown')
      }
    })
  }
  for(const [a,b,d,h] of [[31,39,8,.46],[48,67,8,.37],[260,271,6.42,.38],
    [332,343,-9.23,.73],[364,376,10,.87],[394,398,11,.78]]) {
    for(let s=a;s<b;s+=2) {
      const w=Math.min(2,b-s)
      object(along(s+w/2,d),w,.81,h,(f,lod)=>{
        f.hedge(0,0,h*.42,w,.79,h*.89,0x46612e)
        if(lod<2) for(let j=-1;j<=1;j++) f.foliage(j*w*.3,0,h*.81,w*.25,h*.39,.47,green)
      })
    }
  }
  for(const [s,d] of [[157,7.8],[211,-8.92],[224,-9.56],[253,-7.6],[397,10],[424,8]]) {
    object(along(s,d),1,1,1.2,(f,lod)=>{
      f.pole(0,0,.32,.48,.66,0x887966)
      f.foliage(0,0,.95,.74,.79,.74,0x475f30)
      if(!lod) for(let i=0;i<16;i++)
        f.foliage(.65*Math.cos(i*2.4),.65*Math.sin(i*2.4),.99+.29*Math.sin(i*4),.18,.18,.16,i%2?0xcb3738:0xf77380,'flower')
    })
  }
  // Die Schirme und der Verkaufsstand stehen ausserhalb der Fusswegachse.
  object(along(159,9.36),3.27,1.98,2.6,(f,lod)=>{
    f.box(0,0,1.09,3.27,1.98,2.2,0xb4362a)
    f.box(0,0,2.25,3.51,2.2,.22,0xf0d2a3)
    f.box(0,0,.16,3.32,2.08,.21,iron)
    if(lod===2) return
    for(let i=-5;i<=5;i++) f.box(i*.31,0,2.39,.24,2.25,.081,0xc75948)
    f.oval(0,0,2.52,1.17,.27,.71,0xb73932)
    f.oval(.48,0,2.68,.69,.14,.47,green)
  })
  // Gartenwirtschaft vor der seitlichen Ladenwand, östlich der Durchfahrt.
  const cafe=along(82,-8.94)
  add(at(82,-9),(b,lod)=>{
    const f=cafe.draw(b)
    for(const k of [-1,1]) {
      for(const j of [-1,1]) f.pole(k*2,j*1.17,1.22,.046,2.44,iron)
      sheet(f,[[2.12,k*1.29,2.41],[-2.12,k*1.29,2.41],[0,0,3.36]],0x35345b)
      sheet(f,[[k*2.12,1.29,2.41],[k*2.12,-1.29,2.41],[0,0,3.36]],0x393864)
    }
    if(lod===2) return
    for(const x of [-1,1]) {
      f.pole(x,0,.36,.07,.72,iron)
      f.pole(x,0,.74,.49,.08,0xab8356)
      for(const k of [-1,1]) {
        f.box(x,.78*k,.45,.46,.48,.09,0xb58754)
        f.box(x,k,.52,.48,.066,.94,iron)
        f.box(x,.58*k,.22,.39,.063,.44,iron)
      }
    }
  },[{p:cafe.rect(0,0,4.15,2.44),top:2.48}])
  // Gefaltete Metallflügel auf einem Sockel am Knoten.
  const art=elevation(at(244,-10.28),at(245,-9.56))
  object(art,.96,.91,2.2,(f,lod)=>{
    f.box(0,0,.19,.93,.92,.4,0x898782)
    f.pole(0,0,1.11,.084,1.51,iron)
    for(const k of [-1,1]) {
      sheet(f,[[0,0,2.49],[k*2.44,.42,.49],[k*.18,.54,1.78]],0xb5aba0)
      sheet(f,[[0,0,2.49],[k*2.44,.42,.49],[k*.56,-.47,1.9]],0x706357)
      if(!lod&&k===1) f.oval(0,.28,2.42,.17,.22,.19,0x9b948d)
    }
  })
}

