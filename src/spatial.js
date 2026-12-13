import { markings } from './markings.js'
import { WORLD } from './config.js'
import { buildings, roads, shop, trees } from './area.js'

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
      buildings:[],trees:[],roads:[],contacts:[],shade:[],lamps:[],paint:[]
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
    const box=bounds(building.p), [l,t,r,b]=box
    const c=owner((l+r)/2,(t+b)/2)
    c.buildings.push(building)
    c.bounds=[Math.min(l,c.bounds[0]),Math.min(t,c.bounds[1]),
      Math.max(r,c.bounds[2]),Math.max(b,c.bounds[3])]
    distribute(box,6,'contacts',building)
  }
  distribute(bounds(shop.p),6,'contacts',shop)
  for(const point of trees) {
    owner(...point).trees.push(point)
    distribute([...point,...point],8,'shade',point)
  }
  for(const road of roads) distribute(bounds(road.p),11,'roads',road)
  markings(roads,strip=>owner(strip.x,strip.z).paint.push(strip))
  for(let i=-4;i<=4;i++) {
    const x=8+i*29,z=30.03+.016*x
    owner(x,z).lamps.push([x,z])
  }
  owner(-17,34).crossing=true
  // Empty ground is still needed for parks and the background fringe.
  return {cells,cell}
}
