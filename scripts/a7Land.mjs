import fs from 'node:fs'
import jpeg from 'jpeg-js'
import { classifyRings } from '@mapbox/vector-tile'
import { box, inside, trim, snapSeams } from './seams.mjs'
import { tile, fromGrid, origin } from './tiles.mjs'
import roads from '../src/a7Roads.json' with {type:'json'}

// Geländestreifen in derselben Lage wie die A7-Achsen. Rasterplätze
// relativ zum Adresspunkt in LV95, gespeichert in Ost-/Süd-Richtung.
const step=8,width=1024,edge=width*2
const cells=new Map(),images=new Map(),snap=snapSeams()
const key=(i,j)=>i*65536+j
const lines=roads.outbound.slice(1).map(([x,z],i)=>{
  const [a,b]=roads.outbound[i],dx=x-a,dz=z-b
  return {a,b,dx,dz,n:dx*dx+dz*dz}
})
function distance(x,z,{a,b,dx,dz,n}) {
  const t=Math.min(1,Math.max(0,((x-a)*dx+(z-b)*dz)/n))
  return Math.hypot(x-a-t*dx,z-b-t*dz)
}
for(const line of lines) {
  const {a,b,dx,dz}=line
  for(let i=Math.floor((a+Math.min(dx,0)-320)/step);i<=(a+Math.max(dx,0)+320)/step;i++)
    for(let j=Math.floor((b+Math.min(dz,0)-320)/step);j<=(b+Math.max(dz,0)+320)/step;j++) {
      const east=(i+.5)*step,south=(j+.5)*step
      if(Math.hypot(east,south)<1750||distance(east,south,line)>320) continue
      const x=Math.floor(east/edge),y=Math.floor(south/edge),id=key(i,j)
      if(cells.has(id)) continue
      if(!images.has(key(x,y))) images.set(key(x,y),{x,y,list:[]})
      const cell={i,j,east,south}
      images.get(key(x,y)).list.push(cell)
      cells.set(id,cell)
    }
}
function relevant(x,z) {
  return cells.has(key(Math.floor(x/step),Math.floor(z/step)))
}

// Das Orthofoto dient nur der Klassifikation. In der Spielausgabe gibt
// es weder Bildausschnitte noch RGB-Werte oder Texturen aus SWISSIMAGE.
const cache='.cache/a7-land'
fs.mkdirSync(cache,{recursive:true})
for(const {x,y,list} of images.values()) {
  const [e,n]=origin,s=e+x*edge,t=n-y*edge
  const bbox=[s,t-edge,s+edge,t].map(v=>v.toFixed(3)).join(',')
  const file=cache+'/'+bbox+'.jpg'
  if(!fs.existsSync(file)) {
    const url='https://wms.geo.admin.ch/?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap'+
      '&LAYERS=ch.swisstopo.swissimage&STYLES=&CRS=EPSG:2056&BBOX='+bbox+
      '&WIDTH='+width+'&HEIGHT='+width+'&FORMAT=image/jpeg'
    const res=await fetch(url,{signal:AbortSignal.timeout(60000)})
    if(!res.ok||!res.headers.get('content-type')?.includes('image/jpeg')) throw Error('SWISSIMAGE '+bbox+' '+res.status)
    fs.writeFileSync(file,Buffer.from(await res.arrayBuffer()))
  }
  const image=jpeg.decode(fs.readFileSync(file),{useTArray:true})
  if(image.width!==width||image.height!==width) throw Error(file+' hat eine unerwartete Grösse')
  for(const cell of list) {
    const u=(cell.east-x*edge)/2,v=(cell.south-y*edge)/2
    let r=0,g=0,b=0
    for(let j=v-2;j<v+2;j++) for(let i=u-2;i<u+2;i++) {
      const k=(j*width+i)*4
      r+=image.data[k];g+=image.data[k+1];b+=image.data[k+2]
    }
    r/=16;g/=16;b/=16
    cell.class=g<64?'H':g<94&&g>r?'D':g-r>14?'G':g-r>4?'M':
      r>b+24&&r>g+9?'E':r>b+21?'S':g>122?'P':'M'
  }
}
const paths=[],power=[],masts=new Map()
const widths={primary:7,secondary:6,tertiary:5,minor:4,track:3,footway:2,path:1.5,service:3}
for(const [x,y] of roads.tiles) {
  const {layers}=await tile(x,y)
  for(const name of ['landcover','water','transportation','waterway','building_ln','poi']) {
    const layer=layers[name]
    if(!layer) continue
    const grid=q=>[x+q.x/layer.extent,y+q.y/layer.extent]
    for(let i=0;i<layer.length;i++) {
      const f=layer.feature(i),{class:kind,subclass,brunnel,surface}=f.properties
      if(name==='poi'&&kind==='mast'&&subclass==='antenna') {
        for(const p of f.loadGeometry().flat()) {
          const q=fromGrid(grid(p))
          if(relevant(...q)) masts.set(String(q),q)
        }
      }
      if(name==='landcover'||name==='water') {
        const code=name==='water'?(['lake','river'].includes(kind)?'W':null):
          kind==='wood'?'F':kind==='wetland'?'R':subclass==='plant_nursery'?'N':subclass==='orchard'?'O':null
        if(!code) continue
        for(const poly of classifyRings(f.loadGeometry())) {
          const rings=poly.map(r=>r.map(p=>fromGrid(grid(p))))
          const [l,t,r,b]=box(rings[0])
          for(let i=Math.floor(l/step);i<=Math.ceil(r/step);i++)
            for(let j=Math.floor(t/step);j<=Math.ceil(b/step);j++) {
              const c=cells.get(key(i,j))
              if(!c||c.class==='W') continue
              const p=[c.east,c.south]
              if(inside(rings[0],p)&&!rings.slice(1).some(r=>inside(r,p))) c.class=code
            }
        }
        continue
      }
      const wire=kind==='power_line',stream=kind==='stream'
      if(!wire&&!stream&&(!widths[kind]||brunnel)) continue
      for(const path of f.loadGeometry()) {
        let run
        for(let k=1;k<path.length;k++) {
          const edge=trim(grid(path[k-1]),grid(path[k]),[x,y])
          if(!edge) continue
          const [a,b]=edge.map(q=>fromGrid(snap(q)))
          if(String(a)===String(b)) continue
          if(!relevant(...a)&&!relevant(...b)&&!relevant((a[0]+b[0])/2,(a[1]+b[1])/2)) continue
          if(wire) {
            if(relevant(...a)&&relevant(...b)) power.push([a,b])
          } else {
            const first=a.map(Math.round),last=b.map(Math.round)
            if(String(first)===String(last)) continue
            if(!run||String(run.at(-1))!==String(first)) {
              run=[stream?0:widths[kind]*(surface==='unpaved'?-1:1),first]
              paths.push(run)
            }
            run.push(last)
          }
        }
      }
    }
  }
}
const rows=[],counts={}
for(const {i,j,class:kind} of [...cells.values()].sort((a,b)=>a.j-b.j||a.i-b.i)) {
  const row=rows.at(-1)
  if(row&&row[0]===j&&row[1]+row[2].length===i) row[2]+=kind
  else rows.push([j,i,kind])
  counts[kind]=(counts[kind]??0)+1
}
const data={source:roads.source+', SWISSIMAGE',origin,tiles:roads.tiles,step,rows,paths,power,masts:[...masts.values()]}
const json=JSON.stringify(data)+'\n'
fs.writeFileSync('src/a7Land.json',json)
console.log({tiles:images.size,classes:counts,paths:paths.length,power:power.length,masts:masts.size,bytes:Buffer.byteLength(json)})
