import { elevation, stairway } from './landmarks.js'
import { pane, sheet, roof, historic, modern, sign } from './hauptFacades.js'
import { metroMarkt, nationalErker } from './mammaFacades.js'

const white=0xf5f3e9,cream=0xe5d9bd,plaster=0xd8cdbb,grey=0xb1aca2,slate=0x514945
const brick=0xa55341,red=0x8f3832,blue=0x4d6886,iron=0x34383c,metal=0x868c89
const pink=0xe79d86,glass=0x567689,oak=0x9c6541,leaf=0x496632

// Erster Punkt, Eckenzahl und Kartenhöhe identifizieren auch Teilgrundrisse.
// Die Kanten sind in Umlaufrichtung nummeriert, v zeigt stets nach aussen.
const lots=[
  [704.02,324.56,10,20,'ladenzeile',14.2,16.9,white],
  [691.95,325.63,4,18,'hofbau',13.9,14.2,white],
  [664.05,358.4,6,7,'seitzEcke',7.42,7.6,white],
  [662.48,360.45,9,14,'kirchhaus',7.46,11.76,white],
  [649.25,363.95,10,7,'nebenhaus',5.28,5.55,plaster],
  [659.21,358.51,5,15,'seitz',7.5,11.68,white],
  [652.83,361.46,6,14,'kirchAnbau',7.36,7.6,white],
  [652.38,359.46,4,14,'seitzWest',7.4,7.71,white],
  [635.45,359.44,15,8,'werkstatt',4.6,4.92,0xb5a893],
  [625.08,364.49,4,16,'werkhaus',11.2,15.7,cream],
  [616.21,364.69,6,8,'halle',4.47,4.75,0xc4b69c],
  [604.1,364.15,6,8,'magazin',4.24,4.57,0xd7c7ae],
  [631.75,283.55,43,17,'galerie',7.54,18.18,0xb9ad9a],
  [549.26,363.75,7,11,'rosaEcke',8.06,12.22,pink],
  [525.62,370.31,7,14,'mansardhaus',8.24,12.56,white],
  [519.55,369.23,11,15,'sonnenSaal',10.91,11.23,0xe5e1d7],
  [403.37,293.02,36,15,'glasbogen',15.22,18.7,brick],
  [484.81,365.98,5,17,'sonnenOst',13.85,16.21,cream],
  [467.92,368.37,16,13,'sonnenhof',6.94,13.44,plaster],
  [425.37,376.54,5,16,'sonnenWest',13.82,16.14,cream],
  [381.01,357.83,43,9,'optik',7.17,7.49,white],
  [365.06,329.24,30,29,'alleehochhaus',26.45,26.81,0xc97a57],
  [352.03,378.16,4,7,'holzanbau',6.31,6.5,oak],
  [351.2,395.46,5,11,'blauOst',7.29,10.82,white],
  [346.2,387.94,5,13,'blauMitte',8.55,12.34,white],
  [340.23,391.69,5,11,'blauWest',7.25,10.78,white],
  [349.77,385.45,8,8,'blauHof',6.26,6.47,cream],
  [330.6,393.91,6,13,'doppelgiebel',8.23,12.46,0xe6ddcb],
  [376.01,405.37,5,14,'rosenhaus',9.54,13.21,0xe8ad98],
  [381.87,414.88,4,12,'rosenAnbau',9.41,9.69,pink],
  [354.92,417.89,8,5,'shell',4.48,5.26,white],
  [356.27,424.29,7,6,'tankshop',4.05,4.31,0xb6b2a4],
  [353.17,429.99,5,7,'tanklager',3.57,3.81,plaster],
  [337.8,427.51,7,17,'plaza',15.14,18.25,0xe2a28c],
  [305.8,402.49,10,16,'national',14.88,18.42,0xc5c3bf],
  [284.36,454.01,9,11,'kreiselhaus',7.58,11.68,white]
]

export function loewenFacades(buildings,project) {
  const specs=new Map(lots.map(([x,z,n,h,...row])=>[[...project([x,z]),n,h].join(),row]))
  for(const house of buildings) {
    const {p,h}=house
    if(house.site||house.frontage||house.v) continue
    const spec=specs.get([...p[0],p.length,h].join())
    if(!spec) continue
    const [id,eave,top,color]=spec
    const site={id,street:'Löwenstrasse',top,labels:[],solids:[]}
    const faces=p.map((q,i)=>elevation(q,p[(i+1)%p.length]))
    const tasks=[]
    const wall=(i,fn)=>tasks.push((b,lod)=>fn(faces[i].draw(b),faces[i].length,lod,b))
    function solid(i,x,v,w,d,base,top,local=false) {
      site.solids.push({p:faces[i].rect(x,v,w,d),base,top,local})
    }
    function label(i,x,v,y,w,h,name,bg,fg) {
      sign(site,faces[i],x,v,y,w,h,name,bg,fg)
      if(bg==='transparent') site.labels.at(-1).labels[0].decal=true
    }
    function steps(i,x,n,w) {
      const draw=stairway(site.solids,faces[i],n,j=>[x,j*.29+.22,w,j?.298:.45,(n-j)*.161])
      wall(i,f=>draw(f,grey))
    }
    const ctx={id,p,eave,top,color,faces,wall,solid,label,steps,site,tasks}
    if(id==='shell') shell(ctx)
    else {
      if(id==='werkstatt') site.footprint=[...p.slice(3,9),p[11]]
      tasks.push(b=>body(b,site.footprint??p,-.06,eave,color))
      if(id==='galerie'||id==='glasbogen') business(ctx)
      else if(id==='plaza'||id==='rosaEcke'||id==='mansardhaus'||id==='doppelgiebel') landmark(ctx)
      else neighbours(ctx)
      if(id==='national') metroMarkt(ctx)
      if(id==='doppelgiebel') nationalErker(ctx)
    }
    site.extent=p.concat(...site.solids.map(s=>s.p))
    site.draw=function* (b,house,lod) {
      for(const task of tasks) { task(b,lod);yield }
    }
    house.frontage=site
  }
}

