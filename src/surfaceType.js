import { HALDEN, haldenLocal } from './haldenSite.js'
import { nearBernegg,local as berneggLocal } from './berneggSite.js'
import { parkFloor } from './berneggLevels.js'
import { unusLocal } from './unusSite.js'
import { unusFloor } from './unusLevels.js'
import { dreispitzLocal } from './dreispitzSite.js'
import { dreispitzFloor } from './dreispitzLevels.js'
import { contains } from './collision.js'
import { centre,rotation,shop,surface,loewen } from './area.js'
import { decodeSurface } from './groundTiles.js'
import { widths } from './markings.js'
import { SURFACES, WORLD } from './config.js'
import { a7Position } from './a7.js'
import { DOLDEN, doldenLocal, doldenCut } from './doldenSite.js'

let cover
const c=Math.cos(rotation),s=Math.sin(rotation)
const gravel= [loewen.at(33,9),loewen.at(33,27),loewen.at(68,27),loewen.at(68,9)]

// Annäherung aus den gezeichneten Flächen und der lokalen Bodenmaske.
// Die drei Beläge der Wege sind Spielwerte, keine amtlichen Strassendaten.
export function surfaceType({x,y,z},cell) {
  // Über dem Girsberg bleibt der Belag der Stadt erhalten. Für die
  // Röhren selbst gilt wie bei den anderen Unterführungen y < −0,45 m.
  const road=a7Position(x,z)
  if(road?.edge>=0 && !road.span.city) return 'asphalt'
  if(dreispitzFloor(x,z,y)!==undefined) {
    const [u,v]=dreispitzLocal(x,z)
    return u>=32 && v< -10.6?'shop':'concrete'
  }
  if(nearBernegg(x,z)) {
    const [u,v]=berneggLocal(x,z)
    if(Math.abs(u)<16.2 && Math.abs(v)<7.2) return u< -4 && v<0 && y<3?'concrete':'shop'
    if(parkFloor(u,v)!==undefined) return v< -8.31?'gravel':'concrete'
  }
  const floor=unusFloor(x,z,y)
  if(floor!==undefined) {
    const [u,v]=unusLocal(x,z),t=-v
    if(u<=-8.3) return 'asphalt'
    // Die Lauben und Balkone behalten den harten Belag. Nur innerhalb
    // der drei Wohnungsreihen klingt der Schritt wie auf Parkett.
    const apartment=t>.3 && t<9.44 && u>0 && u<44.62 ||
      u>15.4 && u<24.49 && t>14.5 && t<37.06 ||
      u>26.84 && u<32.84 && t>11.86 && t<34.16
    return floor>=0 && apartment?'shop':'concrete'
  }
  if(Math.abs(x-HALDEN.x)<19 && Math.abs(z-HALDEN.z)<40) {
    const [u,v]=haldenLocal(x,z)
    if(u>=-7 && u<27.5 && v>=-13.5 && v<=-10) return 'concrete'
    if(y<-.9 && u>=-5.85 && u<=36.65 && v>=-10 && v<=7.4) return 'concrete'
    if(u>=0 && u<31.53 && v>=-10 && v<=0)
      return u>=12 && u<=19.6 && v< -4.75 || v< -8.49 && u<12 && y<2?'concrete':'shop'
  }
  if(Math.abs(x-DOLDEN.x)<31 && Math.abs(z-DOLDEN.z)<31) {
    const [u,v]=doldenLocal(x,z)
    if(contains(doldenCut,x,z)) return 'asphalt'
    if(y<-.45 && u>=-22.91 && u<=16.49 && v>=-10 && v<=10.51) return 'concrete'
    if(u>=-.3 && u<=2.66 && v>=-10.66 && v<=-7.43) return 'concrete'
    if(Math.abs(u)<=13.58 && v>=-7.43 && v<=8.03) {
      // Den gedämpften Innenklang des Shops für das Parkett nutzen.
      const apartment=y>8 ? u>=-11.02 && u<=12.14 && Math.abs(v)<2.92 :
        Math.abs(u)<=12.15 && Math.abs(v)<=5.9
      const hall=u>-.13 && u<4.6 && v<.46 || Math.abs(u)<2.1 && v>-.75 && v<.46
      return apartment && !hall?'shop':'concrete'
    }
  }
  if(!cell || y<-.45 || y>.38) return 'asphalt'
  if(contains(shop.p,x,z)) return 'shop'
  if(x>=-14 && x<=13 && z>=0 && z<30) return z<16?'concrete':'asphalt'
  if(contains(gravel,x,z)) return 'gravel'
  for(const plot of cell.emmishofenPlots??[]) {
    if(plot.roadway && contains(plot.p,x,z)) return plot.surface??'asphalt'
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

// Radfolge wie in roadSurface.js. Die vier Reifen können auf verschiedenen
// Belägen stehen. Auch beim Drehen auf der Stelle neu abtasten.
function wheelSurfaces(v,index) {
  const {x,y,z}=v.position,{halfTrack,wheelbase,axleCentre=0}=v.spec
  const c=Math.cos(v.yaw),s=Math.sin(v.yaw)
  const point=v.surfacePoint??={}
  point.y=y
  const road=v.wheelRoad??={grip:0,drag:0}
  let grip=0,drag=0
  for(let i=0;i<4;i++) {
    const u=i%2?halfTrack:-halfTrack,b=axleCentre+(i<2?-.5:.5)*wheelbase
    point.x=x+u*c+b*s
    point.z=z-u*s+b*c
    const cell=index?.cell(Math.floor(point.x/WORLD.chunk),Math.floor(point.z/WORLD.chunk))
    const kind=surfaceType(point,cell)
    const surface=SURFACES[kind==='shop'?'concrete':kind]
    v.wheels[i].surface=surface
    grip+=surface.grip
    drag+=surface.drag
  }
  road.grip=grip*.25
  road.drag=drag*.25
  v.coverYaw=v.yaw
}

export function roadGrip(v,chunks) {
  const {x,z}=v.position
  if(chunks?.index && ((x-v.coverX)**2+(z-v.coverZ)**2>=.28**2 ||
    v.coverX===undefined || v.wheels && Math.abs(v.yaw-v.coverYaw)>.1)) {
    // Auf dem Autobahnband keine leeren Stadtzellen entlang der Fahrt erzeugen.
    const index=chunks.outside?null:chunks.index
    if(v.wheels) wheelSurfaces(v,index)
    const cell=index?.cell(Math.floor(x/WORLD.chunk),Math.floor(z/WORLD.chunk))
    const kind=surfaceType(v.position,cell)
    v.surface=kind==='shop'?'concrete':kind
    v.coverX=x
    v.coverZ=z
  }
  return chunks?.index && v.wheels ? v.wheelRoad : SURFACES[v.surface]
}
