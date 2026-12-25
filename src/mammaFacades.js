import { elevation, stairway } from './landmarks.js'
import { historic, pane, roof, sheet, shops, sign } from './hauptFacades.js'
import { handrail } from './dreispitzFacades.js'
import arcades from './arcades.json' with {type:'json'}

const ivory=0xf3efe4, grey=0xb6b5ad, iron=0x363638, glass=0x46616f, dark=0x282f37
const tile=0x9b5640, slate=0x55463f, wine=0x762e39, sand=0xe9d6ad, peach=0xf0bf9d

// Westseite an der Einfahrt in die Nationalstrasse, Aufnahme 163135.
// Die bestehenden beiden Giebel zur Löwenstrasse bleiben auf demselben Haus.
export function nationalErker({wall,steps,solid,faces,eave:h,top,color}) {
  const trim=0xc78066, sage=0x708569, timber=0x735641, red=0xa45c42
  solid(3,10.26,.52,8.61,.72,0,.53,true)
  wall(3,(f,w,lod,b)=>{
    // An die beiden schräg verlaufenden Firste anschliessen.
    sheet(f,[[-.41,.43,h],[w+.33,.43,h],[14.2,-5.1,top],[3.3,-3.1,top]],red)
    f.box(w/2,.35,h-.08,w+.8,.17,.19,iron)
    const x=w-3.06
    sheet(f,[[x-3,.13,h],[x+3,.13,h],[x,.13,top]],color)
    for(const k of [-1,1]) {
      const u=x+3.25*k
      sheet(f,[[u,.71,h-.09],[u,-5.19,h-.09],[x,-5.19,top],[x,.71,top]],red)
      f.box(x+k*1.54,.24,(h+top)/2,5.2,.21,.17,timber,k*.936)
      f.box(x+k*2,.21,h+.63,.145,.19,1.26,timber)
    }
    f.box(x,.22,h+.12,6.09,.18,.2,timber)
    f.box(x,.23,h+1.16,4.35,.18,.15,timber)
    f.box(x,.22,h+2.1,.14,.19,4.07,timber)
    for(const u of [3.5,6.73]) {
      const gable=u>5
      f.box(u,-1.97,h+1.24,1.62,2.69,2.47,timber)
      if(gable) {
        sheet(f,[[u-.82,-.6,h+2.45],[u+.82,-.6,h+2.45],[u,-.6,h+3.13]],timber)
        for(const k of [-1,1]) sheet(f,[[u+k,-.31,h+2.41],[u+k,-3.2,h+2.41],
          [u,-3.2,h+3.19],[u,-.31,h+3.19]],red)
      } else f.box(u,-1.77,h+2.56,1.96,3.04,.18,red)
      if(lod<2) pane(f,u,-.59,h+1.68,1.21,1.33,!lod,trim)
    }
    // Rundbogen mit abgesetzten Schlusssteinen.
    const a=2.32
    f.face(a,.09,1.59,2.28,2.25,glass,true)
    for(const k of [-1,1]) f.box(a+k*1.25,.105,1.59,.28,.24,2.27,trim)
    for(let j=0;j<10;j++) {
      const q=(i,r)=>[a+r*Math.cos(i*Math.PI/10),.14,2.7+r*Math.sin(i*Math.PI/10)]
      sheet(f,[[a,.14,2.7],q(j,1.13),q(j+1,1.13)],glass)
      const r=j%3===1?1.49:1.41
      sheet(f,[q(j,1.13),q(j,r),q(j+1,r),q(j+1,1.13)],trim)
    }
    const garden=b.positions.length
    f.hedge(10.26,.52,.2,8.61,.72,.43,0x74863e)
    if(!lod) for(let i=0;i<16;i++) f.foliage(6.21+i*.54,.54,.42,.39,.19,.37,0x67803d)
    b.groundFrom(garden)
    if(lod===2) return
    if(!lod) for(let j=0;j<11;j++) f.face(a,.17,.61+j*.18,2.18,.033,grey)
    for(const k of [-1,1]) {
      pane(f,x+k*.63,.26,h+1.86,.93,1.28,!lod,timber)
      f.box(x+k*1.39,.25,h+1.29,.122,.18,2.52,timber)
    }
    for(const u of [3.11,5.57,6.89,8.21,10.53,13.33]) {
      pane(f,u,.022,6.19,u>5&&u<9?.81:1.02,2.05,!lod,trim)
      f.box(u,.082,7.37,1.37,.25,.21,trim)
      if(u<4||u===6.89) continue
      pane(f,u,.05,2.39,1.11,2.07,!lod,trim)
      f.face(u,.16,2.85,1.09,1.17,sage)
    }
  })
  const e=faces[2],x=e.length/2
  steps(2,x,3,2.16)
  solid(2,x,.74,2.53,1.58,4.21,h)
  wall(2,(f,w,lod)=>{
    f.box(x,.058,1.96,1.72,.18,3.06,trim)
    f.face(x,.17,1.91,1.42,2.8,dark,true)
    f.box(x,.17,.79,1.42,.08,.58,sage)
    f.box(x,.68,6.23,2.5,1.52,3.98,ivory)
    for(const y of [4.28,4.52,5.22,7.41,8.03]) f.box(x,.73,y,2.66,1.57,.126,sage)
    for(const k of [-1,0,1]) f.box(x+k*1.19,1.47,6.23,.12,.133,3.91,sage)
    for(const k of [-1,1]) {
      const u=x+k*.593
      pane(f,u,1.45,6.28,.81,1.83,!lod,trim)
      for(const j of [-1,1]) f.box(u+j*.23,1.49,4.88,.77,.086,.088,sage,j*.854)
      f.box(x+k*1.218,.75,6.28,.136,.94,1.93,trim)
      f.box(x+k*1.241,.75,6.28,.135,.78,1.74,glass)
      sheet(f,[[x+k*1.35,1.64,h],[x+k*1.35,-.28,h],[x,-.28,h+2.07],[x,.64,h+1.62]],red)
    }
    sheet(f,[[x-1.35,1.64,h],[x+1.35,1.64,h],[x,.64,h+1.62]],red)
  })
}

