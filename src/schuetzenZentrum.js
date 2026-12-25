import { elevation } from './landmarks.js'
import { pane, historic, roof, sheet, sign } from './hauptFacades.js'
export { zentrumGardens } from './schuetzenPlatz.js'

const white=0xf6f6ef,glass=0x65808a,iron=0x393f42,slate=0x4d4947,zinc=0x949a9a
const ivory=0xeee6d1,stone=0xc7c6bd,wood=0x714634,green=0x466652,orange=0xff7e27

// Ausserhalb der EGID-Abdeckung. Erster Eckpunkt, Eckenzahl und Kartenhöhe
// identifizieren die Teilgrundrisse. Traufen und Geschosse sind Bildschätzungen.
const plots=[
  [642.13,96.42,7,14,'stadtmitte',13.3,16.35,0xb6bdc2],
  [650.98,95.83,4,11,'hofgarage',7.84,8.03,white],
  [637.96,72,8,17,'bogenfenster',11.66,16.22,0xe3b5b3],
  [621.1,57.1,12,11,'scholl',12.26,14.9,0xf0d7bb],
  [473.51,55.54,41,16,'karussell',15.71,16,0xc5c7c7],
  [577.72,46.4,9,17,'coop',14.14,14.45,0xbfc3c5],
  [540.62,82.19,10,12,'coopTerrasse',6.22,6.49,0xc7c9ca],
  [520.38,60.13,5,14,'coopWest',12.61,12.86,0xdddcd9],
  [578.69,108.28,10,21,'rundbalkone',18.66,18.89,0xd8cbb8],
  [579.5,108.66,11,18,'rundbalkoneOst',17.21,17.42,0xd8cbb8],
  [558.91,125.19,8,18,'rundbalkoneWest',17.35,17.54,0xd8cbb8],
  [499.92,83.09,9,13,'kreuzgiebel',7.92,15.39,0xffeed1],
  [517.28,120.49,5,12,'heckenvilla',7.94,12.4,0xffedac],
  [507.66,123.11,6,6,'heckenanbau',4.12,4.32,ivory],
  [495.16,122.99,4,13,'rotlaeden',9.22,13.05,white]
]

export function schuetzenZentrum(buildings,project,axis) {
  const keys=new Map(plots.map(([x,z,n,h,...spec])=>[[...project([x,z]),n,h].join(),spec]))
  for(const house of buildings) {
    const {p,h}=house
    if(house.frontage?.id==='eckeNord'&&house.frontage.street==='Hauptstrasse')
      awning(house.frontage,elevation(p[7],p[8]))
    if(house.frontage||house.site||house.v) continue
    const spec=keys.get([...p[0],p.length,h].join())
    if(!spec) continue
    const [id,eave,top,color]=spec
    const site={id,street:'Schützenstrasse',top,labels:[],solids:[]}
    const faces=p.map((q,i)=>elevation(q,p[(i+1)%p.length])),tasks=[]
    const edge=i=>typeof i==='number'?faces[i]:i
    function wall(i,draw) {
      const e=edge(i)
      tasks.push((b,lod)=>draw(e.draw(b),e.length,lod,b))
    }
    function solid(i,x,v,w,d,base,top) {
      site.solids.push({p:edge(i).rect(x,v,w,d),base,top})
    }
    function label(i,x,v,y,w,h,name,bg,ink,font) {
      sign(site,edge(i),x,v,y,w,h,name,bg,ink,font)
      const row=site.labels.at(-1).labels[0]
      row.decal=true
      row.vertical=h>w
    }
    const ctx={id,faces,wall,solid,label,color,eave,top}
    if(id==='stadtmitte') stadtmitte(ctx)
    else if(id==='bogenfenster') arches(ctx)
    else if(id==='scholl') scholl(ctx)
    else if(id.startsWith('coop')||id==='karussell') shopping(ctx)
    else if(id.startsWith('rundbalkone')) balconies(ctx)
    else if(id==='kreuzgiebel') {
      gables(ctx)
      canopy(ctx,axis)
    } else homes(ctx)
    site.extent=p.concat(...site.solids.map(s=>s.p))
    site.draw=function* (b,building,lod) {
      const start=b.positions.length
      b.prism(p,-.05,eave,color,slate)
      b.plasterFrom(start)
      if(top-eave<.5) b.prism(p,eave,top,zinc,slate)
      yield
      for(const task of tasks) {task(b,lod);yield}
    }
    house.frontage=site
  }
}

