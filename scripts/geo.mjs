import fs from 'node:fs'
import { origin, tileRange, tile, fromGrid, local, supplement } from './tiles.mjs'
import { box, joinBuildings, signedArea, trim, snapSeams, inside, outside } from './seams.mjs'
import { coverage } from '../src/config.js'

const tiles=tileRange()
const country=[], fragments=[], snap=snapSeams()
const swiss={source:'© swisstopo, ch.swisstopo.base.vt',origin,coverage,tiles,buildings:[],trees:[],roads:[]}
const german={source:'© OpenStreetMap contributors, ODbL 1.0',buildings:[],trees:[],roads:[]}
const seen=new Set()

function relevant(p) {
  const [l,t,r,b]=box(p)
  return Math.hypot(Math.max(l,-r,0),Math.max(t,-b,0))<=coverage
}
function road(data,kind,p) {
  if(!relevant(p)) return
  const key='line:'+p.map(String).sort().join('/')
  if(seen.has(key) || String(p[0])===String(p[1])) return
  seen.add(key)
  data.roads.push({kind,p})
}
function tree(data,p) {
  const key='tree:'+p
  if(Math.hypot(...p)>coverage || seen.has(key)) return
  seen.add(key)
  data.trees.push(p)
}
function building(data,p,h) {
  const unique=p.filter((q,i)=>String(q)!==String(p[(i+1)%p.length]))
  if(unique.length<3 || !relevant(unique) || Math.abs(signedArea(unique))<.5) return
  const key='ring:'+unique.map(String).sort().join('/')
  if(seen.has(key)) return
  seen.add(key)
  data.buildings.push({h,p:unique})
}

for(const coords of tiles) {
  const [x,y]=coords
  const {layers}=await tile(x,y)
  for(const name of ['administrative_unit','building','transportation','landcover_pt']) {
    const layer=layers[name]
    for(let i=0;i<(layer?.length||0);i++) {
      const feature=layer.feature(i), props=feature.properties
      if(name==='administrative_unit' && props.iso_a2!=='CH') continue
      if(name==='landcover_pt' && props.class!=='tree') continue
      if(props.brunnel==='tunnel' || props.class==='underground') continue
      for(const raw of feature.loadGeometry()) {
        const p=raw.map(q=>[x+q.x/layer.extent,y+q.y/layer.extent])
        if(name==='landcover_pt') {
          for(const pt of p) tree(swiss,fromGrid(pt))
        } else if(name==='transportation') {
          for(let j=1;j<p.length;j++) {
            const line=trim(p[j-1],p[j],coords)
            if(line) road(swiss,props.class,line.map(snap).map(fromGrid))
          }
        } else if(signedArea(p)>0) {
          const ring=p.slice(0,-1)
          if(name==='building') fragments.push({tile:coords,h:props.render_height,p:ring})
          else country.push(ring.map(fromGrid))
        }
      }
    }
  }
}
if(!country.some(r=>inside(r,[0,0]))) throw Error('No Swiss outline at the station')
for(const {p,h} of joinBuildings(fragments)) building(swiss,p.map(fromGrid),h)

function take(x,z) {
  const index=swiss.buildings.findIndex(b=>b.p.some(([e,s])=>Math.hypot(x-e,z-s)<.5))
  if(index<0) throw Error('Station changed. Check outlines against SWISSIMAGE.')
  return swiss.buildings.splice(index,1)[0]
}
swiss.canopy=take(-7.27,27.16)
swiss.shop=take(25.35,25.64)

// Keep the complementary OSM extract separate. Never replace Swiss features.
const osm=await supplement()
german.timestamp=osm.osm3s.timestamp_osm_base
const inSwitzerland=pt=>country.some(r=>inside(r,pt))
const point=q=>local([q.lon,q.lat])
for(const item of osm.elements) {
  const tags=item.tags || {}
  if(item.type==='node') {
    const pt=point(item)
    if(!inSwitzerland(pt)) tree(german,pt)
    continue
  }
  const p=item.geometry.map(point)
  if(!relevant(p) || tags.tunnel==='yes' || tags.indoor==='yes') continue
  if(tags.building && tags.building!=='no' && String(p[0])===String(p.at(-1))) {
    p.pop()
    const centre=p.reduce(([u,v],[x,z])=>[u+x/p.length,v+z/p.length],[0,0])
    if(inSwitzerland(centre)) continue
    const height=parseFloat(tags.height) || Number(tags['building:levels'])*3.15 ||
      (['garage','garages','shed'].includes(tags.building) ? 3 : 10)
    building(german,p,Math.max(2.6,Math.round(height*10)/10))
  } else if((tags.highway || tags.railway==='rail') && tags.area!=='yes') {
    const type=tags.highway
    const kind=tags.railway==='rail' ? 'rail' :
      ['footway','pedestrian','steps','cycleway','path'].includes(type) ? 'footway' :
      ['primary','motorway','motorway_link'].includes(type) ? 'primary' :
      ['secondary','tertiary'].includes(type) ? 'secondary' : 'minor'
    for(let i=1;i<p.length;i++)
      for(const line of outside(p[i-1],p[i],country)) road(german,kind,line)
  }
}

for(const [file,data] of [['area',swiss],['konstanz',german]]) {
  if(!data.buildings.length || !data.roads.length) throw Error('Incomplete coverage: '+file)
  const json=JSON.stringify(data)
  console.log(file,{buildings:data.buildings.length,segments:data.roads.length,trees:data.trees.length,bytes:json.length})
  fs.writeFileSync('src/'+file+'.json',json+'\n')
}
