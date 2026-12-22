import { randomSequence } from './geometry.js'

export const extraLandmarkEgids = new Set(['665390','664875'])

const metal=0x545e61, dark=0x333c3d, glass=0x58727a, trim=0xe9e7d9
const hedge=0x637942, wood=0x795c45, paving=0xaaa39b

// u follows the surveyed facade, v points outwards, y is height.
export function elevation(a,b) {
  const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz)
  const c=dx/length,s=dz/length,yaw=Math.atan2(s,-c)
  const point=(u,v)=>[a[0]+c*u+s*v,a[1]+s*u-c*v]
  const rect=(u,v,w,d)=>[[u-w/2,v-d/2],[u+w/2,v-d/2],[u+w/2,v+d/2],[u-w/2,v+d/2]]
    .map(q=>point(...q))
  const local=([x,y,z])=>[(x-a[0])*c+(z-a[1])*s,(x-a[0])*s-(z-a[1])*c,y]
  function draw(b) {
    const box=(u,v,y,w,d,h,color,tilt=0)=>{
      const [x,z]=point(u,v)
      b.box(x,y,z,w,h,d,color,yaw,tilt)
    }
    const face=(u,v,y,w,h,color,glazed=false)=>{
      const [x,z]=point(u,v)
      if(glazed && b.glass) b.glass(x,y,z,w,h,color,yaw)
      else b.face(x,y,z,w,h,color,yaw)
    }
    const pole=(u,v,y,r,h,color)=>{
      const [x,z]=point(u,v)
      b.pole(x,y,z,r,h,color)
    }
    const foliage=(u,v,y,w,h,d,color,kind)=> {
      const [x,z]=point(u,v)
      b.plant(x,y,z,w,h,d,color,yaw,kind)
    }
    const oval=(u,v,y,w,h,d,color)=>{
      const [x,z]=point(u,v)
      b.oval(x,y,z,w,h,d,color,yaw)
    }
    const hedge=(u,v,y,w,d,h,color)=>{
      const [x,z]=point(u,v)
      b.hedge(x,y,z,w,h,d,color,yaw)
    }
    const surface=(points,indices,color,reverse=false)=>{
      b.triangles(points.map(([u,v,y])=>{const [x,z]=point(u,v);return [x,y,z]}),indices,color,reverse)
    }
    function tread(step,color,detail) {
      const start=b.positions.length
      const {u,v,w,d,top}=step
      box(u,v,top/2,w,d,top,color)
      detail?.(step)
      b.groundFrom(start,step)
    }
    return {box,face,pole,foliage,oval,hedge,surface,tread}
  }
  function label(u,v,y,w,h,name,kind) {
    const [x,z]=point(u,v)
    return {x,z,kind,labels:[{name,yaw,y,w,h}]}
  }
  return {length,point,rect,local,draw,label}
}

// Von oben nach unten. Grundriss und Höhe jeder Stufe werden sowohl
// beim Laden der Kollisionen als auch für die Darstellung verwendet.
export function stairway(solids,frame,n,layout) {
  const steps=Array.from({length:n},(_,i)=>{
    const [u,v,w,d,top]=layout(i)
    return {p:frame.rect(u,v,w,d),u,v,w,d,top,step:true}
  })
  const foot=frame.point(steps.at(-1).u,steps.at(-1).v)
  for(const s of steps) {
    s.foot=foot
    s.fraction=s.top/steps[0].top
    solids.push(s)
  }
  return (f,color,detail)=>{
    for(const step of steps) f.tread(step,color,detail)
  }
}

export function survey(b,{v,wall,roof},facade,tile) {
  if(typeof facade==='number') b.triangles(v,wall,facade)
  else for(let i=0;i<wall.length;i+=3) {
    const triangle=wall.slice(i,i+3)
    b.triangles(v,triangle,facade(triangle.map(index=>v[index])))
  }
  b.triangles(v,roof,tile)
  b.triangles(v,roof,tile,true)
}

