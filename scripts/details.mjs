import fs from 'node:fs'
import jpeg from 'jpeg-js'
import { city } from './city.mjs'
import { residentialSurvey } from './residential.mjs'
import { local,origin } from './tiles.mjs'
import { inside,box } from './seams.mjs'
import { WORLD } from '../src/config.js'
import { extraLandmarkEgids } from '../src/landmarks.js'
import base from '../src/area.json' with {type:'json'}

const radius=WORLD.detailRadius
const paths=process.argv.slice(2)
if(!paths.length) paths.push('.cache/swissBUILDINGS3D_3-0_1034-34.gml')
const {models,replaced}=await city(paths,base,radius)
if(!models.length) throw Error('Keine passenden CityGML-Modelle')
const landmarkSurvey=await city(paths,base,WORLD.radius,extraLandmarkEgids)
const homes=await residentialSurvey(paths,base)
if(landmarkSurvey.models.length!==extraLandmarkEgids.size ||
    landmarkSurvey.replaced.some(p=>replaced.includes(p)))
  throw Error('Vermessene Landmarken und Grundrisszuordnung prüfen')
const otherFootprints=new Set([...replaced,...landmarkSurvey.replaced].map(String))
if(homes.replaced.some(p=>otherFootprints.has(String(p))) ||
    !models.some(b=>b.egid==='191351280'))
  throw Error('Grundrisszuordnung der drei Wohnhäuser prüfen')
const retained=base.buildings.filter(b=>!replaced.includes(b.p))
const buildings=[...retained,...models]
const source=JSON.parse(fs.readFileSync('.cache/osm'+radius+'.json'))
const nodes=new Map(source.elements.filter(o=>o.type==='node').map(o=>[o.id,local([o.lon,o.lat])]))
const streets=[],places=[],parking=[]
for(const {type,tags:t,id,nodes:ids} of source.elements) {
  if(!t) continue
  if(type==='way') {
    const p=ids.map(i=>nodes.get(i))
    if(!p.some(q=>Math.hypot(...q)<=radius)) continue
    if(t.name && ['primary','secondary','tertiary','residential','living_street','service','unclassified'].includes(t.highway))
      streets.push({name:t.name,main:t.highway==='primary',p})
    if(t.amenity==='parking' && ids[0]===ids.at(-1) && t.parking!=='underground') parking.push(p.slice(0,-1))
  }
  if(type!=='node' || !t.name) continue
  const pt=nodes.get(id)
  if(Math.hypot(...pt)>radius) continue
  const kind=t.highway==='bus_stop'?'bus':t.amenity
  if(!['bus','bar','restaurant','cafe','community_centre'].includes(kind)) continue
  if(kind!=='bus' && buildings.filter(b=>inside(b.p,pt)).length!==1) continue
  places.push({id,kind,name:t.name,pt})
}
if(!streets.some(s=>s.name==='Konstanzerstrasse') || !places.length) throw Error('OSM-Ausschnitt prüfen')

// One 1 m texel represents a vote across 16 image samples. No original RGB
// values survive. Ignore very dark samples and use neighbours in deep shade.
const {width,height,data}=jpeg.decode(fs.readFileSync('.cache/image'+radius+'.jpg'),{useTArray:true})
const span=width/4, half=span/2
if(width!==height || span!==2*(radius+24)) throw Error('SWISSIMAGE-Ausschnitt prüfen')
const votes=new Int8Array(span*span)
for(let i=0;i<votes.length;i++) {
  const x=i%span, z=Math.floor(i/span)
  for(let v=0;v<4;v++) for(let u=0;u<4;u++) {
    const k=((z*4+v)*width+x*4+u)*4
    const r=data[k],g=data[k+1],b=data[k+2]
    if(g>48) votes[i]+=g>r*1.045 && g>b*1.13 ? 1:-1
  }
}
for(const building of [...buildings,base.shop,base.canopy]) {
  const {p}=building
  const [l,t,r,b]=box(p)
  let warm=0,lit=0
  for(let z=Math.max(-half,Math.floor(t));z<Math.min(half,b);z++)
    for(let x=Math.max(-half,Math.floor(l));x<Math.min(half,r);x++)
      if(inside(p,[x+.5,z+.5])) {
        votes[(z+half)*span+x+half]=0
        const k=4*((4*(z+half)+2)*width+4*(x+half)+2)
        if(data[k+1]<48) continue
        lit++
        if(data[k]>data[k+2]*1.16 && data[k]>data[k+1]*1.07) warm++
      }
  if(building.roof && lit>=8) building.clay=warm/lit>.32
}
const runs=[]
for(let i=0;i<votes.length;i++) {
  const x=i%span-half, z=Math.floor(i/span)-half
  let value=0
  if(Math.hypot(x+.5,z+.5)<radius) {
    let vote=0
    for(let v=-2;v<=2;v++) for(let u=-2;u<=2;u++)
      vote+=votes[i+v*span+u]*(3-Math.abs(v))*(3-Math.abs(u))
    value=vote>60?1:vote<-60?2:3
  }
  const last=runs.at(-1)
  if((last&3)===value && last<252) runs[runs.length-1]+=4
  else runs.push(4+value)
}
const surface={span,rle:Buffer.from(runs).toString('base64')}
const swiss={source:'© swisstopo, swissBUILDINGS3D 3.0 Beta, SWISSIMAGE',origin,radius,replaced,models,surface}
const osm={source:'© OpenStreetMap contributors, ODbL 1.0',radius,streets,places,parking}
const landmarks={source:'© swisstopo, swissBUILDINGS3D 3.0 Beta',origin,...landmarkSurvey}
for(const [name,pack] of [['detail',swiss],['orientation',osm],['landmarkSurvey',landmarks],['residentialSurvey',homes]]) {
  const json=JSON.stringify(pack)
  fs.writeFileSync('src/'+name+'.json',json+'\n')
  console.log(name,Buffer.byteLength(json))
}
console.log({models:models.length,replaced:replaced.length,streets:streets.length,places,parking:parking.length})

