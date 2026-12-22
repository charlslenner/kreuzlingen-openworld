import { elevation, stairway } from './landmarks.js'

// Erster Kartenpunkt, Eckenzahl und Kartenhöhe identifizieren auch die
// Teilflächen derselben Häuser. Danach Modell, Putzfarbe, Traufe und First.
const white=0xf7f7f3, iron=0x42494e, zinc=0x939c9d, stone=0xc6c3ba
const cream=0xeee6ce, slate=0x555457
const plots=[
  [566.64,-436.44,7,17,'hotel',0xdbc7ad,15.9],
  [567.42,-401.49,9,15,'treppenhaus',0xe8e9e7,14.8],
  [535.96,-402.01,4,8,'technik',0xdcdeda,4.6],
  [529.79,-389.41,6,12,'terrasse',0xe5e7e8,12],
  [517.53,-396.77,5,15,'bandhaus',0xedeef0,14.8],
  [523.87,-420.22,4,13,'sechs',cream,8.9,12.5],
  [524.1,-427.87,5,14,'sechsMitte',cream,8.9,12.5],
  [513.24,-426.82,4,13,'sechsHof',cream,8.9,12.5],
  [503.35,-418.57,8,10,'ocker',0xe5c793,6.57,9.8],
  [490.27,-426.31,5,11,'schindeln',0xbddbe7,6.62,10.45],
  [473.03,-422.32,4,11,'rosa',0xeabfb9,6.92,10.85],
  [472.33,-417.48,4,11,'innen',0xeabfb9,6.9],
  [444.8,-422.9,4,9,'garten',0xf2d7b8,6.44,9],
  [430.62,-426.2,12,14,'gartenfluegel',0xe7ceab,10.2,14],
  [418.07,-428.34,8,11,'hain',0xf0e9d6,7.84,11],
  [393.48,-410.11,4,7,'anbau',0xe9bd8e,6.7],
  [393.45,-411.31,5,12,'mansarde',0xf1c18d,8.4,12],
  [371.3,-410.42,5,13,'altrosa',0xdf9389,9.6,12.8],
  [352.02,-407.59,5,13,'erker',0xf6f0de,9.85,13.5],
  [326.71,-421.5,8,17,'dufour',0xf0eacb,15.3],
  [472.68,-383.32,81,13,'hofOst',0xecd79f,13],
  [364.49,-372.09,77,15,'hofWest',0xeee8d7,15],
  [96.13,-403.15,5,16,'rotlaeden',0xf2c2bc,13.42,15.85],
  [139.19,-443.08,12,18,'weissOst',white,13.35,17.98],
  [131.47,-427.64,8,18,'ostAnbau',white,13.34],
  [117.58,-454.26,18,17,'weissMitte',white,13.35,17.98],
  [104.98,-440.72,8,18,'mitteAnbau',white,13.34],
  [113.1,-456.57,8,18,'mitteHof',white,13.34],
  [58.21,-459.38,17,18,'weissWest',white,13.35,17.98],
  [70.04,-453.21,9,18,'westAnbau',white,13.34],
  [80.63,-448.22,3,18,'westFuge',white,13.32],
  [54.14,-461.3,9,18,'westHof',white,13.34],
  [33.8,-414.64,54,10,'pastell',0xece1d4,9.85]
]

function pane(f,x,y,w,h,near,trim=white,shade=0,v=0) {
  f.face(x,v+.026,y,w+.18,h+.19,trim)
  f.face(x,v+.049,y,w,h,[0x52666f,0x455760,0x6a7b80,0x53606a][Math.floor(x*7+y*5)%4],true)
  if(!near) return
  f.face(x,v+.069,y,.066,h,trim)
  f.box(x,v+.109,y-h/2-.064,w+.22,.246,.1,trim)
  if(shade) {
    const drop=h*shade
    f.face(x,v+.076,y+(h-drop)/2,w,drop,0xb3b5b2)
    for(let i=1;i<drop/.15;i++) f.face(x,v+.083,y+h/2-i*.15,w,.023,0x848684)
  }
}