function window({box,face},u,v,y,w,h,frame=trim,cells=2,shutter=0,slats=0) {
  face(u,v+.025,y,w+.11,h+.12,dark)
  face(u,v+.03,y,w,h,frame)
  face(u,v+.04,y,w-.13,h-.13,glass,true)
  for(let i=1;i<cells;i++) face(u+w*(i/cells-.5),v+.047,y,.05,h-.09,frame)
  box(u,v+.065,y-h/2-.045,w+.17,.18,.085,frame)
  if(shutter) {
    const height=h*(slats ? .88 : .47)
    face(u,v+.052,y+(h-height)/2,w-.1,height,shutter)
    for(let i=1;i<=slats;i++)
      face(u,v+.058,y+h/2-i*height/(slats+1),w-.12,.026,0x4b3439)
  }
}

function garden({hedge:trimmed,foliage},u,v,w,d,h,near) {
  trimmed(u,v,h*.44,w,d,h*.88,hedge)
  if(!near) return
  const n=Math.ceil(w/.72)
  for(let i=0;i<n;i++) foliage(u+w*((i+.5)/n-.5),v,h*.78,w/n*.67,h*.28,d*.59,
    [0x738749,0x688044,0x7e8d50][i%3])
}

function bench({box},u,v,w,color=wood) {
  for(const side of [-1,1]) box(u+side*w*.37,v,.225,.095,.37,.45,metal)
  for(const offset of [-.14,0,.14]) box(u,v+offset,.47,w,.135,.064,color)
  for(const y of [.68,.84]) box(u,v-.235,y,w,.068,.115,color)
  for(const side of [-1,1]) box(u+side*w*.37,v-.22,.65,.073,.073,.46,metal)
}

function timetable({box,pole},u,v) {
  pole(u,v,.64,.045,1.28,metal)
  box(u,v,1.09,.59,.096,.74,metal)
  box(u,v+.052,1.09,.545,.015,.69,0xf1eee3)
  box(u,v+.062,1.383,.55,.012,.10,0xe5ae35)
  for(let i=0;i<7;i++) box(u-.03,v+.063,1.25-i*.064,.36,.011,.014,0xa5aa9c)
}

// Flache Beläge direkt in die Bodenkachel zeichnen. So gibt es keine
// zweite Fahrfläche zwischen Gebäude und Strasse.
function pavingLayer(areas) {
  return ctx=>{
    for(const [p,color] of areas) {
      ctx.beginPath()
      for(const q of p) ctx.lineTo(...q)
      ctx.fillStyle='#'+color.toString(16).padStart(6,'0')
      ctx.fill()
    }
  }
}

function obstacles(frame,rectangles,local=false,step=false) {
  return (world,release)=>{
    for(const [u,v,w,d,top,bottom] of rectangles)
      release.push(world.add(frame.rect(u,v,w,d),top,bottom,local,step))
  }
}

