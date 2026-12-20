import { elevation, survey, stairway } from './landmarks.js'

// Fassadenkoordinaten wie in landmarks.js. u folgt der Wand, v zeigt ins Freie.
const white=0xfaf9f2, glass=0x617987, steel=0x43515e, wood=0x492c25, red=0xa32438
const quad=[0,1,2,0,2,3]

function window(f,u,y,w,h,near,shutter=0,v=.055) {
  f.face(u,v,y,w+.14,h+.14,white)
  f.face(u,v+.012,y,w,h,glass,true)
  if(near) {
    f.face(u,v+.025,y,.055,h,white)
    f.face(u,v+.026,y+h*.18,w,.045,white)
    f.face(u,v+.045,y-h/2-.065,w+.27,.085,0xdbdad0)
  }
  if(shutter) for(const side of [-1,1]) {
    const x=u+side*(w/2+.32)
    f.face(x,v+.035,y,.48,h+.13,shutter)
    if(!near) continue
    f.face(x,v+.042,y,.37,h-.05,shutter===red?0x841e30:(shutter & 0xfefefe) >>> 1)
    for(let k=-2;k<=2;k++) f.face(x,v+.05,y+k*h/6,.36,.081,shutter)
  }
}

function* timber(batch,house,lod,flight) {
  const {p}=house, near=lod===0
  survey(batch,house,white,0x39393b)
  if(lod===2) return
  // Der First endet am Knick p[10]. Die beiden Wandhälften sind fast parallel.
  const end=elevation(p[9],p[0]), front=elevation(p[0],p[1])
  const f=end.draw(batch), side=front.draw(batch)
  const beam=(x,y,u,h,width=.105)=>{
    const dx=u-x, dy=h-y
    f.box((x+u)/2,.064,(y+h)/2,Math.hypot(dx,dy),.048,width,wood,-Math.atan2(dy,dx))
  }
  for(const frame of [end,front]) {
    const w=frame.length,a=frame.draw(batch)
    a.face(w/2,.038,.79,w+.03,1.62,0xb1b3b3)
    a.box(w/2,.057,1.6,w+.09,.16,.14,0x73767a)
    for(const y of [1.76,4.55,7.38]) a.box(w/2,.075,y,w+.12,.09,.17,wood)
    for(const u of [.07,w-.07]) a.box(u,.076,4.58,.15,.1,5.77,wood)
    for(const y of [2.56,3.77,5.81,6.91]) a.face(w/2,.052,y,w,.087,wood)
  }
  for(const x of [.81,2.19,3.53,4.36,5.49,6.91,8.22]) {
    f.face(x,.054,4.55,.105,5.62,wood)
  }
  for(const y of [2.15,4.08,5.13,6.34]) f.face(4.93,.06,y,1.14,.09,wood)
  for(const sign of [-1,1]) {
    const x=4.47+sign*2.97
    beam(4.47+sign*2.28,1.77,4.47+sign*1.78,4.51)
    beam(4.47+sign*2.12,4.6,4.47+sign*.98,7.34)
    beam(4.47+sign*3.97,7.44,4.47+sign*2.12,9.54)
    beam(4.47+sign*4.45,7.9,4.41,11.34,.155)
    beam(4.46+sign*1.16,9.73,4.46-sign*.61,10.85,.075)
    for(const y of [3.25,6.26]) window(f,x,y,.96,1.49,near,red,.135)
    f.face(x,.072,.82,1.13,1.13,white)
    f.face(x,.083,.82,.98,.99,steel)
    for(let n=-2;n<=2;n++) f.face(x+n*.17,.098,.82,.033,.99,0x999999)
    const attic=4.45+sign*1.38
    f.face(attic,.091,8.97,1.18,1.56,wood)
    for(const d of [-.275,.275]) f.face(attic+d,.11,8.97,.515,1.41,red)
  }
  f.face(4.45,.077,8.55,.105,2.2,wood)
  f.face(4.45,.076,8.18,7.81,.1,wood)
  f.face(4.45,.074,9.74,4.31,.11,wood)
  window(f,4.46,.79,1.05,1.08,near)
  yield
  for(let i=0;i<4;i++) {
    const x=1.34+2.51*i
    for(const y of [3.25,6.26]) window(side,x,y,1.02,1.49,near,red,.134)
    if(i<3) side.face(x+1.25,.068,4.56,.13,5.64,wood)
  }
  for(const [a,b] of [[1,4],[4,5],[8,9]]) {
    const back=elevation(p[a],p[b])
    if(back.length<2.5) continue
    for(const y of [3.25,6.26]) window(back.draw(batch),back.length/2,y,1,1.4,false,red)
  }
  // Seitlicher Aufgang und schmaler Kiesgarten am Finkernweg.
  const door=elevation(p[8],p[9]).draw(batch)
  door.face(1.93,.082,2.86,1.17,2.31,wood)
  door.face(1.93,.101,3.27,.76,1.04,glass,true)
  f.box(.63,.81,.85,1.53,1.58,1.7,0xa7a6a0)
  flight(f,0xbbbab2)
  for(const v of [.17,1.54]) {
    for(const u of [-2.32,-1.2,-.08]) f.pole(u,v,2.08+.61*u,.028,.96,steel)
    for(const y of [2.04,2.55]) f.box(-1.2,v,y-.73,2.92,.055,.055,steel,-.545)
  }
  const garden=batch.positions.length
  if(near) for(let i=0;i<15;i++)
    f.foliage(2.4+i*.35,1.32+.24*Math.sin(i*5),.24,.37,.38+.10*Math.cos(i),.39,
      [0x647947,0x829650,0x898261][i%3])
  batch.groundFrom(garden)
}