function shutter(f,x,y,w,h,color,near) {
  for(const side of [-1,1]) {
    const u=x+side*(w*.69+.12)
    f.face(u,.08,y,w*.36,h+.12,color)
    if(!near) continue
    for(const k of [-1,1]) f.face(u+k*w*.15,.092,y,.035,h+.12,iron)
    for(let k=-4;k<=4;k++) f.face(u,.093,y+k*h/10,w*.29,.018,iron)
  }
}

function doorway(f,x,base,width,near) {
  f.box(x,.085,base+1.24,width+.38,.23,2.48,stone)
  f.face(x,.21,base+1.15,width,2.3,iron)
  f.face(x,.22,base+1.24,width-.25,1.87,0x647477,true)
  f.box(x,.48,base+2.52,width+.63,1.05,.104,zinc)
  if(near) {
    f.box(x+.33,.28,base+1.09,.054,.11,.46,white)
    f.box(x-width*.6,.17,base+1.48,.19,.19,.34,iron)
  }
}

// Zwei Dachflächen mit vorgezogener Traufe und beidseitigen Giebeln.
// Die Längsachse folgt der gewählten Traufkante, auch bei geteilten Häusern.
function ridge(f,w,d,h,top,color,lod,dormers=false) {
  const tile=dormers?0x50565e:slate
  const sheet=(points,indices,c)=>{
    f.surface(points,indices,c)
    f.surface(points,indices,c,true)
  }
  for(const u of [0,w]) sheet([[u,0,h],[u,-d,h],[u,-d/2,top]],[0,1,2],color)
  for(const sign of [-1,1]) {
    const v=-d/2+sign*(d/2+.4),peak=-d/2
    const quad=(a,b,y,z,c)=>sheet([[-.39,a,y],[w+.39,a,y],[w+.39,b,z],[-.39,b,z]],[0,1,2,0,2,3],c)
    quad(v,peak,h-.1,top,tile)
    f.box(w/2,v,h-.08,w+.9,.16,.19,iron)
    if(!lod) for(let j=1;j<15;j++) {
      const t=j/15,a=v+(peak-v)*t,y=h-.08+(top-h+.1)*t
      quad(a,a+sign*.055,y,y-.046,0x706e6b)
    }
    if(dormers) for(const x of [w*.24,w*.72]) {
      const a=v-sign*.93
      f.box(x,a-sign*1.3,h+1.16,4.55,2.61,2.45,zinc)
      f.box(x,a-sign*1.3,h+2.43,4.86,2.97,.15,slate)
      if(lod===2) continue
      for(const u of [x-1,x+1]) {
        f.box(u,a,h+1.53,1.72,.16,1.42,white)
        f.box(u,a,h+1.53,1.54,.18,1.27,iron)
        f.box(u,a,h+1.53,.067,.2,1.27,white)
      }
    }
  }
  f.box(w/2,-d/2,top,w+.76,.24,.14,tile)
  f.box(w*.64,-d*.39,top-.23,.39,.48,1.95,zinc)
}

function balcony(f,x,y,w,d,near,glass=false) {
  const c=glass?0xbfdde1:0xe0dfd8
  f.box(x,d/2,y,w,d,.19,stone)
  f.box(x,d,y+.59,w,.076,.91,c)
  f.box(x,d,y+1.09,w+.08,.09,.075,iron)
  f.box(x,d,y-.065,w+.08,.11,.095,zinc)
  for(const sign of [-1,1]) {
    const u=x+sign*w*.5
    f.box(u,d/2,y+.59,.07,d,.91,c)
    f.box(u,d/2,y+1.09,.08,d,.075,iron)
    if(near) f.box(u,d*.55,y-.18,.08,d*.87,.14,zinc)
  }
  if(!near) return
  const bays=Math.ceil(w/1.58)
  for(let i=0;i<=bays;i++) f.box(x+w*(i/bays-.5),d+.06,y+.52,.053,.09,1.1,zinc)
  if(glass) {
    f.face(x,d+.048,y+.95,w,.069,0xe2efec)
    if(y<5&&x<16) for(let j=0;j<2;j++) {
      f.box(x-w*.27+j*1.02,d+.18,y+1,.97,.29,.23,0x775744)
      for(let k=0;k<5;k++) f.foliage(x-w*.34+j*1.02+k*.18,d+.24,y+1.14,.16,.13,.17,k%2?0xdd6451:0x638140,k%2?'flower':'shrub')
    }
  }
}