function weiherstrasse(building,stop) {
  const {p}=building
  const shop=elevation(p[17],p[20]),entry=elevation(p[13],p[15])
  const stopU=shop.local([stop.pt[0],0,stop.pt[1]])[0]
  const wine=0x80404c, plaster=0xd9d5ca, canopy=0x9e4e52
  const awning=[[4.6,1.18,.11,.11,2.39],[6.57,1.18,.11,.11,2.39],[5.59,.62,2.32,1.45,2.98,2.28]]
  const plaza=[[5.8,1.4,5.65,1,.52],[10.95,1.65,4.1,.83,.68],
    [stopU-1.62,4.45,1.63,.43,.88],[stopU+.18,4.38,.59,.19,1.46],[stopU+.93,4.38,.48,.36,1.09]]
  const guard=obstacles(shop,plaza,true),entryGuard=obstacles(entry,awning)
  const steps=Array.from({length:4},(_,i)=>[2.48,1.29-i*.31,1.54,.33,.14*(i+1)])
  const deck=[[1.58,.26],[6.35,6.2]]
  const stepGuard=obstacles(shop,steps,false,true)
  const labels=[entry.label(6.89,.103,2.12,.25,.16,'46','number')]
  function* draw(b,lod) {
    const near=lod===0
    survey(b,building,plaster,0x645a50)
    const face=shop.draw(b),door=entry.draw(b)
    const {box}=face
    for(const [u,w] of [[3.05,1.61],[5.1,1.73],[7.45,1.85]]) {
      window(face,u,.012,1.71,w,2.19,wine,2,u===7.45?0x725661:0,near?10:0)
      face.face(u,.063,1.02,w-.15,.68,0x7c3948)
    }
    face.face(3.22,.071,1.86,.86,1.14,0x739aa4)
    face.face(5.13,.071,1.89,.92,1.15,0x8caaa9)
    window(door,5.58,.053,1.21,1.72,2.31,wine)
    for(const [u,y] of [[1.75,1.23],[5.59,4.12],[1.75,6.67],[5.59,6.74]])
      window(door,u,.01,y,1.08,1.43,wine,1,0x864452,near?10:0)
    for(const [i,u] of [3.2,5.18,7.48,11.4,13.72].entries()) {
      for(const y of [4.1,6.72])
        window(face,u,.015,y,i===1?.98:1.09,i===1?.83:1.58,wine,2,i===1?0:0x874957,near?11:0)
    }
    for(const u of [.22,9.48,14.37]) face.pole(u,.055,4.27,.039,8.54,0x837e74)
    door.pole(7.43,.06,4.28,.044,8.56,0x837e74)
    face.face(7.26,.026,2.95,14.49,.031,0xb1aaa0)
    for(const [i,u] of [4.6,6.57].entries()) door.box(u,1.18,1.18,.109,.109,2.36,i?0x8e484e:canopy)
    const roof=[[4.43,1.35,2.28],[5.59,1.35,2.94],[6.75,1.35,2.28],
      [4.43,-.01,2.28],[5.59,-.01,2.94],[6.75,-.01,2.28]]
    const roofFaces=[0,1,4,0,4,3,1,2,5,1,5,4]
    door.surface(roof,roofFaces,canopy,true)
    door.surface(roof,roofFaces,canopy)
    door.box(5.59,1.37,2.29,2.31,.075,.11,canopy)
    door.box(5.59,1.37,2.57,.08,.076,.55,canopy)
    for(const slope of [-1,1]) door.box(5.59+slope*.57,1.38,2.6,1.32,.085,.12,canopy,slope*.52)
    if(lod===2) return
    yield
    // Das Podest endet seitlich an der Treppe.
    for(const [u,w] of deck) box(u,.61,.27,w,1.22,.54,paving)
    for(const [u,v,w,d,h] of steps) box(u,v,h/2,w,d,h,0xa29f94)
    for(const u of [1.64,3.32]) {
      for(const [v,y] of [[.22,.56],[1.46,.14]]) face.pole(u,v,y+.44,.026,.88,metal)
      face.surface([[u,1.46,.98],[u,.22,1.44],[u,.22,1.38],[u,1.46,.92]],
        [0,1,2,0,2,3],metal)
    }
    const outside=b.positions.length
    for(const [u,v,w,d,h] of plaza.slice(0,2)) garden(face,u,v,w,d,h,near)
    bench(face,stopU-1.62,4.45,1.63,0xa7ada8)
    timetable(face,stopU+.18,4.38)
    face.pole(stopU+.93,4.38,.45,.043,.9,metal)
    box(stopU+.93,4.38,.91,.48,.36,.36,0xf4c523)
    box(stopU+.93,4.575,.99,.29,.015,.045,dark)
    b.groundFrom(outside)
  }
  return {draw,labels,obstacles(world,release) {
    guard(world,release)
    entryGuard(world,release)
    stepGuard(world,release)
    for(const [u,w] of deck) release.push(world.add(shop.rect(u,.61,w,1.22),.54))
  },extent:shop.rect(5,2.6,22,7)}
}

