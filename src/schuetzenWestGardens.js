import { elevation } from './landmarks.js'
import { sheet, sign } from './hauptFacades.js'

const concrete=0xa29e94,stone=0x8e8b83,zinc=0x919894,iron=0x343937
const leaf=0x536937,white=0xf3f2ed
const path='#b5b1a6',lawn='#859657',court='#94918b'

// Kurze, geländebezogene Stücke mit je einem Besitzer für Grafik und
// Kollision. x ist die Ostkoordinate der Strassenachse, d positiv südlich.
export function westGardens({at,local,object,along,plot,line,band,owner,project}) {
  function run(a,b,d,h,draw) {
    const e=elevation(at(...a),at(...b)),n=Math.ceil(e.length/3.6),w=e.length/n
    for(let i=0;i<n;i++) {
      const x=(i+.5)*w
      object(elevation(e.point(x,0),e.point(x+1,0)),w,d,h,(f,lod)=>draw(f,lod,w,i))
    }
  }
  function hedge(a,b,h,c=leaf) {
    run(a,b,.79,h,(f,lod,w,i)=>{
      f.hedge(0,0,.43*h,w+.014,.79,.91*h,c)
      if(!lod) for(const k of [-1,0,1])
        f.foliage(k*w*.32,0,h*.79,w*.276,h*.29,.47,k===0&&i%2?0x677d43:c)
    })
  }
  function fence(a,b,style) {
    const works=style==='werk',wire=style==='draht',wood=style==='holz',h=works?2.24:wood?1.82:wire?1.26:1.11
    const c=wood?0x836546:wire?zinc:works?0x969994:iron
    const y=works?.49:wire||wood?.09:.19
    run(a,b,works?.34:.15,h,(f,lod,w)=>{
      if(works||!wire&&!wood) f.box(0,0,y/2-.05,w,works?.34:.21,y+.1,works?0x69645e:concrete)
      f.box(-w/2,0,h/2,.079,.088,h,c)
      if(wood) {
        for(let i=0;i<7;i++) f.box(0,0,.22+.24*i,w,.106,.192,c)
        return
      }
      for(const height of [y+.12,h-.18]) f.box(0,0,height,w,.059,.055,c)
      if(lod===2) return
      const n=Math.ceil(w/(wire?.56:lod?.42:.175))
      for(let i=1;i<n;i++) {
        const u=(i/n-.5)*w,r=wire?.009:.017
        sheet(f,[[u-r,0,y],[u+r,0,y],[u+r,0,h],[u-r,0,h]],c)
      }
      if(wire&&!lod) for(const h of [.46,.77]) f.face(0,.019,h,w,.022,c)
    })
  }
  // Werkzaun an beiden Flügeln. Die Kante an der Finkernstrasse parallel
  // zur tatsächlichen Ostwand ziehen, nicht parallel zur Hauptachse.
  band(129,91,4.8,10.4,'#a09f91')
  band(92,76,5,18.8,court)
  band(78,26,5,11,lawn)
  band(32,18,4.9,13,path)
  fence([91.2,6.52],[126.61,6.5],'werk')
  fence([126.61,6.5],[130.21,7.8],'werk')
  const side=elevation(project([129.71,169.23]),project([122.85,205.56]))
  const sideA=side.point(-2.41,2.45),sideB=side.point(side.length,2.45)
  fence([130.21,7.8],local(sideA),'werk')
  fence(local(sideA),local(sideB),'werk')
  plot({p:[at(126.61,6.5),at(130.21,7.8),sideA,sideB,
    side.point(side.length,5.37),side.point(-4.22,5.37),at(129.06,4.56)],color:path,roadway:false})
  fence([91.2,6.52],[87.7,6.52],'draht')
  fence([82.1,6.52],[75,6.52],'draht')
  for(const x of [87.7,82.1,75,91.2]) object(along(x,6.52),.31,.31,2.29,f=>{
    f.box(0,0,1.09,.31,.31,2.27,stone)
    f.box(0,0,2.25,.43,.43,.1,concrete)
  })
  for(const x of [87.07,82.67]) object(along(x,6.39),1.04,.36,.2,f=>f.box(0,0,.09,1.04,.36,.21,iron))
  run([74.95,6.35],[33.3,6.35],.25,.74,(f,lod,w)=>f.box(0,0,.32,w,.25,.84,stone))
  hedge([74.95,6.97],[33.3,6.97],1.58)
  // Schmale Grün- und Kiesstreifen, Parkfläche gegenüber dem Werk.
  band(134,117,-23,-5.1,path)
  band(117,66,-25,-5.1,'#a59b72')
  band(99,68,-23,-8.33,court)
  band(75,68,-12,-4.9,court)
  fence([114.7,-9.22],[99,-9.18],'holz')
  fence([99,-8.43],[76,-8.45],'draht')
  hedge([102,-9.9],[98,-9.86],1.62)
  // An der bestehenden Nr. 34 liegen Gehweg, Leuchten, Laubengänge und
  // Hecke im eigenen Modell. Der westliche Abschluss beginnt erst dahinter.
  band(20,16,5,12,lawn)
  band(16,-9,4.95,17.2,'#758448')
  band(-9,-35,4.84,23,court)
  band(-35,-45,4.84,10.5,path)
  band(-.94,-2.62,5.22,12,path)
  run([19,5.97],[.18,5.97],.38,1.06,(f,lod,w)=>masonry(f,w))
  run([-3.68,5.97],[-8.28,5.97],.38,1.06,(f,lod,w)=>masonry(f,w))
  gate(at,object)
  hedge([16.43,7.47],[.2,7.47],1.37)
  hedge([-4.18,7.02],[-8.28,7.02],1.89)
  hedge([-8.27,7.02],[-11.27,19.67],1.41)
  for(const [x,d,h] of [[16,9.1,3.1],[11.13,8.81,3.52],[7.19,8.27,1.95],
    [2.01,8.95,2.43],[-4.14,8.72,3.23],[-6.77,8.27,2.62]]) {
    object(along(x,d),1.55,1.31,h,f=>{
      f.foliage(0,0,h*.45,1.29,h*.55,1.19,leaf)
      f.foliage(.8,.03,h*.38,.94,h*.48,.92,0x718442)
    })
  }
  // Einfahrten beidseits des schmalen Grünstreifens vor dem Parkplatz.
  hedge([-13.54,6.13],[-18.28,18.35],1.13)
  for(let i=0;i<3;i++) object(along(-14.7-i*1.4,6.47+3.84*i),.066,.066,.87,f=>{
    f.pole(0,0,.42,.036,.88,zinc)
    f.pole(0,0,.72,.039,.13,0xac3430)
  })
  for(const x of [-39.5,-40.34,-41.18]) object(along(x,8.71),.15,1,.74,(f,lod)=>{
    for(const k of [-1,1]) f.pole(0,k*.46,.36,.029,.74,zinc)
    f.box(0,0,.74,.059,.96,.058,zinc)
  })
  // Niedrige Einfassung und Pflanzbeete am nördlichen Ende.
  band(9,-14,-20,-4.89,path)
  band(-14,-43,-11,-4.89,lawn)
  fence([-31.6,-6.03],[-42,-6.08],'eisen')
  hedge([-30.73,-6.77],[-13.7,-6.62],.42)
  garage({along,object,plot,line})
  const board=along(7.95,-9.53)
  object(board,1.88,.15,1.66,(f,lod)=>{
    for(const k of [-1,1]) f.pole(k*.88,0,.82,.043,1.68,iron)
    f.box(0,0,.99,1.72,.11,1.32,0x55616a)
    if(!lod) for(const h of [.61,.83,1.06]) f.face(0,.076,h,1.52,.033,zinc)
  })
  const panel={labels:[]}
  sign(panel,board,0,.117,1.41,1.59,.31,'UNUS','#55616a')
  owner(...board.point(0,0)).signs.push({...panel.labels[0],local:true})
  hedge([8.26,-9.39],[6.75,-6.36],.48)
  for(let i=0;i<8;i++) {
    const x=6.05+.38*i,d=-6.6-.4*i
    object(along(x,d),.4,.45,.51,(f,lod)=>{
      f.foliage(0,0,.28,.52,.34,.56,0x677843)
      if(!lod) f.foliage(0,.04,.62,.24,.12,.21,i%2?0xe099a6:0xe8de9f,'flower')
    })
  }
  object(along(7.76,-5.91),.41,.37,.94,f=>{
    f.pole(0,0,.44,.18,.96,0xc02521)
    f.pole(0,0,.23,.198,.077,iron)
    f.oval(0,0,.9,.184,.12,.187,0xd12e24)
    f.oval(0,.17,.74,.099,.095,.116,concrete)
  })
  for(const x of [8.61,9.33]) object(along(x,-6.25),.55,.52,.47,f=>f.oval(0,0,.17,.4,.31,.36,concrete))
}

