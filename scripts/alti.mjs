import fs from 'node:fs'
import { unzipSync } from 'three/addons/libs/fflate.module.js'
import { coverage } from '../src/config.js'
import { origin } from './tiles.mjs'

const dir='.cache/terrain/'
fs.mkdirSync(dir,{recursive:true})
export async function read(id,suffix,pattern) {
  const filename=id+suffix+'.zip'
  const path=dir+filename
  if(!fs.existsSync(path)) {
    const url='https://data.geo.admin.ch/ch.swisstopo.'+id.split('_')[0]+'/'+id+'/'+filename
    const r=await fetch(url,{signal:AbortSignal.timeout(120000)})
    if(!r.ok) throw Error(url+' HTTP '+r.status)
    fs.writeFileSync(path,Buffer.from(await r.arrayBuffer()))
  }
  const entries=Object.values(unzipSync(fs.readFileSync(path),{filter:f=>pattern.test(f.name)}))
  if(entries.length!==1) throw Error(filename)
  return Buffer.from(entries[0])
}

export async function heightSource(centre,rotation) {
  const [E,N]=origin
  const c=Math.cos(rotation),s=Math.sin(rotation)
  const radius=coverage+20
  const tiles=new Map()
  for(let i=Math.floor((E-radius)/1000);i<=(E+radius)/1000;i++)
    for(let j=Math.floor((N-radius)/1000);j<=(N+radius)/1000;j++) {
      if(Math.hypot(Math.max(0,Math.abs(E-1000*i-500)-500),Math.max(0,Math.abs(N-1000*j-500)-500))>radius) continue
      const key=i+'-'+j
      const xyz=await read('swissalti3d_2026_'+key,'_2_2056_5728.xyz',/\.xyz$/i)
      const h=new Float32Array(250000).fill(NaN)
      for(const line of xyz.toString().trim().split('\n').slice(1)) {
        const [e,n,y]=line.trim().split(/\s+/).map(Number)
        if(e%2!==1||n%2!==1||Math.floor(e/1000)!==i||Math.floor(n/1000)!==j) throw Error(key)
        h[(e%1000-1)/2+250*(n%1000-1)]=y
      }
      tiles.set(key,h)
    }
  function sample(e,n) {
    const a=(e-1)/2,b=(n-1)/2,i=Math.floor(a),j=Math.floor(b),u=a-i,v=b-j
    const at=(x,z)=>tiles.get(Math.floor(x/500)+'-'+Math.floor(z/500))?.[x%500+500*(z%500)]
    return (1-v)*((1-u)*at(i,j)+u*at(i+1,j))+v*((1-u)*at(i,j+1)+u*at(i+1,j+1))
  }
  function raw(x,z) {
    const u=x-centre[0],v=z-centre[1]
    return sample(E+c*u+s*v,N+s*u-c*v)
  }
  return {raw,sample}
}

export function encodeHeights(heights,size,datum) {
  // Sparse Zeilen, Differenzen in Zentimetern. -128 leitet ein absolutes
  // Int16 ein. Die Laufzeit braucht weder ZIP noch eine GIS-Bibliothek.
  const rows=[]
  let min=Infinity,max=-Infinity,count=0
  for(let j=0;j<size;j++) {
    let i=0
    while(i<size) {
      if(!Number.isFinite(heights[j*size+i])) { i++;continue }
      const start=i,bytes=[]
      let last=Infinity
      while(i<size && Number.isFinite(heights[j*size+i])) {
        const y=Math.round((heights[j*size+i++]-datum)*100)
        if(Math.abs(y-last)<128) bytes.push(y-last)
        else bytes.push(128,y&255,y>>8)
        last=y
        min=Math.min(min,y);max=Math.max(max,y);count++
      }
      rows.push([j,start,Buffer.from(bytes).toString('base64')])
    }
  }
  console.log({count,min,max})
  return rows
}
