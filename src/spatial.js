import { addSiteGround } from './siteGround.js'
import { approachRoads } from './passages.js'
import { addPassages } from './passageMesh.js'
import { foundation } from './terrain.js'
import { bridgeRoads,addBridges } from './bridges.js'
import { markings,zebra } from './markings.js'
import { konstanzerAxis,konstanzerStreet } from './konstanzerStreet.js'
import { finkernStreet } from './finkernStreet.js'
import { rebstockAxis,rebstockStreet } from './rebstockStreet.js'
import { unterseeStreet } from './unterseeStreet.js'
import { emmishofenStreet } from './emmishofenStreet.js'
import { brueckenStreet } from './brueckenStreet.js'
import { hauptStreet } from './hauptStreet.js'
import { kreiselStreet } from './kreiselStreet.js'
import { loewenStreet } from './loewenStreet.js'
import { bahnhofPlatz } from './bahnhofPlatz.js'
import { bahnhof, loewen } from './area.js'
import { cut, replacedRoads } from './underpass.js'
import { bahnhofStreet, ringRoads, roadsideTrees, rings } from './bahnhofStreet.js'
import { orientation } from './orientation.js'
import { WORLD } from './config.js'
import { country, centre, buildings, roads, shop, trees, parking, bays, crossings, untersee, emmishofen, bruecken, haupt, kreisel, project } from './area.js'

export const keyFor=(i,j)=>i+','+j
export function distance(bounds,x,z) {
  const [l,t,r,b]=bounds
  return Math.hypot(Math.max(l-x,0,x-r),Math.max(t-z,0,z-b))
}

export function seedAt([x,z]) {
  return Math.imul(Math.round(x*100),73856093) ^ Math.imul(Math.round(z*100),19349663)
}