function masonry(f,w) {
  f.box(0,0,.45,w,.38,1.09,stone)
  f.box(0,0,1.009,w,.423,.105,concrete)
}

function gate(at,object) {
  const e=elevation(at(-3.69,5.97),at(.19,5.97)),m=e.length/2
  const frame=(x,v)=>elevation(e.point(x,v),e.point(x+1,v))
  for(const k of [-1,1]) {
    // Mauerwangen krümmen sich sowohl nach innen als auch nach oben.
    const pt=i=>e.point(m+k*(1.05+(m-1.05)*Math.cos(i*Math.PI/10)),-.94*Math.sin(i*Math.PI/10))
    for(let i=0;i<5;i++) {
      const wing=elevation(pt(i),pt(i+1)),w=wing.length,h=1.06+.036*i*i
      object(elevation(wing.point(w/2,0),wing.point(w/2+1,0)),w,.38,h,(f,lod)=>{
        f.box(0,0,h/2-.08,w+.088,.38,h+.15,stone)
        f.box(0,0,h,w+.091,.413,.101,concrete)
      })
    }
  }
  object(frame(m,-.94),2.23,.29,2.68,(f,lod)=>{
    for(const k of [-1,1]) {
      f.box(k*1.043,0,.94,.28,.31,1.99,stone)
      f.oval(k*1.043,0,1.98,.163,.21,.179,concrete)
    }
    const arc=(i,r)=>[r*Math.cos(i*Math.PI/16),0,1.63+r*Math.sin(i*Math.PI/16)]
    for(let i=0;i<16;i++) {
      for(const r of [1.06,.81]) sheet(f,[arc(i,r),arc(i+1,r),arc(i+1,r-.055),arc(i,r-.055)],iron)
      if(lod<2) sheet(f,[arc(i,.81),arc(i+1,1.05),arc(i+1,1.01),arc(i,.78)],iron)
    }
    f.box(0,0,.14,1.96,.08,.118,iron)
    for(let i=-6;i<=6;i++) {
      const u=i*.144,h=1.66+Math.sqrt(1-u*u)
      f.box(u,0,h/2,.031,.035,h,iron)
    }
  })
}