function banded(f,w,h,i,id,lod) {
  const hotel=id==='hotel',entry=id==='treppenhaus',near=!lod
  // Nur die Front des bestehenden Hotels zur Hauptstrasse.
  if(hotel&&i===0) {
    f.box(w/2,.045,9.62,w,.22,12.55,white)
    f.box(w-2.54,.169,9.62,5.12,.14,12.55,0x494844)
    if(lod<2) for(let j=0;j<4;j++) for(let k=0;k<6;k++) {
      const x=(k+.5)*(w-5.12)/6,y=4.86+j*3.08
      f.face(x,.181,y,1.24,1.83,iron)
      f.face(x,.191,y,1.08,1.68,0x65747c,true)
      if(near) f.box(x,.235,y-.91,1.41,.18,.086,stone)
    }
  }
  const n=hotel?5:Math.round(h/3),step=h/n
  for(let j=0;j<n;j++) {
    if(hotel&&i===0&&j) continue
    const y=j*step
    if(!hotel) f.box(w/2,.057,y+.61,w,.18,1.22,0xa9aeb5)
    if(lod===2) continue
    if(!j&&(entry||hotel)) {
      f.face(w/2,.16,1.48,w,2.86,iron)
      const count=Math.ceil(w/2.1)
      for(let k=0;k<count;k++) {
        const x=(k+.5)*w/count
        f.face(x,.19,1.5,w/count-.126,2.53,0x688087,true)
        f.face(x,.206,.7,w/count-.13,.16,stone)
        if(near) f.box(x,.29,.26,w/count,.31,.46,hotel?0x7d756b:0xb5b9be)
      }
      continue
    }
    const count=Math.max(1,Math.round(w/(hotel?3.45:3.01)))
    for(let k=0;k<count;k++) {
      const x=w*(k+.5)/count
      if(entry&&(i===8||(i===0&&x<3.9)||(i===7&&x>w-2.2))) {
        f.face(x,.164,y+1.5,w/count,2.8,iron)
        f.box(x,.36,y+.52,w/count,.62,.98,0xb9bfc5)
        f.box(x,.64,y+1.19,w/count,.06,.067,zinc)
        if(near) for(let l=-3;l<=3;l++) f.box(x+l*w/count/7,.64,y+1.02,.032,.04,.36,zinc)
      } else pane(f,x,y+step*.65,w/count*(hotel?.65:.76),step*.49,near,hotel?cream:white,
        (j*5+k+i)%4===1?.94:(k+j)%4===2?.38:0)
    }
  }
  if(hotel&&i<=2) {
    f.box(w/2,1.03,3.21,w+.05,2.13,.11,0xb7d3d6)
    f.box(w/2,2.05,3.23,w,.1,.17,zinc)
    if(near) for(let x=.4;x<w;x+=1.66) f.box(x,.99,3.16,.092,2.26,.14,iron)
    if(i===1) {
      f.box(w/2,1.21,.17,w,2.45,.36,stone)
      for(const y of [.69,1.29]) f.box(w/2,2.39,y,w,.059,.049,zinc)
      for(let x=0;x<w;x+=1.26) f.pole(x,2.39,.79,.037,1.02,zinc)
    }
  }
}

