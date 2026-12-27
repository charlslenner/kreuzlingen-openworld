import { CylinderGeometry } from 'three'
import { centre, project, rotation } from './area.js'
import { fieldHeight, roadDistance } from './a7Landscape.js'
import data from './a7Land.json' with {type:'json'}

const c=Math.cos(rotation),s=Math.sin(rotation)
const rows=new Map(),fields=new Map()
const key=(x,z)=>65536*x+z
for(const [j,i,text] of data.rows) {
  if(!rows.has(j)) rows.set(j,[])
  rows.get(j).push({i,text})
}

// Die Farbklasse liegt im LV95-Raster, die sichtbaren Dreiecke sind am
// Stationsmodell ausgerichtet. Beide Raster bleiben beim Fahren ortsfest.
export function landClass(x,z) {
  const u=x-centre[0],v=z-centre[1],row=rows.get(Math.floor((c*v-s*u)/data.step))
  if(row) {
    const r=Math.floor((c*u+s*v)/data.step)
    for(const {i,text} of row) if(r>=i&&r<i+text.length) return text[r-i]
  }
  return 'M'
}

const segments=[0,1,2,0,2,3]
function line(batch,a,b,width,color) {
  // Zwei dünne Bänder für das Drahtseil, auch von unten sichtbar.
  const [x,y,z]=a,[u,v,w]=b
  const ribbon=[[x,y-width,z],[x,y+width,z],[u,v+width,w],[u,v-width,w]]
  batch.triangles(ribbon,segments,color)
  batch.triangles(ribbon,segments,color,true)
  const top=[[x-width,y,z-width],[x+width,y,z+width],[u+width,v,w+width],[u-width,v,w-width]]
  batch.triangles(top,segments,color)
  batch.triangles(top,segments,color,true)
}
const steel=0x788085,iron=0x525b62
const brace=new CylinderGeometry(.9,1,1,3,1,true).toNonIndexed().rotateZ(-Math.PI/2)
function truss(batch,[x,y,z],[u,v,w],r,color) {
  const dx=u-x,dy=v-y,dz=w-z
  batch.shape(brace,(x+u)/2,(y+v)/2,(z+w)/2,Math.hypot(dx,dy,dz),r,r,color,
    -Math.atan2(dz,dx),Math.atan2(dy,Math.hypot(dx,dz)))
}
function mast(batch,x,y,z,angle) {
  const c=Math.cos(angle),s=Math.sin(angle)
  const pos=(u,h,v)=>[x+c*u+s*v,y+h,z-s*u+c*v]
  const levels=[[-1.6,2.65],[6,1.9],[13,1.16],[19,.81],[25,.52]]
  for(let i=1;i<levels.length;i++) {
    const [lo,r]=levels[i-1],[hi,w]=levels[i]
    for(const a of [-1,1]) for(const b of [-1,1]) {
      const bottom=pos(r*a,lo,r*b),top=pos(w*a,hi,w*b)
      truss(batch,bottom,top,.15,steel)
      truss(batch,bottom,a===b?pos(-w*a,hi,w*b):pos(w*a,hi,-w*b),.086,steel)
      truss(batch,top,a===b?pos(-w*a,hi,w*b):pos(w*a,hi,-w*b),.085,iron)
    }
  }
  for(const h of [19,25]) {
    batch.box(x,y+h,z,8.5,.24,.34,steel,angle)
    for(const sign of [-1,1]) {
      truss(batch,pos(sign*.58,h-2,0),pos(sign*4.1,h,0),.13,steel)
      batch.box(...pos(sign*4,h-.58,0),.24,1.14,.24,0x525f5b,angle)
    }
  }
}
function antenna(batch,x,y,z) {
  batch.pole(x,y+10,z,.25,23,0x8a939a)
  batch.box(x,y+17,z,2.1,.2,2.1,iron)
  for(let i=0;i<3;i++) {
    const a=i*2*Math.PI/3
    batch.box(x+.68*Math.sin(a),y+19,z+.68*Math.cos(a),.46,2.8,.26,0xdadbd3,a)
  }
  batch.pole(x,y+22,z,.08,3,0xd5c3b6)
  batch.box(x+2,y+.55,z+1,1.55,2.6,2.2,0x828980)
}