// Südfassade zum Kreisel, grünes Vordach um die Ecke weiterführen.
export function metroMarkt({wall,solid,label,faces}) {
  const green=0x5ea65d
  for(const i of [0,1,2,3]) {
    const w=faces[i].length,width=i?w:5.2,x=i?w/2:w-width/2
    solid(i,x,.83,width,1.73,3.06,3.63)
    wall(i,f=>{
      f.box(x,.82,3.37,width,1.74,.5,green)
      f.box(x,.83,3.12,width,1.76,.105,0xe4bd48)
      if(i===2) {
        f.box(x,.061,1.52,width,.18,3.09,dark)
        f.face(x,.165,1.51,width-.23,2.79,glass,true)
        f.face(x,.179,1.46,.082,2.91,grey)
      }
    })
  }
  label(3,8.27,2.77,2.75,3.71,.39,'METRO MARKT','#f6edc4','#c42a27')
  label(1,3.09,1.73,3.39,3.51,.46,'METRO MARKT','#2e633f','#ffda56')
  const stalls=[2.35,5.49,11.18,14.32]
  for(const x of stalls) solid(3,x,.94,3.08,1.32,0,1.31,true)
  for(const x of [5.1,12.55]) solid(3,x,2.03,1.57,.77,0,.85,true)
  solid(3,8.25,2.18,15.92,1.06,2.57,3.42)
  wall(3,(f,w,lod,b)=>{
    sheet(f,[[.29,1.64,3.42],[16.21,1.64,3.42],[16.21,2.71,2.88],[.29,2.71,2.88]],ivory)
    f.box(8.25,2.71,2.74,15.92,.072,.32,ivory)
    if(!lod) for(let j=0;j<28;j++) f.face(.61+j*.57,2.76,2.74,.074,.3,green)
    const start=b.positions.length
    const fruit=[0xe94a27,0xe9ad25,0x83a445,0xd39154,0x733552,0xb3bb43]
    for(const x of stalls) {
      f.box(x,.95,.32,3.05,1.26,.66,iron)
      for(let j=0;j<3;j++) {
        const d=1.36-j*.42,y=.69+j*.27
        f.box(x,d,y,3.09,.42,.23,0x534635)
        for(let k=0;k<4;k++) {
          const u=x+(k-1.5)*.75,c=fruit[(Math.floor(x)+2*j+k)%fruit.length]
          f.box(u,d,y+.13,.68,.33,.11,c)
          if(!lod) f.face(u,d+.222,y,.22,.097,ivory)
        }
      }
    }
    for(const x of [5.1,12.55]) {
      f.box(x,2.03,.38,1.57,.77,.78,x<6?0x38744e:0xae845e)
      for(let k=1;k<=3;k++) f.face(x,2.43,k*.19,1.56,.029,dark)
      f.box(x,2.03,.79,1.49,.69,.15,fruit[x<6?1:0])
    }
    b.groundFrom(start)
  })
}

