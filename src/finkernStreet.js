import { elevation } from './landmarks.js'
import { widths } from './markings.js'
import { randomSequence } from './geometry.js'

// Lokales Meterraster entlang der langen Geraden. s wächst Richtung
// Minervaweg, d nach rechts. Die Fahrbahn folgt den importierten Knoten.
const origin=[-25.38,12.8], k=1/Math.sqrt(5)
const point=(s,d)=>[origin[0]+(s+2*d)*k,origin[1]+(d-2*s)*k]
const along=([x,z])=>((x-origin[0])-2*(z-origin[1]))*k
const side=([x,z])=>(2*(x-origin[0])+z-origin[1])*k
const half=widths.minor/2
const iron=0x51585a, zinc=0x9da3a2, white=0xf6f4e9
const start=-15.45,end=83

export function finkernAxis(roads) {
  const segments=new Set(roads.filter(({kind,p})=>kind==='minor' &&
    p.every(q=>along(q)>-21 && along(q)<112 && Math.abs(side(q))<7)))
  const knots=[...segments].map(({p:[a,b]})=>along(a)<along(b)?[a,b]:[b,a])
    .sort(([a],[b])=>along(a)-along(b))
  if(knots.length!==7 || knots.some(([a],i)=>i && String(a)!==String(knots[i-1][1])))
    throw Error('Finkernweg nach Kartenimport prüfen')
  function axis(s) {
    const [a,b]=knots.find(([,b])=>along(b)>=s)
    return side(a)+(side(b)-side(a))*(s-along(a))/(along(b)-along(a))
  }
  const path=[start,...knots.map(([a])=>along(a)).filter(s=>s>start && s<end),end]
  return {segments,axis,path:path.map(s=>point(s,axis(s)))}
}

export function finkernTrees(trees) {
  // Die bestehenden Instanzen bleiben erhalten. Kronen hinter der Hecke,
  // Stamm ausserhalb der Fahrbahn und der offenen Parknische.
  for(const [s,d,target,height] of [[4.98,-3.44,-5.7,8.6],[8,-7.72,-8.1,9.4],
    [17.18,-4.72,-5.42,11.6],[29.96,-2.62,-5.15,10.9],[45.77,-9.74,-9.74,9.9]]) {
    const tree=trees.find(q=>Math.abs(along(q)-s)<.02 && Math.abs(side(q)-d)<.02)
    if(!tree) continue
    const [x,z]=point(s,target)
    tree[0]=x
    tree[1]=z
    tree.height=height
    tree.species='Maple3'
  }
}

// Eigene Zeilen im vorhandenen Schilderatlas, ohne weitere Texturen.
function signFace(kind) {
  return ctx=>{
    ctx.scale(5.12,.96)
    ctx.fillStyle=kind==='parking'?'#15539f':'#f7f6ed'
    ctx.fillRect(0,0,100,100)
    ctx.strokeStyle=kind==='parking'?'white':'#283239'
    ctx.lineWidth=2
    ctx.strokeRect(2,2,96,96)
    ctx.textAlign='center'
    ctx.fillStyle='#202329'
    ctx.font='bold 18px Arial'
    if(kind==='parking') {
      ctx.fillStyle='white'
      ctx.font='bold 72px Arial'
      ctx.fillText('P',50,64)
      ctx.font='bold 13px Arial'
      ctx.fillText('Parkkarte E',50,81)
      ctx.fillText('unbeschränkt',50,94)
    } else if(kind==='arrows') {
      for(const x of [5,36,67]) {
        ctx.beginPath()
        for(const [dx,y] of [[0,50],[13,8],[28,8],[15,50],[28,92],[13,92]]) ctx.lineTo(x+dx,y)
        ctx.fill()
      }
    } else {
      const zone=kind==='zone',y=zone?59:39
      ctx.fillText(zone?'ZONE':'beidseitig',50,zone?21:91)
      ctx.beginPath()
      ctx.ellipse(50,y,37,31,0,0,Math.PI*2)
      ctx.strokeStyle='#cb2833'
      ctx.lineWidth=8
      if(zone) {
        ctx.font='bold 35px Arial'
        ctx.fillText('30',50,71)
      } else {
        ctx.fillStyle='#154d98'
        ctx.fill()
        ctx.moveTo(24,17)
        ctx.lineTo(76,61)
      }
      ctx.stroke()
    }
  }
}