function thaiExpress(building) {
  const {p}=building
  // The shop faces Konstanzerstrasse. The recessed tower follows the side street.
  const front=elevation(p[0],p[2]),side=elevation(p[2],p[3])
  // Local swisstopo centre line along the stop. Positive offsets enter the near lane.
  const road=elevation([332.84,57.43],[349.87,67.03])
  const walkway=[front.point(9,5),front.point(16,5),road.point(5,4.4),road.point(11.7,4.4)]
  const areas=[
    [front.rect(10.2,1.74,20.3,3.48),0xa9a69b],
    [front.rect(10.2,4.87,20.3,2.8),0xbbbab0],
    [front.rect(10.2,6.24,20.3,.09),0xd1cdc0],
    [front.rect(2.46,2.55,4.7,4.86),0x77797a],
    ...[.45,2.88,4.68].map(u=>[front.rect(u,2.96,.052,3.6),0xe1ded1]),
    [front.rect(18.36,.18,1.43,.36),0xa5a49c],
    [walkway,0xb5b3a9]
  ]
  const returnWall=elevation(side.point(20.54,-8.34),side.point(20.54,-19.44))
  const shopBand=0x52514d, yellow=0xd9c68a, cladding=0xc3c8c8
  const shelters=[[9.62,2.32,2.16,.51,.91],[6.23,2.47,.72,.22,1.75],
    [12.35,1.95,3.03,.67,.61],[4.18,2.4,2.2,.68,.8],[5.85,2.44,.12,.12,2.84],
    [20.27,4.12,.32,.32,4.8]]
  const furniture=obstacles(front,shelters,true)
  const guard=obstacles(front,[[front.length/2,.4,front.length+.36,1.07,4.46,3.31]])
  const floors=[6.28,9.18,12.07,14.96,17.84]
  const balcony=obstacles(returnWall,floors.map(y=>[8.72,.38,3.05,.79,y-.25,y-1.15]))
  const labels=[
    front.label(15.58,.983,3.92,4.05,.79,'Thai Express','thai'),
    front.label(8.91,.96,3.9,1.94,.48,'SALON','salon'),
    {...front.label(5.85,2.44,2.5,1.43,.39,'Rebstockplatz','bus'),local:true}
  ]
  function* draw(b,lod) {
    const near=lod===0
    survey(b,building,points=>{
      const highest=Math.max(...points.map(q=>q[1]))
      if(highest<=4.5) return yellow
      const depth=Math.max(...points.map(q=>side.local(q)[1]))
      return depth>-15 && highest<19.1 ? cladding : 0xb8b5a5
    },0x666764)
    const f=front.draw(b),s=side.draw(b),r=returnWall.draw(b)
    f.box(front.length/2,.32,3.88,front.length+.46,1.144,1.14,shopBand)
    f.box(front.length/2,.9,4.465,front.length+.46,.045,.052,0xc6c5bc)
    s.box(side.length/2,.12,3.91,side.length,.42,1.08,shopBand)
    f.box(15.58,.913,3.92,4.12,.12,.85,0x9c303b)
    f.box(8.91,.901,3.9,2,.105,.50,shopBand)
    for(const [u,y,w,h,c] of [[18.36,1.44,1.39,2.69,2],[15.79,1.55,3.65,2.27,2],
      [12.9,1.72,1.36,1.54,1],[11.12,1.72,1.31,1.54,1],[8.88,1.53,2.25,2.14,2],
      [7.08,1.4,1.08,2.57,1],[4.98,1.43,1.03,2.44,2],[3.13,1.5,1.04,2.29,1]]) {
      window(f,u,.025,y,w,h,0xd4d7ce,c,u===8.88?0x737874:0,u===8.88&&near?13:0)
      if(u===18.36||u===15.79) f.face(u,.082,y+.6,w-.14,.08,0xd4d7ce)
    }
    f.box(18.05,.114,1.19,.045,.082,.45,metal)
    // Der untere Türrahmen reicht bis zur bündigen Schwelle.
    f.box(18.36,.06,.05,1.43,.055,.10,0xa5a49c)
    window(s,1.72,.24,1.74,2.65,1.91,trim,2)
    for(const u of [4.6,6.1,8.2])
      window(s,u,.245,2.49,.62,.43,trim,2)
    for(const u of [10.4,13,16.4])
      window(s,u,.22,1.88,.93,1.19,trim,2)
    yield
    const random=randomSequence(665390)
    // Joints and recessed-looking sliding windows follow the upper slab.
    for(const [i,y] of floors.entries()) {
      for(const u of [1.68,5.12,8.74]) window(f,u,.064,y,1.66,1.03,0xb1b8b7,2)
      s.face(10.24,-8.192,y+1.18,19.38,.047,0x929a9c)
      for(const [j,u] of [1.56,4.83,15.87,18.69].entries()) {
        window(s,u,-8.199,y,1.94,.99,0xb1b8b7,3,(i+j)%3===1?0x8b9292:0)
        if(near) s.face(u+1.76,-8.191,y,.032,2.85,0xa2a8a8)
      }
      s.face(10.325,-7.038,y+1.18,7.86,.041,0x929a9c)
      for(const u of [8.29,12.41]) {
        window(s,u,-7.041,y,1.92,1.07,0xb1b8b7,3,i%2?0x8c9493:0)
        if(near) s.face(u+1.78,-7.033,y,.032,2.85,0xa2a8a8)
      }
      for(const u of [1.46,4.95]) window(r,u,.006,y,1.38,1.03,0xb1b8b7,2)
      if(lod<2) {
        r.box(8.72,.38,y-1.05,3.05,.79,.18,0xc9cbc4)
        r.box(8.72,.76,y-.66,3.05,.059,.67,0x79868a)
        for(const u of [7.23,10.21]) r.box(u,.38,y-.66,.06,.78,.67,0x858e90)
      }
      yield
    }
    for(const y of [20.67,22.76]) for(const u of [8.29,12.41])
      window(s,u,-7.041,y,1.64,.83,0xb1b8b7,2)
    if(lod===2) return
    if(near) for(let i=0;i<210;i++) {
      const u=random()*front.length,y=3.37+random()*.98
      f.face(u,.904,y,.025+random()*.075,.014+random()*.034,
        [0x716f65,0x77776b,0x63645d,0x8d897c][i%4])
    }
    const outside=b.positions.length
    bench(f,9.62,2.32,2.16)
    timetable(f,6.23,2.47)
    f.pole(5.85,2.44,1.42,.059,2.84,metal)
    f.box(5.85,2.44,2.5,1.48,.109,.44,dark)
    for(const [u,v,w,d,h] of shelters.slice(2,4)) garden(f,u,v,w,d,h,near)
    f.pole(20.27,4.12,1.68,.16,3.36,wood)
    for(const [u,v,y,scale] of [[20.27,4.12,4.44,1.63],[21.04,4.41,3.92,1.31],[19.68,3.44,4.1,1.24]])
      f.foliage(u,v,y,scale,scale,scale,0x6c854c)
    b.groundFrom(outside)
  }
  return {draw,labels,paving:pavingLayer(areas),obstacles(world,release) {
    guard(world,release)
    furniture(world,release)
    balcony(world,release)
  },extent:[...front.rect(front.length/2,5.4,front.length+4,13),...walkway,...road.rect(10,2.15,3,1.2),...returnWall.rect(8.72,.38,3.05,.79)]}
}