// Jeder Mast erscheint einmal. Die Leitungen folgen den kartierten
// Achsen. Bauweise, Aufhängung und Durchhang sind Modellannahmen.
function* utilityLines(store) {
  const nodes=[]
  let count=0
  function support(p) {
    const [x,z]=project(p)
    const match=nodes.find(f=>(x-f.x)**2+(z-f.z)**2<8**2)
    if(match) return match
    const y=fieldHeight(x,z)
    if(y===null||roadDistance(x,z)<5.5) return
    const node={x,z,y,angle:undefined}
    nodes.push(node)
    return node
  }
  for(const [a,b] of data.power) {
    if(++count%8===0) yield
    if(Math.hypot(a[0]-b[0],a[1]-b[1])<36) continue
    const p=support(a),q=support(b)
    if(!p||!q||p===q) continue
    const angle=Math.atan2(q.x-p.x,q.z-p.z)
    for(const node of [p,q]) if(node.angle===undefined) {
      node.angle=angle
      store(node.x,node.z,batch=>mast(batch,node.x,node.y,node.z,angle))
    }
    const length=Math.hypot(q.x-p.x,q.z-p.z),sag=Math.min(6.5,.027*length)
    const at=(f,h,d,r)=>[f.x+Math.cos(f.angle)*d*r,f.y+h,f.z-Math.sin(f.angle)*d*r]
    const turn=f=>Math.cos(f.angle-angle)<0?-1:1
    for(let i=0;i<6;i++) {
      const t=(i+.5)/6
      store(p.x+(q.x-p.x)*t,p.z+(q.z-p.z)*t,batch=>{
        for(const h of [17.9,23.9]) for(const d of [-4,4]) {
          const a=at(p,h,d,turn(p)),b=at(q,h,d,turn(q))
          const point=t=>a.map((v,j)=>v+(b[j]-v)*t-(j===1?4*sag*t*(1-t):0))
          line(batch,point(i/6),point((i+1)/6),.045,0x474c50)
        }
      })
    }
  }
  for(const item of data.masts) {
    const [x,z]=project(item),y=fieldHeight(x,z)
    if(y!==null&&roadDistance(x,z)>5) store(x,z,batch=>antenna(batch,x,y,z))
  }
}

// Blattgrenzen schneiden durch Wege und Bäche. Die vier Eckpunkte
// jedes Streifens an jeder betroffenen 8-m-Zelle separat beschneiden.
// Die sechs Schnittstufen teilen sich feste Arbeitsspeicher. Ein Polygon
// wird immer fertig geschrieben, bevor der nächste Streifen beginnt.
function polygon() {
  return {points:[],crossings:[]}
}
const xCut=polygon(),stripCut=polygon(),zCut=polygon(),cellCut=polygon(),sideCut=polygon()
function clip(points,x,z,n,{points:out,crossings}) {
  out.length=0
  let a=points.at(-1),count=0
  if(!a) return out
  let av=a[0]*x+a[1]*z-n
  for(const b of points) {
    const bv=b[0]*x+b[1]*z-n
    if((av<0)!==(bv<0)) {
      const t=av/(av-bv)
      const q=crossings[count++]??=[0,0]
      q[0]=a[0]+(b[0]-a[0])*t
      q[1]=a[1]+(b[1]-a[1])*t
      out.push(q)
    }
    if(bv>=0) out.push(b)
    a=b;av=bv
  }
  return out
}

const sections=[]
function drawSection(batch,section,ground,offset,color) {
  const n=section.length
  if(n<3) return
  if(!sections[n]) {
    const points=Array.from({length:n},()=>[0,0,0]),indices=[]
    for(let i=2;i<n;i++) indices.push(0,i-1,i)
    sections[n]={points,indices}
  }
  const {points,indices}=sections[n]
  for(let i=0;i<n;i++) {
    const [x,z]=section[i],y=ground(x,z)
    if(y===null) return
    const p=points[i]
    p[0]=x;p[1]=y+offset;p[2]=z
  }
  batch.triangles(points,indices,color)
}

