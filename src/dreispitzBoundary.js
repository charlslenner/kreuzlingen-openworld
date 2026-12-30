import { DREISPITZ, dreispitzLocal, dreispitzWorld } from './dreispitzSite.js'

// Esplanade und Saalbau im lokalen X/−Y-Raster. Nur der Fussweg darf
// den Kreis verlassen. Die Schulhausseite hinter dem Platz bleibt gesperrt.
const areas=[[0,-46.1,22.7,0],[22.7,-56.2,47.7,0]]
const near=(x,z)=>Math.abs(x-DREISPITZ.x)<75 && Math.abs(z-DREISPITZ.z)<75

export function dreispitzBoundary(x,z,driving) {
  if(!near(x,z)) return
  const [u,v]=dreispitzLocal(x,z)
  if(areas.some(([l,t,r,b])=>u>=l-1e-6 && u<=r+1e-6 && v>=t-1e-6 && v<=b+1e-6))
    return driving?'Weiter zu Fuss · Dreispitz':''
}

// Bei einem Schritt über die Kante auf die nächstgelegene Fläche
// gleiten, statt quer durch den Saal zur Kreislinie zurückzuspringen.
export function limitToDreispitz(pos,excess) {
  if(!near(pos.x,pos.z)) return false
  const [x,z]=dreispitzLocal(pos.x,pos.z)
  let best=excess*excess,point
  for(const [l,t,r,b] of areas) {
    const u=Math.max(l,Math.min(r,x)),v=Math.max(t,Math.min(b,z))
    const d=(u-x)**2+(v-z)**2
    if(d===0) return true
    if(d<best) {
      best=d
      point=[u,v]
    }
  }
  if(!point) return false
  ;[pos.x,pos.z]=dreispitzWorld(...point)
  return true
}