// Die vorhandene Hauptstrassen-Ecke einschliesslich der Fenster behalten.
// Schaufenster der seitlichen Ladenfront bis unter die Blende führen.
function awning(site,e) {
  const draw=site.draw,w=e.length
  site.solids.push({p:e.rect(w/2,.46,w,.95),base:2.71,top:3.24})
  site.extent.push(...site.solids.at(-1).p)
  sign(site,e,3,.93,2.99,4.5,.45,'zubi','#193838','#fff','italic 76px Georgia')
  site.draw=function* (b,building,lod) {
    yield* draw(b,building,lod)
    const f=e.draw(b)
    f.box(w/2,.45,2.95,w,.94,.48,white)
    if(lod===2) return
    const pitch=(w-.54)/6
    for(let i=0;i<=6;i++) {
      f.box(.27+i*pitch,.13,1.36,.38,.32,2.76,ivory)
      if(i===6) continue
      const x=.27+(i+.5)*pitch
      f.face(x,.163,1.39,pitch-.32,2.72,white)
      f.face(x,.173,1.66,pitch-.48,2.04,glass,true)
      f.face(x,.184,1.05,pitch-.41,.21,0x66859d)
      if(i===2) glazing(f,x,1.5,2.63,2,lod,.21)
    }
    if(!lod) for(let i=1;i<32;i++) f.face(i*w/32,.93,2.95,.024,.47,zinc)
  }
}

function glazing(f,x,w,h,n,lod,v=0) {
  f.face(x,v+.03,h/2,w,h,iron)
  if(lod===2) {
    f.face(x,v+.05,h/2,w-.2,h-.3,glass,true)
    return
  }
  for(let j=0;j<n;j++) {
    const a=x+w*((j+.5)/n-.5),d=w/n
    f.face(a,v+.064,h/2,d-.095,h,j%3?glass:0x50676c,true)
    if(!lod) f.face(a,v+.08,h*.76,d,.055,zinc)
  }
  for(const a of [x-.76,x,x+.76]) f.box(a,v+.103,1.31,.078,.088,2.64,zinc)
  if(!lod) for(const k of [-1,1]) f.box(x+k*.18,v+.18,1.25,.045,.127,.58,white)
}

// 18:46:56 und 18:47:13 zeigen zwei vertikale Schriftzüge. Der östliche
// sitzt auf der Stirnseite, der westliche auf dem höheren Teil der Längsseite.
function stadtmitte({faces,solid,wall,label,eave,top,color}) {
  const w=faces[6].length
  solid(6,w/2,.46,w,.96,6.57,eave)
  for(let i=0;i<=6;i++) solid(6,.22+i*(w-.44)/6,.67,.4,.52,0,6.6)
  label(0,1.18,.018,9.94,1.18,5.63,'STADTMITTE','transparent','#fff','900 83px Arial')
  label(6,1.24,.97,11.39,1.44,7.94,'STADTMITTE','transparent','#fff','900 83px Arial')
  for(const [i,name] of ['STADTMITTE','connexel','BIZ Berufsinformationszentrum','ARZT PRAXIS'].entries())
    label(6,w*(i+.5)/6,.16,3.12,5.86,.56,name,i?'#eaedef':'#176680',i?'#213450':'#fff')
  wall(6,(f,w,lod)=>{
    f.box(w/2,.39,(eave+6.57)/2,w,1.12,eave-6.57,color)
    f.box(w/2,.04,eave-.04,w,1.87,.13,zinc)
    f.box(5.9,-7.03,eave+1.52,11.8,15.94,3.06,color)
    f.box(5.9,-7.03,top,11.88,16,.11,zinc)
    for(let i=0;i<=6;i++) {
      const x=.22+i*(w-.44)/6
      f.box(x,.67,3.29,.4,.52,6.58,stone)
      if(!i) continue
      glazing(f,(i-.5)*w/6,w/6,6.55,4,lod)
      f.box((i-.5)*w/6,.1,3.12,w/6,.145,.65,white)
    }
    if(lod===2) return
    for(let j=0;j<3;j++) for(let i=0;i<(j===2?3:12);i++) {
      const x=3.74+3*i+(i%2?.17:0),y=8.24+j*3.18
      const shut=(i*3+j)%7
      pane(f,x,.96,y,1.98,2.25,!lod,white)
      if(shut<3) {
        f.face(x,1.045,y,1.96,2.26,shut===2?iron:zinc)
        if(!lod) for(let k=-6;k<=6;k++) f.face(x,1.063,y+k*.158,1.96,.028,shut===2?zinc:iron)
      } else if(!lod) {
        f.face(x,1.089,y-.33,2,.063,iron)
        for(let k=-6;k<=6;k++) f.face(x+k*.15,1.083,y-.72,.034,.78,iron)
      }
    }
  })
  for(const i of [0,5]) wall(i,(f,w,lod)=>{
    glazing(f,1.96,3.91,6.55,3,lod)
    if(lod===2) return
    for(let j=0;j<(i?5:4);j++) for(let x=6;x<w-1;x+=4.1)
      pane(f,x,0,1.72+j*3.08,1.82,i?1.9:.74,false,zinc)
  })
}