function* index(size) {
  const entry=(i,j)=>{
    const id=key(i,j)
    if(!fields.has(id)) fields.set(id,{draw:[],paths:[]})
    return fields.get(id)
  }
  yield* utilityLines((x,z,fn)=>entry(Math.floor(x/size),Math.floor(z/size)).draw.push(fn))
  yield
  let count=0
  for(const [width,...line] of data.paths) {
    const way=line.map(project),w=width===0?.92:Math.abs(width)/2
    const bank=way.map(([x,z],i)=>{
      const a=way[Math.max(i-1,0)],b=way[Math.min(i+1,way.length-1)]
      const u=b[0]-a[0],v=b[1]-a[1],scale=w/(Math.hypot(u,v)||1)
      return [[x+v*scale,z-u*scale],[x-v*scale,z+u*scale]]
    })
    for(let k=1;k<way.length;k++) {
      const p=[bank[k-1][0],bank[k-1][1],bank[k][1],bank[k][0]]
      const l=Math.min(p[0][0],p[1][0],p[2][0],p[3][0])
      const r=Math.max(p[0][0],p[1][0],p[2][0],p[3][0])
      const t=Math.min(p[0][1],p[1][1],p[2][1],p[3][1])
      const b=Math.max(p[0][1],p[1][1],p[2][1],p[3][1])
      const [x,z]=way[k-1],dx=way[k][0]-x,dz=way[k][1]-z
      const piece={p,l,t,r,b,width,x,z,dx,dz,length:dx*dx+dz*dz}
      for(let i=Math.floor(l/size);i<=Math.floor(r/size);i++)
        for(let j=Math.floor(t/size);j<=Math.floor(b/size);j++) entry(i,j).paths.push(piece)
      if(++count%256===0) yield
    }
  }
}

let job,ready=false
export function prepareLand(size) {
  if(!ready) {
    job??=index(size)
    ready=job.next().done
  }
  return ready
}

export function besidePath(x,z,size,clearance) {
  while(!ready) prepareLand(size)
  const field=fields.get(key(Math.floor(x/size),Math.floor(z/size)))
  if(!field) return false
  for(const p of field.paths) {
    if(x<p.l-clearance||x>p.r+clearance||z<p.t-clearance||z>p.b+clearance) continue
    const u=x-p.x,v=z-p.z
    const t=Math.max(0,Math.min(1,(u*p.dx+v*p.dz)/p.length))
    if((u-t*p.dx)**2+(v-t*p.dz)**2<(clearance+(Math.abs(p.width)/2||.92))**2) return true
  }
  return false
}

export function drawLandmarks(batch,left,top,size,ground) {
  while(!ready) prepareLand(size)
  const field=fields.get(key(left/size,top/size))
  if(!field) return
  for(const fn of field.draw) fn(batch)
  for(const {p,l,t,r,b,width} of field.paths) {
    const color=width===0?0x547f84:width<0?0xb8aa8c:width<=3?0x908c7d:0x757876
    const offset=width===0?.045:width<0?.079:.11
    for(let x=Math.max(left,Math.floor(l/8)*8);x<Math.min(r,left+size);x+=8) {
      const strip=clip(clip(p,1,0,x,xCut),-1,0,-x-8,stripCut)
      if(strip.length<3) continue
      // Nur die Zellen zwischen den Z-Grenzen dieses Teilstreifens testen.
      let lo=b,hi=t
      for(const q of strip) {
        lo=Math.min(lo,q[1])
        hi=Math.max(hi,q[1])
      }
      for(let z=Math.max(top,Math.floor(lo/8)*8);z<Math.min(hi,top+size);z+=8) {
        // Die Fahrbahn liegt bereits höher als das Gelände. Ein
        // Filter am Zellenzentrum würde parallele Feldwege zerstückeln.
        const cell=clip(clip(strip,0,1,z,zCut),0,-1,-z-8,cellCut)
        if(cell.length<3) continue
        drawSection(batch,clip(cell,-1,-1,-x-z-8,sideCut),ground,offset,color)
        drawSection(batch,clip(cell,1,1,x+z+8,sideCut),ground,offset,color)
      }
    }
  }
}
