import { contains } from './collision.js'
import { centre,rotation,shop,surface,loewen } from './area.js'
import { decodeSurface } from './groundTiles.js'
import { widths } from './markings.js'
import { SURFACES, WORLD } from './config.js'

let cover
const c=Math.cos(rotation),s=Math.sin(rotation)
const gravel= [loewen.at(33,9),loewen.at(33,27),loewen.at(68,27),loewen.at(68,9)]

// Annäherung aus den gezeichneten Flächen und der lokalen Bodenmaske.
// Die drei Beläge der Wege sind Spielwerte, keine amtlichen Strassendaten.
export function surfaceType({x,y,z},cell) {
  if(!cell || y<-.45 || y>.38) return 'asphalt'
  if(contains(shop.p,x,z)) return 'shop'
  if(x>=-14 && x<=13 && z>=0 && z<30) return z<16?'concrete':'asphalt'
  if(contains(gravel,x,z)) return 'gravel'
  for(const plot of cell.emmishofenPlots??[]) {
    if(plot.roadway && contains(plot.p,x,z)) return 'asphalt'
  }
  for(const p of cell.parking) if(contains(p,x,z)) return 'asphalt'
  let edge
  for(const {p,kind} of cell.roads) {
    const width=widths[kind]??2
    for(let i=1;i<p.length;i++) {
      const [a,b]=p[i-1],u=p[i][0]-a,v=p[i][1]-b
      const t=Math.min(1,Math.max(0,((x-a)*u+(z-b)*v)/(u*u+v*v||1)))
      const distance=(x-a-u*t)**2+(z-b-v*t)**2
      if(distance<=(width*.5)**2) {
        if(width>=4 || kind==='service') return 'asphalt'
        edge=kind==='track' || kind==='rail'?'gravel':'paving'
      } else if(!edge && distance<(width*.5+1.55)**2) edge='pavement'
    }
  }
  if(edge) return edge
  const dx=x-centre[0],dz=z-centre[1]
  const i=Math.floor(surface.span*.5+dx*c+dz*s),j=Math.floor(surface.span*.5+dz*c-dx*s)
  if(i>=0 && j>=0 && i<surface.span && j<surface.span) {
    cover??=decodeSurface(surface)
    if(cover[j*surface.span+i]===2) return 'concrete'
  }
  return 'grass'
}

export function roadGrip(v,chunks) {
  const {x,z}=v.position
  if(chunks?.index && ((x-v.coverX)**2+(z-v.coverZ)**2>=.28**2 || v.coverX===undefined)) {
    const cell=chunks.index.cell(Math.floor(x/WORLD.chunk),Math.floor(z/WORLD.chunk))
    const kind=surfaceType(v.position,cell)
    v.surface=kind==='shop'?'concrete':kind
    v.coverX=x
    v.coverZ=z
  }
  return SURFACES[v.surface]
}
