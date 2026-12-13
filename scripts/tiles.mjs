import fs from 'node:fs'
import proj4 from 'proj4'
import { gunzipSync } from 'node:zlib'
import { VectorTile } from '@mapbox/vector-tile'
import { PbfReader } from 'pbf'
import { coverage } from '../src/config.js'

const lv95 = '+proj=somerc +lat_0=46.95240555555556 +lon_0=7.439583333333333 +k_0=1 +x_0=2600000 +y_0=1200000 +ellps=bessel +towgs84=674.374,15.056,405.346,0,0,0,0 +units=m +no_defs'
const crs = proj4('EPSG:4326',lv95)
export const origin = [2729738.269,1279243.952]
const round = n => Math.round(n*100)/100
export function local(pt) {
  const [e,n] = crs.forward(pt)
  return [round(e-origin[0]), round(origin[1]-n)]
}

const zoom=14, count=2**zoom
const deg=180/Math.PI
function bounds(radius) {
  const corners = [-radius,radius].flatMap(dx=>[-radius,radius].map(dy=>
    crs.inverse([origin[0]+dx,origin[1]+dy])))
  const lon=corners.map(p=>p[0]), lat=corners.map(p=>p[1])
  return [Math.min(...lat),Math.min(...lon),Math.max(...lat),Math.max(...lon)]
}
export function tileRange(radius=coverage) {
  const [s,w,n,e]=bounds(radius)
  const column=lon=>Math.floor((180+lon)/360*count)
  const row=lat=>Math.floor((1-Math.asinh(Math.tan(lat/deg))/Math.PI)*count/2)
  const tiles=[]
  for (let x=column(w);x<=column(e);x++)
    for (let y=row(n);y<=row(s);y++) tiles.push([x,y])
  return tiles
}

export function fromGrid([x,y]) {
  return local([x/count*360-180,Math.atan(Math.sinh(Math.PI*(1-2*y/count)))*deg])
}

async function download(path,url) {
  fs.mkdirSync('.cache',{recursive:true})
  if (fs.existsSync(path)) return fs.readFileSync(path)
  console.log('Downloading',path)
  const res=await fetch(url,{headers:{'User-Agent':'Kreuzlingen-OpenWorld/0.2 (local map import)'},signal:AbortSignal.timeout(100000)})
  if (!res.ok) throw Error(path+' HTTP '+res.status)
  const data=Buffer.from(await res.arrayBuffer())
  if (path.endsWith('.json')) {
    const result=JSON.parse(data)
    if (result.remark || !result.elements?.length) throw Error(result.remark || 'Empty map')
  } else decode(data)
  fs.writeFileSync(path,data)
  return data
}

function decode(data) {
  return new VectorTile(new PbfReader(data[0]===31 ? gunzipSync(data) : data))
}
export async function tile(x,y) {
  const path='.cache/'+zoom+'-'+x+'-'+y+'.pbf'
  return decode(await download(path,'https://vectortiles0.geo.admin.ch/tiles/ch.swisstopo.base.vt/v1.0.0/'+zoom+'/'+x+'/'+y+'.pbf'))
}

// The Swiss base service stops at the national border. The importer keeps
// only the part of this independent supplement outside Switzerland.
export async function supplement() {
  const [s,w,n,e]=bounds(coverage)
  const bbox=[Math.max(s,47.6500),w,n,e].map(v=>v.toFixed(6)).join(',')
  const query='[out:json][timeout:75][bbox:'+bbox+'];(way[building];way[highway];way[railway=rail];node[natural=tree];);out geom;'
  return JSON.parse(await download('.cache/konstanz-'+coverage+'.json',
    'https://overpass-api.de/api/interpreter?data='+encodeURIComponent(query)))
}