// Erste Ecke, Eckenzahl und Höhe der Kartenpolygone (hier ohne EGID).
// Die Hausansichten folgen der Bildfolge, die Masse der Aufbauten sind geschätzt.
// Nach der Kennung folgen Strassenkante, Traufe, First und Putzfarbe.
const plots=[
  // 162727–162842, einschliesslich der Rückblicke über den Kreisel
  [433.1,708.38,5,12,'gelberGiebel',4,7.22,12.1,0xf2d895],
  [425.92,730.25,5,13,'salbei',3,8.51,12.84,0xa6b587],
  [401.77,731.99,16,17,'gelberBlock',0,16.1,16.38,0xeac67e],
  [386.57,700.97,8,13,'weisserGiebel',0,8.24,13.22,ivory],
  [444.6,681.2,6,13,'baerenOst',5,9.5,13.71,0xe1d8bd],
  [388.98,663.94,5,14,'mammaMia',1,9.69,14.14,peach],
  // 162847–162958, gestufter Geschäftsbau und Glasvorbau gegenüber
  [423.9,583.98,14,8,'fust',9,3.46,4.71,dark],
  [414.73,588.6,13,32,'bandhochhaus',11,31.68,32,0x414f60],
  [393.15,633.7,8,14,'glasvorbau',2,9.65,14,0xcac797],
  [374.22,598.34,4,14,'sofra',0,9.42,14.15,sand],
  [353.4,568.25,5,12,'aussentreppe',0,7.94,12.26,0xe7deb7],
  [377.43,542.8,8,20,'weissbau',3,17.11,20.05,ivory],
  [375.02,543.26,4,18,'westloggien',3,17.08,17.39,ivory],
  [394.47,547.25,4,18,'ostloggien',1,17.08,17.39,ivory],
  // 163002–163112, Insel und Geschäftsfronten bis zur Plaza
  [327.74,519.78,5,17,'ladenband',0,13.82,17.06,0xf0efe7],
  [359.71,525.1,5,13,'kunz',3,8.99,12.64,0xe3d6bb],
  [359.43,530.74,6,8,'kunzBalkon',3,8.16,8.35,0xc9bdab],
  [359.49,515.46,5,13,'gasthaus',2,8.99,12.64,0xe3d6bb],
  [372.16,468.15,13,10,'rotesBand',6,7.29,7.61,0xe8e3d8],
  [343.01,480.86,5,12,'bandAnbau',3,9.44,11.51,0xe9e3d7],
  [339.34,460.84,5,12,'plazaSued',4,8.08,11.94,0xd4c8b1]
]

export function mammaFacades(buildings,project) {
  const specs=new Map(plots.map(([x,z,n,h,...row])=>[[...project([x,z]),n,h].join(),row]))
  for(const house of buildings) {
    const {p,h}=house
    if(house.site||house.frontage||house.v) continue
    const spec=specs.get([...p[0],p.length,h].join())
    if(!spec) continue
    const [id,edge,eave,top,color]=spec
    const site={id,street:'Mamma Mia–Plaza',top,labels:[],solids:[]}
    const faces=p.map((q,i)=>elevation(q,p[(i+1)%p.length]))
    const front=faces[edge],w=front.length
    const tasks=[]
    function wall(i,fn) {
      const e=faces[i]
      tasks.push((b,lod)=>fn(e.draw(b),e.length,lod,b))
    }
    function solid(i,x,v,width,depth,base,top,local=false) {
      site.solids.push({p:faces[i].rect(x,v,width,depth),base,top,local})
    }
    const ctx={site,id,p,edge,faces,front,w,wall,solid,eave,top,color,tasks}
    if(!['ostloggien','westloggien','kunzBalkon'].includes(id)) tasks.push(b=>{
      const start=b.positions.length
      b.prism(site.footprint??p,site.base??-.06,eave,color,slate)
      b.plasterFrom(start)
    })
    if(id==='mammaMia') pizzeria(ctx)
    else if(id==='fust'||id==='bandhochhaus') fust(ctx)
    else if(['weissbau','westloggien','ostloggien'].includes(id)) loggien(ctx,project)
    else if(['ladenband','rotesBand','bandAnbau'].includes(id)) commercial(ctx)
    else homes(ctx)
    site.extent=p.concat(...site.solids.map(s=>s.p))
    site.draw=function* (b,house,lod) {
      for(const task of tasks) { task(b,lod,house);yield }
    }
    house.frontage=site
  }
}

// Satteldach mit der Traufe zur Fahrbahn. Die beiden Giebel schliessen
// mit der Wand ab, die Deckung kragt darüber aus.
function saddle(f,w,d,h,top,color,tileColor) {
  for(const u of [0,w]) sheet(f,[[u,0,h],[u,-d,h],[u,-d/2,top]],color)
  for(const v of [.54,-d-.54]) {
    sheet(f,[[-.43,v,h],[w+.43,v,h],[w+.43,-d/2,top],[-.43,-d/2,top]],tileColor)
    f.box(w/2,v,h-.061,w+.91,.16,.2,iron)
  }
  f.box(w/2,-d/2,top,w+.92,.2,.16,tileColor)
}