function body(b,p,base,top,color) {
  const start=b.positions.length
  b.prism(p,base,top,color,0x736f69)
  b.plasterFrom(start)
}
function rail(f,x,y,w,d,c,lod,open=false) {
  f.box(x,d/2,y,w,d,.18,grey)
  for(const k of [-1,1]) f.box(x+k*(w/2-.05),d/2,y+.59,.085,d,1.04,c)
  if(!open) f.box(x,d-.05,y+.52,w,.12,.91,c)
  f.box(x,d,y+1.08,w,.086,.073,iron)
  if(lod===2) return
  const n=Math.ceil(w/(open?.21:2.17))
  for(let j=0;j<=n;j++) f.box(x-w/2+j*w/n,d+.017,y+.59,.051,.087,1.01,iron)
}
function flowers(f,x,v,y,w,lod) {
  f.box(x,v,y+.21,w,.52,.43,0x87533e)
  f.foliage(x,v,y+.53,w*.57,.34,.4,leaf)
  if(!lod) for(let j=-2;j<=2;j++) {
    const u=x+j*w*.21,h=y+.72+.09*Math.sin(j*3+x)
    f.foliage(u,v+.28,h,.16,.16,.16,j%2?0xcf4248:0xff9e74,'flower')
  }
}
function shop(f,w,lod,color=iron) {
  const n=Math.max(1,Math.round(w/3.16)),dx=w/n
  const trim=color===iron?0x34383c:color===plaster?oak:color===grey?metal:0xe4e1d7
  f.box(w/2,.066,1.79,w,.176,3.68,trim)
  f.box(w/2,.27,3.39,w,.28,.56,color)
  if(lod===2) return
  for(let j=0;j<n;j++) {
    const x=(j+.5)*dx,door=j%5===Math.min(n-1,2)
    const mode=(j+Math.floor(w*2))%5
    const sill=door?.04:mode===2?.71:.28
    f.face(x,.167,(3.13+sill)/2,dx-.098,3.13-sill,[0x506263,0x607982,0x424c50,0x526469,0x657879][mode],true)
    f.face(x,.18,2.76,dx,.072,trim)
    if(door) {
      f.face(x,.2,1.38,.082,2.76,trim)
      for(const k of [-1,1]) f.box(x+.14*k,.26,1.21,.045,.11,.66,grey)
    } else if(!lod) {
      if(mode===0||mode===1) {
        for(let k=0;k<2;k++) {
          f.face(x,.201,.63+k*.54,dx*.78,.076,grey)
          for(let a=0;a<4;a++) f.face(x+(a-1.5)*dx*.17,.212,.86+k*.54,dx*.13,.34,
            [0xdba061,0xb2beb4,0xa74c36,0xeedfc6,0x63899a][(a+k+j)%5])
        }
      } else if(mode===2) {
        f.face(x,.21,1.18,dx-.11,.82,0x8c9b99)
        for(let k=0;k<3;k++) f.face(x,.22,1.33+k*.082,dx-.11,.029,iron)
      } else {
        f.face(x,.203,.46,dx-.1,.22,0x8d826b)
        f.face(x+.2,.207,1.65,.93,1.38,mode===3?0xc3ab86:0x768e93)
        for(let k=0;k<3;k++) f.face(x+.2,.214,1.86+k*.13,.72,.05,cream)
      }
    }
  }
}
function windows(f,w,h,lod,n,store=false,type='wohnen') {
  modern(f,w,h,{id:'fenster',type,floors:n,base:.16,color:white},lod,false,store)
}