function fixtures(add,owner,axis) {
  function sign(s,d,labels) {
    const [x,z]=point(s,d),yaw=-Math.atan(.5)
    owner(x,z).signs.push({kind:'traffic',x,z,labels:labels.map(([kind,y,w,h])=>
      ({yaw,y,w,h,paint:signFace(kind)}))})
    add(s,d,(b,lod)=>{
      if(lod<2) b.pole(x,1.39,z,.046,2.78,zinc)
    },.15,.15,3.18)
  }
  // Sockel am vorderen Ende der bestehenden Insel der Tamoil.
  const d=axis(4.25)+3.04
  sign(4.25,d,[['zone',2.81,.76,.94],['parking',1.78,.74,.84],['arrows',1.03,.89,.31]])
  add(4.25,d,(b,lod)=>{
    const f=elevation(point(4.25,d),point(4.25,d-1)).draw(b)
    f.box(0,0,.34,.93,.66,.69,0x89867b)
    if(lod===0) f.face(.37,.34,.44,.09,.29,0xb52833)
  },.68,.94,.7)
  for(const s of [12.7,54.95]) sign(s,axis(s)-2.56,[['ban',2.59,.51,.63]])

  for(const s of [-7,34.7,54.47]) {
    const d=axis(s)-2.65
    add(s,d,(b,lod)=>{
      if(lod===2) return
      const f=elevation(point(s,d),point(s,d-1)).draw(b)
      f.pole(0,0,2.41,.058,4.84,zinc)
      f.box(-.37,0,4.86,.87,.15,.094,zinc)
      f.box(-.88,0,4.85,.7,.32,.14,iron)
      f.box(-.88,0,4.78,.56,.28,.04,white)
    },.17,.17,4.94)
  }
  add(-1,-2.99,(b,lod)=>{
    const f=elevation(point(-1,-2.99),point(-1,-3.99)).draw(b)
    f.pole(0,0,.39,.143,.79,0xc6242d)
    if(lod!==0) return
    f.pole(0,0,.23,.153,.062,iron)
    f.pole(0,0,.76,.168,.128,0xe13333)
    f.box(.06,.09,.69,.15,.19,.16,zinc)
    f.box(0,0,.878,.11,.12,.098,0xb2262b)
  },.33,.34,.94)
  for(const s of [51.6,52.68,53.74]) {
    const d=-3.28
    add(s,d,(b,lod)=>{
      if(lod===2) return
      const f=elevation(point(s,d),point(s+1,d)).draw(b)
      if(s===52.68) {
        f.box(0,0,.64,1.16,.8,1.03,0x7d8984)
        f.box(0,0,1.18,1.23,.88,.088,zinc)
        for(const a of [-.44,.44]) f.box(a,0,.1,.13,.66,.2,iron)
      } else {
        f.pole(0,0,.44,.353,.86,zinc)
        f.pole(0,0,.89,.38,.07,0xc8c8bd)
        f.box(0,0,.96,.22,.06,.07,iron)
      }
    },s===52.68?1.16:.72,.8,s===52.68?1.22:1)
  }
}