// Die fünf Giebel setzen den vermessenen Rhythmus über die vier angrenzenden
// Basisgrundrisse fort. Jede Hälfte behält ihre eigene Aussenkante.
function* arcade(batch,house,lod,part) {
  const {p}=house, near=lod===0
  const {a,b,halves,first,back}=part
  const frame=elevation(p[a],p[b]), f=frame.draw(batch), width=frame.length
  const pitch=width/halves
  // Die tragende Wand steht hinter den Brüstungen. Die Laibungen bleiben offen.
  const inner=p.map((q,i)=>(a<b ? i>=a && i<=b : i>=a || i<=b) ? frame.point(frame.local([q[0],0,q[1]])[0],-1.05) : q)
  batch.prism(inner,-.05,9.49,white,0xaaa598)
  for(let i=0;i<halves;i++) {
    const u=i*pitch, high=(i+first)%2
    const y=high?12.81:9.49,h=high?9.49:12.81
    const left=[u,-back[i],y],right=[u+pitch,-back[i+1],h]
    f.surface([[u,0,y],[u+pitch,0,h],right,left],quad,0x98999a)
    const triangle=[[u,0,9.49],[u+pitch,0,9.49],[high?u:u+pitch,0,12.81]]
    f.surface(triangle,[0,2,1],white)
    f.surface([[u,left[1],9.49],[u+pitch,right[1],9.49],high?left:right],[0,1,2],white)
    if(lod===2) continue
    const x=u+pitch/2, w=pitch-.77
    f.box(x,.031,11.15,Math.hypot(pitch,3.32)+.05,.18,.13,white,-Math.atan2(h-y,pitch))
    if(high) {
      const circle=Array.from({length:12},(_,k)=>[u+.285*Math.cos(k*Math.PI/6),.06,10.72+.285*Math.sin(k*Math.PI/6)])
      f.surface(circle,Array.from({length:10},(_,k)=>[0,k+2,k+1]).flat(),0xc5d0d2)
    }
    if(!near) continue
    window(f,x,1.66,w-.2,2.36,true,0,-.12)
    for(const floor of [4.51,7.28]) {
      f.face(x,-1.03,floor+1.1,w,2.2,0xa39a89)
      f.face(x,-1.015,floor+1.11,w-.52,2.14,glass,true)
      f.face(x,-.998,floor+1.11,.06,2.15,white)
      f.face(x,-.104,floor+.51,w,.66,0x53616b)
      f.box(x,-.106,floor+.93,w,.075,.075,0x222e36)
      for(const dx of [-.4,0,.4]) f.face(x+w*dx,-.08,floor+.54,.044,.93,0x263339)
    }
  }
  if(lod===2) {
    f.face(width/2,0,4.745,width,9.5,white)
    return
  }
  for(const [low,top] of [[0,.39],[2.96,4.5],[6.68,7.27],[9.22,9.5]])
    f.box(width/2,-.53,(low+top)/2,width,1.08,top-low,white)
  for(let i=0;i<=halves;i++) {
    const edge=i===0||i===halves
    f.box(i*pitch+(i===0?.19:i===halves?-.19:0),-.54,4.74,edge?.385:.77,1.08,9.5,white)
    if(!near && i<halves) for(const y of [1.66,5.54,8.24])
      f.face((i+.5)*pitch,-.22,y,pitch-.77,2.1,glass,true)
  }
  yield
  // Geneigte, beidseitige Glasfelder. Schmale Reflexstreifen teilen die Scheiben.
  const n=halves*3
  for(let i=0;i<n;i++) {
    const l=i*width/n,r=(i+1)*width/n
    const sheet=[[l,.02,4.37],[r,.02,4.37],[r,1.46,3.09],[l,1.46,3.09]]
    f.surface(sheet,quad,i%3===0?0x92aebb:0xabc3cc)
    f.surface(sheet,quad,i%3===1?0x7293a3:0x83a4b5,true)
    if(!near) continue
    f.surface([[l+.08,.03,4.38],[l+.17,.03,4.38],[l+.52,1.45,3.11],[l+.38,1.45,3.11]],quad,0xc9dfe1)
    f.surface([[l+.09,.03,4.34],[l+.32,.03,4.34],[l+.67,1.45,3.07],[l+.44,1.45,3.07]],quad,0xaec6cf,true)
    const beam=elevation(frame.point(l,0),frame.point(l,1.66)).draw(batch)
    beam.box(.74,0,3.73,1.99,.073,.094,steel,.727)
    beam.box(.72,0,3.045,1.48,.06,.053,steel,-.064)
    beam.box(.34,0,3.43,1.06,.052,.054,steel,.88)
  }
  f.box(width/2,1.46,3.09,width,.085,.085,steel)
  f.box(width/2,.74,3.73,width,.05,.054,steel)
  f.box(width/2,.05,4.37,width,.09,.09,steel)
  if(house.v) {
    const entry=elevation(p[0],p[1]).draw(batch)
    entry.face(1.39,.035,1.47,1.86,2.94,glass,true)
    entry.face(1.39,.061,1.47,.075,2.94,white)
    for(const y of [5.65,8.3]) window(entry,1.39,y,1.27,1.81,near)
    const end=elevation(p.at(-2),p[0]).draw(batch)
    for(const y of [1.75,5.65,8.3]) window(end,3.1,y,1.36,1.67,near)
    if(near) {
      entry.face(.44,.104,1.29,.79,.63,0xdedbd1)
      for(let i=0;i<4;i++) entry.face(.44,.127,1.12+.13*i,.66,.025,steel)
    }
  }
}

