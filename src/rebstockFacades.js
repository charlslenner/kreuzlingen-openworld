import { elevation, survey, stairway } from './landmarks.js'
import { schuetzenWing } from './schuetzenWest.js'

const chalk=0xf6f2e7, glass=0x58717b, iron=0x404951, stone=0xaaa69d, slate=0x555864
const burgundy=0x623440, clay=0x975943, red=0xab3634, sage=0x556c55
const quad=[0,2,1,0,3,2]

// Wandanfang und -ende im projizierten Grundriss, Fensterachsen und Geschosse.
// CityGML bleibt einschliesslich Dach, Überständen und Rücksprüngen erhalten.
const surveyed={
  665402:[0xf5f0e3,slate,0x695346,[[11,14,3,2],[18,19,1,2],[10,11,2,2]]],
  665397:[0xf1e8d9,0x655e56,burgundy,[[12,14,3,2],[0,1,1,2],[5,6,2,2],[10,11,1,2],[22,0,3,2]]],
  665403:[0xf5edda,slate,sage,[[17,19,2,2],[22,26,2,2],[26,27,1,2]]],
  665401:[0xf8f6ef,slate,0,[[5,7,4,2],[0,1,4,2],[19,20,3,2]]],
  665404:[0xd49866,0x864b37,0x695342,[[9,10,1,2],[14,15,1,2],[19,20,1,2],[21,22,3,2],[6,7,2,2]]],
  665398:[0xe8ddcc,clay,0x685242,[[0,1,4,2],[2,3,3,3],[21,22,1,3],[11,12,5,2]]],
  665405:[0xfff3dc,clay,burgundy,[[2,4,2,2],[5,6,1,2],[1,2,3,2]]],
  665385:[0xfff4e1,0x684e43,sage,[[6,9,3,2],[4,6,4,2],[9,0,4,2]]]
}

// Ausserhalb der Gebäudevermessung identifizieren Punkt, Eckenzahl und Höhe
// jeweils ein Teilpolygon. Farben und Aufteilung nach Bildern 02–14 angenähert.
const plots=[
  [13.28,27.64,8,12,'weiher',0xe8b382,0x75584a,0,[[7,0,4,3],[0,1,3,3]]],
  [31.10,27.66,18,7,'anbau',0xe7bc8f,slate,0,[[0,3,2,2],[17,0,4,2]]],
  [154.77,30.17,4,16,'west',0xe3bd98,clay,0x7d5042,[[1,2,4,4]]],
  [154.77,30.17,5,18,'allee',0xe3bd98,clay,0x7d5042,[[3,0,3,4]]],
  [165.92,18.68,4,16,'ost',0xe3bd98,clay,0x7d5042,[[1,2,4,4]]],
  [180.78,33.57,29,12,'baer',0xf4f1ea,0x777875,0,[[28,0,6,3],[26,27,3,3],[24,25,3,3],[23,24,3,4]]],
  [197.65,60.65,4,12,'irsee',0xfff9e6,0x894d39,red,[[1,2,5,2],[0,1,3,2],[2,3,3,2]]],
  [231.28,37.50,6,12,'klara',0xf3eddf,0x725948,0x813d35,[[5,0,4,3],[0,1,3,3],[4,5,4,3]]],
  [249.14,33.37,8,7,'garten',0xe7d9c4,clay,0x76584c,[[7,0,3,2],[0,1,3,2]]],
  [260.74,70.17,4,13,'villa',0xf7e6bc,0x685345,0x868d8f,[[1,2,5,2],[0,1,3,2],[2,3,3,2]]],
  [274.56,40.74,30,12,'ocker',0xe4b381,slate,0,[[25,26,1,4],[27,28,2,4],[29,0,1,4],[0,1,4,4],[24,25,3,4]]],
  [305.77,43.62,13,13,'fluegel',0xe7dfd5,slate,0,[[12,1,2,4],[11,12,1,4],[9,10,2,4],[8,9,2,4]]],
  [305.77,43.62,4,13,'kopf',0xeee7db,slate,0,[[0,1,1,4],[1,2,3,4]]],
  [305.77,43.62,7,15,'block',0xeae4dc,slate,0,[[6,0,5,5]]],
  [195.91,102.33,22,22,'loggien',0xf0e6cf,slate,0,[[9,10,3,6],[11,12,2,6],[8,9,6,6],[12,13,10,6]]]
]