// A footprint has a single owner for geometry and collision. Its owner
// remains in range even when only a projecting wing is close to the player.
export function createIndex(size=WORLD.chunk) {
  const cells=new Map()
  function cell(i,j) {
    const key=keyFor(i,j)
    if(!cells.has(key)) cells.set(key,{
      key,i,j,left:i*size,top:j*size,
      bounds:[i*size,j*size,(i+1)*size,(j+1)*size],
      buildings:[],trees:[],roads:[],contacts:[],shade:[],lamps:[],paint:[],legends:[],roadPolygons:[],
      parking:[],bays:[],signs:[],streets:[],sites:[],cuts:[],streetSurfaces:[],emmishofenPlots:[]
    })
    return cells.get(key)
  }
  const owner=(x,z)=>cell(Math.floor(x/size),Math.floor(z/size))
  function distribute([l,t,r,b],margin,field,value) {
    for(let i=Math.floor((l-margin)/size);i<=Math.floor((r+margin)/size);i++)
      for(let j=Math.floor((t-margin)/size);j<=Math.floor((b+margin)/size);j++)
        cell(i,j)[field].push(value)
  }
  function bounds(p) {
    const xs=p.map(pt=>pt[0]), zs=p.map(pt=>pt[1])
    return [Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]
  }

  for(const building of buildings) {
    const box=bounds(building.v?.map(([x,,z])=>[x,z]) ?? building.frontage?.extent ?? building.p), [l,t,r,b]=box
    const c=owner((l+r)/2,(t+b)/2)
    c.buildings.push(building)
    for(const s of building.frontage?.labels??[]) c.signs.push({...s,anchor:s.local?undefined:foundation(building)})
    c.bounds=[Math.min(l,c.bounds[0]),Math.min(t,c.bounds[1]),
      Math.max(r,c.bounds[2]),Math.max(b,c.bounds[3])]
    distribute(box,6,'contacts',building)
    if(building.site) {
      const extent=bounds(building.site.extent)
      // The owner also touches the station. Measure facade detail against
      // the actual house so its small fittings aren't built at spawn.
      c.siteBounds=c.siteBounds?.map((v,i)=>i<2?Math.min(v,box[i]):Math.max(v,box[i]))??box
      c.bounds=c.bounds.map((v,i)=>i<2?Math.min(v,extent[i]):Math.max(v,extent[i]))
      distribute(extent,4,'sites',building.site)
    }
  }
  distribute(bounds(shop.p),6,'contacts',shop)
  for(const point of trees.concat(roadsideTrees)) {
    if(!country.inside(...point)) continue
    // Auf der Mittelinsel vor SOCAR die Sicht über die niedrigen Steine freihalten.
    if(Math.abs(point[0]-rings[1].x)<rings[1].r &&
      Math.hypot(point[0]-rings[1].x,point[1]-rings[1].z)<rings[1].r) continue
    owner(...point).trees.push(point)
    distribute([...point,...point],8,'shade',point)
  }
  for(const road of roads) distribute(bounds(road.p),11,'roads',road)
  for(const p of parking) distribute(bounds(p),4,'parking',p)
  for(const row of bays) distribute(bounds(row.p),9,'bays',row)
  orientation(segment=>distribute(bounds(segment.p),7,'streets',segment),owner)
  function addStrip(strip) {
    if(strip.p) return distribute(bounds(strip.p),3,'roadPolygons',strip)
    owner(strip.x,strip.z).paint.push(strip)
  }
  function legend(kind,[x,z],[a,b]) {
    const length=Math.hypot(a-x,b-z)
    const ux=(a-x)/length,uz=(b-z)/length
    const span=kind==='Pfeil'?6:3
    distribute([x,z,x,z],Math.hypot(3,span)/2,'legends',{kind,x,z,ux,uz,span})
  }
  const axis=konstanzerAxis(roads)
  const east=rebstockAxis(roads)
  const local=new Set([...east.segments,...east.circle,...untersee.segments,...emmishofen.segments,...bruecken.segments,...haupt.segments])
  const plot=surface=>distribute(bounds(surface.p),4,'emmishofenPlots',surface)
  emmishofenStreet(emmishofen,owner,addStrip,project,plot)
  brueckenStreet(bruecken,owner,addStrip,plot,trees)
  hauptStreet(haupt,owner,addStrip,plot,legend)
  for(const segment of kreisel.segments) local.add(segment)
  for(const segment of kreisel.dreispitz.segments) local.add(segment)
  kreiselStreet(kreisel,owner,addStrip,plot,legend)
  for(const segment of loewen.segments) local.add(segment)
  loewenStreet(loewen,owner,addStrip,plot,legend)
  for(const segment of bahnhof.segments) local.add(segment)
  bahnhofPlatz(bahnhof,owner,addStrip,plot)
  unterseeStreet(untersee,owner,addStrip,trees,size,legend)
  distribute(bounds(untersee.surface),8,'streetSurfaces',untersee.surface)
  // Ein schmaler Abschluss macht die sonst unsichtbare Spielgrenze
  // am Kartenrand erkennbar. Die Kollision folgt weiter dem Landespolygon.
  for(const {x,z,dx,dz} of country.edges) {
    const n=Math.hypot(dx,dz),count=Math.ceil(n/2.6)
    const angle=-Math.atan2(dz,dx)
    const side=country.inside(x+dx/2-dz/n*.1,z+dz/2+dx/n*.1)?1:-1
    for(let i=0;i<count;i++) {
      const a=x+dx*(i+.5)/count-dz/n*.12*side
      const b=z+dz*(i+.5)/count+dx/n*.12*side
      if(Math.hypot(a-centre[0],b-centre[1])>WORLD.radius+WORLD.view) continue
      const cell=owner(a,b)
      cell.streetObjects??=[]
      cell.streetObjects.push({draw(batch,lod) {
        batch.box(a,.24,b,n/count+.006,.61,.21,0xaaa79d,angle)
        batch.box(a,1.03,b,n/count+.006,.12,.125,0x596268,angle)
        if(lod===2) return
        batch.box(a,.77,b,.1,.52,.1,0x596268,angle)
        batch.box(a,1.03,b,.38,.124,.129,i%2?0xe7e5db:0xcc4337,angle)
      }})
    }
  }
  addSiteGround(owner)
  addBridges(owner)
  addPassages(owner,p=>distribute(bounds(p),0,'cuts',p))
  markings(roads.filter(r=>!bridgeRoads.has(r)&&!approachRoads.has(r)),(strip,road)=>{
    if(!local.has(road) && !replacedRoads.has(road) && !ringRoads.has(road)) axis.keep(strip,road,addStrip)
  })
  for(const [x,z] of cut) for(const dx of [-3,3]) for(const dz of [-3,3])
    owner(x+dx,z+dz).trench=true
  bahnhofStreet(owner,addStrip,plot)
  distribute(bounds(axis.surface),8,'streetSurfaces',axis.surface)
  konstanzerStreet(axis,owner,addStrip)
  distribute(bounds(east.surface),8,'streetSurfaces',east.surface)
  const paintGardens=rebstockStreet(east,owner,addStrip,trees,legend)
  for(const c of cells.values()) if(c.left<=375 && c.left+size>=-9 && c.top<=90 && c.top+size>=18)
    c.paintGardens=paintGardens
  const lane=finkernStreet(roads,owner,legend)
  for(const c of cells.values()) if(c.roads.some(r=>lane.segments.has(r))) c.finkern=lane
  for(const point of crossings) zebra(point,roads,addStrip)
  owner(8,30.158).lamps.push([8,30.158])
  // Empty ground is still needed for parks and the background fringe.
  return {cells,cell}
}
