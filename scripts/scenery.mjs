import fs from 'node:fs'
import { heightSource, encodeHeights } from './alti.mjs'
import { coverage } from '../src/config.js'
import { pathToFileURL } from 'node:url'

export function generateScenery(base,centre,rotation,raw) {
  const {size,datum,step,rows}=base
  if(String(centre)!==String(base.centre) || rotation!==base.rotation || step!==2)
    throw Error('Schweizer Geländeraster prüfen')
  const half=(size-1)/2
  const offset=(i,j)=>(j+half)*size+i+half
  const heights=new Float32Array(size*size).fill(NaN)
  for(const [j,start,text] of rows) {
    const bytes=Buffer.from(text,'base64')
    let k=j*size+start,h=0
    for(let i=0;i<bytes.length;i++) {
      const b=bytes.readInt8(i)
      if(b===-128) { h=bytes.readInt16LE(i+1); i+=2 }
      else h+=b
      heights[k++]=datum+h*.01
    }
  }
  // Erst NACH der unveränderten Schweizer Aufbereitung auffüllen. Alle bisherigen
  // Knoten einschliesslich des 12-m-Saums bleiben feste Randbedingungen.
  const fill=[]
  for(let j=-half;j<=half;j++) for(let i=-half;i<=half;i++) {
    const x=2*i,z=2*j,k=offset(i,j)
    if(Number.isFinite(heights[k]) || (x-centre[0])**2+(z-centre[1])**2>(coverage+8)**2) continue
    const h=raw(x,z)
    if(!(h>350 && h<500)) throw Error('Kulisse ohne plausible Höhe '+[x,z,h])
    heights[k]=h
    fill.push(k)
  }
  // Tiefpass auf den ergänzten swissALTI3D-Werten. Kurze Böschungen glätten
  // und stufenlos an die modellierten Strassen- und Hausanschlüsse angleichen.
  const buffer=new Float32Array(fill.length)
  const at=(j,h)=>Number.isFinite(heights[j])?heights[j]:h
  for(let pass=0;pass<80;pass++) {
    for(let i=0;i<fill.length;i++) {
      const k=fill[i],h=heights[k]
      buffer[i]=(4*h+at(k+1,h)+at(k-1,h)+at(k+size,h)+at(k-size,h))/8
    }
    for(let i=0;i<fill.length;i++) heights[fill[i]]=buffer[i]
  }
  console.log('Zusätzliche Höhen der Kulisse',fill.length)

  // Nur den Zusatz versionieren. Der Schweizer Höhenbestand bleibt bytegleich.
  const extra=new Float32Array(heights.length).fill(NaN)
  for(const k of fill) extra[k]=heights[k]
  fs.writeFileSync('src/horizon.json',JSON.stringify({
    source:base.source,centre,rotation,datum,step,size,rows:encodeHeights(extra,size,datum)
  })+'\n')
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const {centre,rotation}=await import('../src/area.js')
  const base=JSON.parse(fs.readFileSync('src/terrain.json'))
  const {raw}=await heightSource(centre,rotation)
  generateScenery(base,centre,rotation,raw)
}