const shutters={ocker:0x6a7952,schindeln:0x557da0,rosa:0x415967,garten:0x695044,rotlaeden:0x853336}
function traditional(f,w,h,i,id,lod,stairs) {
  const blue=id==='schindeln',pink=id==='rosa',red=id==='rotlaeden'
  const ornate=id==='erker'||id==='altrosa',six=id==='sechs',near=!lod
  const levels=red?4:h>8?3:2,base=red?1.45:six?.13:1
  const step=(h-base)/levels
  f.box(w/2,.05,base/2,w,.16,base,red?0xdba59f:0xb4aea4)
  f.box(w*.5,.13,h-.16,w+.17,.34,.22,ornate?cream:stone)
  if(lod===2) return
  if(six&&i<2) {
    // Die aufgemalte Ziffer läuft beidseits um die Hausecke.
    const u=i===0?w-1.72:1.76
    const path=[[.82,5.35],[.59,5.58],[-.57,5.58],[-.79,5.36],[-.79,3.69],
      [-.58,3.48],[.56,3.48],[.79,3.71],[.79,4.36],[.57,4.58],[-.79,4.58]]
    for(let k=1;k<path.length;k++) {
      const [x,y]=path[k-1],[a,b]=path[k]
      f.box(u-(x+a)/2,.04,(y+b)/2,Math.hypot(a-x,b-y)+.113,.048,.27,0x89836f,Math.atan2(b-y,a-x))
    }
  }
  if(near&&(blue||pink||id==='ocker')) {
    for(let j=0;j<(h-base)/.21;j++) f.face(w/2,.015,base+j*.21,w,.021,blue?0x95b6c4:0xc79e8a)
  }
  const n=Math.max(1,Math.round(w/(ornate?2.87:red?2.95:3.46)))
  for(let j=0;j<levels;j++) {
    const y=base+step*(j+.51)
    if(ornate) f.box(w/2,.115,base+j*step,w,.31,.113,cream)
    for(let k=0;k<n;k++) {
      const x=w*(k+.5)/n
      if(!j&&((blue&&i===1&&k===1)||(pink&&i===0&&k===n-2))) continue
      if(red&&i===0&&!j&&(k===3||k===10)) {
        doorway(f,x,.08,1.47,near)
        continue
      }
      if(six&&j===1&&(i===0||(i===1&&k===0))) continue
      const width=red?1.11:ornate?1.3:six?1.78:1.16
      pane(f,x,y,width,ornate?1.78:1.47,near,ornate?cream:white,
        six&&j===1?.99:((j*7+k+i)%6===0?.5:0))
      if(shutters[id]&&w/n>2.45&&(!red||(k%6!==1&&k%6!==4)))
        shutter(f,x,y,width,1.48,shutters[id],near)
      if(ornate) {
        f.box(x,.127,y+1.01,1.66,.27,.148,cream)
        f.face(x,.1,y+.33,width,.056,white)
      }
      if(!j&&near&&!six) f.face(x,.152,.49,.83,.38,iron)
    }
  }
  if((blue&&i===1)||(pink&&i===0)) {
    const x=w*(blue?1.5:n-1.5)/n
    doorway(f,x,.91,1.1,near)
    stairs(f,stone)
    for(const sign of [-1,1]) {
      for(let k=0;k<=5;k++) f.pole(x+.93*sign,.26+k*.28,1.32-.15*k,.026,.94,iron)
      const hand=[[.25,1.79],[1.68,1.04]]
      for(const reverse of [true,false]) f.surface(hand.flatMap(([v,y])=>[[x+.93*sign,v,y],[x+.93*sign,v,y+.07]]),
        [0,1,2,1,3,2],iron,reverse)
      f.box(x+.52*sign,.73,3.81,1.27,1.52,.07,0x8ea9ae,sign*.52)
      f.box(x+.52*sign,1.49,3.81,1.28,.061,.065,iron,sign*.52)
    }
  }
  if(ornate&&id==='erker'&&i===1) {
    const x=w*.43
    f.box(x,.84,6.54,4.36,1.72,6.27,0xe1e2d6)
    for(let j=0;j<2;j++) {
      const y=4.99+3*j
      for(const u of [-1.34,0,1.34]) pane(f,x+u,y,1.06,1.85,near,0x9ea99e,0,1.71)
      for(const sign of [-1,1]) {
        f.box(x+sign*2.18,.85,y,.15,1.31,2.08,zinc)
        f.box(x+sign*2.18,.85,y,.17,1.16,1.87,iron)
        f.box(x+sign*1.58,.62,3.18,.27,1.28,.62,stone)
      }
      f.box(x,.91,y-1.43,4.67,1.94,.21,cream)
      f.box(x,.91,y+1.38,4.73,1.98,.18,0x89978b)
    }
  }
}