function hedgeSection(batch,f,w,depth,h,lod,s,parking=false) {
  const rise=h+.058*Math.sin(s*5)
  if(lod===2) return f.box(0,0,h/2,w,depth,h,0x5e7639)
  const random=randomSequence(Math.round(s*100))
  const start=batch.positions.length
  const fine=parking && lod===0
  const count=lod===0?Math.ceil(w/(fine ? .24 : .5)):3
  const shades=fine
    ? [0x506e32,0x66883b,0x709342,0x85a14c,0x93ad56,0x85a14c,0x709342,0x66883b,0x506e32]
    : [0x43592b,0x587337,0x607d38,0x79954a,0x87a24f,0x769345,0x65843e,0x537337,0x3d5527]
  let last
  for(let j=0;j<=count;j++) {
    const u=w*(j/count-.5),top=rise+random()*.088
    const radius=depth/2,bulge=()=>radius+.12*random()
    // Nur an der Parknische die Schnittkante und die Enden abrunden.
    const r=radius*(j===0 || j===count ? .68 : 1)
    const edge=()=>r+.07*random()
    const profile=fine?[
      [-r*.84,0],[-edge(),.16+random()*.24],[-edge(),top*(.58+random()*.25)],
      [-r*.93,top-.09],[-r*.65,top],[r*.65,top],[r*.93,top-.09],
      [edge(),top*(.58+random()*.25)],[edge(),.16+random()*.24],[r*.84,0]
    ]:[[-radius*.86,0],[-bulge(),top*.24],[-bulge(),top*.76],
      [-radius,top*.94],[-radius*.69,top],[radius*.72,top],[radius,top*.94],
      [bulge(),top*.7],[bulge(),top*.25],[radius*.86,0]]
    const ring=profile.map(([v,y])=>[u,v,y])
    if(last) for(let t=1;t<ring.length;t++) {
      const color=shades[t-1]+Math.floor(random()*11)*0x010100
      f.surface([last[t-1],last[t],ring[t],ring[t-1]],[0,1,2,0,2,3],color,true)
    }
    if(!j || j===count) f.surface(ring,[0,1,8,0,8,9,1,2,7,1,7,8,2,3,6,2,6,7,3,4,5,3,5,6],0x587434,j===count)
    last=ring
  }
  batch.plasterFrom(start)
}