function window(f,u,y,w,h,near,shutter,frame=chalk) {
  f.face(u,.068,y,w+.19,h+.19,frame)
  f.face(u,.085,y,w,h,glass,true)
  if(near) {
    f.face(u,.098,y,.057,h,chalk)
    f.face(u,.099,y+h*.19,w,.05,chalk)
    f.box(u,.105,y-h/2-.085,w+.27,.22,.092,frame)
  }
  if(shutter) for(const sign of [-1,1]) {
    const x=u+sign*(w/2+.33)
    f.face(x,.101,y,.44,h+.15,shutter)
    if(near) for(let i=-2;i<=2;i++) f.face(x,.108,y+i*h*.16,.35,.024,iron)
  }
}

function balcony(f,u,y,w,d,near,rail) {
  f.box(u,d/2,y,w,d,.17,stone)
  f.box(u,d,y+.97,w,.072,.07,iron)
  for(const s of [-1,1]) f.box(u+s*(w/2-.04),d/2,y+.51,.08,d,.93,rail)
  if(rail===iron && near) {
    f.face(u,d,y+.22,w,.06,iron)
    for(let i=.1;i<w;i+=.17) f.face(u-w/2+i,d,y+.52,.034,.88,iron)
  } else f.box(u,d,y+.49,w,.061,.82,rail)
}

function steps(f,u,w,top,count,flight) {
  f.face(u,.13,top+1.31,w*.79,2.65,iron)
  f.face(u,.15,top+1.31,w*.68,2.48,glass,true)
  f.face(u,.17,top+1.31,.08,2.48,chalk)
  flight(f,0xb2b0ac)
  for(const sign of [-1,1]) {
    const x=u+sign*(w/2-.055)
    for(let i=0;i<count;i+=2) f.pole(x,.16+i*.28,top*(count-i)/count+.43,.026,.88,iron)
    const side=[[x,.04,top+.95],[x,count*.28,top/count+.91],[x,count*.28,top/count+.83],[x,.04,top+.87]]
    f.surface(side,quad,iron)
    f.surface(side,quad,iron,true)
  }
}

function timber(f,w,near,gable) {
  const beam=0xa34337
  for(const y of [.98,1.93,3.66,4.67,6.33]) f.box(w/2,.036,y,w,.105,.14,beam)
  const n=gable?3:4
  for(let i=0;i<=n;i++) f.face(w*i/n,.096,3.69,.16,5.51,beam)
  for(let i=0;i<n;i++) {
    const u=w*(i+.5)/n
    for(const y of [1.46,4.15]) for(const s of [-1,1])
      f.box(u,.064,y,i%2?1.15:2.09,.046,.106,beam,s*(i%2?1.18:.43))
    if(near) for(const y of [2.77,5.49]) for(const s of [-1,1])
      f.face(u+s*.33,.107,y,.045,1.38,chalk)
  }
  if(!gable) return
  const ridge=5.73
  for(const [y,len] of [[7.22,9.35],[9.62,5.15],[10.45,3.47]])
    f.face(ridge,.084,y,len,.15,beam)
  for(const s of [-1,1]) {
    window(f,ridge+s*1.31,8.44,1.13,1.63,near,sage)
    f.box(ridge+s*2.57,.077,9.13,7.9,.094,.19,beam,s*.87)
  }
  f.face(ridge,.088,9.36,.15,5.41,beam)
}