function table(f,x,lod) {
  f.pole(x,1.27,.38,.056,.76,iron)
  f.box(x,1.27,.79,.99,.68,.065,ivory)
  for(const k of [-1,1]) {
    f.box(x+.74*k,1.27,.46,.43,.43,.09,dark)
    f.box(x+.94*k,1.27,.7,.073,.46,.48,iron)
    if(!lod) for(const d of [1.1,1.44]) f.box(x+.74*k,d,.23,.35,.05,.46,iron)
  }
}

function parasol(f,x) {
  // Eingeklappte helle Schirme wie auf der Aufnahme vor der Pizzeria.
  f.box(x,1.73,.05,.66,.52,.1,dark)
  f.pole(x,1.73,1.39,.041,2.77,iron)
  for(let j=0;j<8;j++) {
    const tip=[x,1.73,2.85]
    const corner=k=>[x+.24*Math.cos(k*Math.PI/4),1.73+.24*Math.sin(k*Math.PI/4),.62+.12*(k%2)]
    sheet(f,[tip,corner(j),corner(j+1)],j%2?0xdedbcf:ivory)
  }
}

function pizzeria({site,front,w,wall,solid,eave,top,color}) {
  // Der tiefer liegende Nordteil und das Restaurant teilen eine waagrechte
  // Traufe. Die Glasfront reicht bis zum lokalen Terrain, auch am Gefälle.
  const tables=[13.61,16.01,20.04,22.69],umbrellas=[14.85,21.34]
  for(const x of tables) solid(1,x,1.27,1.97,.69,0,.94,true)
  for(const x of umbrellas) solid(1,x,1.73,.47,.47,0,2.85,true)
  for(const y of [3.69,6.67]) solid(1,w/2,.71,14.63,1.46,y-.12,y+1.07)
  solid(1,w/2,.88,w+.46,1.86,3.52,3.73)
  sign(site,front,18.15,.375,3.11,3.37,.61,'MAMMA MIA','#fbf8e6','#272421','bold 72px Georgia')
  for(const x of [14.98,21.21]) sign(site,front,x,.265,2.45,3.51,.36,'MAMMA MIA','#f8f3e5','#56252b','bold 67px Georgia')
  wall(1,(f,w,lod,b)=>{
    saddle(f,w,12.34,eave,top,color,slate)
    f.box(w/2,.092,1.74,w,.22,3.6,iron)
    f.box(w/2,.88,3.63,w+.46,1.86,.18,ivory)
    f.box(w/2,1.79,3.69,w+.49,.09,.099,iron)
    for(const x of [.13,12.11,w-.13]) f.box(x,.22,1.73,.24,.24,3.54,grey)
    // Rechts das zweite Ladenlokal, links Eingang zwischen zwei Schaufenstern.
    for(const [x,width,door] of [[1.62,2.65],[4.09,2.05,true],[8.55,6.58],
      [14.72,4.87],[18.24,1.94,true],[21.65,4.46]]) {
      f.face(x,.22,1.385,width,2.77,door?dark:glass,true)
      f.face(x,.233,2.75,width,.091,grey)
      if(door) {
        f.box(x,.246,1.34,.087,.075,2.69,grey)
        f.box(x+.16,.32,1.26,.054,.1,.46,ivory)
      } else if(!lod) {
        const start=b.positions.length
        f.face(x,.245,.43,width,.84,0x8d9691)
        b.groundFrom(start)
        if(x<12) for(let k=-2;k<=2;k++) f.face(x+k*.48,.25,1.52,.064,1.79,0xc4ac58)
      }
    }
    for(const [k,c] of [[0,0x43805a],[1,ivory],[2,0xb34638]])
      f.face(16.31-k*.122,.354,3.12,.124,.38,c)
    for(const y of [3.69,6.67]) {
      for(const x of [2.67,21.51]) {
        f.face(x,.023,y+1.5,4.07,1.65,0xead8bf)
        pane(f,x,.039,y+1.49,2.56,1.46,!lod,ivory)
        if(x>12||y>5) f.face(x,.16,y+2,2.54,.38,wine)
      }
      for(const x of [6.62,10.27,13.79,17.34]) {
        const closed=x<12
        pane(f,x,0,y+1.21,1.32,2.27,!lod,ivory)
        for(const k of [-1,1]) {
          const u=x+k*(closed?.36:1.07)
          f.box(u,.13,y+1.22,.68,.094,2.31,wine)
          if(!lod) for(let j=1;j<10;j++) f.face(u,.19,y+.15+j*.209,.56,.022,0x542730)
        }
      }
      f.box(w/2,.72,y,14.62,1.47,.17,ivory)
      f.box(w/2,1.46,y+.07,14.74,.086,.116,iron)
      f.box(w/2,1.46,y+1.08,14.67,.078,.067,iron)
      f.box(w/2,.69,y+(y>6?.64:1.46),.12,1.37,y>6?1.26:2.89,color)
      if(y<5) f.box(14.89,1.39,y+.56,8.83,.047,.97,0xbec6c8)
      for(const x of [4.8,19.33]) f.box(x,.74,y+1.08,.071,1.48,.073,iron)
      const n=lod?20:77
      for(let i=0;i<=n;i++) f.face(4.8+i*14.53/n,1.5,y+.56,.035,1.04,iron)
    }
    if(!lod) {
      for(let j=1;j<14;j++) {
        const t=j/14
        f.box(w/2,.54-6.71*t,eave+(top-eave)*t,w+.83,.052,.059,0x6c5f53)
      }
      for(const x of [5.67,9.82,14.33,18.61])
        sheet(f,[[x-.51,-1.3,10.97],[x+.51,-1.3,10.97],[x+.51,-2.38,11.69],[x-.51,-2.38,11.69]],glass)
    }
    const start=b.positions.length
    for(const x of tables) table(f,x,lod)
    for(const x of umbrellas) parasol(f,x)
    b.groundFrom(start)
  })
  for(const i of [0,2]) wall(i,(f,w,lod)=>{
    for(const y of [5.13,8.12,10.82]) {
      pane(f,w/2,.01,y,1.5,1.41,!lod,ivory)
      for(const k of [-1,1]) f.box(w/2+k*1.15,.153,y,.68,.09,1.5,wine)
    }
    if(i===2) {
      f.box(w*.76,.1,1.74,2.71,.22,3.56,iron)
      f.face(w*.76,.22,1.46,2.38,2.2,glass,true)
    }
  })
}