function gardens(add,axis) {
  // Wenige unterschiedlich hohe, abgeschrägte Segmente statt einzelner Blätter.
  function hedge(a,b,d,h,depth=1,parkingEnd) {
    const n=Math.ceil((b-a)/5)
    for(let i=0;i<n;i++) {
      const w=(b-a)/n,s=a+(i+.5)*w,z=axis(s)+d
      add(s,z,(batch,lod)=>{
        const frame=elevation(point(s,z),point(s+1,z)),f=frame.draw(batch)
        hedgeSection(batch,f,w,depth,h,lod,s,parkingEnd==='end' && i===n-1 || parkingEnd==='start' && i===0)
      },w,depth,h)
    }
  }
  hedge(3.28,40.3,-3.37,2.19,1.33,'end')
  hedge(56.3,79.8,-3.11,2.53,1.17,'start')
  hedge(61.4,65.2,3.44,1.48,1.38)
  add(-3.65,-4.06,(b,lod)=>{
    if(lod===2) return
    const f=elevation(point(-3.65,-4.06),point(-2.65,-4.06)).draw(b)
    for(let j=-5;j<=5;j++) {
      f.foliage(j*.46,.21*Math.sin(j*2),.37,.64,.43+.2*Math.cos(j),.65,j%2?0x739248:0x526f3a)
      if(lod===0) f.foliage(j*.4,-.57,.18,.49,.23,.42,0x859d42)
    }
  },5.2,1.56,.82)
  // Hinter den Stellplätzen bis zum Fussweg. Die linke Flanke greift
  // in die Querhecke, die freie Tiefe reicht für den ganzen Sportwagen.
  add(43.55,-8.98,(b,lod)=>{
    const frame=elevation(point(43.55,-8.98),point(44.55,-8.98))
    hedgeSection(b,frame.draw(b),8,.98,2.13,lod,43.55,true)
  },8,.98,2.13)
  for(const [s,d,w,h] of [[3.64,-6.52,5.32,2.15],[39.9,-6.15,5.78,2.13],[63.97,6.77,5.9,1.62]]) {
    add(s,d,(b,lod)=>{
      const frame=elevation(point(s,d),point(s,d+1))
      hedgeSection(b,frame.draw(b),w,.92,h,lod,s,s===39.9)
    },.92,w,h)
  }
  // Rosenbeet, geschnittener Bogen und Holztor.
  const gate=elevation(point(54.96,-3.93),point(55.96,-3.93))
  add(54.96,-3.93,(b,lod)=>{
    const f=gate.draw(b)
    for(const u of [-.92,.92]) f.box(u,0,1.04,.6,.98,2.08,0x44632d)
    f.box(0,0,2.14,2.41,.94,.51,0x547536)
    if(lod===2) return
    for(const y of [.19,.63]) f.box(0,0,y,1.29,.078,.096,0x473429)
    for(let i=-4;i<=4;i++) f.box(i*.14,-.064,.4,.104,.058,.81,0x503d32)
    if(lod===0) {
      for(let i=-3;i<=3;i++) f.foliage(i*.32,0,2.16+.06*Math.cos(i),.46,.34,.64,0x517132)
      for(const u of [-.92,.92]) for(let i=0;i<5;i++)
        f.foliage(u,-.3,.34+i*.41,.37,.52,.29,i%2?0x486d33:0x507138)
    }
  },[{p:gate.rect(0,0,2.43,1),top:.82},
    ...[-.92,.92].map(u=>({p:gate.rect(u,0,.6,1),top:2.4})),
    {p:gate.rect(0,0,2.43,1),top:2.4,base:1.88}])
  add(51.45,-7.12,(b,lod)=>{
    if(lod===2) return
    const f=elevation(point(51.45,-7.12),point(52.45,-7.12)).draw(b)
    for(const [u,v,h] of [[-.32,.25,1.28],[.19,.51,1.69],[.47,-.42,.89],[-.16,-.58,.72]]) {
      f.foliage(u,v,h*.47,.47,h*.55,.52,0x537737)
      if(lod===0) f.foliage(u-.12,v-.11,h*.72,.38,h*.32,.4,0x769249)
    }
  },1.57,1.92,1.52)
  add(52.88,-5.28,(b,lod)=>{
    if(lod===2) return
    const f=elevation(point(52.88,-5.28),point(53.88,-5.28)).draw(b)
    const random=randomSequence(5288)
    for(const u of [-1.56,-.81,.38,1.25]) {
      const h=.48+random()*.32
      f.foliage(u,.27,h*.83,.39,h,.42,0x385832)
    }
    for(let i=0;i<11;i++) {
      const u=-1.96+i*.36,v=-.24+random()*.2,h=.23+random()*.18
      f.foliage(u,v,h*.71,.4,h,.39,[0x547935,0x79934c,0x466931][i%3])
      if(lod!==0) continue
      f.foliage(u-.07,v-.23,.19,.25,.22,.21,0x638244)
      if(i%3===1) continue
      const y=h*1.7+.21
      f.box(u,v-.19,y-.16,.018,.018,.33,0x497036)
      for(const dx of [-.07,.045]) f.foliage(u+dx,v-.19,y+random()*.1,.085,.066,.08,
        i%2?0xd58289:0xe5aaac)
    }
  },4.1,1.2,.96)
  function fence(a,d,c,z) {
    const frame=elevation(point(a,d),point(c,z)),w=frame.length
    add((a+c)/2,(d+z)/2,(b,lod)=>{
      if(lod===2) return
      const f=frame.draw(b)
      for(const y of [.1,1.02]) f.box(w/2,0,y,w,.028,.032,zinc)
      for(let i=0,n=Math.ceil(w/2.6);i<=n;i++) f.box(w*i/n,0,.54,.046,.05,1.08,iron)
      if(lod!==0) return
      // Beidseitige Drahtstreifen mit abgeschnittenen Enden.
      for(let i=-.48;i<w;i+=.185) for(const dir of [-1,1]) {
        const x=Math.max(0,i),u=Math.min(i+.48,w)
        const y=t=>.56+dir*((t-i)/.48-.5)*.92
        const wire=[[x,0,y(x)],[x,0,y(x)+.012],[u,0,y(u)+.012],[u,0,y(u)]]
        for(const reverse of [true,false]) f.surface(wire,[0,1,2,0,2,3],0x929996,reverse)
      }
    },[{p:frame.rect(w/2,0,w,.07),top:1.07}])
  }
  fence(47.91,3.19,61.39,3.32)
  fence(47.91,3.19,50.82,8.74)
}