function arches({wall,eave,top,color}) {
  wall(3,(f,w,lod)=>{
    roof(f,w,12,eave,top,'villa',color,lod)
    f.box(w/2,.017,.53,w,.117,1.1,0xefe4d8)
    f.box(w/2,.071,eave-.15,w+.07,.43,.25,ivory)
    if(lod===2) return
    for(let i=0;i<3;i++) {
      const x=w*(i+.5)/3
      for(const k of [-1,1]) f.face(x+k*.59,.09,.68,.86,.42,iron)
      const d=i===1?.3:0
      if(d) {
        f.box(x,.1,6.51,3.11,.41,2.74,color)
        f.box(x,.18,7.91,3.34,.58,.18,slate)
      }
      for(let j=0;j<3;j++) {
        const y=2.68+j*3.26,v=j===1?d:0
        pane(f,x,v,y,2.26,1.86,!lod,ivory)
        if(j) {
          f.box(x,v+.086,y+1,2.61,.21,.16,ivory)
          continue
        }
        const arch=(n,r)=>[x+r*Math.cos(n*Math.PI/8),.081,y+.83+.51*r*Math.sin(n*Math.PI/8)]
        for(let n=0;n<8;n++) {
          sheet(f,[[x,.081,y+.83],arch(n,1.12),arch(n+1,1.12)],zinc)
          sheet(f,[arch(n,1.12),arch(n,1.33),arch(n+1,1.33),arch(n+1,1.12)],ivory)
        }
        f.box(x,.103,y+1.52,.29,.25,.47,ivory)
        if(!lod) for(const k of [-1,1]) f.face(x+.54*k,.118,y,.091,1.9,ivory)
      }
    }
  })
}

function scholl({wall,solid,label,faces,eave,top,color}) {
  label(7,faces[7].length/2,1.11,3.38,7.3,.58,'Scholl','#762434')
  for(const i of [7,8,9]) {
    const w=faces[i].length
    solid(i,w/2,.54,w,1.1,3.08,4.34)
    wall(i,(f,w,lod)=>{
      if(i===7) roof(f,w,12.6,eave,top,'scholl',color,lod)
      historic(f,w,eave,4,{shutters:wood,color},lod,true)
      glazing(f,w/2,w,3.11,Math.ceil(w/2),lod)
      f.box(w/2,.52,3.36,w,1.14,.56,0x732438)
      f.box(w/2,1.02,3.98,w,.11,.71,0xad7257)
      if(!lod) for(let x=.12;x<w;x+=1.71) f.box(x,1.08,3.98,.064,.067,.79,iron)
    })
  }
}

function bands(f,x,w,h,lod) {
  f.face(x,.038,.285,w,.57,iron)
  for(let y=.89;y<h;y+=1.16) f.face(x,.043,y,w,.29,0x494e4e)
  if(!lod) for(let i=1;i<w/2.07;i++) f.face(x-w/2+i*2.07,.047,h/2,.021,h,zinc)
}