function shell({site,p,wall,solid,label,tasks,faces}) {
  // Der Kartenumriss ist das Dach. Nur die beiden Inseln und der Mast
  // reichen bis zum Boden. Die Durchfahrt hat keine zusätzliche Bodenplatte.
  site.base=4.48
  tasks.push(b=>{
    b.prism(p,4.48,5.26,white,0xc1bfb8)
    b.triangles(p.map(([x,z])=>[x,4.48,z]),[7,0,3,7,3,4,0,1,2,0,2,3,7,4,5,7,5,6],0xb6b2a9)
  })
  for(const i of [0,6,7]) wall(i,(f,w)=>{
    f.box(w/2,.04,4.84,w+.12,.18,.48,0xffbc00)
    f.box(w/2,.05,4.55,w+.13,.21,.113,0xe3321b)
    f.box(w/2,.04,5.18,w+.13,.19,.17,white)
  })
  for(const x of [2.65,8.5]) {
    solid(7,x,-3.31,3.46,1.03,0,2.12)
    solid(7,x,-3.31,.49,.74,0,4.49)
    label(7,x,-2.79,3.53,2.56,.59,'Shell V-Power','#cb2718')
    wall(7,(f,w,lod)=>{
      f.box(x,-3.31,.088,3.46,1.03,.22,grey)
      f.box(x,-3.31,2.22,.49,.7,4.56,white)
      f.box(x,-3.31,3.53,2.71,.95,.73,white)
      for(const k of [-1,1]) {
        const u=x+k*.96
        f.box(u,-3.31,1.1,1.22,.7,1.91,white)
        f.box(u,-3.31,.53,1.23,.75,.67,0xffbd14)
        f.box(u,-3.31,.23,1.24,.78,.15,0xd93222)
        f.face(u,-2.93,1.63,.89,.55,iron)
        if(lod) continue
        f.face(u,-2.91,1.67,.68,.21,0xb1d6ca)
        for(let j=-1;j<=1;j++) {
          f.pole(u+j*.3,-2.86,.91,.045,1.16,iron)
          f.box(u+j*.3,-2.82,1.22,.12,.15,.32,[red,0x459663,iron][j+1])
        }
      }
    })
  }
  wall(7,(f,w,lod)=>{
    f.box(w/2,-3.12,4.466,w,6.26,.046,0xd4d1c8)
    if(!lod) for(const u of [1.3,4.3,7.3,10.3]) f.box(u,-1.57,4.42,1.33,.4,.058,white)
    // Muschel als gefalteter, zweifarbiger Fächer an der Dachkante.
    const x=w*.5
    f.box(x,.183,4.99,1.29,.16,1.16,white)
    for(let j=0;j<9;j++) {
      const a=j*Math.PI/9,b=a+Math.PI/9
      const pt=(t,r,v)=>[x+r*Math.cos(t),v,4.95+r*Math.sin(t)]
      sheet(f,[[x,.28,4.54],pt(a,.549,.28),pt(b,.549,.28)],0xdc341a)
      sheet(f,[[x,.29,4.61],pt(a+.029,.46,.29),pt(b-.029,.46,.29)],0xffc321)
    }
  })
  const x=faces[7].length+2.42
  solid(7,x,1.34,1.46,.49,0,4.68)
  label(7,x,1.62,4.21,1.55,.86,'Shell','#ffcd12','#d32315')
  wall(7,f=>{
    f.box(x,1.34,2.29,1.46,.49,4.69,white)
    for(let j=0;j<3;j++) f.face(x,1.61,3.25-j*.63,1.28,.52,j===2?0xe13421:iron)
  })
}