// Schmaler Erker auf der abgeschrägten Ecke, mit Schieferhelm und Spitze.
function turret(b,frame) {
  const [x,z]=frame.point(frame.length/2,-.96)
  const rim=r=>Array.from({length:8},(_,i)=>[x+r*Math.cos(i*Math.PI/4),z+r*Math.sin(i*Math.PI/4)])
  b.prism(rim(1.53),7.63,11.21,chalk,stone)
  b.prism(rim(1.75),11.18,11.42,stone,slate)
  const p=rim(1.79)
  for(let i=0;i<8;i++) {
    const a=p[i],end=p[(i+1)%8]
    b.triangles([[a[0],11.42,a[1]],[x,15.98,z],[end[0],11.42,end[1]]],[0,1,2],slate)
    const side=elevation(a,end)
    side.draw(b).face(side.length/2,-.216,9.76,.64,1.33,glass,true)
  }
  b.pole(x,16.36,z,.046,1.36,iron)
  b.oval(x,15.98,z,.16,.21,.16,0xb69660)
}

// Geneigte Dächer nur für pauschale Basishöhen. First und Traufe folgen
// dem vorderen Gebäudeflügel, auch bei leicht schiefwinkligen Grundrissen.
function roof(b,frame,height,top,d,color,gable) {
  const f=frame.draw(b), w=frame.length
  const ends=[[-.39,.41,height],[w+.39,.41,height],[w+.39,-d,height],[-.39,-d,height],
    [gable?-.39:2.4,-d/2,top],[gable?w+.39:w-2.4,-d/2,top]]
  const faces=[0,1,5,0,5,4,3,4,5,3,5,2]
  if(!gable) faces.push(1,2,5,0,4,3)
  f.surface(ends,faces,color,true)
  f.surface(ends,faces,0x625347)
  if(gable) for(const x of [0,w]) {
    const points=[[x,0,height],[x,-d,height],[x,-d/2,top]]
    f.surface(points,[0,1,2],0xe8b382,x===w)
  }
  f.box(w/2,.37,height,w+.81,.16,.19,color)
}

function shop(b,edge,near) {
  const f=edge.draw(b), w=edge.length
  f.face(w/2,.042,1.62,w,3.24,iron)
  const count=Math.ceil(w/3.44)
  for(let i=0;i<count;i++) {
    const x=w*(i+.5)/count
    f.face(x,.065,1.62,w/count-.096,2.92,glass,true)
    f.face(x,.081,2.66,w/count-.08,.067,chalk)
    if(near) {
      f.face(x,.075,.42,w/count-.12,.15,0x9babaa)
      f.face(x-.36,.083,.92,1.22,.56,0xa2b1b3)
      f.face(x-.36,.085,1.22,1.34,.09,chalk)
    }
  }
  f.box(w/2,.28,3.35,w,.68,.19,0xc3beb3)
}