function shopping({wall,id,faces,solid,label,eave}) {
  if(id==='karussell') {
    // Der östliche Teil des Einkaufszentrums reicht entlang der Sonnenstrasse
    // weit nach Norden. Eingang auf der letzten Achsgruppe vor der Ecke.
    const w=faces[29].length,x=w-12.7
    solid(29,w/2,1.16,w,2.42,9.82,10.92)
    for(let i=0;i<=7;i++) solid(29,.41+i*(w-.82)/7,2.02,.8,.77,0,10)
    label(29,x,.22,3.87,8,.96,'karussell','#252e30','#fff','bold 78px Arial')
    label(29,w-4.6,.1,14.27,7.2,2.43,'coop','transparent','#ff701f','900 90px Arial')
    label(29,w-4.6,.1,12.61,7.25,1.13,'MANOR','#262e33')
    wall(29,(f,w,lod)=>{
      f.box(w/2,1.13,10.37,w,2.48,1.1,0xb7bfc1)
      glazing(f,x,14.9,9.75,11,lod)
      f.box(x,.12,3.87,10,.22,1,iron)
      for(const [a,b] of [[0,x-7.45],[x+7.45,w]]) {
        bands(f,(a+b)/2,b-a,4.35,lod)
        const n=Math.ceil((b-a)/2.6),pitch=(b-a)/n
        for(let j=0;j<n;j++) f.face(a+(j+.5)*pitch,.05,7.05,pitch-.11,5.24,glass,true)
      }
      for(let i=0;i<=7;i++) {
        const u=.41+i*(w-.82)/7
        f.box(u,2.02,4.98,.8,.77,9.96,0xd0d2d2)
        for(let y=.89;y<4.35;y+=1.16) f.face(u,2.423,y,.8,.29,iron)
        if(!lod) f.box(u,2.49,6.23,.22,.2,.67,zinc)
      }
      if(!lod) for(let u=1.3;u<w;u+=2.5) f.box(u,1.39,9.8,.34,.34,.065,white)
    })
    wall(30,(f,w,lod)=>{
      bands(f,w/2,w,5.1,lod)
      f.face(w/2,.052,7.24,w-.31,4.44,glass,true)
    })
    for(const i of [6,7,8,24,25,26]) wall(i,(f,w,lod)=>{
      if(lod===2) return
      for(let x=1.6;x<w-1.3;x+=3.23) for(let j=0;j<5;j++)
        f.face(x,.06,1.77+3.17*j,1.61,1.53,glass,true)
    })
  } else if(id==='coopTerrasse') {
    for(const i of [3,4,5,6,7,8,9]) wall(i,(f,w,lod)=>{
      bands(f,w/2,w,eave,lod)
      if(i===6||i===8) {
        f.box(1.57,.126,2.04,3.11,.28,4.13,stone)
        glazing(f,1.57,2.78,3.72,2,lod,.27)
      }
      if(i===4||i===8) f.box(w*.68,.064,2.31,4.2,.085,3.93,0xf38c6e)
      if(lod===2) return
      for(const y of [6.82,7.42]) f.box(w/2,.041,y,w,.09,.061,iron)
      for(let x=.09;x<w;x+=1.76) f.box(x,.02,6.94,.053,.083,.98,zinc)
    })
  } else {
    const main=id==='coop',i=main?2:3,w=faces[i].length
    if(main) {
      wall(1,(f,w,lod)=>bands(f,w-3.06,6.12,6.16,lod))
      label(i,4.42,.068,12.42,7.4,2.36,'coop','transparent','#ff711a','900 90px Arial')
      label(i,4.42,.081,10.53,7.4,1.16,'MANOR','#263138')
      label(i,w-6.11,.073,12.75,9.84,1.14,'OCHSNER SPORT','#f5f5f3','#ae322e')
    } else {
      label(i,w-5.02,.067,10.72,7.6,1.1,'Inter Discount','#eee','#b43936')
      wall(4,(f,w,lod)=>{
        bands(f,w/2,w,4.4,lod)
        f.face(w/2,.061,7.43,w-2,1.23,glass,true)
      })
    }
    wall(i,(f,w,lod)=>{
      bands(f,w/2,w,6.16,lod)
      const n=Math.floor(w/3.2)
      for(let k=0;k<n;k++) {
        const x=(k+.5)*w/n
        f.face(x,.05,8.11,w/n-.14,3.68,main&&x<9?glass:0xf18b73,x<9)
      }
      if(main) for(let x=.14;x<10;x+=2.47) f.box(x,.21,5.39,.35,.46,10.79,stone)
      if(lod===2) return
      f.box(w/2,.23,10.02,w+.13,.72,.18,iron)
      for(let y=6.26;y<7.53;y+=.43) f.box(w/2,.32,y,w,.074,.046,iron)
    })
  }
}

