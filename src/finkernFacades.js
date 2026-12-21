import { ShapeUtils, Vector2 } from 'three'
import { elevation, survey, stairway } from './landmarks.js'

const chalk=0xf5f5ef, panel=0xe7ebec, iron=0x344251, glass=0x607888, slate=0x696968
const brick=0xe2c6a5, walnut=0x502d29, sill=0xb6b5ae, tile=0x765143
const quad=[0,1,2,0,2,3]

function window(f,u,y,w,h,near,blind=false) {
  f.face(u,.041,y,w+.18,h+.17,0xb5b6b1)
  f.face(u,.053,y,w+.12,h+.12,chalk)
  f.face(u,.065,y,w,h,glass,true)
  if(!near) return
  f.face(u,.079,y,.055,h,chalk)
  f.face(u,.08,y+h*.25,w,.052,chalk)
  f.face(u,.087,y-h/2-.104,w+.27,.094,sill)
  if(blind) {
    const rise=h*blind
    f.face(u,.084,y+h/2-rise/2,w,rise,0xa4abb0)
    for(let t=.09;t<rise;t+=.11) f.face(u,.093,y+h/2-t,w,.026,0x707880)
  }
}

// Die vier Loggien sind eigene Basisgrundrisse. Die Seiten bleiben offen.
// Die gleiche Konstruktion sitzt auch in der Aussparung am ersten Haus.
function balcony(batch,p,lod,index) {
  const near=lod===0
  for(let level=0;level<4;level++) {
    const y=.22+level*3.08
    batch.prism(p,y-.18,y,0xd2d4cd,0xb9b7aa)
    if(lod===2) continue
    for(let k=0;k<4;k++) {
      const a=p[k],b=p[(k+1)%4]
      const frame=elevation(a,b),w=frame.length,f=frame.draw(batch)
      f.box(.044,-.044,y+1.52,.11,.11,3.08,iron)
      if(b[1]<a[1]-1) continue // Rückwand am Haus
      f.box(w/2,0,y+1.01,w,.067,.065,iron)
      f.box(w/2,0,y+.075,w,.08,.09,iron)
      for(const reverse of [false,true]) {
        const face=reverse?elevation(b,a).draw(batch):f
        face.face(w/2,0,y+.45,w-.08,.66,reverse?0x71828a:0x98aeb4,true)
        if(near) for(let j=1,n=Math.ceil(w/1.22);j<n;j++)
          face.face(w*j/n,.012,y+.53,.049,.94,iron)
      }
      if(!near) continue
      f.face(w/2,.02,y+.78,w,.048,iron)
      if(b[1]-a[1]>1 && (level+index)%3===0) {
        f.box(w/2,-.24,y+.96,1.24,.37,.23,0x975844)
        f.foliage(w/2,-.24,y+1.14,.68,.22,.25,0x607c35)
      }
    }
  }
  if(lod===2) return
  // Die Storen rollen von der Hauswand zur langen Aussenkante aus.
  const front=p.findIndex((a,i)=>p[(i+1)%4][1]-a[1]>1)
  const frame=elevation(p[front],p[(front+1)%4]),w=frame.length,f=frame.draw(batch)
  f.box(w/2,0,12.52,w,.12,.1,iron)
  for(const u of [0,w]) f.box(u,-1.29,12.52,.1,2.66,.1,iron)
  for(const level of [2,3]) {
    const y=.08+3.08*(level+1), d=level===3?-.01:1.05
    if((level+index)%4===0) continue
    const n=near?19:1
    for(let i=0;i<n;i++) {
      const a=w*i/n,b=w*(i+1)/n
      const points=[[a,-2.38,y],[b,-2.38,y],[b,d,y-.57],[a,d,y-.57]]
      const color=i%2?chalk:0xefba66
      f.surface(points,quad,color)
      f.surface(points,quad,color,true)
      f.face((a+b)/2,d,y-.67,b-a,.21,color)
    }
  }
  if(index===0 || index===2) f.box(.48,-.13,11.42,.86,.17,2.05,0x5368a3)
}

