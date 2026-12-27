import fs from 'node:fs'
import clipping from 'polygon-clipping'
import jpeg from 'jpeg-js'
import { members,model } from './city.mjs'
import { box,inside,signedArea } from './seams.mjs'
import { origin } from './tiles.mjs'
import base from '../src/area.json' with {type:'json'}
import { gradingBuildings,replaceable,project,country,roads,shop,canopy,trees } from '../src/area.js'
import { roadsideTrees } from '../src/bahnhofStreet.js'
import { doldenFootprints,doldenCoreCut,doldenCut,doldenPaving } from '../src/doldenSite.js'
import { berneggFootprints,berneggCut,berneggDrive } from '../src/berneggSite.js'
import { haldenFootprints,haldenCuts } from '../src/haldenSite.js'
import { unusFootprints,unusCuts } from '../src/unusSite.js'
import { widths } from '../src/markings.js'
import { foundation } from '../src/terrain.js'
import { WORLD } from '../src/config.js'

const radius=WORLD.radius
const tiles=['1034-33','1034-34']
const area=p=>Math.abs(signedArea(p))
const shape=p=>({p,bounds:box(p),size:area(p)})
function intersects([l,t,r,b],[x,z,u,v]) {
  return l<u && t<v && r>x && b>z
}
function surface(polygons) {
  return polygons.reduce((s,[p,...holes])=>s+area(p)-holes.reduce((n,h)=>n+area(h),0),0)
}
const overlap=(a,b)=>surface(clipping.intersection([a.p],[b.p]))

// Nur vollständige Grundrisse aus der Basiskarte freigeben. Die Zuordnung
// zu Referenzbildern und die Schnitte an der Landesgrenze sind schon erfolgt.
const original=new Map(base.buildings.map(({p})=>[String(p.map(project)),p]))
const fixed=[shop.p,canopy.p,doldenCut,doldenCoreCut,...doldenPaving.map(a=>a.p),...haldenCuts,...unusCuts,
  berneggCut,berneggDrive.p,...doldenFootprints.concat(haldenFootprints,unusFootprints,berneggFootprints).map(p=>p.map(project))].map(shape)
const candidates=[]
for(const b of gradingBuildings) {
  const raw=original.get(String(b.p))
  if(raw && replaceable(b)) candidates.push({...shape(b.p),raw,parts:new Set()})
  else {
    fixed.push(shape(b.p))
    if(b.frontage?.footprint) fixed.push(shape(b.frontage.footprint))
    for(const s of b.frontage?.solids??[]) fixed.push(shape(s.p))
  }
}

// Durchgänge, Fahrbahnen, Gleise und Fusswege dürfen durch genauere
// Wandlinien nicht schmaler werden. Die Achsen selbst bleiben unverändert.
const trunks=trees.concat(roadsideTrees).map(([x,z])=>shape([
  [x-.22,z-.22],[x+.22,z-.22],[x+.22,z+.22],[x-.22,z+.22]
]))
const corridors=roads.map(({kind,p:[[x,z],[u,v]]})=>{
  const scale=widths[kind]/(2*Math.hypot(u-x,v-z))
  const a=(v-z)*scale,b=(x-u)*scale
  return shape([[x+a,z+b],[u+a,v+b],[u-a,v-b],[x-a,z-b]])
})
const accepted=new Set(),seen=new Set(),stats={}
function skip(reason) { stats[reason]=(stats[reason]??0)+1 }
// Ein überbauter Durchgang ist kein Vollkörper. Prüfen, ob die Unterkanten
// der Wanddreiecke tatsächlich dem gesamten Kollisionsumriss folgen.
function supported({p,v,wall}) {
  const edges=[]
  for(let i=0;i<wall.length;i+=3) for(let j=0;j<3;j++) {
    const [x,z,y]=v[wall[i+j]],[u,w,h]=v[wall[i+(j+1)%3]]
    if(y<=0 && h<=0 && (u!==x || w!==z)) edges.push([x,z,u-x,w-z])
  }
  for(let i=0;i<p.length;i++) {
    const [a,b]=p.at(i-1),[u,w]=p[i],steps=Math.ceil(Math.hypot(u-a,w-b)/.2)
    for(let j=0;j<steps;j++) {
      const x=a+(u-a)*j/steps,z=b+(w-b)*j/steps
      if(!edges.some(([l,t,dx,dz])=>{
        const s=Math.max(0,Math.min(1,((x-l)*dx+(z-t)*dz)/(dx*dx+dz*dz)))
        return (x-l-s*dx)**2+(z-t-s*dz)**2<.04**2
      })) return false
    }
  }
  return true
}
function consider(m) {
  const [l,t,r,b]=box(m.p)
  if(Math.hypot((l+r)/2,(t+b)/2)>radius) return
  const key=String(m.p)
  if(seen.has(key)) return skip('doppelt')
  seen.add(key)
  const entry={...shape(m.p.map(project)),m}
  if(country.clipBuilding(entry)[0]!==entry) return skip('Grenze')
  if(fixed.some(h=>intersects(h.bounds,entry.bounds)&&overlap(h,entry)>.01)) return skip('geschützt')
  const matches=candidates.filter(h=>intersects(h.bounds,entry.bounds)&&overlap(h,entry)>.01)
  if(!matches.length) return skip('ohne Zuordnung')
  const covered=surface(clipping.intersection([entry.p],clipping.union(...matches.map(h=>[h.p]))))
  if(covered<entry.size*.6) return skip('abweichend')
  if(trunks.some(h=>intersects(h.bounds,entry.bounds)&&overlap(h,entry)>.01)) return skip('Baum')
  if(corridors.some(h=>intersects(h.bounds,entry.bounds)&&overlap(h,entry)>.01)) return skip('Strassenraum')
  if(m.eave<=0 || !supported(m)) return skip('Wandanschluss')
  entry.matches=matches
  for(const h of matches) h.parts.add(entry)
  accepted.add(entry)
}
for(const tile of tiles) {
  for await(const xml of members('.cache/swissBUILDINGS3D_3-0_'+tile+'.gml',radius)) {
    const m=model(xml,{district:true})
    if(m) consider(m)
  }
}