function balconies({id,wall,solid,faces,color}) {
  if(id!=='rundbalkone') {
    wall(3,(f,w,lod)=>{
      if(lod===2) return
      for(let j=0;j<6;j++) for(let u=1.51;u<w-1;u+=3.2)
        pane(f,u,0,1.47+j*2.84,1.77,1.84,!lod,white)
    })
    return
  }
  const e=faces[9],u=e.length-1.68
  // Die Balkone runden die Ecke über dem zurückgesetzten Eingang ab.
  const arc=(j,y)=>[u+2.06*Math.cos(j*Math.PI/8),2.04*Math.sin(j*Math.PI/8),y]
  const ring=Array.from({length:9},(_,i)=>e.point(...arc(i,0)))
  wall(9,(f,w,lod,b)=>{
    glazing(f,u,3.34,2.83,3,lod)
    for(let j=1;j<=5;j++) {
      const y=3.07*j
      b.prism(ring,y-.24,y+.04,color,stone)
      for(let k=1;k<8;k++) f.surface([arc(0,y-.24),arc(k,y-.24),arc(k+1,y-.24)],[0,2,1],stone)
      for(let k=0;k<8;k++) {
        sheet(f,[arc(k,y+.04),arc(k+1,y+.04),arc(k+1,y+1),arc(k,y+1)],color)
        if(!lod) sheet(f,[arc(k,y+1),arc(k+1,y+1),arc(k+1,y+1.08),arc(k,y+1.08)],zinc)
      }
      if(lod!==2) pane(f,u,0,y+1.28,2.81,2.42,!lod,iron)
    }
    if(lod===2) return
    for(let j=0;j<6;j++) {
      const y=1.54+j*3.07
      pane(f,w-5.78,0,y,1.93,2.21,!lod,white)
      f.face(5.02,.045,y,8.43,2.14,iron)
      for(const x of [2.31,7.72]) pane(f,x,.061,y,2.6,1.98,false,iron)
      f.face(5,.137,y,2.87,2.14,wood)
      if(!lod) for(let k=-7;k<=7;k++) f.face(5+.198*k,.156,y,.078,2.15,iron)
    }
  })
  for(let j=1;j<=5;j++) solid(9,u,1,4.06,2.01,3.07*j-.24,3.07*j+1.08)
}

function gables({wall,faces,solid,eave,top,color}) {
  const w=faces[4].length,d=faces[5].length
  const timber=0x50392f
  // Östlicher Seitenflügel hinter dem Kreuzgiebel.
  for(const i of [1,2]) wall(i,(f,w,lod)=>{
    f.box(w/2,0,eave,w+.15,.37,.23,slate)
    if(lod!==2) for(let x=2;x<w-1.4;x+=4.17) {
      pane(f,x,0,5.66,1.52,1.79,!lod,ivory)
      pane(f,x,0,2.09,1.52,1.59,!lod,ivory)
    }
  })
  wall(4,(f,w,lod)=>{
    const a=w*.56
    for(const v of [.61,-d-.48])
      sheet(f,[[-.57,v,eave],[w+.57,v,eave],[w+.57,-d/2,top],[-.57,-d/2,top]],slate)
    // Der Quergiebel über drei Fensterachsen durchstösst die südliche Dachfläche.
    for(const k of [-1,1]) {
      const x=a+4.67*k
      sheet(f,[[x,.71,eave],[x,-d/2,eave],[a,-d/2,top-.68],[a,.71,top-.68]],slate)
    }
    sheet(f,[[a-4.43,.33,eave],[a+4.43,.33,eave],[a,.33,top-.75]],color)
    sheet(f,[[a-1.97,.35,11.71],[a+1.97,.35,11.71],[a,.35,top-.75]],timber)
    f.box(a,.21,eave/2,8.89,.29,eave,color)
    f.box(w*.5,.29,3.52,w+.2,.83,.26,slate)
    if(lod===2) return
    for(let j=0;j<3;j++) for(let i=-1;i<=1;i++) {
      const x=a+i*2.92,y=1.99+j*3.37
      pane(f,x,.37,y,1.38,1.71,!lod,white)
      for(const k of [-1,1]) f.face(x+k*1.11,.49,y,.65,1.81,green)
    }
    pane(f,a,.37,12.64,1.16,.88,!lod,white)
    for(const x of [1.97,w-1.53]) pane(f,x,0,1.99,1.44,1.71,!lod,white)
  })
  solid(4,w*.56,.18,8.9,.37,0,eave)
  for(const [i,start] of [[3,faces[3].length-d],[5,0]]) wall(i,(f,w,lod)=>{
    const x=start+d/2
    sheet(f,[[start,.03,eave],[start+d,.03,eave],[x,.03,top]],color)
    sheet(f,[[x-3.62,.05,10.73],[x+3.62,.05,10.73],[x,.05,top]],timber)
    for(const k of [-1,1]) {
      const edge=(t,h)=>[x+k*(d/2+.47)*t,.57,top-(top-eave)*t+h]
      sheet(f,[edge(0,0),edge(1,0),edge(1,-.47),edge(0,-.47)],timber)
      if(!lod) for(let j=0;j<11;j++)
        sheet(f,[edge(j/11,-.08),edge((j+.84)/11,-.08),edge((j+.84)/11,-.4),edge(j/11,-.4)].map(([u,v,y])=>[u,v+.023,y]),ivory)
    }
    if(lod===2) return
    for(const [u,y] of [[x,1.94],[x,5.32],[x-2.83,8.84],[x,8.84],[x,11.86]]) {
      const h=y>10?1.04:1.49
      pane(f,u,.075,y,1.46,h,!lod,white)
      for(const k of [-1,1]) f.face(u+k*1.1,.17,y,.61,h+.08,green)
    }
    pane(f,x,.079,13.81,.61,.69,false,stone)
    f.oval(x+2.63,.03,8.39,.42,.57,.139,glass)
  })
  solid(3,faces[3].length-2.05,.63,4.26,1.29,3.16,7.15)
  wall(3,(f,w,lod)=>{
    f.box(w-2.05,.54,3.37,4.31,1.51,.38,slate)
    f.box(w-2.05,.59,7.04,4.26,1.3,.26,color)
    f.box(w-2.05,1.14,3.96,4.16,.18,.8,ivory)
    for(const x of [w-3.95,w-.23]) f.box(x,1.14,5.59,.23,.23,2.87,stone)
    if(lod<2) pane(f,w-2.05,0,4.89,2.63,2.33,!lod,wood)
  })
}

