import fs from 'node:fs'
import { read } from './alti.mjs'
import { origin } from './tiles.mjs'
import roads from '../src/a7Roads.json' with { type:'json' }

if(String(roads.origin)!==String(origin)) throw Error('A7-Bezugspunkt prüfen')
// In LV95 liegen die Messpunkte des 2-m-Rasters auf ungeraden Metern.
const [E,N]=origin.map(v=>2*Math.floor(v/2)+1)
const offset=[E-origin[0],origin[1]-N]
const tiles=new Map()

// Den Streifen auch an den Endpunkten und in engen Kurven vollständig
// belegen. Zwei Rasterweiten Reserve für die bilineare Abfrage.
function corridor(step,width) {
  const rows=new Map()
  const branches=[...roads.south,...roads.scenery].map(r=>r.p)
  for(const line of [roads.outbound,roads.inbound,...branches]) {
    const r=(branches.includes(line)?Math.min(width,64):width)+2*step
    for(let k=1;k<line.length;k++) {
      const [a,b]=line[k-1],[x,z]=line[k]
      const n=Math.ceil(Math.hypot(x-a,z-b)/step)
      for(let s=0;s<=n;s++) {
        const u=a+(x-a)*s/n-offset[0],v=b+(z-b)*s/n-offset[1]
        for(let j=Math.ceil((v-r)/step);j*step<=v+r;j++) {
          if(!rows.has(j)) rows.set(j,new Map())
          const row=rows.get(j)
          for(let i=Math.ceil((u-r)/step);i*step<=u+r;i++) {
            const d2=(i*step-u)**2+(j*step-v)**2
            if(d2>r*r) continue
            const point=row.get(i)
            if(point) { point.d2=Math.min(point.d2,d2); continue }
            const e=E+i*step,north=N-j*step
            const id=Math.floor(e/1000)+'-'+Math.floor(north/1000)
            if(!tiles.has(id)) tiles.set(id,[])
            const p={e,north,d2}
            tiles.get(id).push(p)
            row.set(i,p)
          }
        }
      }
    }
  }
  return rows
}

const landscape=corridor(16,400),detail=corridor(4,24)
for(const [id,points] of tiles) {
  const xyz=await read('swissalti3d_2026_'+id,'_2_2056_5728.xyz',/\.xyz$/i)
  const lines=xyz.toString().split('\n')
  for(const p of points) {
    const index=1+(p.e%1000-1)/2+500*((999-p.north%1000)/2)
    const [e,n,h]=lines[index].trim().split(/\s+/).map(Number)
    if(e!==p.e||n!==p.north||!(h>350&&h<750)) throw Error('swissALTI3D prüfen '+id+' '+index)
    p.h=h
  }
}

// Das 4-m-Netz geht ab 14 m Abstand in das gröbere Netz über.
// Die äusseren Stützpunkte liegen auf derselben bilinearen Fläche.
for(const row of landscape.values()) for(const p of row.values()) p.h=Math.round(p.h*10)/10
for(const [j,row] of detail) for(const [i,p] of row) {
  const x=Math.floor(i/4),z=Math.floor(j/4),u=i/4-x,v=j/4-z
  const at=k=>(1-u)*landscape.get(k).get(x).h+u*landscape.get(k).get(x+1).h
  const coarse=(1-v)*at(z)+v*at(z+1)
  p.h+=(coarse-p.h)*Math.min(1,Math.max(0,(Math.sqrt(p.d2)-14)/10))
}

// Differenzen wie beim Stadtgelände. 128 signalisiert einen Absolutwert.
function encode(grid,step,scale) {
  const rows=[]
  for(const [j,row] of grid) {
    const xs=[...row.keys()].sort((a,b)=>a-b)
    for(let k=0;k<xs.length;) {
      const start=xs[k],bytes=[]
      let previous=Infinity
      do {
        const h=Math.round((row.get(xs[k]).h-400)*scale)
        if(Math.abs(h-previous)<128) bytes.push(h-previous)
        else bytes.push(128,h&255,h>>8)
        previous=h
        k++
      } while(xs[k]===xs[k-1]+1)
      rows.push([j,start,Buffer.from(bytes).toString('base64')])
    }
  }
  return {step,scale,rows}
}

const data={source:'© swisstopo, swissALTI3D 2026, 2 m, LV95/LN02',origin,offset,
  tiles:[...tiles.keys()].sort(),detail:encode(detail,4,50),landscape:encode(landscape,16,10)}
const json=JSON.stringify(data)+'\n'
fs.writeFileSync('src/a7Height.json',json)
console.log({tiles:tiles.size,nodes:[...tiles.values()].reduce((n,a)=>n+a.length,0),bytes:Buffer.byteLength(json)})