function unterseestrasse(building) {
  const {p}=building
  const front=elevation(p[2],p[7]),left=elevation(p[0],p[2]),right=elevation(p[7],p[8])
  const siding=0xe1ddc8, green=0x647369, band=0x58655b, plinth=0x96948c, roof=0x574e46
  const fixtures=[[4.87,.54,4.77,1.08,9.29,3.76],
    [4.84,.96,4.91,1.12,9.33,9.11]]
  const labels=[front.label(9.45,.057,1.89,.17,.10,'13','houseNumber')]
  function* draw(b,lod) {
    const near=lod===0
    survey(b,building,siding,roof)
    const f=front.draw(b)
    for(const edge of [front,left,right]) {
      const e=edge.draw(b),n=edge.length
      e.face(n/2,.026,.59,n,1.22,plinth)
      e.box(n/2,.037,1.2,n,.11,.095,0xb1ae9f)
      if(near) for(let y=1.36;y<8.08;y+=.208)
        e.face(n/2,.029,y,n-.035,.018,0xbab7a4)
      for(const u of [.11,n-.11]) e.pole(u,.092,4.16,.037,8.32,metal)
    }
    f.box(4.87,.54,6.525,4.77,1.08,5.53,green)
    f.box(4.87,.54,3.77,4.84,1.14,.17,wood)
    for(const [u,root,tip] of [[2.485,.02,1.08],[7.255,1.08,.02]]) {
      const side=elevation(front.point(u,root),front.point(u,tip)).draw(b)
      side.box(.53,-.195,3.54,1.04,.17,.18,wood,root<tip?.54:-.54)
      for(const y of [5.19,8.11]) window(side,.53,.009,y,.49,1.29,trim,1)
    }
    for(const y of [5.19,8.11]) window(f,4.87,1.085,y,1.57,1.66)
    if(near) for(let y=4;y<9.17;y+=.194) f.face(4.87,1.084,y,4.75,.018,band)
    for(const u of [1.49,4.86,8.59]) {
      window(f,u,.036,.65,.84,.40,0x858579,3)
      window(f,u,.035,2.63,1.06,1.55)
      if(u!==4.86) window(f,u,.036,5.63,1.06,1.63)
    }
    for(const edge of [left,right]) {
      const e=edge.draw(b),n=edge.length
      for(const [u,y] of [[n*.24,2.56],[n*.71,2.56],[n*.24,5.53],[n*.71,5.53],[n*.5,8.47]])
        window(e,u,.043,y,.93,1.38)
    }
    for(const [u,v,y] of [[1.7,-4.13,10.96],[8.85,-4.1,10.94]]) {
      f.box(u,v,y,.54,.61,1.33,0xa69c91)
      f.box(u,v,y+.67,.68,.73,.12,roof)
    }
    if(lod===2) return
    yield
    const outside=b.positions.length
    if(near) {
      for(let v=-7.82;v<1.88;v+=.27) f.box(-1.13,v,.002,2.09,.012,.006,0x87847b)
      for(const u of [-1.84,-1.49,-1.14,-.79,-.44]) f.box(u,-3.02,.001,.014,9.68,.006,0x8f8a80)
    }
    for(const y of [.26,.61]) f.box(4.87,1.94,y,9.76,.056,.078,dark)
    const spacing=near?.17:.32
    for(let u=.05;u<9.8;u+=spacing) {
      f.box(u,1.94,.458,.077,.084,.755,0x413e36)
      if(near) f.surface([[u-.038,1.99,.835],[u+.038,1.99,.835],[u,1.99,.909]],[0,1,2],dark,true)
    }
    for(const u of [.05,4.87,9.7]) f.box(u,1.94,.434,.125,.127,.862,dark)
    garden(f,1.31,1.15,2.24,.55,.66,near)
    garden(f,8.79,1.16,1.82,.52,.69,near)
    b.groundFrom(outside)
  }
  const fence=[4.87,1.94,9.97,.12,.84]
  const areas=[[front.rect(4.87,1.22,9.77,1.48),0x747d52],
    [front.rect(-1.13,-3.02,2.1,9.8),paving],[front.rect(10.6,-2.1,.98,8),paving]]
  return {draw,labels,paving:pavingLayer(areas),obstacles(world,release) {
    obstacles(front,fixtures)(world,release)
    obstacles(front,[fence,[1.31,1.15,2.24,.55,.66],[8.79,1.16,1.82,.52,.69]],true)(world,release)
  },extent:front.rect(4.65,-3.5,14,14)}
}