function apartments(f,w,h,i,id,lod) {
  const pastel=id==='pastell',dufour=id==='dufour',yard=id.startsWith('hof')
  const near=lod===0,front=pastel&&[15,19,23].includes(i)
  const n=Math.max(1,Math.round(w/(yard?3.55:3.05)))
  const floors=pastel?3:dufour?5:yard?Math.round(h/3.22):4
  if(front) {
    const color=({15:0xead8dc,19:0xe8b495,23:0xe5d6c8})[i]
    f.face(w/2,.014,h/2,w,h,color)
    f.box(w/2,.12,h,w+.38,.34,.19,white)
    if(i===23) {
      f.box(w*.6,1.47,3.12,w*.79,3.04,6.24,0xe3d8cb)
      f.box(w*.6,1.5,6.23,w*.82,3.16,.16,white)
      if(lod<2) {
        pane(f,w*.44,4.55,2.05,1.55,near,white,.85,3.01)
        f.face(w*.39,3.06,1.23,1.88,2.47,iron)
        f.face(w*.39,3.09,1.26,1.48,2.35,0x758286,true)
        f.box(w*.39,3.34,2.64,2.27,.79,.13,zinc)
        for(let k=0;k<=6;k++) f.pole(w*(.21+k*.13),3.03,6.77,.031,1.09,iron)
        for(const y of [6.49,6.84,7.25]) f.box(w*.6,3.04,y,w*.8,.047,.04,iron)
        for(let k=0;k<3;k++) f.foliage(w*.7+.62*k,2.68,6.63,.45,.48,.48,0x60844a)
      }
    }
  }
  if(lod===2) return
  for(let j=0;j<floors;j++) for(let k=0;k<n;k++) {
    const x=(k+.5)*w/n,y=(j+.55)*(h-.55)/floors+.55
    if(i===23&&pastel&&j<2&&k>0) continue
    if(!j&&n>=3&&k===1&&!yard) doorway(f,x,.04,1.34,near)
    else pane(f,x,y,Math.min(w/n*.64,yard?1.94:1.49),1.59,near&&!yard,
      dufour?stone:white,(j*4+k+i)%3===0?.77:.1)
    if(!j&&!yard&&k!==1) f.face(x,.094,.32,.83,.36,iron)
  }
  if(dufour) for(let j=0;j<floors;j++)
    f.box(w*.5,.09,3.04*j+.18,w,.2,.23,stone)
}