function fust({id,site,faces,wall,solid,tasks,eave,top}) {
  // Der Turm sitzt auf dem Ladensockel. Der um 20 cm tiefere Auflagepunkt
  // des inneren Grundrisses bleibt in der Stärke der Dachplatte.
  if(id==='bandhochhaus') {
    site.base=4.71
    tasks.push((b,_,house)=>b.prism(house.p,eave,top,ivory,grey))
    for(const i of [0,1,2,3,4,5,6,7,8,9,10,11,12]) wall(i,(f,w,lod)=>{
      const floors=8,dy=(eave-site.base)/floors,n=Math.max(1,Math.round(w/2.84))
      for(let j=0;j<floors;j++) {
        const base=site.base+j*dy
        if(lod) f.face(w/2,.063,base+.65,w,1.3,ivory)
        else f.box(w/2,.058,base+.65,w+.09,.24,1.3,ivory)
        if(lod===2) continue
        for(let k=0;k<n;k++) {
          const u=(k+.5)*w/n
          if(n>2&&(k===0||k===n-1)) continue
          f.face(u,.037,base+2.32,w/n-.11,1.94,glass,true)
          f.face(u,.052,base+2.32,.067,1.94,dark)
          if(!lod&&(j+k)%3===1) for(let m=0;m<6;m++)
            f.face(u,.068,base+3.19-m*.154,w/n-.09,.06,0xb3b8b5)
        }
      }
    })
    return
  }
  tasks.push((b,_,house)=>b.prism(house.p,eave,top,grey,0x888985))
  const e=faces[9]
  sign(site,e,5.57,.262,2.67,2.92,.57,'Fust','#f5f2e9','#da561d','bold 84px Arial')
  sign(site,faces[6],4.75,.262,2.51,2.56,.55,'Fust','#f5f2e9','#da561d','bold 84px Arial')
  for(const [i,e] of faces.entries()) {
    const w=e.length
    if(i>1&&i<=10) solid(i,w/2,.63,w,1.39,eave,top)
    wall(i,(f,w,lod)=>{
      const n=Math.ceil(w/3.84)
      for(let j=0;j<n;j++) {
        const u=(j+.5)*w/n,d=w/n-.35
        const door=i===3&&j===1||i===9&&j===2
        const y=door?0:.43
        f.face(u,.043,(3.24+y)/2,d,3.24-y,door?dark:glass,true)
        if(door) f.box(u,.11,1.63,.081,.1,3.26,grey)
        if(lod===2||i<2||i>10) continue
        if(!door&&j%2===0) f.face(u,.088,1.26,d,.89,0x879895)
        f.face(u,.103,2.92,d,.065,iron)
      }
      if(i<2||i>10) return
      f.box(w/2,.63,(eave+top)/2,w+.05,1.39,top-eave,0xdddcd4)
      f.box(w/2,1.313,top,w+.02,.119,.112,grey)
      f.box(w/2,1.27,top+.89,w,.055,.058,iron)
      for(let j=0;j<=n;j++) f.box(w*j/n,1.27,top+.46,.04,.044,.91,iron)
      if(lod||w<3.4) return
      // Das flache Muster liegt direkt auf dem hellen Band. Pro Strich
      // genügt die sichtbare Vorderseite.
      for(let k=0;k<n;k++) {
        const u=(k+.48)*w/n
        f.face(k*w/n,1.34,4.07,.022,1.19,grey)
        if(k%2===0) for(let j=0;j<12;j++) {
          const a=j*.61
          const r=.52-j*.037
          const c=Math.cos(a),s=Math.sin(a)
          const corner=(x,y)=>[u+c*(r+y)-s*x,1.364,4.07+s*(r+y)+c*x]
          const t=r*.33
          f.surface([corner(-t,-.027),corner(t,-.027),corner(t,.027),corner(-t,.027)],
            [0,1,2,0,2,3],0x999996)
        }
      }
    })
  }
}