function* apartments(batch,house,lod) {
  const {p,eave,h}=house, near=lod===0, big=house.egid==='665417'
  const floors=big?5:4, sand=big?0xe6c8aa:0xe4c6ac
  survey(batch,house,sand,0x8c8880)
  if(lod===2) return
  const front=elevation(p[6],p[7])
  const side=elevation(p[7],p[0])
  const f=front.draw(batch),s=side.draw(batch)
  for(const frame of [front,side]) {
    const a=frame.draw(batch)
    a.box(frame.length/2,.02,eave,frame.length+.14,.25,.14,white)
    a.face(frame.length/2,.045,.51,frame.length,1.05,0xded8c8)
    if(frame===front) {
      const depth=big?2.7:5.19
      a.box(12.35,-depth,h, big?17.2:14.1,1.06,.14,white)
      for(let i=0;i<5;i++) a.face(6.8+i*2.63,-depth+.09,h-.87,1.97,1.33,glass,true)
    }
  }
  // Der zurückgesetzte Mittelteil liegt hinter den beiden Eckbalkonen.
  const middle=elevation(p[9],p[10]).draw(batch)
  for(let i=0;i<floors;i++) {
    const y=1.04+i*(eave-1.04)/floors, level=(eave-1.04)/floors
    for(const u of [5.61,8.46,11.94,15.48,18.1]) {
      const w=u===11.94?2.58:1.73
      f.face(u,.043,y+1.33,w+.35,1.67,0xb4a18f)
      window(f,u,y+1.28,w,1.3,near,0,.071)
      if(near && (i+Math.floor(u))%3===1) f.face(u,.115,y+1.74,w,.42,0xc1b39b)
    }
    for(const u of [5.31,7.16,14.9,16.93]) window(s,u,y+1.35,1.12,1.47,near)
    middle.face(2.18,.08,y+1.18,3.86,2.16,glass,true)
    s.box(10.32,-.69,y,4.49,1.52,.43,white)
    s.box(10.32,.08,y+.76,4.49,.1,.06,steel)
    if(near) for(const d of [8.26,10.32,12.38]) s.face(d,.141,y+.46,.055,.58,steel)
    for(const [frame,centres] of [[f,[1.95,front.length-1.95]],[s,[2.02,side.length-2.04]]]) {
      for(const u of centres) {
        const color=u<4?sand:white
        frame.face(u,.074,y+1.25,3.8,level,0x9b8874)
        frame.face(u,.09,y+1.13,3.04,2.14,glass,true)
        frame.box(u,.86,y,3.93,1.82,.19,color)
        frame.box(u,1.67,y+.36,3.93,.18,.68,color)
        if(!near) continue
        frame.face(u,1.77,y+.99,3.93,.066,0x797878)
        for(const d of [-1.89,1.89]) frame.box(u+d,.85,y+.43,.09,1.68,.63,color)
        for(const d of [-1.83,0,1.83]) frame.face(u+d,1.77,y+.85,.049,.34,steel)
      }
    }
    yield
  }
  for(const [frame,w] of [[f,front.length],[s,side.length]]) {
    for(const x of [1.95,w-1.95]) {
      frame.box(x,.83,eave-.1,4.01,1.86,.28,white)
      for(const d of [-1.86,1.86]) frame.box(x+d,1.62,eave/2,.18,.21,eave,white)
    }
  }
  if(near) {
    for(let i=0;i<6;i++) f.face(5.11+i*2.56,.086,.57,1.55,.65,glass,true)
    for(const [a,b] of [[0,1],[1,2],[5,6]]) {
      const wall=elevation(p[a],p[b])
      for(let k=1;k<wall.length-1;k+=3.24)
        for(let j=0;j<floors;j++) window(wall.draw(batch),k,2.16+j*2.65,1.41,1.34,false)
    }
  }
}

