import fs from 'node:fs'
import { classifyRings } from '@mapbox/vector-tile'
import { tile,fromGrid } from './tiles.mjs'
import { box,inside,joinBuildings,signedArea } from './seams.mjs'
import roads from '../src/a7Roads.json' with { type:'json' }

const segments=lines=>lines.flatMap(p=>p.slice(1).map(([x,z],i)=>{
  const [a,b]=p[i],dx=x-a,dz=z-b
  return {a,b,dx,dz,n:dx*dx+dz*dz}
})).filter(s=>s.n>0)
const routes=segments([roads.outbound,roads.inbound])
const local=segments([...roads.scenery,...roads.south].map(r=>r.p))
function distance([x,z],lines) {
  let near=Infinity
  for(const {a,b,dx,dz,n} of lines) {
    const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/n))
    near=Math.min(near,(x-a-t*dx)**2+(z-b-t*dz)**2)
  }
  return Math.sqrt(near)
}
function relevant(p,margin) {
  if(Math.hypot(...p)<=1750) return false
  const d=distance(p,routes)
  return d<=240&&d>margin&&distance(p,local)>margin
}

// Die dünnen Querachsen sind in den Vektorkacheln gepuffert. Nur Brücken
// über der A7 selbst aufnehmen. Die Anschlussrampen in Müllheim und
// Kreuzlingen Süd kommen bereits aus a7Roads.
const bridges=[],bridgeWidths=[]
function bridge(p,kind) {
  const [x,z]=p[0],[u,v]=p.at(-1),ex=u-x,ez=v-z
  if(Math.hypot(x,z)<=1750||kind==='motorway') return
  if(!routes.some(({a,b,dx,dz})=>{
    const det=dx*ez-dz*ex
    if(!det) return false
    const s=((x-a)*ez-(z-b)*ex)/det,t=((x-a)*dz-(z-b)*dx)/det
    return s>=0&&s<=1&&t>=0&&t<=1
  })) return
  if(bridges.some(([a,b])=>String(a)===String(p[0])&&String(b)===String(p.at(-1)))) return
  bridges.push([p[0],p.at(-1)])
  bridgeWidths.push(({footway:3,minor:5,primary:10,secondary:8})[kind]??6)
}

const trees=new Map(),woods=new Map(),fragments=[]
function forest(rings) {
  const [l,t,r,b]=box(rings[0])
  for(let i=Math.floor(l/14);i<=Math.ceil(r/14);i++)
    for(let j=Math.floor(t/14);j<=Math.ceil(b/14);j++) {
      // Ortsfeste Streuung, auch auf beiden Seiten der Kachelnaht.
      const h=Math.imul(i,73856093)^Math.imul(j,19349663)
      const p=[14*i+(h&7)-3,14*j+((h>>>3)&7)-3]
      if(!inside(rings[0],p)||rings.slice(1).some(r=>inside(r,p))) continue
      if(relevant(p,12)) woods.set(String(p),p)
    }
}

for(const coords of roads.tiles) {
  const [x,y]=coords,{layers}=await tile(x,y)
  for(const name of ['transportation','landcover_pt','landcover','building']) {
    const layer=layers[name]
    const grid=q=>[x+q.x/layer.extent,y+q.y/layer.extent]
    const point=q=>fromGrid(grid(q))
    for(let i=0;i<(layer?.length??0);i++) {
      const f=layer.feature(i),{class:kind,render_height:h,brunnel}=f.properties
      if(name==='transportation'&&brunnel==='bridge') {
        for(const line of f.loadGeometry()) bridge(line.map(point),kind)
      } else if(name==='landcover_pt'&&kind==='tree') {
        for(const path of f.loadGeometry()) for(const p of path.map(point))
          if(relevant(p,10)) trees.set(String(p),p)
      } else if(name==='landcover'&&kind==='wood') {
        for(const rings of classifyRings(f.loadGeometry())) forest(rings.map(r=>r.map(point)))
      } else if(name==='building'&&h>0&&!['roof','underground','construction'].includes(kind)) {
        for(const [outer] of classifyRings(f.loadGeometry()))
          fragments.push({tile:coords,p:outer.slice(0,-1).map(grid),h})
      }
    }
  }
}

// Näherung für die ferne Silhouette. Das Rechteck mit kleinster Fläche
// über alle Fassadenrichtungen verwenden und die lange Kante ausrichten.
function footprint(p,h) {
  let area=Infinity,result
  for(let i=0;i<p.length;i++) {
    const [x,z]=p[i],[a,b]=p[(i+1)%p.length]
    const angle=Math.atan2(b-z,a-x),c=Math.cos(angle),s=Math.sin(angle)
    const [l,t,r,d]=box(p.map(([u,v])=>[u*c+v*s,v*c-u*s]))
    const w=r-l,depth=d-t
    if(w*depth>=area) continue
    area=w*depth
    const u=(l+r)/2,v=(t+d)/2
    result=[u*c-v*s,u*s+v*c,Math.max(w,depth),Math.min(w,depth),h,angle+(depth>w?Math.PI/2:0)]
  }
  return result.map((v,i)=>Number(v.toFixed(i===5?4:2)))
}
const buildings=[]
for(const {p,h} of joinBuildings(fragments)) {
  const ring=p.map(fromGrid)
  if(Math.abs(signedArea(ring))<25) continue
  const b=footprint(ring,h)
  if(relevant(b.slice(0,2),10+Math.hypot(b[2],b[3])/2)) buildings.push(b)
}

const crossings=segments(bridges)
for(let i=0;i<bridges.length;i++) {
  const [[x,z],[a,b]]=bridges[i]
  if(crossings.some((line,j)=>j!==i&&distance([(x+a)/2,(z+b)/2],[line])<7))
    bridgeWidths[i]=6
}
const visible=p=>distance(p,crossings)>6
const single=[...trees.values()].filter(visible)
const woodland=[...woods.values()].filter(p=>visible(p)&&
  !single.some(([x,z])=>(x-p[0])**2+(z-p[1])**2<25))
const data={source:roads.source,origin:roads.origin,tiles:roads.tiles,
  trees:single,woods:woodland,buildings,bridges,bridgeWidths}
const json=JSON.stringify(data)+'\n'
fs.writeFileSync('src/a7Scenery.json',json)
console.log({trees:data.trees.length,woods:data.woods.length,buildings:buildings.length,
  bridges:bridges.length,bytes:Buffer.byteLength(json)})