function loggien({site,id,faces,front,w,wall,tasks,eave,top},project) {
  if(id!=='weissbau') {
    // Die schmalen Kartenstreifen sind Loggien vor der Hauptfassade.
    site.base=3.62
    const n=Math.round(w/5.81),step=(eave-site.base)/4
    tasks.push((b,_,house)=>{
      b.prism(house.p,eave,top,ivory,grey)
      const f=front.draw(b)
      for(let j=0;j<4;j++) {
        const y=site.base+step*j
        f.box(w/2,-.91,y,w,2.02,.2,grey)
        f.box(w/2,.05,y+.55,w,.121,.91,ivory)
        f.box(w/2,.06,y+1.08,w,.09,.08,iron)
        for(let i=0;i<=n;i++) f.box(w*i/n,-.91,y+step/2,.17,2.05,step,ivory)
      }
    })
    return
  }
  tasks.push((b,_,house)=>{
    b.prism(house.p,eave-.15,eave,grey,0x938e85)
    const [u,v]=project([375.57,567.76])
    const p=house.p.map(([x,z])=>{
      return [u+.88*(x-u),v+.88*(z-v)]
    })
    b.prism(p,eave,top,grey,iron)
    b.prism(p,top-.19,top+.04,ivory,grey)
    for(const i of [0,2,3,5,7]) {
      const e=elevation(p[i],p[(i+1)%p.length]),f=e.draw(b),n=Math.ceil(e.length/3.73)
      f.box(e.length/2,.15,top,e.length+.62,.81,.18,ivory)
      for(let j=0;j<n;j++) pane(f,(j+.5)*e.length/n,0,eave+1.41,e.length/n*.71,1.88,false,iron)
    }
  })
  sign(site,faces[7],3.74,.42,3.28,2.61,.53,'MOMO','#252e32')
  for(const i of [0,2,3,4,5,6,7]) wall(i,(f,w,lod)=>{
    shops(f,w,{id:'schaufenster'},lod)
    if(lod===2) return
    const n=Math.ceil(w/3.68)
    for(let j=0;j<4;j++) for(let k=0;k<n;k++)
      pane(f,(k+.5)*w/n,0,5.4+j*3.36,i===3?.79:w/n*.68,i===3?1.72:2.14,false,grey)
  })
}

function commercial({id,site,edge,front,faces,w,wall,tasks,eave,top,color}) {
  const long=id==='ladenband',annex=id==='bandAnbau'
  if(long) {
    const p=front.rect(w/2,-5.41,w-2.37,8.39)
    tasks.push(b=>{
      b.prism(p,eave,top,0xb8b4ae,iron)
      b.prism(p,top,top+.14,grey,slate)
      const f=front.draw(b)
      for(let i=0;i<13;i++) pane(f,(i+1)*w/14,-1.21,eave+1.52,2.37,1.68,false,iron)
    })
    sign(site,front,w-4.8,.235,3.17,4.98,.76,'ZURICH','#284e84')
  } else if(annex) wall(edge,(f,w,lod)=>roof(f,w,9.84,eave,top,'villa',color,lod))
  else tasks.push((b,_,house)=>b.prism(house.p,eave,top,grey,0x73716d))
  for(const i of long?[0,1,2,4]:annex?[2,3,4]:[1,5,6]) wall(i,(f,w,lod)=>{
    const n=Math.ceil(w/(long?3.61:2.73))
    const main=i===edge
    if(annex) {
      if(main) shops(f,w,{id:'schaufenster'},lod)
      historic(f,w,eave,3,{id,color,entry:false},lod,main)
      return
    }
    const rows=long?4:2
    for(let j=0;j<rows;j++) {
      const y=j?j*3.36+1.98:1.76,high=j?1.76:2.77
      if(long||main) f.face(w/2,.032,y,w,high+.22,j?iron:dark)
      if(lod===2) continue
      for(let k=0;k<n;k++) {
        const x=(k+.5)*w/n
        if(!long&&!main&&k%2) continue
        f.face(x,.075,y,w/n-.14,high,glass,true)
        if(!lod) f.face(x,.096,y,.062,high,long?grey:ivory)
      }
      if(!lod&&j&&long&&main) for(let k=0;k<5;k++) f.face(w/2,.113,y+.77-k*.142,w,.039,grey)
    }
    if(main&&!long) {
      f.box(w-2.58,.132,2.94,1.43,.37,5.72,0xda3828)
      f.box(w/2,.13,3.39,w,.42,.26,grey)
      f.box(w/2,.09,6.64,w,.29,.14,ivory)
    }
    if(long&&main) {
      f.box(w/2,.15,3.61,w,.47,.54,grey)
      for(let j=0;j<=n;j++) f.box(j*w/n,.094,1.79,.16,.24,3.61,ivory)
    }
  })
}