function model(site,p,color,h,hip) {
  const {id,solids,top}=site
  const edges=p.map((q,i)=>elevation(q,p[(i+1)%p.length]))
  const bands=['hotel','treppenhaus','bandhaus','terrasse'].includes(id)
  const balconies=[]
  function solid(i,x,w,depth,base,ceiling) {
    solids.push({p:edges[i].rect(x,depth/2,w,depth),base,top:ceiling})
  }
  function stack(i,x,w,d,glass) {
    balconies.push({i,x,w,d,glass})
    solid(i,x,w,d,glass?1.08:2.88,h)
  }
  if(id==='dufour') for(const x of [3.34,edges[1].length-3.34]) stack(1,x,4.68,1.52,false)
  if(id==='weissOst') stack(3,4.15,4.62,1.83,true)
  if(id==='weissMitte') stack(14,3.26,4.55,1.86,true)
  if(id==='weissWest') for(const x of [4.56,12.34,22.72,30.57]) stack(14,x,6.37,2.09,true)
  if(id==='pastell') solid(23,edges[23].length*.6,edges[23].length*.8,3.1,0,6.3)
  if(id==='hotel') {
    for(const [name,y] of [['Hotel SiX',9.24],['Café | Bar',7.53]]) {
      const label=edges[0].label(edges[0].length-2.54,.31,y,4.61,1.04,name,'ladenschild')
      label.labels[0].paint=ctx=>{
        ctx.fillStyle='#494844'
        ctx.fillRect(0,0,512,96)
        ctx.fillStyle='#faf7ed'
        ctx.font='65px Arial'
        ctx.textAlign='center'
        ctx.fillText(name,256,72,486)
      }
      site.labels.push(label)
    }
    solid(1,edges[1].length/2,edges[1].length,2.45,0,.35)
    solids.push({p:edges[1].rect(edges[1].length/2,2.39,edges[1].length,.08),top:1.315})
    for(const i of [0,1,2]) solid(i,edges[i].length/2,edges[i].length,2.13,3.08,3.39)
  }
  let stairs
  if(id==='schindeln'||id==='rosa') {
    const i=id==='rosa'?0:1,w=edges[i].length,n=Math.round(w/3.46)
    stairs=stairway(solids,edges[i],6,k=>[w*(i?1.5:n-1.5)/n,.23+k*.276,1.82,.31,.9-.15*k])
  }
  if(id==='erker') solid(1,edges[1].length*.43,4.65,1.93,2.87,10)

  const dormers=id.startsWith('weiss')
  const apartmentsOnly=dormers||id==='pastell'||id==='dufour'||id.startsWith('hof')||id.includes('Anbau')||id.endsWith('Hof')
  return function* (b,house,lod) {
    const start=b.positions.length
    b.prism(p,-.043,h,color,stone)
    b.plasterFrom(start)
    if(!hip) b.prism(p,h,h+.16,zinc,slate)
    if(hip?.length) {
      const [i,w,d]=hip
      ridge(edges[i].draw(b),w||edges[i].length,d,h,top,color,lod,dormers)
    }
    yield
    for(const [i,e] of edges.entries()) {
      const f=e.draw(b),w=e.length
      if(w<1.9||id==='innen'||id==='westFuge') continue
      if(id==='technik') {
        f.box(w/2,.09,h-.46,w,.22,.68,0xadb6b6)
        if(lod<2) for(let k=0;k<5;k++) f.face(w/2,.23,h-.7+k*.11,w-.57,.036,iron)
        if(i===3) doorway(f,1.46,0,1.42,!lod)
      } else if(bands) banded(f,w,h,i,id,lod)
      else if(apartmentsOnly) apartments(f,w,h,i,id,lod)
      else traditional(f,w,h,i,id,lod,stairs)
      if(!lod&&w>5&&!id.startsWith('hof')) f.pole(.16,.197,h*.5,.065,h,zinc)
      for(const row of balconies) if(row.i===i) {
        const {x,w,d,glass}=row
        for(let j=0;j<4;j++) {
          const y=(glass?1.25:3.06)+j*3.03
          if(lod<2) pane(f,x,y+1.24,w*.65,2.37,!lod,white,0,.145)
          balcony(f,x,y,w,d,!lod,glass)
        }
      }
      yield
    }
  }
}

// Traufkante, gemeinsame Länge (0 = Kantenlänge), Tiefe.
const roofs={
  sechs:[],sechsMitte:[],sechsHof:[2,23.06,10.73],
  ocker:[3,0,7.8],schindeln:[0,0,10.25],rosa:[0,0,9.7],garten:[2,0,10.35],
  gartenfluegel:[10,0,10.5],hain:[4,0,9.46],mansarde:[2,0,10.95],
  altrosa:[1,0,12.35],erker:[0,0,13.86],rotlaeden:[0,0,11.51],
  weissOst:[2,0,10.26],weissMitte:[15,0,10.43],weissWest:[14,0,10.43]
}

export function brueckenFacades(buildings,project) {
  const byCorner=new Map(plots.map(([x,z,n,h,...style])=>[[...project([x,z]),n,h].join(),style]))
  for(const house of buildings) {
    if(house.site||house.frontage||house.v) continue
    const {p,h}=house
    const spec=byCorner.get([...p[0],p.length,h].join())
    if(!spec) continue
    const [id,color,eaves,top=eaves+.16]=spec
    const site={street:'Brückenstrasse',id,solids:[],labels:[],top}
    site.draw=model(site,p,color,eaves,roofs[id])
    site.extent=p.concat(...site.solids.map(s=>s.p))
    house.frontage=site
  }
}