function garages(add) {
  // Nur die Lücke hinter dem Shop bis zur vorhandenen Werkstatt ausfüllen.
  const wall=elevation([-6.03,-18.18],[9.28,-18.18]),w=wall.length
  const p=wall.rect(w/2,-2.76,w,5.52)
  add(38,9,(b,lod)=>{
    b.prism(p,-.025,2.69,0xe1dcd0,0x928c80)
    if(lod===2) return
    const g=elevation([-6.03,-12.66],[-6.03,-18.18]).draw(b)
    g.box(2.76,0,2.59,5.58,.1,.19,0xa95f43)
    g.face(2.76,.017,.21,5.52,.46,0xbcb8ac)
    g.box(.23,.05,1.31,.092,.094,2.62,zinc)
    const f=wall.draw(b)
    f.box(w/2,0,2.59,w+.13,.16,.19,0xa95f43)
    for(let i=0;i<5;i++) {
      const u=(i+.5)*w/5
      f.face(u,.02,1.17,2.89,2.36,0x713d2c)
      f.face(u,.038,1.13,2.71,2.22,i===2?0x764934:0xb97d5c)
      if(lod===0) {
        for(let j=-9;j<=9;j++) f.face(u+j*.137,.05,1.13,.027,2.21,0x673929)
        f.box(u,.08,1.01,.28,.07,.054,iron)
        f.face(u,.054,2.05,.2,.094,white)
      }
    }
  },[{p,top:2.69}])
}

export function finkernStreet(roads,owner) {
  const lane=finkernAxis(roads),{axis}=lane
  function add(s,d,draw,w,depth,top) {
    const cell=owner(...point(s,d))
    cell.streetObjects??=[]
    const solids=Array.isArray(w)?w:w?[{p:elevation(point(s,d),point(s+1,d)).rect(0,0,w,depth),top}]:[]
    cell.streetObjects.push({draw,solids})
  }
  fixtures(add,owner,axis)
  gardens(add,axis)
  const [x,z]=[-6.096,-15.8]
  owner(x,z).signs.push({kind:'traffic',x,z,labels:[{yaw:-Math.PI/2,y:1.94,w:.5,h:.62,paint:signFace('ban')}]})
  garages(add)
  markings(add,axis)
  return lane
}

function markings(add,axis) {
  function line(b,s,d,u,v,width,color,y=-.004) {
    const [x,z]=point(s,d),[a,c]=point(u,v),length=Math.hypot(a-x,c-z)
    b.strip({x:(x+a)/2,z:(z+c)/2,ux:(a-x)/length,uz:(c-z)/length,width,length,color,y})
  }
  for(const side of [-1,1]) for(let a=start;a<end;a+=4) {
    const stop=Math.min(end,a+4),offset=half*side
    add(a,axis(a)+offset,(b,lod)=>{
      if(lod===2) return
      for(let s=a;s<stop;s+=.5) {
        const u=Math.min(stop,s+.5),d=axis(s)+offset,v=axis(u)+offset
        line(b,s,d,u,v,.212,side<0?0xb39881:0xcac4b6)
        line(b,s,d-.122*side,u,v-.122*side,.039,0x716b64)
        if(lod===0) line(b,s,d-.107,s,d+.107,.023,0x797267,.001)
      }
    })
  }
  add(4.6,axis(4.6),(b,lod)=>{
    if(lod===2) return
    for(const [s,c] of [[4.48,white],[4.73,0x4b78ad]])
      line(b,s,axis(s)-2.12,s,axis(s)+2.12,.21,c)
  })
  add(23,axis(23),(b,lod)=>{
    if(lod===2) return
    for(const [offset,digit] of [[-.46,[[0,0],[.57,0],[.72,.23],[.72,.76],[.56,.96],[.72,1.15],[.72,1.7],[.57,1.93],[0,1.93]]],
      [.46,[[.14,0],[.58,0],[.72,.23],[.72,1.7],[.58,1.93],[.14,1.93],[0,1.7],[0,.23],[.14,0]]]]) {
      const d=axis(23)+offset-.36
      for(let i=1;i<digit.length;i++) {
        const [x,y]=digit[i-1],[u,v]=digit[i]
        line(b,24-y,d+x,24-v,d+u,.16,white)
      }
      if(offset<0) line(b,23.04,d+.12,23.04,d+.56,.16,white)
    }
  })
  for(const [s,offset] of [[-6,1.36],[1,-.74],[21,3.58],[41,3.91],[51,-1.39],[68,.6]]) {
    const d=axis(s)+offset
    add(s,d,(b,lod)=>{
      if(lod!==0) return
      const [x,z]=point(s,d)
      b.pole(x,-.012,z,.35,.026,0x534e49)
      b.pole(x,-.007,z,.304,.025,0x86817a)
      for(let j=-3;j<=3;j++) {
        const r=Math.sqrt(.27**2-(j*.07)**2)
        b.strip({x:x+j*.07,z,ux:0,uz:1,width:.029,length:2*r,y:.009,color:iron})
      }
    })
  }
  for(const s of [-8.3,9,28,43.64,62]) {
    add(s,axis(s),(b,lod)=>{
      if(lod!==0) return
      const rand=randomSequence(Math.round(s*100))
      let d=axis(s)+rand()*1.8-.9
      for(let j=0;j<17;j++) {
        const v=d+(rand()-.5)*.23,u=s+j*.35
        line(b,u,d,u+.36,v,.022+rand()*.015,0x827971)
        if(j===6) line(b,u,d,u+.41,d+.39,.019,0x877e75)
        d=v
      }
    })
  }
  for(const s of [-1.2,20.6,39.8,59.3,77]) for(const dir of [-1,1]) {
    const d=axis(s)+dir*(half-.31)
    add(s,d,(b,lod)=>{
      if(lod!==0) return
      line(b,s-.28,d,s+.28,d,.34,iron)
      for(let j=-3;j<=3;j++) {
        const [x,z]=point(s+j*.067,d)
        b.strip({x,z,ux:2*k,uz:k,width:.038,length:.29,y:.001,color:0x232426})
      }
    })
  }
}

