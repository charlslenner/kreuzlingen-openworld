import fs from 'node:fs'
import { generateScenery } from './scenery.mjs'
import { read, heightSource, encodeHeights } from './alti.mjs'
import { origin, tileRange, tile, fromGrid } from './tiles.mjs'
import { coverage, WORLD } from '../src/config.js'
import { inside } from './seams.mjs'

// PolygonZ, EPSG:2056. Select the national ring containing the station.
// Clip only the extraction window, retaining every local boundary vertex.
const [E,N]=origin
const shp=await read('swissboundaries3d_2026-01','_2056_5728.shp',/LANDESGEBIET\.shp$/i)
const windowSize=coverage+200
let outline
for(let i=100;i<shp.length;i+=8+shp.readUInt32BE(i+4)*2) {
  if(shp.readUInt32LE(i+8)!==15) throw Error('PolygonZ erwartet')
  const count=shp.readUInt32LE(i+44), offset=i+52+count*4
  const start=j=>shp.readUInt32LE(j<count?i+52+4*j:i+48)
  for(let j=0;j<count;j++) {
    let ring=[]
    for(let k=start(j);k<start(j+1);k++) {
      const at=offset+k*16
      ring.push([shp.readDoubleLE(at)-E,N-shp.readDoubleLE(at+8)])
    }
    if(!inside(ring,[0,0])) continue
    for(const axis of [0,1]) for(const sign of [-1,1]) {
      const pts=[]
      for(let a=ring.at(-1),k=0;k<ring.length;k++) {
        const b=ring[k],u=a[axis]*sign-windowSize,v=b[axis]*sign-windowSize
        if((u>0)!==(v>0)) pts.push(a.map((n,l)=>n+(b[l]-n)*u/(u-v)))
        if(v<=0) pts.push(b)
        a=b
      }
      ring=pts
    }
    outline=ring.map(p=>p.map(v=>+v.toFixed(6)))
  }
}
if(!outline || !inside(outline,[0,0]) || inside(outline,[0,-950])) throw Error('Landesgrenze prüfen')
fs.writeFileSync('src/border.json',JSON.stringify({source:'© swisstopo swissBOUNDARIES3D 2026-01',origin,outline})+'\n')

const {centre,rotation,project,country}=await import('../src/area.js')
const {entry,exit}=await import('../src/underpass.js')
// Nur diese Vorlagen dürfen zum Schweizer Kollisionsbestand beitragen.
// Die übrige OSM-Karte gehört zur sichtbaren Kulisse.
const osm=JSON.parse(fs.readFileSync('src/konstanz.json'))
const seam={source:osm.source,
  buildings:osm.buildings.filter(b=>country.clipBuilding({p:b.p.map(project)}).length),
  roads:osm.roads.filter(r=>country.clipRoad({p:r.p.map(project)}).length)}
fs.writeFileSync('src/borderOsm.json',JSON.stringify(seam)+'\n')
const {raw,sample}=await heightSource(centre,rotation)
console.log('Adresse',sample(E,N),'Tür',raw(0,0),'Brücke',entry,exit)

// Brückensignaturen im bestehenden Basisdatensatz. Die darunterliegende
// Geländeoberfläche bleibt erhalten. Die Widerlager bestimmen die Neigung.
const bridges=[],tunnels=[]
for(const [x,y] of tileRange()) {
  const layer=(await tile(x,y)).layers.transportation
  for(let i=0;i<layer.length;i++) {
    const f=layer.feature(i)
    if(!['bridge','tunnel'].includes(f.properties.brunnel)) continue
    for(const line of f.loadGeometry()) {
      const p=line.map(q=>fromGrid([x+q.x/layer.extent,y+q.y/layer.extent]))
      if(!p.some(q=>Math.hypot(...q)<coverage && inside(outline,q))) continue
      const kind=f.properties.class
      if(f.properties.brunnel==='tunnel') {
        if(p.some(q=>Math.hypot(...q)<=WORLD.radius) && !tunnels.some(b=>String(b.p)===String(p)))
          tunnels.push({kind,p})
        continue
      }
      if(bridges.some(b=>String(b.p)===String(p))) continue
      bridges.push({kind,p})
    }
  }
}
fs.writeFileSync('src/tunnels.json',JSON.stringify(tunnels)+'\n')
fs.writeFileSync('src/bridges.json',JSON.stringify(bridges)+'\n')
const {arcades}=await import('./arcades.mjs')
fs.writeFileSync('src/arcades.json',JSON.stringify(arcades(bridges))+'\n')
console.log('Brückenachsen',bridges.length)

// Gemeinsames 2-m-Gitter, entlang der Szenenachsen. Der Rohwert an der
// Shopfront ist die Nullebene aller bisherigen lokalen Modellmasse.
const datum=+raw(0,0).toFixed(3)
const half=Math.ceil((coverage+40)/2),size=2*half+1
const grid=new Float32Array(size*size).fill(NaN)
const offset=(i,j)=>(j+half)*size+i+half
const border=outline.map(project)
function nearBorder(x,z) {
  for(let i=0;i<border.length;i++) {
    const [a,b]=border[i],[u,v]=border[(i+1)%border.length]
    const dx=u-a,dz=v-b
    const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)))
    if((a+t*dx-x)**2+(b+t*dz-z)**2<12**2) return true
  }
  return false
}
for(let j=-half;j<=half;j++) for(let i=-half;i<=half;i++) {
  const x=2*i,z=2*j
  if((x-centre[0])**2+(z-centre[1])**2>(coverage+8)**2) continue
  if(!inside(border,[x,z]) && !nearBorder(x,z)) continue
  const h=raw(x,z)
  if(!(h>350 && h<500)) throw Error('Fehlende Höhe '+[x,z])
  grid[offset(i,j)]=h
}
const {grade}=await import('./grading.mjs')
const heights=grade(grid,size,datum,raw,bridges)

if(heights.some((y,k)=>Number.isFinite(grid[k])!==Number.isFinite(y))) throw Error("Unvollständiges Höhenraster")
const rows=encodeHeights(heights,size,datum)
const base={source:'© swisstopo swissALTI3D 2026, LV95/LN02',
  origin,rotation,centre,datum,step:2,size,rows}
fs.writeFileSync('src/terrain.json',JSON.stringify(base)+'\n')
generateScenery(base,centre,rotation,raw)