// Die Terrainoberfläche bleibt durchgehend. Ansteigende Wangen und
// ein zurückgesetzter dunkler Abschluss deuten die Abfahrt optisch an.
function garage({along,object,plot,line}) {
  const e=along(-6.84,-5.49)
  const frame=(x,v)=>elevation(e.point(x,v),e.point(x+1,v))
  plot({p:e.rect(0,-4.93,5.89,10.1),color:'#c3bba8',roadway:false})
  for(const k of [-1,1]) {
    const x=k*2.67
    for(let j=0;j<6;j++) {
      const h=.46+.312*j
      object(frame(x,-.75-1.5*j),.31,1.5,h,(f,lod)=>{
        f.box(0,0,h/2-.16,.29,1.5,h+.03,concrete)
        for(const a of [-.145,.145]) sheet(f,[[a,.75,h-.18],[a,-.75,h-.18],[a,-.75,h+.156],[a,.75,h-.156]],concrete)
        sheet(f,[[-.16,.75,h-.156],[.16,.75,h-.156],[.16,-.75,h+.156],[-.16,-.75,h+.156]],0xd0cfc5)
        if(lod===0) f.box(-k*.156,0,.25,.037,.19,.096,iron)
      })
    }
    line(e.point(k*2.41,0),e.point(k*2.41,-8.63),.08,concrete)
  }
  object(frame(0,-9.11),5.68,1.15,2.55,(f,lod)=>{
    f.box(0,0,1.19,5.68,1.15,2.73,concrete)
    f.face(0,.602,1.04,4.98,2.42,0x101318)
    f.box(0,.91,2.39,5.68,1.11,.34,stone)
    for(const k of [-1,1]) f.box(k*2.56,.89,1,.22,1.14,2.52,0x74726b)
    f.box(0,1.47,2.21,3.74,.15,.189,iron)
    if(lod<2) for(let i=-7;i<=7;i++) f.box(i*.236,1.56,2.21,.11,.04,.21,white,.61)
  })
  object(frame(2.67,-4.54),.22,.21,1.79,f=>{
    f.box(0,0,1.47,.22,.21,.64,iron)
    for(const k of [-1,1]) f.oval(0,.115,1.52+k*.128,.092,.093,.049,k>0?0xa2302a:0x258851)
  })
}