function business({id,p,site,wall,solid,faces,label,tasks}) {
  if(id==='galerie') {
    // Der Ladenflügel, die beiden Loggien und das Treppenhaus gehören
    // laut Karte zu einem einzigen verwinkelten Gebäudekomplex.
    tasks.push(b=>{
      body(b,[p[15],p[16],p[17],p[18],p[19],p[20],p[21],p[22],p[23],p[24],
        ...p.slice(25,35),faces[15].point(.02,-10.31)],7.54,16.91,0xd0c3ae)
      body(b,faces[15].rect(19,-5.2,35,8.4),16.91,18.18,white)
      body(b,[p[8],p[9],p[35],p[36],p[7]],7.54,15.81,grey)
    })
    wall(14,(f,w,lod)=>{
      for(let k=0;k<3;k++) pane(f,w/2,.01,9.17+k*3.09,.88,1.6,!lod,white)
    })
    for(const i of [9,10,11,13,15,19,21,23,24]) wall(i,(f,w,lod)=>{
      shop(f,w,lod,i===23?iron:white)
      if(i<=13) {
        f.face(w/2,.03,5.46,w,1.65,iron)
        windows(f,w,7.47,lod,2,true,'band')
      } else if(i===15) {
        windows(f,w,16.83,lod,5,true,'band')
        for(let j=0;j<4;j++) {
          const y=3.89+3.21*j
          f.box(w/2,.199,y,w,.49,.41,white)
          rail(f,w*.32,y,w*.42,1.28,white,lod)
          rail(f,w*.79,y,w*.28,1.28,white,lod)
        }
        f.box(w/2,.7,16.91,w+.34,1.68,.25,grey)
      } else if(i===23) {
        f.box(w/2,.073,10.13,w,.139,12.83,0xa94837)
        f.box(w*.43,.21,10.2,w*.83,.27,12.61,iron)
        if(lod<2) for(let j=0;j<48;j++) f.face(w*.43,.36,4.15+j*.253,w*.83,.046,metal)
      } else {
        windows(f,w,16.86,lod,5,true)
        if(i===24) return
        const n=i===21?2:1
        for(let j=0;j<n;j++) {
          const a=w/n,u=(j+.24)*a
          f.box(u,.35,10.34,a*.39,.91,13.32,0x3c5665)
          for(let k=0;k<4;k++) {
            const y=3.86+k*3.23
            f.face(u,.827,y+1.56,a*.36,3.07,glass,true)
            f.face(u,.865,y+1.56,.092,3.07,iron)
            rail(f,(j+.70)*a,y,a*.49,1.43,plaster,lod)
            if(!lod) for(let r=-1;r<=1;r++) f.face((j+.70)*a+r*1.14,1.47,y+.6,.17,.32,iron)
          }
        }
      }
    })
    label(13,6,.14,6.91,4.46,.79,'Allianz','transparent','#1248ad')
    for(const i of [15,19,21]) solid(i,faces[i].length/2,.68,faces[i].length,1.44,3.75,16.96)
    return
  }
  // Gebogener Glasbau über dem zurückgesetzten Eingangsbereich. Die
  // geknickte Kartenkante liefert die Radien und Tangenten der Fassade.
  const ref=faces[25]
  const curve=Array.from({length:13},(_,i)=>{
    const a=i*Math.PI/24
    return ref.point(-10.65*Math.cos(a),-11.71+10.65*Math.sin(a))
  })
  const crown=[...curve,ref.point(0,-11.71)]
  tasks.push(b=>b.prism(crown,6.42,18.68,glass,metal))
  for(let i=0;i<12;i++) {
    const e=elevation(curve[i],curve[i+1])
    tasks.push((b,lod)=>{
      const f=e.draw(b),w=e.length
      f.box(0,.054,12.44,.087,.18,12.19,metal)
      for(let j=0;j<6;j++) {
        const y=6.43+j*2
        f.face(w/2,.036,y+.98,w-.051,1.91,(i+j)%5?glass:0x7090a1,true)
        f.box(w/2,.078,y,w+.041,.18,.093,0xb6bdba)
      }
      f.box(w/2,.06,18.48,w+.036,.3,.43,metal)
      if(i%3===0) f.pole(0,.14,3.25,.31,6.53,grey)
    })
    if(i%3===0) {
      const q=e.rect(0,.14,.62,.62)
      // Die Säulen bleiben eigene Kollisionskörper unter der Auskragung.
      site.solids.push({p:q,top:6.53})
    }
  }
  site.solids.push({p:crown,base:6.42,top:18.7})
  for(const i of [19,20,21,22,23]) wall(i,(f,w,lod)=>{
    f.box(w/2,.08,3.15,w+.04,.2,6.36,iron)
    for(const y of [1.55,4.71]) {
      f.face(w/2,.203,y,w-.09,2.84,glass,true)
      f.face(w/2,.22,y,.09,2.91,grey)
    }
    f.box(w/2,.16,3.14,w,.25,.59,white)
  })
  wall(21,f=>{
    f.box(2.23,.24,1.58,3.68,.22,3.15,metal)
    for(const x of [1.37,3.09]) {
      f.face(x,.371,1.55,1.64,2.91,glass,true)
      f.face(x,.382,1.21,1.56,.097,white)
    }
  })
  for(const i of [16,25,26,28,29,30]) {
    const w=faces[i].length
    const block=i>=28
    if(block) {
      tasks.push(b=>body(b,faces[i].rect(w/2,-5,w,10),15.22,i===29?18.31:16.28,white))
      if(i===29) solid(i,w/2,.91,w,1.91,3.56,17.94)
    }
    wall(i,(f,w,lod,b)=>{
      if(block) f.face(w/2,.017,9.45,w,11.79,i===29?0xad5b40:white)
      shop(f,w,lod,block?white:iron)
      if(block) {
        windows(f,w,i===29?18.22:16.22,lod,5,true)
        if(i===29) {
          for(let j=0;j<4;j++) {
            const y=3.79+j*3.51
            rail(f,w/2,y,w,1.84-.13*j,0x555355,lod)
            f.box(w/2,1.76-.13*j,y-.13,w,.24,.21,iron)
            if(!lod&&j===3) for(let k=0;k<6;k++) flowers(f,2+k*4.36,1.13,y+.89,1.5,lod)
          }
          const start=b.positions.length
          for(let j=0;j<10;j++) flowers(f,1.41+j*1.31,.96,0,.68,lod)
          b.groundFrom(start)
        }
        return
      }
      const n=Math.round(w/2.57),dx=w/n
      for(let j=0;j<=n;j+=2) {
        f.box(j*dx,.34,2.04,.62,.84,4.08,brick)
        f.box(j*dx,.37,.47,.66,.86,.97,grey)
      }
      f.box(w*.5,.3,4.02,w,.73,.65,brick)
      if(lod===2) return
      if(!lod) for(let j=0;j<45;j++) f.face(w/2,.014,4.4+j*.235,w,.018,0xca8873)
      for(let j=0;j<n;j++) for(let k=0;k<3;k++) {
        const x=(j+.5)*dx,y=6.05+k*3.45
        pane(f,x,.02,y,dx*.54,1.93,!lod,iron,(j+2*k)%5?0:.69)
      }
    })
    if(!block) {
      const n=Math.round(w/2.57)
      for(let j=0;j<=n;j+=2) solid(i,j*w/n,.36,.66,.87,0,4.07)
    }
    if(i===29) for(let j=0;j<10;j++) solid(i,1.41+j*1.31,.96,.68,.52,0,.95,true)
  }
  label(25,7.79,.47,3.35,4.16,.51,'KARDIOLOGIE','#efece6','#415160')
  label(28,17,.46,3.36,7.33,.52,'KESSLER','#f6f3e7','#343531')
}