// Die bestehende Remise am Tankfeld behält Wände, First und Dachüberstand
// aus CityGML. Die beiden kurzen Hofseiten tragen die Garagentore.
export function garageFrontage({p}) {
  const gable=elevation(p[5],p[6]),side=elevation(p[4],p[5])
  const solids=[{p:side.rect(.55,.48,.95,.75),top:1.12,local:true}]
  function* draw(b,house,lod) {
    survey(b,house,0xe4daca,0x795546)
    const f=gable.draw(b)
    const timber=0x734732
    f.surface([[0,.055,4.63],[3.04,.055,6.15],[gable.length,.055,4.63]],[0,1,2],timber)
    for(const edge of [gable,side]) {
      const e=edge.draw(b),w=edge.length
      e.face(w/2,.054,3.79,w,1.72,timber)
      if(lod===2) continue
      const door=edge===gable?w/2:2.51,width=edge===gable?5.64:2.8
      e.face(door,.045,1.35,width+.17,2.78,0x9c9489)
      e.face(door,.073,1.29,width,2.64,0x453636)
      e.box(w/2,.09,2.95,w+.06,.18,.09,0x492e23)
      if(!lod) {
        for(let u=.09;u<w;u+=.156) {
          const top=edge===gable?6.13-Math.abs(u-3.04)*.5:4.32
          e.face(u,.077,(top+3)/2,.115,top-3,Math.floor(u*13)%3?0x89553d:0x6d4031)
        }
        for(let u=.15;u<width;u+=.15) e.face(door-width/2+u,.081,1.33,.017,2.52,0x302c2e)
        e.face(door,.095,1.27,.24,.043,metal)
      }
    }
    if(lod===2) return
    yield
    for(const u of [2.32,3.8]) window(f,u,.09,4.47,1.13,1.27,0x423534)
    const s=side.draw(b)
    s.pole(side.length-.14,.137,2.22,.071,4.44,metal)
    s.box(side.length/2,.65,4.29,side.length+.99,.14,.14,metal)
    const start=b.positions.length
    for(const u of [.3,.8]) {
      s.box(u,.48,.25,.46,.65,.5,0xa09683)
      s.foliage(u,.48,.7,.35,.42,.39,u<.5?0x58653c:0x7a8247)
    }
    b.groundFrom(start)
  }
  return {draw,solids}
}

