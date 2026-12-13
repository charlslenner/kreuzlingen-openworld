import fs from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { VectorTile } from '@mapbox/vector-tile'
import { PbfReader } from 'pbf'
import proj4 from 'proj4'

const lv95 = '+proj=somerc +lat_0=46.95240555555556 +lon_0=7.439583333333333 +k_0=1 +x_0=2600000 +y_0=1200000 +ellps=bessel +towgs84=674.374,15.056,405.346,0,0,0,0 +units=m +no_defs'
const origin = [2729738.269,1279243.952]
const round = n => Math.round(n*100)/100
function local(pt) {
  const [e,n] = proj4('EPSG:4326', lv95, pt)
  return [round(e-origin[0]), round(origin[1]-n)]
}

// The two tiles overlap. Split at their shared Mercator latitude in LV95.
const a = local([8609/16384*360-180, Math.atan(Math.sinh(Math.PI*(1-5719/8192)))*180/Math.PI])
const b = local([8610/16384*360-180, Math.atan(Math.sinh(Math.PI*(1-5719/8192)))*180/Math.PI])
function side(pt,row) {
  return (row===5718 ? 1 : -1)*(a[1]+(pt[0]-a[0])*(b[1]-a[1])/(b[0]-a[0])-pt[1])
}
fs.mkdirSync('.cache',{recursive:true})
const buildings = [], roads = [], trees = []
for (const [row,file] of [[5718,'base'],[5719,'south']]) {
  const path = '.cache/'+file+'.pbf'
  if (!fs.existsSync(path)) {
    const res = await fetch('https://vectortiles0.geo.admin.ch/tiles/ch.swisstopo.base.vt/v1.0.0/14/8609/'+row+'.pbf')
    if (!res.ok) throw new Error(res.statusText)
    fs.writeFileSync(path, Buffer.from(await res.arrayBuffer()))
  }
  const data = fs.readFileSync(path)
  const tile = new VectorTile(new PbfReader(data[0]===31 ? gunzipSync(data) : data))
  for (const name of ['building','transportation','landcover_pt']) {
    const layer = tile.layers[name]
    for (let i=0; i<layer.length; i++) {
      const f = layer.feature(i)
      const g = f.toGeoJSON(8609,row,14).geometry
      const points = g.type==='Point' ? [[g.coordinates]] :
        g.type==='Polygon' ? [g.coordinates[0]] :
        g.type==='MultiPolygon' ? g.coordinates.map(p=>p[0]) :
        g.type==='LineString' ? [g.coordinates] : g.coordinates
      for (const line of points) {
        const p = line.map(local)
        if (!p.some(([x,z])=>Math.hypot(x,z)<158)) continue
        const prop = f.properties
        if (name==='building') {
          const ring = clip(p, row, true)
          if (ring.length>=3) buildings.push({h:prop.render_height,p:ring})
        }
        if (name==='transportation') {
          for (let j=1; j<p.length; j++) {
            const segment = clip([p[j-1],p[j]], row, false)
            if (segment.length===2) roads.push({kind:prop.class,p:segment})
          }
        }
        if (name==='landcover_pt' && prop.class==='tree' && side(p[0],row)>=0) trees.push(p[0])
      }
    }
  }
}

function clip(points,row,ring) {
  const out = []
  for (let i=1;i<points.length;i++) {
    const p = points[i-1], q = points[i], u = side(p,row), v = side(q,row)
    if (u>=0) out.push(p)
    if (u*v<0) out.push(p.map((k,j)=>round(k+(q[j]-k)*u/(u-v))))
    if (!ring && v>=0) out.push(q)
  }
  return out
}
const take = (x,z) => {
  const index = buildings.findIndex(b=>b.p.some(([e,s])=>Math.hypot(x-e,z-s)<.5))
  if (index<0) throw new Error('Station changed. Check outlines against SWISSIMAGE.')
  return buildings.splice(index,1)[0]
}
const canopy = take(-7.27,27.16), shop = take(25.35,25.64)
fs.writeFileSync('src/area.json',JSON.stringify({
  source:'© swisstopo, ch.swisstopo.base.vt', origin, canopy, shop, buildings, roads, trees
})+'\n')
console.log({buildings:buildings.length,segments:roads.length,trees:trees.length})