// Ältere Wohn- und Geschäftshäuser. Lange, im Aufmass unterteilte Fronten
// werden als eine Fensterreihe behandelt, Erker behalten ihren Versatz.
function* historic(batch,house,lod,[color,roof,shutter,faces]) {
  const {p}=house, near=lod===0
  if(house.v) survey(batch,house,color,roof)
  else {
    batch.prism(p,-.04,house.h-.26,color,roof)
    batch.prism(p,house.h-.26,house.h,roof,roof)
  }
  if(lod===2) return
  for(const [a,b,count,levels,shop=false] of faces) {
    const frame=elevation(p[a],p[b]), f=frame.draw(batch), w=frame.length
    const blue=house.egid==='665369'
    f.face(w/2,.059,.47,w,.99,0xb3b1ac)
    for(let i=0;i<count;i++) {
      const u=w*(i+.5)/count
      if(blue) f.face(u,.069,.48,.71,.42,steel)
      for(let j=shop?1:0;j<levels;j++) {
        const y=blue?2.29+j*3:1.69+3*j
        window(f,u,y,Math.min(1.19,w/count-.97),1.55,near,shutter,.115)
      }
    }
    if(shop) {
      f.face(w/2,.082,1.61,w,3.23,white)
      for(let i=0;i<count;i++) {
        const u=w*(i+.5)/count
        f.face(u,.1,1.39,w/count-.38,2.76,0x37434a)
        f.face(u,.117,1.48,w/count-.56,2.49,glass,true)
        f.face(u,.139,2.08,w/count-.44,.08,white)
      }
      f.box(w/2,.42,2.88,w,.92,.13,roof)
    }
    if(near) f.box(.1,.097,levels*1.48,.105,.115,levels*2.96,steel)
    yield
  }
  if(house.egid==='665373') {
    const inn=elevation(p[12],p[13]).draw(batch)
    inn.face(5.6,.22,1.31,1.62,2.62,0x755037)
    inn.face(5.6,.25,1.58,1.25,1.84,glass,true)
    inn.box(5.6,.68,2.79,3.15,1.48,.19,0x694938)
    for(const u of [4.22,6.98]) inn.box(u,1.25,1.43,.14,.15,2.86,0x845638)
  }
  if(house.egid==='665369') {
    const g=elevation(p[16],p[0]).draw(batch)
    window(g,0,8.72,1.19,1.24,near)
    for(const [u,y] of [[-4.65,7.12],[5.18,7.12]]) {
      g.box(u/2,1.03,(11.38+y)/2,Math.hypot(u,11.38-y),.16,.19,white,Math.atan((11.38-y)/u))
      if(near) for(let i=1;i<6;i++) g.box(u*i/6,.54,11.17+(y-11.38)*i/6,.13,.96,.14,white)
    }
    const dormer=elevation(p[1],p[2]).draw(batch)
    dormer.face(2.31,.061,8.57,3.89,1.25,glass,true)
  }
}