// Überlappende Kacheln zeichnen dieselben Konturen in Weltkoordinaten.
// Pflaster, Fugen, Risse und Hofspuren benötigen keine eigenen Meshes.
export function paintFinkern(ctx,{axis,path},grass,concrete) {
  ctx.save()
  ctx.lineCap='butt'
  const stroke=(p,width,color)=>{
    ctx.beginPath()
    for(const q of p) ctx.lineTo(...q)
    ctx.lineWidth=width
    ctx.strokeStyle=color
    ctx.stroke()
  }
  function polygon(coords,color) {
    ctx.beginPath()
    for(const q of coords) ctx.lineTo(...point(...q))
    ctx.fillStyle=color
    ctx.fill()
  }
  polygon([[-6.5,-2],[-6.5,-6.4],[-1.8,-10],[3,-8],[4,-9],[40,-8],[41,-1]],grass)
  polygon([[48,-1],[49,-8],[79,-6],[83,-1]],grass)
  polygon([[-6,1.8],[4,1],[4,9],[24,10],[32,7],[42,18],[49,18],[54,6],[49,2]],concrete)
  polygon([[47.85,2.61],[52.5,11.1],[63,8.91],[65.5,7],[65.5,2.51]],grass)
  for(const [a,b,d] of [[-1,3.1,-9],[40.29,51.23,-8],[65.5,76.2,5.67]]) {
    const edge=s=>axis(s)+Math.sign(d)*half
    polygon([[a,edge(a)],[a,d],[b,d],[b,edge(b)]],concrete)
    ctx.fillStyle='#5d703dcc'
    for(let s=a+.15;s<b;s+=.323)
      for(let t=2.57+Math.sign(d)*axis(s);t<Math.abs(d);t+=.323) {
        const [x,z]=point(s,Math.sign(d)*t)
        ctx.fillRect(x-.094,z-.094,.188,.188)
      }
  }
  stroke([point(54.95,-2),point(54.95,-7.1)],1.21,concrete)
  const random=randomSequence(665337)
  for(let i=0;i<36;i++) {
    const [x,z]=point(37+random()*9,3.44+random()*9)
    ctx.beginPath()
    ctx.ellipse(x,z,random()*1.2,.13+random()*.29,random()*4,0,Math.PI*2)
    ctx.fillStyle='#5b51461b'
    ctx.fill()
  }
  // Die letzten Meter des Belags gehen in die unveränderte Basiskarte über.
  const fade=ctx.createLinearGradient(...path[0],...path.at(-1))
  for(const [t,color] of [[0,'#b5aea100'],[.058,'#b5aea1cd'],[.92,'#b5aea1cd'],[1,'#b5aea100']])
    fade.addColorStop(t,color)
  stroke(path,2*half,fade)
  for(const sign of [-1,1]) {
    const points=path.map(q=>point(along(q),side(q)+sign*half))
    stroke(points,.29,'#726960')
    stroke(points,.2,sign<0?'#bc9e83':'#dfd7c3')
  }
  ctx.restore()
}