function carWash(building) {
  const {p}=building
  // Die Strassenfront hat einen Versprung. Das Tor öffnet zum Hof.
  const street=elevation(p[1],p[2]),wing=elevation(p[3],p[5]),yard=elevation(p[12],p[0])
  const blue=0x125abc,cream=0xeeeae1,ochre=0xd39b69,cornice=0x90533d
  const labels=[
    yard.label(7.53,.15,3.12,4.13,.34,'SB-WASCHANLAGE','wash'),
    yard.label(7.52,1.04,3.83,3.25,.47,'TAMOIL','tamoil'),
    street.label(2.8,1.03,3.83,3.25,.47,'TAMOIL','tamoil')
  ]
  // Ein einziges L-förmiges Vordach mit gemeinsamer Aussenecke.
  const awning=[street.point(8,-.06),street.point(8,1.04),street.point(-1.1,1.04),
    yard.point(4.1,1.04),yard.point(4.1,-.06),street.point(.06,-.06)]
  function* draw(b,lod) {
    const s=yard.draw(b),f=street.draw(b)
    survey(b,building,ochre,0x774d41)
    b.slab(awning,3.485,.07,trim)
    b.prism(awning,3.555,4.105,blue,blue)
    for(const edge of [street,wing,yard]) {
      const e=edge.draw(b),n=edge.length
      e.box(n/2,.024,1.72,n,.16,3.5,cream)
      if(lod===2) continue
      for(const y of [3.45,6.58,10.26]) e.box(n/2,.057,y,n,.19,.105,cornice)
      const count=edge===wing?2:3
      for(let i=0;i<count;i++) for(const y of [5.22,8.43]) {
        const u=(i+.5)*n/count
        e.face(u,.043,y,1.31,1.91,cornice)
        window(e,u,.066,y,1,1.61,0xccc7ba)
        e.box(u,.13,y+.93,1.49,.23,.15,0x784937)
        if(!lod) e.face(u,.123,y+.38,.95,.053,cream)
      }
    }
    if(lod===2) return
    yield
    s.pole(10.36,.14,7.2,.066,6.21,0x98513b)
    s.pole(.19,.12,5.16,.054,10.32,metal)
    f.pole(.24,.78,1.75,.084,3.5,trim)
    // Sektionaltor, verglaste Felder, roter Abschluss und seitliche Steuerung.
    s.box(7.53,.135,1.445,4.28,.1,2.94,0x838889)
    for(let i=0;i<5;i++) for(let k=-1;k<=1;k++) {
      const u=7.53+k*1.38
      s.face(u,.194,.335+i*.565,1.31,.495,i?0x61707c:0x984845,i>0)
      if(!lod && i) s.face(u,.202,.56+i*.565,1.3,.026,0xabb2af)
    }
    s.box(4.89,.215,1.08,.64,.33,2.19,0xbebeb4)
    s.face(4.89,.39,1.46,.47,.84,metal)
    s.face(4.89,.4,1.67,.34,.21,0x86a2a1)
    s.face(5.04,.41,1.29,.07,.39,0xb23b32)
    window(s,3.57,.12,1.39,1.09,2.21,trim,1)
    for(const u of [1.63,4.25,6.16]) window(f,u,.134,1.68,1.62,1.78,trim,1)
    f.face(1.63,.21,1.67,1.07,1.32,0xcbc879)
    f.face(1.63,.22,1.95,1,.24,0x335371)
    f.face(3.75,.122,2.86,7.5,.06,0xae4645)
    // Orangefarbenes Gerät mit Aufhängung an der weissen Wand.
    s.box(1.72,.44,.78,.96,.68,1.62,0x45474b)
    s.box(1.72,.53,.55,.87,.62,1.02,0xe77438)
    s.face(1.72,.79,1.27,.74,.28,0xd68146)
    s.box(1.72,.47,1.61,1.05,.83,.12,dark)
    if(lod) return
    const hose=[[1.48,1.22],[1.24,1.27],[1.06,.82],[.89,.77],[.62,1.19],[.55,1.86]]
    for(let i=1;i<hose.length;i++) {
      const [a,y]=hose[i-1],[u,h]=hose[i]
      s.box((a+u)/2,.835,(y+h)/2,Math.hypot(a-u,y-h)+.033,.052,.052,dark,Math.atan2(y-h,u-a))
    }
    s.box(.55,.47,1.86,.1,.77,.14,dark)
    // Freistehender Aufsteller mit vereinfachter Grafik.
    s.box(7.92,.83,.055,.9,.54,.11,metal)
    s.box(7.92,.83,.75,.88,.082,1.34,trim)
    s.face(7.92,.88,1.26,.74,.13,0xb83737)
    for(let i=0;i<3;i++) {
      s.face(7.92,.88,1.04-i*.29,.68,.225,i===1?0x669cbc:0xe2b864)
      s.face(7.92,.89,1.04-i*.29,.48,.047,trim)
    }
  }
  return {draw,labels,obstacles(world,release) {
    release.push(world.add(awning,4.105,3.485))
    obstacles(street,[[.24,.78,.17,.17,3.5],[3.77,.08,7.54,.16,3.45]])(world,release)
    obstacles(yard,[[5.28,.09,10.56,.18,3.45],[1.72,.47,1.05,.83,1.67],
      [4.89,.22,.64,.34,2.18],[7.92,.83,.9,.54,1.42]])(world,release)
  },extent:[...awning,...yard.rect(5.28,.49,10.6,1.3)]}
}

export function createLandmark(building,places) {
  switch(building.egid) {
    case '665399': {
      const stop=places.find(p=>p.id===984750958)
      if(stop) return weiherstrasse(building,stop)
      break
    }
    case '665390': return thaiExpress(building)
    case '664875': return unterseestrasse(building)
    case '665395': return carWash(building)
  }
}