// Niedriger Querbau hinter der Hecke an der Weiherstrasse.
function* parkingDeck(batch,house,lod) {
  survey(batch,house,0xb0aa98,0x939081)
  if(lod===2) return
  for(const [a,b,count] of [[2,3,4],[3,0,2]]) {
    const frame=elevation(house.p[a],house.p[b]),f=frame.draw(batch)
    const w=frame.length/count
    for(let i=0;i<count;i++) {
      f.face((i+.5)*w,.025,2.15,w-.31,2.86,0x444544)
      f.face((i+.5)*w,.038,2.06,w-.55,2.68,0x272c2a)
    }
    if(lod===0) {
      f.box(frame.length/2,.14,3.94,frame.length+.29,.36,.66,0xb9b6a9)
      for(let i=0;i<=count;i++) f.box(i*w,.14,1.83,.32,.33,3.68,0xaca99e)
    }
    yield
  }
}

const houses={
  '665369':[0xc8deef,0x8d98a5,0xb2bdd1,[[0,3,4,2],[14,0,3,2],[12,13,3,1],[9,12,2,2],[6,7,1,2]]],
  '665373':[0xf2ebd6,0x615d54,0x31564b,[[12,13,6,3],[13,15,3,3],[10,12,3,3]]],
  '665367':[0xe7cac2,0x935f4d,0xf7eee4,[[15,0,3,3,true],[13,14,1,3],[0,1,1,3],[2,4,1,4],[5,6,1,3],[6,7,4,3]]],
  '190351368':[0xcaa287,0x755041,0x564236,[[0,1,4,2,true],[17,0,3,2],[4,6,5,2]]]
}