function decorate(b,house,id,near,flight) {
  const {p}=house
  const end=(a,c)=>elevation(p[a],p[c])
  if(id==='665397') {
    const side=end(12,14).draw(b)
    steps(side,5.27,2.19,1.06,6,flight)
    balcony(side,5.27,4.83,4.52,1.86,near,iron)
    for(const u of [3.2,4.32,6.22,7.34]) {
      side.pole(u,1.75,2.43,.068,4.85,iron)
      for(const s of [-1,1]) side.box(u+s*.2,1.75,4.47,.68,.083,.093,iron,s*.81)
    }
  }
  if(id==='665401') {
    const f=end(2,5).draw(b)
    steps(f,1.14,2.2,1.35,7,flight)
    balcony(f,1.14,4.53,2.63,1.12,near,iron)
    window(f,1.14,5.82,1.14,2.55,near,0,stone)
    const side=end(5,7).draw(b)
    side.surface([[3.28,.08,8],[5.8,.08,10.95],[8.32,.08,8]],[0,1,2],chalk)
    side.box(5.8,-.68,8.81,4.44,1.5,1.65,chalk)
    for(const s of [-1,1]) {
      side.box(5.8+s*1.3,-.93,9.5,4.02,2.3,.16,slate,s*.85)
      window(side,5.8+s*.68,9.01,.92,1.32,near,0,stone)
    }
  }
  if(id==='anbau') {
    const yard=end(9,10).draw(b)
    yard.face(3.23,.045,.39,6.45,.82,0x918e8b)
    window(yard,2.06,2.39,2.45,.88,near,0,stone)
    yard.face(5.36,.058,1.28,1.42,2.62,iron)
    yard.face(5.36,.071,1.64,1.22,1.42,glass,true)
    yard.box(5.36,.37,2.84,2.12,.79,.16,0x684839)
  }
  if(id==='weiher') {
    const f=end(7,0).draw(b)
    steps(f,4.65,1.63,.87,4,flight)
    balcony(f,4.65,3.43,3.7,1.11,near,0x99afb7)
    const side=end(0,1).draw(b)
    window(side,4.99,10.04,1.33,1.38,near,0,stone)
    side.face(4.87,.045,.39,9.74,.81,0x939296)
    side.pole(.17,.12,4.44,.066,8.88,iron)
    if(near) for(const u of [3.72,8.72]) {
      side.face(u,.073,.46,1.25,.42,chalk)
      side.face(u,.086,.46,1.13,.32,iron)
      for(let k=-2;k<=2;k++) side.face(u,.095,.46+k*.058,1.13,.022,stone)
    }
  }
  if(id==='baer') {
    const side=end(0,1), f=side.draw(b)
    const w=side.length
    f.face(w*.54,.032,7.54,w*.49,8.07,0xb2785a)
    if(near) for(let i=1;i<39;i++) {
      f.face(w*.54,.045,3.51+i*.205,w*.49,.018,0xd09a7e)
      for(let j=0;j<8;j++) f.face(w*.305+(j+i%2*.5)*1.52,.046,3.41+i*.205,.024,.19,0xc98b6a)
    }
    for(const y of [4.68,7.43,10.23]) window(f,5.97,y,1.24,1.5,near)
    for(const frame of [end(28,0),end(26,27),elevation(p[0],side.point(8,0))]) shop(b,frame,near)
    const front=end(28,0).draw(b)
    for(let i=0;i<3;i++) {
      balcony(front,10.18,3.57+2.76*i,9.78,.77,near,0xc7c9c6)
      balcony(end(24,25).draw(b),4.49,3.18+i*2.91,6.8,1.28,near,0xece9e1)
    }
    f.box(10,-2.2,11.98,20,4.58,.18,chalk)
  }
  if(id==='villa') {
    const f=end(1,2).draw(b),s=end(0,1).draw(b)
    f.box(7.46,.33,5.19,5.34,.72,10.4,0xf4e1bd)
    f.surface([[4.55,.76,10.23],[7.46,.76,11.76],[10.37,.76,10.23]],[0,1,2],chalk)
    for(const sign of [-1,1]) f.box(7.46+sign*1.52,.08,10.96,3.48,1.56,.18,chalk,sign*.48)
    const centre=elevation(end(1,2).point(4.8,.69),end(1,2).point(10.12,.69)).draw(b)
    for(const y of [2.88,7.13]) window(centre,2.66,y,2.07,2.33,near,0,stone)
    for(let k=-1;k<=1;k++) centre.face(2.66+k*.68,.1,9.37,.43,.58,glass)
    balcony(s,5.09,5.02,4.76,1.72,near,iron)
    steps(s,5.09,2.4,.85,5,flight)
    for(const u of [2.94,7.24]) s.pole(u,1.59,2.51,.115,5.02,stone)
  }
}