// Auch bei geteilten und übereinanderliegenden Grundrissen die tatsächlich
// abgedeckte Fläche nur einmal zählen. Unvollständige Gruppen zurücknehmen.
const pending=new Set(candidates)
for(const h of pending) {
  pending.delete(h)
  if(!h.parts.size) continue
  const union=clipping.union(...Array.from(h.parts,e=>[e.p]))
  if(surface(clipping.intersection([h.p],union))>=h.size*.55) continue
  for(const entry of h.parts) {
    accepted.delete(entry)
    skip('unvollständig')
    for(const other of entry.matches) {
      other.parts.delete(entry)
      pending.add(other)
    }
  }
}
// Bei zusammengebauten Häusern treffen sich die Dachflächen auf derselben
// absoluten Kote. Den Versatz vom amtlichen Geländepunkt zum Spielboden
// gemeinsam wählen, ohne einzelne Dächer zu kippen oder zu skalieren.
const joints=new Map()
for(const e of accepted) {
  e.block=new Set([e])
  e.offset=foundation(e)-e.m.surveyLevel
  const {v,roof,surveyLevel:level}=e.m
  for(const k of new Set(roof)) {
    const [x,z,y]=v[k],key=x+','+z
    if(!joints.has(key)) joints.set(key,[])
    const neighbours=joints.get(key)
    for(const {other,height} of neighbours) {
      if(Math.abs(height-level-y)>.015 || other.block===e.block) continue
      for(const part of other.block) {
        e.block.add(part)
        part.block=e.block
      }
    }
    neighbours.push({other:e,height:level+y})
  }
}
// Wie im Stationsbereich nur die Farbklasse übernehmen. Hier deckt
// ein Bildpunkt bereits einen Quadratmeter ab.
const image=jpeg.decode(fs.readFileSync('.cache/roofs'+radius+'.jpg'),{useTArray:true})
const half=radius+24
if(image.width!==2*half || image.height!==2*half) throw Error('SWISSIMAGE-Dachausschnitt prüfen')
function classifyRoof(m) {
  const [l,t,r,b]=box(m.p)
  let lit=0,warm=0
  for(let z=Math.max(-half,Math.floor(t));z<Math.min(half,b);z++)
    for(let x=Math.max(-half,Math.floor(l));x<Math.min(half,r);x++) {
      if(!inside(m.p,[x+.5,z+.5])) continue
      const k=4*((z+half)*image.width+x+half)
      const red=image.data[k],green=image.data[k+1],blue=image.data[k+2]
      if(green<48) continue
      lit++
      if(red>blue*1.16 && red>green*1.07) warm++
    }
  if(lit>=8) m.clay=warm/lit>.32
}
const models=Array.from(accepted,e=>{
  classifyRoof(e.m)
  const lift=Math.max(...Array.from(e.block,b=>b.offset))-e.offset
  if(lift>0) e.m.lift=Math.round(lift*1000)/1000
  return e.m
})
const replaced=candidates.filter(h=>h.parts.size).map(h=>h.raw)
if(!models.length) throw Error('Keine passenden Gebäude im Spielkreis')
const data={source:'© swisstopo, swissBUILDINGS3D 3.0 Beta, CityGML 2019',tiles,origin,radius,replaced,models}
fs.writeFileSync('src/district.json',JSON.stringify(data)+'\n')
console.log({models:models.length,replaced:replaced.length,stats})