// Ohne EGID nur mit passendem Startpunkt, Eckenzahl und Höhe zuordnen.
// Werte in lokalen Szenenmetern, keine neuen amtlichen Adresspunkte.
const plots=[
  [-86.74,27.49,4,15,{a:3,b:0,halves:1,first:5,back:[10.28,10.46]}],
  [-93.58,27.51,4,15,{a:3,b:0,halves:2,first:6,back:[10.46,10.89,11.35]}],
  [-101.31,27.55,5,16,{a:4,b:0,halves:2,first:8,back:[11.35,11.7,12.08]}],
  [-106.02,26.43,6,13,[0xeae8e0,0x88878a,0,[[3,4,1,3,true],[0,1,3,3]]]],
  [-236.43,15.63,9,13,[0xceab8e,0x796051,0x674339,[[3,4,10,4,true],[2,3,6,4]]]],
  [-223.71,19.77,4,10,[0xf2dbbe,0x635248,0x59483a,[[1,2,1,3]]]],
  [-199.25,76.18,25,12,[0xe4d1b4,0x716458,0x676555,[[7,8,5,3],[9,10,2,3],[10,11,3,3]]]],
  [-224.28,75.47,10,9,[0xf1e4cc,0x656569,0x58716a,[[3,4,6,2],[4,5,2,2]]]]
]

export function konstanzerFacade(house) {
  const {egid,p}=house
  const solids=[]
  function solid(frame,u,v,w,d,top,base=0) {
    solids.push({p:frame.rect(u,v,w,d),top,base})
  }
  if(egid==='665372') {
    const e=elevation(p[9],p[0])
    solid(e,.63,.81,1.53,1.58,1.7)
    const flight=stairway(solids,e,9,i=>[-.04-.28*i,.86,.284,1.42,1.7*(9-i)/10])
    return {draw:(batch,b,lod)=>timber(batch,b,lod,flight),solids}
  }
  if(egid==='665417'||egid==='665396') {
    for(const [a,b,inset] of [[6,7,1.95],[7,0,2.02]]) {
      const frame=elevation(p[a],p[b])
      for(const u of [inset,frame.length-inset]) solid(frame,u,.86,3.94,1.82,house.eave,.92)
    }
    return {draw:apartments,solids}
  }

  if(!egid && house.v && p.length===4 && house.h===4.26 && Math.hypot(p[0][0]+59.23,p[0][1]-56.73)<.02)
    return {draw:parkingDeck,solids}
  let detail=houses[egid]
  if(egid==='9012552') detail={a:4,b:9,halves:5,first:0,back:[9.04,9.22,9.49,9.74,10,10.28]}
  if(!egid && !house.v && p[0][0]<=-80 && p[0][0]>=-240)
    detail=plots.find(([x,z,n,h])=>p.length===n && h===house.h && Math.hypot(p[0][0]-x,p[0][1]-z)<.02)?.[4]
  if(!detail) return

  if(detail.halves) {
    // Die Basisdaten haben pauschale Höhen. Der First der anschliessenden
    // Giebel liegt auf der Höhe des vermessenen Teils.
    if(!house.v) house.h=12.81
    const frame=elevation(p[detail.a],p[detail.b])
    solid(frame,frame.length/2,.74,frame.length,1.48,4.42,3)
    return {draw:(b,h,l)=>arcade(b,h,l,detail),solids}
  }
  if(egid==='665373') {
    const inn=elevation(p[12],p[13])
    solid(inn,5.6,.68,3.15,1.48,2.9,2.68)
    for(const u of [4.22,6.98]) solid(inn,u,1.25,.14,.15,2.86)
  }
  for(const [a,b,,,shop] of detail[3]) if(shop) {
    const frame=elevation(p[a],p[b])
    solid(frame,frame.length/2,.42,frame.length,.92,2.95,2.81)
  }
  return {draw:(b,h,l)=>historic(b,h,l,detail),solids}
}