function landmark({id,wall,faces,eave:h,top,color,solid,label,steps}) {
  if(id==='plaza') {
    wall(0,(f,w,lod)=>{
      for(const x of [0,w]) {
        const peak=top-h
        sheet(f,[[x,0,h],[x,-12.4,h],[x,-9.2,h+peak],[x,-3.25,h+peak]],color)
      }
      sheet(f,[[-.32,.3,h],[w+.26,.3,h],[w+.26,-3.25,top],[-.32,-3.25,top]],slate)
      sheet(f,[[-.32,-12.7,h],[w+.26,-12.7,h],[w+.26,-9.2,top],[-.32,-9.2,top]],slate)
      f.box(w/2,-6.22,top,w+.55,6.1,.14,slate)
      f.box(w*.33,.071,1.49,4.22,.15,1.72,iron)
      if(!lod) {
        f.face(w*.33,.16,1.49,3.97,1.49,0x687f91)
        for(let j=0;j<7;j++) f.face(w*.33-1.62+.54*j,.17,1.21,.41,.61+.23*Math.sin(j*5),0xcdab80)
      }
      for(const y of [2.14,5.64,9.14,12.64]) pane(f,w*.61,0,y,.88,1.93,!lod,white)
    })
    for(const [name,y] of [['HOTEL PLAZA',12.32],['RESTAURANT',11.65]])
      label(0,4.37,.108,y,4.58,.66,name,'transparent')
    label(6,10.51,1.62,2.55,3.47,.84,'HOTEL PLAZA','#f6f2db','#285649')
    // Zuvor leere Südseite aus Richtung Mamma Mia (Aufnahme 163106).
    wall(3,(f,w,lod)=>{
      f.box(w/2,.027,.29,w,.15,.62,grey)
      f.box(w/2,.115,1.73,1.86,.24,3.49,0x8e5545)
      f.face(w/2,.25,1.53,1.5,3.07,0x512f2d)
      f.face(w/2,.26,1.89,1.26,2.09,glass,true)
      for(const y of [2.11,5.61,9.11,12.61]) {
        for(const x of [w*.19,w*.5,w*.81]) {
          if(y<3&&x===w*.5) continue
          pane(f,x,0,y,1.42,2.29,!lod,grey)
          if(lod<2) f.face(x,.105,y+.31,1.41,1.72,0x9e9c94)
        }
      }
      f.box(w/2,.095,h-.09,w+.41,.53,.18,iron)
    })
    label(3,1.37,.155,10.69,2.52,.61,'PLAZA','transparent')
    for(const i of [4,5,6]) {
      const w=faces[i].length
      wall(i,(f,w,lod,b)=>{
        shop(f,w,lod,0x834533)
        for(let j=0;j<3;j++) {
          const y=3.92+j*3.65,n=Math.round(w/3.33)
          for(let k=0;k<n;k++) pane(f,(k+.5)*w/n,0,y+1.21,1.53,2.29,!lod,white)
          rail(f,w/2,y,w,1.47,0xa38671,lod)
          f.box(w/2,1.44,y+.59,w,.084,.79,j===1?0xdfd6bb:0xc7b498)
          if(!lod) for(let k=0;k<n;k++) flowers(f,(k+.49)*w/n,1.32,y+.99,1.26,lod)
        }
        f.box(w/2,.72,14.98,w,1.73,.25,slate)
        for(let j=0;j<=4;j++) f.box(.07+j*(w-.14)/4,1.48,9.38,.073,.081,11.23,0x663829)
        if(i===4) return
        const start=b.positions.length
        f.box(w/2,.87,.28,w,1.73,.59,grey)
        f.box(w/2,1.68,.77,w,.24,.65,0xb0aaa1)
        const count=Math.round(w/1.7)
        for(let j=0;j<count;j++) flowers(f,(j+.5)*w/count,1.69,1.07,1.43,lod)
        b.groundFrom(start)
      })
      solid(i,w/2,.74,w,1.53,3.8,15.12)
      if(i!==4) solid(i,w/2,.96,w,1.97,0,1.72,true)
    }
    return
  }
  if(id==='doppelgiebel') {
    wall(1,(f,w,lod)=>{
      for(const x of [w*.25,w*.75]) {
        const a=w*.25
        // Zweiter First über dem schrägen Grundriss, hinten abgewalmt.
        const hip=x>w/2,back=hip?-3.1:-11.94
        sheet(f,[[x-a,0,h],[x+a,0,h],[x,0,top]],cream)
        if(hip) sheet(f,[[x-a,-14.33,h],[x+a,-4.14,h],[x,back,top]],0x803f31)
        else sheet(f,[[x-a,back,h],[x+a,back,h],[x,back,top]],cream)
        for(const k of [-1,1]) {
          const u=x+k*(a+.13)
          const end=hip?(k>0?-4.14:-14.33):back
          sheet(f,[[u,.43,h],[u,end,h],[x,back,top],[x,.43,top]],0x813f2e)
          if(!lod) for(let r=1;r<15;r++) {
            const length=.43-end+(end-back)*r/15
            f.box(u+(x-u)*r/15,.43-length/2,h+(top-h)*r/15,.058,length,.055,0x754333)
          }
          f.box(x+k*a/2,.11,(h+top)/2,.19,.26,5.38,0x706e4b,-k*.67)
          f.box(x+k*1.48,.11,h+.91,.16,.22,1.92,0x74764f)
          pane(f,x+k*.58,.08,h+.95,.79,1.28,!lod,brick)
        }
      }
      f.box(w/2,.06,h,w,.19,.19,0x697150)
      for(const x of [.83,2.58,4.33,8.89,10.64,12.39]) {
        pane(f,x,0,6.16,1.01,1.98,!lod,brick)
        if(x>7) pane(f,x,0,2.47,1.18,1.82,!lod,brick)
      }
      f.box(3.5,.056,1.52,3.8,.12,3.12,0x49362d)
      for(let j=0;j<=12;j++) {
        const a=j*Math.PI/12
        f.box(3.5+2*Math.cos(a),.14,3+1.77*Math.sin(a),.53,.31,.43,brick,-a-Math.PI/2)
      }
      for(const x of [1.51,5.5]) f.box(x,.16,1.53,.45,.34,3.11,brick)
    })
    for(const i of [0,3]) wall(i,(f,w,lod)=>{
      f.box(w/2,.02,.47,w,.19,1,grey)
      if(lod===2||i===3) return // Westfront mit Rundbogen und Erker
      for(let j=1;j<5;j++) for(const y of [2.61,6.12]) pane(f,j*w/5,0,y,1.31,1.88,!lod,brick)
    })
    return
  }
  const rose=id==='rosaEcke',front=rose?0:5
  // Seitliche Zugänge erhalten den gleichen Treppenanschluss wie die Front.
  for(const i of rose?[5,6]:[3,6]) {
    const w=faces[i].length,n=Math.round(w/(rose?3.57:3.02))
    steps(i,(Math.floor(n/2)+.5)*w/n,6,1.96)
  }
  for(const i of rose?[0,1,5,6]:[3,4,5,6]) wall(i,(f,w,lod)=>{
    if(i===front) roof(f,w,rose?24.91:6.5,h,top,'villa',color,lod)
    if(!rose&&i===4) {
      f.box(w/2,-2.3,h+.97,w,4.7,2.02,slate)
      for(const k of [-1,1]) sheet(f,[[w/2+k*2.61,.23,h+1.91],[w/2+k*2.61,-4.85,h+1.91],[w/2,-4.85,top],[w/2,.23,top]],slate)
      pane(f,w/2,.095,h+.89,1.36,1.6,!lod,white)
    }
    if(rose&&i===1) {
      shop(f,w,lod,grey)
      historic(f,w,h,2,{id:'villa',color,shutters:metal},lod,true)
    } else if(!rose&&i===4) {
      for(const y of [2.84,6.29]) for(const x of [w*.27,w*.73]) pane(f,x,.02,y,1.17,2.04,!lod,white)
      f.box(w/2,.03,.6,w,.16,1.24,grey)
    } else historic(f,w,h,2,{id:'villa',color,shutters:rose?0x929592:0},lod,false)
    f.box(w/2,.16,4.43,w+.04,.32,.38,rose?0x998e86:0xd8d5ce)
    if(rose) {
      for(const x of [.32,w-.32]) for(let j=0;j<16;j++)
        f.box(x,.16,.25+j*.49,j%2?.58:.79,.3,.438,0xb1a398)
      if(i===0||i===1) {
        sheet(f,[[w/2-3.57,.37,h-.58],[w/2+3.57,.37,h-.58],[w/2,.37,top]],pink)
        for(const k of [-1,1]) {
          const x=w/2+k*3.72
          sheet(f,[[x,.6,h-.47],[x,-5,h-.47],[w/2,-5,top],[w/2,.6,top]],slate)
        }
        pane(f,w/2,.41,h+1.07,1.43,1.74,!lod,grey)
      }
    }
  })
  const w=faces[front].length,n=Math.round(w/(rose?3.57:3.02))
  const x=(Math.floor(n/2)+.5)*w/n
  steps(front,x,rose?7:6,2.18)
  wall(front,(f,w,lod,b)=>{
    f.box(x,.69,4.09,2.99,1.55,.15,iron)
    const start=b.positions.length
    for(const k of [-1,1]) flowers(f,x+k*1.78,1.53,0,1.1,lod)
    b.groundFrom(start)
  })
  for(const k of [-1,1]) solid(front,x+k*1.78,1.53,1.1,.61,0,.96,true)
}