// Die Giebel folgen dem First zwischen den beiden Traufen. An den gestuften
// Aussenkanten werden Wände und Dach mit denselben Höhen abgeschlossen.
function pitched(batch,p,ridge,axis,eave,peak,run,wall,roof) {
  const height=pt=>peak-Math.abs(pt[axis]-ridge)*(peak-eave)/run
  const top=pt=>[pt[0],height(pt),pt[1]]
  const start=batch.positions.length
  batch.prism(p,-.04,eave,wall,wall)
  batch.plasterFrom(start)
  const corners=[]
  for(let i=0;i<p.length;i++) {
    const a=p[i],b=p[(i+1)%p.length]
    corners.push(a)
    if((a[axis]-ridge)*(b[axis]-ridge)<0) {
      const t=(ridge-a[axis])/(b[axis]-a[axis])
      corners.push(a.map((x,j)=>x+(b[j]-x)*t))
    }
  }
  // Auch bei konkaven Rücksprüngen ausschliesslich innerhalb des Umrisses
  // triangulieren und die Dreiecke entlang des Firsts teilen.
  const outline=p.map(([x,z])=>new Vector2(x,z))
  for(const triangle of ShapeUtils.triangulateShape(outline,[])) {
    for(const sign of [-1,1]) {
      const roofPoints=[]
      for(let j=0;j<3;j++) {
        const a=p[triangle[j]],b=p[triangle[(j+1)%3]]
        if((a[axis]-ridge)*sign>=0) roofPoints.push(top(a))
        if((a[axis]-ridge)*(b[axis]-ridge)<0) {
          const t=(ridge-a[axis])/(b[axis]-a[axis])
          roofPoints.push(top(a.map((x,k)=>x+(b[k]-x)*t)))
        }
      }
      if(roofPoints.length>=3) batch.triangles(roofPoints,roofPoints.length===4?quad:[0,1,2],roof,true)
    }
  }
  for(let i=0;i<corners.length;i++) {
    const a=corners[i],b=corners[(i+1)%corners.length]
    batch.triangles([[a[0],eave,a[1]],top(a),top(b),[b[0],eave,b[1]]],quad,wall)
    const frame=elevation(a,b)
    const dy=height(b)-height(a)
    frame.draw(batch).box(frame.length/2,.054,(height(a)+height(b))/2,
      Math.hypot(frame.length,dy)+.05,.21,.165,roof,-Math.atan2(dy,frame.length))
  }
}

function* apartments(batch,{p,h},lod,index) {
  const near=lod===0
  const xs=p.map(q=>q[0]),lo=Math.min(...xs),hi=Math.max(...xs)
  pitched(batch,p,(lo+hi)/2,0,12.64,h,(hi-lo)/2,panel,slate)
  if(index===0) balcony(batch,corner(p),lod,0)
  if(lod===2) return
  for(let i=0;i<p.length;i++) {
    const a=p[i],b=p[(i+1)%p.length], frame=elevation(a,b),w=frame.length
    if(w<1.85) continue
    const f=frame.draw(batch),front=b[1]>a[1]+1 || b[0]<a[0]-1
    f.face(w/2,.017,.26,w,.52,sill)
    if(near && front) {
      for(let y=.56;y<12.6;y+=.235) f.face(w/2,.024,y,w,.026,0xc4cacc)
      for(const y of [2.75,2.98,3.21]) f.face(w/2,.03,y,w,.116,0x9da8b2)
      f.box(.064,.067,6.3,.105,.12,12.6,0x76818a)
    }
    const n=Math.max(1,Math.floor(w/2.9))
    for(let j=0;j<n;j++) for(let level=0;level<4;level++) {
      const u=w*(j+.5)/n,y=1.73+level*3.08
      const tall=front && (j+index)%2===0
      window(f,u,y,tall?1.39:1.26,tall?2.21:1.59,near && front,
        (index+i+j+level)%4===0?.97:level===2?.37:0)
      if(near && tall) {
        for(const rise of [-1.04,-.46]) f.face(u,.12,y+rise,1.57,.065,iron)
        for(const off of [-.75,0,.75]) f.face(u+off,.121,y-.75,.048,.6,iron)
      }
    }
    yield
  }
}