function homes({id,p,edge,front,faces,site,w,wall,solid,tasks,eave,top,color}) {
  const style={id,shutters:wine,color,entry:false}
  if(id==='glasvorbau') {
    // Der rote Wintergarten liegt auf dem Vorsprung des Grundrisses.
    const e=elevation(faces[0].point(0,0),faces[5].point(0,0))
    tasks.push((b,lod)=>{
      const f=e.draw(b)
      saddle(f,e.length,15.92,eave,top,color,slate)
      for(const x of [4.93,11.54]) {
        f.box(x,-1.08,eave+1.08,3.92,3.8,2.31,slate)
        f.box(x,-1.03,eave+2.26,4.17,4.09,.16,iron)
        pane(f,x,.84,eave+1.14,3.32,1.68,!lod,ivory)
      }
    })
    for(const i of [5,6,7]) wall(i,(f,w,lod)=>historic(f,w,eave,3,style,lod,false))
    for(const i of [1,2,3]) wall(i,(f,w,lod)=>{
      const n=i===2?10:2
      f.box(w/2,.021,eave*.5,w,.16,eave,wine)
      for(let j=0;j<3;j++) {
        const y=(j+.5)*eave/3
        if(lod===2) f.face(w/2,.12,y,w-.2,3.01,glass,true)
        else for(let k=0;k<n;k++) {
          f.face((k+.5)*w/n,.124,y,w/n-.104,3.04,(k+j)%4?0x597482:0x769194,true)
          if(!lod) f.face((k+.5)*w/n,.138,y+.93,w/n-.104,.075,wine)
        }
        f.box(w/2,.127,y-1.56,w,.21,.134,wine)
      }
      for(let k=0;k<=n;k+=2) f.box(k*w/n,.113,eave/2,.146,.244,eave,wine)
    })
    return
  }
  if(id==='gelberBlock') {
    tasks.push((b,_,house)=>b.prism(house.p,eave,top,grey,slate))
    for(const i of [0,1,15]) wall(i,(f,w,lod)=>{
      f.box(w/2,.067,.86,w,.19,1.8,grey)
      if(lod===2) return
      const n=i===0?5:2
      for(let j=0;j<5;j++) for(let k=0;k<n;k++) pane(f,(k+.5)*w/n,.03,3.02+2.79*j,1.58,1.63,!lod,ivory)
    })
    return
  }
  if(id==='kunzBalkon') {
    // Sechseckiger Vorbau. Über dem Sockel zwei offene Eckbalkone.
    tasks.push((b,_,house)=>b.prism(house.p,-.06,3.38,color,grey))
    for(const y of [3.38,5.93,8.16]) tasks.push((b,_,house)=>b.prism(house.p,y,y+.19,grey,slate))
    for(const i of [1,2,3,4]) wall(i,(f,w,lod)=>{
      f.box(.061,.01,5.8,.142,.16,5.01,iron)
      for(const y of [3.38,5.93]) {
        f.box(w/2,.053,y+1.06,w,.07,.077,iron)
        if(lod===2) continue
        const n=Math.round(w/.23)
        for(let j=1;j<n;j++) f.face(w*j/n,.063,y+.59,.042,.94,iron)
      }
    })
    sign(site,faces[2],1.32,.051,2.53,2.45,.43,'KUNZ','#f6f0e3','#a22320')
    return
  }
  if(id==='sofra'||id==='aussentreppe') {
    const steps=id==='aussentreppe'
    wall(edge,(f,w,lod)=>{
      if(steps) roof(f,w,11.53,eave,top,'villa',color,lod)
      else saddle(f,w,11.54,eave,top,color,tile)
    })
    const entry=steps?5.22:w/2
    if(steps) {
      // Die schräg angeschnittene Ecke hinten ist Teil der bestehenden
      // Durchfahrt. Bis zur Untersicht gilt genau der bisherige Zuschnitt.
      const key=p.flat().map(v=>Math.round(v*100)).join()
      const support=arcades.find(a=>a.key===key)?.parts[0]
      if(!support||support.length!==6) throw Error('Durchfahrt am Haus mit Aussentreppe prüfen')
      site.reference=p[1]
      site.base=3.1
      site.solids.push({p:support,top:site.base})
      tasks.push(b=>{
        b.prism(support,-.06,site.base,color,grey)
        const underside=[support[4],p[4],support[5]].map(([x,z])=>[x,site.base,z])
        b.triangles(underside,[0,1,2],grey)
      })
      const run=stairway(site.solids,front,6,j=>[entry,.29+j*.266,1.6,j?.274:.58,(6-j)*.181])
      solid(edge,entry,.6,1.93,1.42,3.53,4.27)
      wall(edge,(f,w,lod,b)=>{
        run(f,grey,step=>{
          if(lod<2) for(const k of [-1,1]) handrail(b,front,step,k,.181)
        })
        for(const k of [-1,1]) {
          sheet(f,[[entry+k*1.11,1.33,3.57],[entry+k*1.11,-.1,3.57],
            [entry,-.1,4.3],[entry,1.33,4.3]],slate)
        }
      })
    } else {
      sign(site,front,entry,.23,3.31,3.84,.51,'SOFRA','#faf6e7','#753a2d')
      solid(edge,entry,.54,2.96,1.21,3.88,4.96)
      wall(edge,f=>{
        f.box(entry,.54,3.96,2.96,1.21,.164,grey)
        f.box(entry,1.12,4.94,2.94,.094,.091,iron)
        for(let j=-7;j<=7;j++) f.face(entry+j*.2,1.15,4.43,.057,.93,iron)
      })
      for(const x of [1.14,2,2.86]) solid(edge,x,.73,.66,.66,0,.92,true)
    }
    for(const i of steps?[1,2]:[1,2,3]) wall(i,(f,w,lod)=>{
      historic(f,w,eave,steps?2:3,{...style,shutters:ivory},lod,false)
      if(i===1&&!steps) pane(f,w/2,.03,eave+1.13,1.31,1.46,!lod,ivory)
    })
    if(steps) wall(4,(f,w,lod)=>{
      for(let j=1;j<=3;j++) pane(f,w*j/4,0,5.69,1.44,1.78,!lod,ivory)
    })
    wall(edge,(f,w,lod,b)=>{
      const base=steps?1.08:.01
      f.box(entry,.047,base+1.21,1.61,.168,2.46,grey)
      f.face(entry,.15,base+1.18,1.33,2.36,dark,true)
      for(const x of [2.39,w-2.24]) pane(f,x,.03,2.07,2.49,1.79,!lod,ivory)
      if(lod===2) return
      for(const y of steps?[5.73]:[5.29,7.86]) for(let k=0;k<4;k++) {
        const x=(k+.5)*w/4
        pane(f,x,0,y,1.33,1.65,!lod,ivory)
        for(const d of [-1,1]) f.box(x+d*1.09,.117,y,.65,.101,1.69,ivory)
      }
      if(!steps) {
        const start=b.positions.length
        for(const x of [1.14,2,2.86]) {
          f.box(x,.73,.27,.62,.62,.54,0xb6643c)
          f.foliage(x,.73,.69,.41,.41,.41,0x57712c)
        }
        b.groundFrom(start)
      }
    })
    return
  }
  if(id==='kunz'||id==='gasthaus') {
    // Abgestufte aneinandergrenzende Teilgrundrisse. Die kurzen Giebel
    // folgen den tatsächlichen Gebäudetiefen auf beiden Seiten des Knicks.
    if(id==='gasthaus') {
      const e=elevation(faces[2].point(0,0),faces[4].point(0,0))
      tasks.push(b=>saddle(e.draw(b),e.length,12.84,eave,top,color,tile))
      wall(4,(f,w,lod)=>historic(f,w,eave,3,style,lod,false))
    } else {
      wall(3,f=>saddle(f,w,8.68,eave,top,color,tile))
      wall(2,(f,w,lod)=>historic(f,w,eave,3,style,lod,false))
    }
    for(const i of id==='kunz'?[3]:[2,3]) wall(i,(f,w,lod)=>{
      shops(f,w,{id:'schaufenster'},lod)
      historic(f,w,eave,3,{...style,shutters:slate},lod,true)
    })
    return
  }
  const depth={gelberGiebel:15.81,salbei:13.74,weisserGiebel:18.84,plazaSued:20.46}[id]
  if(depth) wall(edge,(f,w,lod)=>roof(f,w,depth,eave,top,'giebel',color,lod))
  else wall(3,(f,w,lod)=>roof(f,w,14.58,eave,top,'villa',color,lod))
  const sides={gelberGiebel:[3,4],salbei:[2,3],weisserGiebel:[0,1,2],baerenOst:[3,4,5],plazaSued:[3,4]}
  for(const i of sides[id]) wall(i,(f,w,lod)=>{
    historic(f,w,eave,id==='baerenOst'?3:2,{...style,shutters:id==='baerenOst'?0x566455:wine},lod,false)
  })
}