function neighbours({id,p,site,eave:h,top,color,faces,solid,label,steps,wall,tasks}) {
  const siteSolid=(p,base,top)=>site.solids.push({p,base,top})
  const cap=(i,depth,style='villa')=>wall(i,(f,w,lod)=>roof(f,w,depth,h,top,style,color,lod))
  if(id==='ladenzeile') {
    cap(3,6.27)
    wall(3,(f,w,lod)=>{
      shop(f,w,lod,0x494843)
      windows(f,w,h,lod,4,true)
      for(let i=0;i<4;i++) {
        f.box(3+i*14,.06,8.93,.18,.26,10.74,grey)
        for(const y of [3.78,7.16,10.52]) rail(f,6.76+13.29*i,y,3.52,1.04,metal,lod,true)
      }
    })
    wall(4,(f,w,lod)=>windows(f,w,h,lod,4))
    for(let i=0;i<4;i++) solid(3,6.76+13.29*i,.52,3.52,1.04,3.68,11.62)
    return
  }
  if(['seitz','seitzWest','seitzEcke','kirchhaus','werkhaus'].includes(id)) {
    const i={seitz:4,seitzWest:3,seitzEcke:5,kirchhaus:0,werkhaus:3}[id]
    const work=id==='werkhaus'
    if(id==='seitz'||work) cap(i,work?12.84:6.52,'giebel')
    if(id==='kirchhaus') cap(i,12.37)
    if(id==='seitz') label(i,3.46,.48,3.46,3.63,.65,'seitz','#285193')
    if(work) solid(3,faces[3].length/2,.53,faces[3].length*.84,1.06,7.37,8.6)
    if(work) wall(2,(f,w,lod)=>historic(f,w,h,3,{id:'haus',color,shutters:oak},lod,true))
    for(const j of id==='seitzEcke'?[0,5]:work?[3,0]:[i]) wall(j,(f,w,lod)=>{
      shop(f,w,lod,work?oak:iron)
      historic(f,w,h,work?3:2,{id:'haus',shutters:work?0x84664c:red,color},lod,true)
      if(work&&j===3) rail(f,w/2,7.48,w*.84,1.06,oak,lod,true)
    })
    return
  }
  if(id==='werkstatt') {
    const e=elevation(p[8],p[4]),w=e.length
    const canopy=e.rect(w/2,2.04,w+1.26,4.67)
    tasks.push((b,lod)=>{
      const f=e.draw(b)
      f.box(w/2,.07,1.96,w,.16,4.02,0xb5a38a)
      for(let j=0;j<4;j++) {
        const a=j*w/4
        f.box(a+w/8,.148,1.85,w/4-.29,.1,3.71,oak)
        for(let k=0;k<4;k++) {
          const x=a+(.5+k)*w/16
          f.face(x,.22,1.01,w/16-.13,1.92,cream)
          f.face(x,.221,2.84,w/16-.13,1.56,glass,true)
          if(!lod) f.face(x,.24,2.84,w/16-.11,.066,oak)
        }
      }
      f.box(w/2,2.04,4.29,w+1.26,4.67,.51,0x999082)
      f.box(w/2,4.32,4.42,w+1.32,.23,.46,grey)
      for(const x of [2.12,w-2.12]) {
        f.box(x,3.19,2.06,.43,.44,4.19,grey)
        f.box(x,3.19,3.87,1.03,.98,.54,0xaca296)
      }
    })
    for(const x of [2.12,w-2.12]) siteSolid(e.rect(x,3.19,.43,.44),0,4.2)
    siteSolid(canopy,4.02,4.67)
    return
  }
  if(id==='optik') {
    wall(29,(f,w,lod)=>{
      shop(f,w,lod,white)
      windows(f,w,h,lod,2,true,'band')
      f.box(7.1,.3,3.51,14.2,.51,.91,0x524b35)
      if(!lod) for(let i=0;i<31;i++) f.face(.2+i*.45,.57,2.97,.23,.27,cream)
    })
    label(29,7.1,.59,3.54,6.87,.78,'RESTAURANT','#524b35','#fb8857')
    label(29,21.26,.45,3.49,7.63,.66,'BLICK OPTIK','#f9f6ee','#28679f')
    wall(28,(f,w,lod)=>{shop(f,w,lod);windows(f,w,h,lod,2,true)})
    return
  }
  if(id==='holzanbau') {
    wall(1,(f,w,lod)=>{
      for(let i=0;i<23;i++) f.box((i+.5)*w/23,.04,3.13,.17,.17,6.23,i%3?oak:0xab764b)
      pane(f,w/2,.15,4.52,2.74,1.85,!lod,iron)
      f.face(w/2,.19,1.28,4.29,2.52,iron)
      for(let i=-8;i<=8;i++) f.box(w/2+i*.246,.22,1.26,.057,.087,2.55,metal)
    })
    return
  }
  if(['blauOst','blauWest','blauMitte'].includes(id)) {
    const mid=id==='blauMitte',i=id==='blauOst'?4:1
    cap(i,9.34,mid?'giebel':'villa')
    wall(i,(f,w,lod)=>{
      if(!mid) shop(f,w,lod,white)
      historic(f,w,h,2,{id:mid?'villa':'haus',shutters:blue,color},lod,!mid)
      if(mid) f.box(w*.75,.85,4.05,2.79,1.83,.17,oak)
      else for(let j=0;j<20;j++) {
        const a=j*w/20,c=j%2?white:blue
        sheet(f,[[a,.32,3.24],[a+.05*w,.32,3.24],[a+.05*w,1.31,2.87],[a,1.31,2.87]],c)
        f.box(a+.025*w,1.31,2.77,.05*w,.061,.21,c)
      }
    })
    if(mid) {
      const x=faces[i].length*.75
      steps(i,x,7,2.48)
      wall(i,(f,w,lod,b)=>{
        for(const k of [-1,1]) {
          for(let j=0;j<4;j++) f.pole(x+k*1.19,.18+j*.55,1.58-j*.304,.04,1.14,iron)
          // Handlauf entlang der Steigung der sieben Stufen.
          const axis=v=>faces[i].point(x+k*1.19,v)
          elevation(axis(0),axis(1)).draw(b).box(1.02,0,1.65,2.29,.074,.073,iron,.505)
        }
      })
    }
    return
  }
  if(id==='rosenhaus') {
    cap(4,11.27,'giebel')
    wall(4,(f,w,lod)=>{
      f.box(w/2,.03,5.36,2.34,.33,10.76,iron)
      for(let j=0;j<3;j++) pane(f,w/2,.19,j*3.19+1.71,1.43,2.12,!lod,metal)
    })
    for(const i of [0,3]) {
      wall(i,(f,w,lod)=>{
        windows(f,w,h,lod,3)
        for(const y of [3.24,6.33]) for(const x of [w*.22,w*.72]) rail(f,x,y,3.59,1.41,iron,lod)
      })
      solid(i,5.28,.71,9.42,1.44,3.12,7.42)
    }
    return
  }
  if(['sonnenOst','sonnenWest','sonnenhof','kreiselhaus'].includes(id)) {
    const low=id==='sonnenhof',ring=id==='kreiselhaus'
    if(!low) cap(ring?0:4,ring?10.67:25.8,ring?'giebel':'villa')
    else tasks.push((b,lod)=>{
      const e=faces[14]
      body(b,e.rect(6,-13.4,11.84,26.48),h,12.66,cream)
      const f=e.draw(b)
      for(const y of [8.55,11.44]) for(const x of [1.74,4.47,7.2,9.93]) {
        pane(f,x,-.112,y,1.28,1.98,!lod,white)
        for(const k of [-1,1]) f.box(x+k*.99,-.09,y,.43,.13,1.98,red)
      }
      f.box(6,-13.4,12.74,12.92,27,.33,slate)
      for(let j=0;j<2;j++) rail(f,5.93,7.08+j*2.82,10.67,1.31,grey,lod)
    })
    if(!ring&&!low) solid(3,3.33,.7,4.16,1.41,3.69,11.55)
    const edges=low?[0,10,11,12,14,15]:ring?[0,1]:[0,3,4]
    for(const i of edges) wall(i,(f,w,lod)=>{
      const store=low||i===4||ring||id==='sonnenOst'&&i===0
      if(store) shop(f,w,lod,ring?red:low?grey:0xc58d31)
      historic(f,w,h,ring||low?2:4,{id:'haus',color,shutters:red},lod,store)
      if(!ring&&!low&&i===3) for(let j=0;j<3;j++) rail(f,3.33,3.8+j*3.31,4.16,1.41,grey,lod,true)
    })
    return
  }
  const tower=id==='alleehochhaus',national=id==='national'
  if(national) tasks.push(b=>body(b,faces[3].rect(10,-4.01,17.93,7.46),h,top,metal))
  for(const [i,e] of faces.entries()) {
    if(e.length<3.82) continue
    if(tower&&i===13) solid(i,2.68,.69,4.84,1.37,3.11,23.8)
    wall(i,(f,w,lod)=>{
      const store=national&&i<4||id==='tankshop'&&i===6||id==='halle'||id==='magazin'
      if(store) shop(f,w,lod,id==='tankshop'?red:plaster)
      if(h>5) windows(f,w,h,lod,Math.round(h/3.31),store)
      if(national||tower) f.box(w/2,.25,h,w+.69,.73,.26,white)
      if(tower&&i===13) for(let j=1;j<8;j++) rail(f,2.68,j*3.24,4.84,1.37,grey,lod)
    })
  }
}