export function rebstockFacade(house) {
  const {egid,p,h}=house
  const plot=!egid && !house.v && plots.find(([x,z,n,height])=>p.length===n && h===height &&
    Math.hypot(x-p[0][0],z-p[0][1])<.02)
  if(!plot && !surveyed[egid]) return
  const id=egid??plot[4]
  const [color,tile,shutter,walls]=surveyed[egid]??plot.slice(5)
  const depth={weiher:10,irsee:10.3,villa:11.73,klara:9.4,garten:10,allee:11.7}[id]
  const eave=depth?h-(id==='weiher'?3.1:id==='garten'?1.51:2.56):h
  const frame=(a,c)=>elevation(p[a],p[c])
  const solids=[],labels=[]
  const wing=schuetzenWing(id,frame,solids)
  let flight
  function stairs(edge,u,w,top,n) {
    flight=stairway(solids,edge,n,i=>[u,.14+i*.28,w,.28,top*(n-i)/n])
    for(const sign of [-1,1]) solids.push({p:edge.rect(u+sign*(w/2-.055),n*.14,.052,n*.28),top:top+.95})
  }
  function solid(edge,u,w,d,top,base=0) {
    solids.push({p:edge.rect(u,d/2,w,d),top,base})
  }
  if(id==='weiher') {
    stairs(frame(7,0),4.65,1.63,.87,4)
    labels.push(frame(0,1).label(.55,.08,2.48,.36,.17,'37','houseNumber'))
    solid(frame(7,0),4.65,3.7,1.11,4.41,3.34)
  }
  if(id==='anbau') solid(frame(9,10),5.36,2.12,.79,2.92,2.76)
  if(id==='665397') {
    const e=frame(12,14)
    stairs(e,5.27,2.19,1.06,6)
    solid(e,5.27,4.52,1.86,5.82,4.74)
    for(const u of [3.2,4.32,6.22,7.34]) solids.push({p:e.rect(u,1.75,.14,.14),top:4.85})
  }
  if(id==='665401') {
    const edge=frame(2,5)
    stairs(edge,1.14,2.2,1.35,7)
    solid(edge,1.14,2.63,1.12,5.54,4.44)
    solid(edge,1.14,3.08,.59,16.96,7.63)
  }
  if(id==='villa') {
    solid(frame(1,2),7.46,5.34,.71,10.4)
    const e=frame(0,1)
    stairs(e,5.09,2.4,.85,5)
    solid(e,5.09,4.76,1.72,6,4.93)
    for(const u of [2.94,7.24]) solids.push({p:e.rect(u,1.59,.23,.23),top:5.02})
  }
  if(id==='baer') {
    const side=frame(0,1),front=frame(28,0)
    const lettering=side.label(2.63,.143,7.95,4.53,2.98,'Bär + Sohn','baer')
    lettering.labels[0].paint=ctx=>{
      ctx.fillStyle='#e8e5db'
      ctx.fillRect(0,0,512,96)
      ctx.fillStyle='#303738'
      ctx.font='bold 43px Arial'
      ctx.textAlign='center'
      ctx.scale(3.3,1)
      ctx.fillText('Bär +',78,40)
      ctx.fillText('Sohn',78,85)
    }
    const display=front.label(10.18,.168,2.91,5.61,.51,'Bär + Sohn   Sanitär','display')
    display.labels[0].paint=ctx=>{
      ctx.fillStyle='#384c52'
      ctx.fillRect(0,0,512,96)
      ctx.fillStyle='#f5f4e9'
      ctx.font='bold 69px Arial'
      ctx.fillText(display.labels[0].name,18,71,476)
    }
    labels.push(lettering,display)
    solids.push({p:side.rect(10.8,-4.6,16.6,8.35),top:13.78,base:12})
    for(const edge of [front,frame(26,27),elevation(p[0],side.point(8,0))])
      solid(edge,edge.length/2,edge.length,.62,3.45,3.25)
    solid(front,10.18,9.78,.8,10.1,3.48)
    solid(frame(24,25),4.49,6.8,1.31,10,3.09)
  }
  const balconies=new Map()
  for(const [a,c,n,levels] of walls) {
    if(!['ocker','block','loggien'].includes(id) || id==='loggien' && a!==9 ||
      id==='ocker' && a!==27) continue
    const edge=frame(a,c),w=edge.length/n
    const bays=id==='ocker'?[1]:[.5,n-.5]
    const width=id==='ocker'?w*1.92:w*.94
    const step=(eave-.64)/levels
    for(const bay of bays) solid(edge,bay*w,width,.66,eave-step+1.64,.55+step)
    balconies.set(a,{bays,width})
  }
  function* draw(b,house,lod) {
    const near=lod===0
    const start=b.positions.length
    if(house.v) survey(b,house,color,tile)
    else b.prism(p,-.045,eave,color,tile)
    b.plasterFrom(start)
    if(depth) roof(b,frame(...walls[0]),eave,h,depth,tile,id==='weiher')
    if(id==='665401') turret(b,frame(2,5))
    wing?.(b,lod)
    if(id==='baer') {
      const attic=frame(0,1).draw(b)
      attic.box(10.8,-4.6,12.8,16,7.9,1.65,0xdad9d2)
      attic.box(10.8,-4.6,13.69,16.6,8.35,.16,stone)
    }
    if(lod===2) return
    for(const [a,c,n,levels] of walls) {
      const edge=frame(a,c),w=edge.length,f=edge.draw(b)
      const timbered=id==='665385'
      const historic=id==='665397'||id==='665401'||id==='villa'
      const modern=!shutter && !historic && !['weiher','anbau'].includes(id)
      const store=id==='baer' && a!==23 && a!==24
      const base=store?3.46:historic?1.26:timbered?.93:.64
      const top=house.v ? Math.min(house.facades[a]||house.eave, timbered?6.56:historic?9.25:10) : eave
      const step=(top-base)/levels
      f.face(w/2,.026,base/2,w,base,id==='665401'?0x898e98:stone)
      f.box(w/2,.044,top-.17,w+.12,.23,.16,id==='irsee'?red:chalk)
      if(timbered) timber(f,w,near,a===6)
      if(historic) {
        for(const y of [base,base+step,top-.44]) f.box(w/2,.061,y,w,.195,.115,stone)
        if(id==='665397') for(const x of [.24,w-.24]) {
          f.face(x,.045,2.9,.48,4.1,stone)
          for(let i=0;i<8;i++) f.face(x,.046,5.34+i*.49,.48,.37,0xb77b5e)
        }
      }
      for(let i=0;i<n;i++) {
        const u=w*(i+.5)/n
        for(let j=0;j<levels;j++) {
          const y=timbered?2.77+2.72*j:base+step*(j+.49)
          if(id==='villa' && a===1 && i===2) continue
          if(!j && ((id==='665397' && a===12 && i===1)||(id==='villa' && a===0 && i===1)||
            (id==='weiher' && a===7 && i===1))) continue
          const door=!j && i===Math.floor(n/2) && (modern && !store && a===walls[0][0] || id==='klara' && a===0)
          const width=Math.min(w/n*(modern?.69:timbered?.46:.39),modern?2.19:1.53)
          const height=timbered?1.37:step*(historic?.55:.51)
          if(door) {
            f.face(u,.066,1.26,1.83,2.52,iron)
            f.face(u,.09,1.24,1.58,2.35,glass,true)
            f.face(u,.11,1.27,.064,2.39,stone)
          } else if(id==='weiher' && a===0 && j===0 && i>0) {
            f.box(u,.07,y,width+.14,.14,height+.14,stone)
            f.face(u,.15,y,width,height,0xdad9d6)
            if(near) for(let k=-3;k<=3;k++) f.face(u,.157,y+k*.176,width,.019,0xaaa9aa)
          } else window(f,u,y,width,height,near,shutter,historic?0xbcb7ae:chalk)
          if(historic && near && (id==='665397'||!j)) {
            for(const s of [-1,1]) f.box(u+s*width*.28,.11,y+height/2+.16,width*.58,.13,.13,stone,s*.28)
            f.face(u,.19,y+height/2+.24,.19,.26,chalk)
          }
        }
      }
      const row=balconies.get(a)
      if(row) for(let j=1;j<levels;j++) for(const bay of row.bays)
        balcony(f,bay*w/n,base+j*step,row.width,.63,near,id==='ocker'?0xb9b7b1:chalk)
      if(id==='irsee') for(let i=0;i<n;i++)
        f.face(w*(i+.5)/n,.052,top-.81,1.04,.4,iron)
      yield
    }
    decorate(b,house,id,near,flight)
  }
  return {street:'Rebstockplatz',id,draw,solids,labels}
}