function homes({id,wall,color,eave,top}) {
  if(id==='hofgarage'||id==='heckenanbau') {
    wall(id==='hofgarage'?3:5,(f,w,lod)=>{
      f.face(w/2,.034,1.31,w-.18,2.62,zinc)
      if(!lod) for(let y=.31;y<2.6;y+=.17) f.face(w/2,.051,y,w-.17,.024,iron)
    })
    return
  }
  const red=id==='rotlaeden'
  for(const i of red?[0,1,2,3]:[0,1,2,4]) wall(i,(f,w,lod)=>{
    if(i===(red?0:4)) roof(f,w,red?17.66:11.5,eave,top,red?'giebel':'villa',color,lod)
    historic(f,w,eave,red?3:2,{color,shutters:red?0x944e41:white,entry:false},lod,false)
  })
}

// Das Vordach ist in den Basisdaten nicht einzeln ausgewiesen. Seine Lage
// ist aus der freien Fläche neben dem Giebelhaus und 18:48:49 angenähert.
// Wie beim Shell-Dach bleiben unter der Platte nur die Zapfinseln massiv.
function canopy({wall,solid,label},{at}) {
  const e=elevation(at(515,-24),at(514,-24))
  solid(e,0,0,14.87,11.43,4.42,5.13)
  label(e,0,5.28,5.76,5.53,1.73,'coop','transparent','#ff7e1e','900 90px Arial')
  wall(e,(f,w,lod)=>{
    f.box(0,0,4.78,14.87,11.43,.72,white)
    f.box(0,0,4.81,14.94,11.49,.26,orange)
    f.box(0,0,5.11,14.97,11.55,.09,zinc)
    f.box(0,5.25,5.23,5.56,.11,.18,iron)
    for(const x of [-2,2]) f.box(x,5.25,5.48,.08,.11,.43,zinc)
    if(!lod) for(const x of [-5,0,5]) for(const v of [-3.8,3.8]) f.box(x,v,4.4,.5,1.71,.07,white)
  })
  for(const x of [-2.91,2.91]) {
    solid(e,x,0,1.03,5.14,0,2.09)
    solid(e,x,0,.58,.64,0,4.46)
    wall(e,(f,w,lod)=>{
      f.box(x,0,2.25,.58,.64,4.51,stone)
      f.box(x,0,.09,1.03,5.14,.18,zinc)
      for(const k of [-1,1]) {
        f.box(x,k*1.42,1.13,.84,1.35,1.91,white)
        f.box(x,k*1.42,.59,.89,1.42,.68,orange)
        if(lod===2) continue
        f.face(x,k*1.42+.71,1.62,.62,.47,iron)
        for(const s of [-1,1]) f.box(x+s*.46,k*1.42,1.19,.08,.58,1.2,iron)
      }
    })
  }
}