function corner(p) {
  return [p[5],p[4],[p[4][0]+.09,p[6][1]],p[6]]
}

function oldWindow(f,u,y,near,closed=false,w=1.04) {
  if(!closed) window(f,u,y,w,1.55,near)
  for(const side of [-1,1]) {
    const x=u+side*w*(closed?.26:.82)
    f.face(x,.103,y,w*.52,1.7,walnut)
    if(near) {
      f.face(x,.111,y,w*.42,1.54,0x341f20)
      for(let i=-6;i<=6;i++) f.face(x,.118,y+i*.112,w*.4,.067,0x58332e)
    }
  }
  if(near) f.box(u,.103,y-.88,w+.29,.23,.084,0xa69987)
}

function* villa(batch,house,lod,flight) {
  const {p}=house, near=lod===0
  const street=elevation(p[5],p[7]),court=elevation(p[2],p[5])
  const f=street.draw(batch),c=court.draw(batch)
  // Der vermessene Krüppelwalm bleibt erhalten. Nur der fehlende Quergiebel
  // sitzt auf der strassenseitigen Dachfläche über dem mittleren Fenster.
  survey(batch,house,brick,tile)
  f.face(6.06,.022,9.18,4.34,2.32,brick)
  f.surface([[3.89,.022,10.34],[6.06,.022,12.76],[8.23,.022,10.34]],[0,1,2],brick)
  for(const side of [-1,1]) {
    const u=6.06+side*2.17
    f.surface([[u,0,8.26],[u,0,10.34],[u,-2.08,10.34]],[0,1,2],brick,side<0)
    const roof=[[6.06,.51,12.96],[6.06,-4.5,12.96],[u+side*.43,-1.62,10.06],[u+side*.43,.51,10.06]]
    for(const reverse of [true,false]) f.surface(roof,quad,tile,reverse)
    f.box(6.06+side*1.3,.51,11.51,3.91,.16,.15,0x593a30,side*.84)
  }
  f.box(2.2,-3.55,12.74,.43,.47,1.87,0x574641)
  f.box(5.82,.652,7.59,13.56,.12,.13,0x513b30)
  if(lod===2) return
  for(const frame of [street,court,elevation(p[7],p[10]),elevation(p[1],p[2])]) {
    const g=frame.draw(batch),w=frame.length
    g.face(w/2,.032,.8,w,1.64,0xa7acb4)
    g.box(w/2,.052,1.61,w,.106,.084,0x98938b)
    g.box(.062,.092,3.84,.096,.106,7.69,0x564239)
    if(near) for(let y=1.78;y<7.65;y+=.17) g.face(w/2,.019,y,w,.014,0xd0b28e)
    const n=frame===court?0:frame===street?3:2
    for(let j=0;j<n;j++) {
      const u=w*(j+.5)/n
      g.face(u,.051,.87,1.19,.59,0x8c8f95)
      g.face(u,.066,.86,1.01,.47,0x374047,true)
      g.face(u,.08,.86,.04,.49,sill)
      for(const y of [3.52,6.47]) oldWindow(g,u,y,near,frame===street && j>0 && y>6,j===1 && frame===street?1.54:1.04)
    }
    yield
  }
  oldWindow(f,6.06,9.4,near,true,1.36)
  for(const u of [4.82,7.12]) for(const y of [3.52,6.47,9.29]) oldWindow(c,u,y,near,u>6 && y>8,.8)
  // Podest und gedeckter Eingang zum Garagenhof. Aufstieg parallel zur Wand.
  c.face(2.56,.08,2.82,1.32,2.47,walnut)
  c.face(2.56,.1,3.11,.91,1.45,glass,true)
  c.box(2.5,.87,.81,2.13,1.74,1.62,sill)
  c.box(2.5,.99,4.26,2.63,2.08,.16,walnut)
  for(const u of [1.5,3.49]) c.box(u,1.68,2.93,.1,.1,2.62,walnut)
  c.box(1.52,.89,2.89,.046,1.55,2.43,0x78665e)
  flight(c,0x898883)
  if(!near) return
  c.box(4.87,1.55,1.68,3,.049,.053,iron,.51)
  for(let i=0;i<5;i++) c.box(3.71+i*.58,1.55,1.88-i*.324,.048,.05,.91,iron)
  for(const u of [2.35,9.12]) f.box(u,-4.78,15.27,.035,.035,4.1,iron)
  // Ziegelfugen direkt auf die geneigten Dreiecke des Krüppelwalms legen.
  const vertices=house.v.map(v=>street.local(v))
  for(let i=0;i<house.roof.length;i+=3) {
    const points=house.roof.slice(i,i+3).map(j=>vertices[j])
    if(points.some(q=>q[1]<-5)) continue
    for(let y=7.77;y<13.52;y+=.29) {
      const ends=[]
      for(let j=0;j<3;j++) {
        const a=points[j],b=points[(j+1)%3]
        if((a[2]>y)===(b[2]>y)) continue
        const t=(y-a[2])/(b[2]-a[2])
        ends.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t+.026])
      }
      if(ends.length===2) {
        const [[x,v],[u,z]]=ends.sort((a,b)=>a[0]-b[0])
        f.surface([[x,v,y],[x,v-.026,y+.028],[u,z-.026,y+.028],[u,z,y]],quad,0x593e32)
      }
    }
  }
}

function* gardenHouse(batch,house,lod) {
  const {p,egid}=house
  if(egid) survey(batch,house,chalk,0x874f3e)
  else pitched(batch,p,(p[0][0]+p[3][0])/2,0,7.51,13,6.15,chalk,0x59433d)
  if(lod===2) return
  if(!egid) {
    const end=elevation(p[4],p[0]).draw(batch)
    end.box(8.28,-2.6,12.25,.56,.57,2.25,0x61554c)
  }
  const walls=egid?[[5,0,1],egid==='2753156'?[0,2,3]:[3,5,3]]:[[3,4,2],[4,0,3],[2,3,3]]
  for(const [a,b,n] of walls) {
    const frame=elevation(p[a],p[b]),f=frame.draw(batch)
    for(let j=0;j<n;j++) for(const y of [1.67,4.56])
      window(f,frame.length*(j+.5)/n,y,1.2,1.44,lod===0,j===1?.9:0)
    if(a===0 || !egid && a===4) for(const t of [.37,.55,.73])
      window(f,frame.length*t,egid?7.34:9.12,.87,1.15,lod===0)
    if(a===5 || !egid && a===4) {
      const u=frame.length*.59
      f.box(u,.91,3.1,3.04,1.91,.19,sill)
      f.box(u,1.8,3.69,3.01,.09,1.06,0xc4d6d9)
      for(const side of [-1,1]) {
        f.box(u+side*1.46,.92,3.69,.085,1.82,1.06,0xc4d6d9)
        f.box(u+side*1.46,1.85,2.11,.076,.086,4.26,iron)
      }
    }
    yield
  }
}

function* workshop(batch,{p},lod) {
  const g=elevation(p[4],p[7]),f=g.draw(batch)
  pitched(batch,p,(p[4][0]+p[7][0])/2,0,5.09,6.76,10.82,0xdad7cd,0x665956)
  if(lod===2) return
  // Hofseitiges Sektionaltor direkt neben dem Shop, am selben Werkstattbau.
  const edge=elevation(p[2],p[3]),yard=edge.draw(batch),door=edge.length-1.96
  yard.face(door,.04,1.89,3.52,4.06,iron)
  for(let j=0;j<7;j++) {
    const y=.205+j*.56
    yard.face(door,.065,y,3.32,.539,0x95a7ba)
    if(j>=3 && j<=5) for(const k of [-1,0,1])
      yard.face(door+k*1.094,.083,y,1.006,.455,j===5?glass:0x344253,true)
  }
  for(const s of [-1,1]) yard.face(door+s*.546,.096,1.05,.05,2.32,0xbcc7d1)
  yard.face(door,.096,2.216,1.14,.062,0xbcc7d1)
  yard.face(door+.426,.109,.947,.159,.042,iron)
  yard.box(door,.109,3.94,3.58,.19,.113,0xc9d0d8)
  f.face(g.length/2,.11,.4,g.length,.86,0x968f88)
  for(const u of [2.69,8.17,13.65,19.13]) {
    f.face(u,.132,2.23,4.51,4.27,0x733b2e)
    for(let k=-1;k<=1;k++) for(let j=0;j<2;j++)
      f.face(u+1.41*k,.15,2.37+j*1.26,1.31,1.16,glass,true)
  }
  if(lod===0) for(let y=.88;y<5;y+=.23) f.face(g.length/2,.119,y,g.length,.022,0xb4b0aa)
  yield
}

// Grundrisse ohne EGID nur bei passenden Eckpunkten, Höhe und Eckenzahl.
// Die Reihenfolge folgt dem Weg vom Fachwerkhaus zum Minervaweg.
const plots=[
  [-44.58,6.62,9,18,apartments],[-42.54,-8.22,9,18,apartments],
  [-36.61,-14.16,6,17,apartments],[-34.19,-23.24,11,17,apartments],
  [-29.65,-4.63,4,15,balcony],[-29.54,-6.98,4,14,balcony],
  [-24.77,-15.05,4,14,balcony],[-21.75,-22.16,4,15,balcony],
  [30.95,.27,8,9,workshop],[-1.55,-71.96,5,13,gardenHouse]
]

export function finkernFacade(house) {
  const {egid,p,h}=house,solids=[]
  const facade=draw=>({street:'Finkernweg',draw,solids})
  function solid(frame,u,v,w,d,top,base=0) {
    solids.push({p:frame.rect(u,v,w,d),top,base})
  }
  if(egid==='665337') {
    const court=elevation(p[2],p[5])
    solid(court,2.5,.87,2.13,1.74,4.35)
    const flight=stairway(solids,court,9,i=>[3.71+.29*i,.85,.292,1.45,(9-i)*.162])
    return facade((batch,house,lod)=>villa(batch,house,lod,flight))
  }
  if(egid==='2753155' || egid==='2753156') {
    const front=elevation(p[5],p[0])
    solid(front,front.length*.59,.93,3.04,1.88,4.24,3)
    for(const side of [-1,1]) solid(front,front.length*.59+side*1.46,1.85,.09,.09,3.1)
    return facade(gardenHouse)
  }
  if(egid || house.v || p[0][0]<-45 || p[0][0]>31 || p[0][1]<-73 || p[0][1]>7) return
  const i=plots.findIndex(([x,z,n,y])=>n===p.length && y===h && Math.hypot(p[0][0]-x,p[0][1]-z)<.02)
  if(i<0) return
  const draw=plots[i][4]
  if(i===0) solids.push({p:corner(p),top:12.6})
  if(draw===balcony) {
    house.h=12.6
    return facade(function* (batch,{p},lod) { balcony(batch,p,lod,i-3) })
  }
  if(draw===workshop) house.h=6.76
  if(draw===gardenHouse) {
    const g=elevation(p[4],p[0])
    solid(g,g.length*.59,.93,3.04,1.88,4.24,3)
    for(const side of [-1,1]) solid(g,g.length*.59+side*1.46,1.85,.09,.09,3.1)
  }
  return facade((b,building,lod)=>draw(b,building,lod,i))
}
