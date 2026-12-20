import * as T from 'three'
import { country } from './area.js'
import { split } from './boundary.js'
import { WORLD } from './config.js'
import { terrain } from './terrain.js'
import { cut } from './underpass.js'
import { contains } from './collision.js'

function edges(ring) {
  return ring.map(([x,z],i)=>{
    const [u,v]=ring[(i+1)%ring.length]
    return {x,z,dx:u-x,dz:v-z,l:Math.min(x,u),r:Math.max(x,u),t:Math.min(z,v),b:Math.max(z,v)}
  })
}

// Nur die Dreiecke an einer Schnittkante zerlegen. Auch der obere Rand
// des Trogs und die Garagenrampe können eine Chunk-Grenze schneiden.
export function groundGeometry(cell,lod=0) {
  const {left,top}=cell,n=WORLD.chunk
  const holes=cell.sites.map(site=>site.groundCut).filter(Boolean)
  if(cell.cuts) holes.push(...cell.cuts)
  if(cell.trench) holes.push(cut)
  const border=country.nearby(left,top,left+n,top+n)
  const lines=border.concat(holes.flatMap(edges).filter(e=>e.r>=left&&e.l<=left+n&&e.b>=top&&e.t<=top+n))
  const visible=(x,z)=>country.inside(x,z)&&!holes.some(p=>contains(p,x,z))
  const vertices=[],uv=[],indices=[],ids=new Map()
  function vertex(x,z) {
    const key=(x-left)+(n+1)*(z-top)
    const whole=Number.isInteger(x)&&Number.isInteger(z)
    if(whole && ids.has(key)) return ids.get(key)
    const id=vertices.length/3
    vertices.push(x-left-n/2,top+n/2-z,terrain(x,z))
    uv.push((x-left)/n,1-(z-top)/n)
    if(whole) ids.set(key,id)
    return id
  }
  function part(poly) {
    let x=0,z=0
    for(const p of poly) { x+=p[0];z+=p[1] }
    if(!visible(x/poly.length,z/poly.length)) return
    const a=vertex(...poly[0])
    for(let k=2;k<poly.length;k++) indices.push(a,vertex(...poly[k-1]),vertex(...poly[k]))
  }
  function clipped(triangle,lines) {
    let pieces=[triangle]
    for(const e of lines) pieces=pieces.flatMap(p=>split(p,e))
    pieces.forEach(part)
  }
  // Gemeinsame 2-m-Ränder an allen LOD-Übergängen. Im Fernbereich
  // halbieren wir die Rasterdichte, sofern keine Ausschnitte vorliegen.
  const detailed=lines.length || cell.sites.length
  const step=detailed?2:WORLD.terrainSteps[lod]
  if(lines.length || visible(left+n/2,top+n/2))
    for(let z=top;z<top+n;z+=step) for(let x=left;x<left+n;x+=step) {
      const r=x+step,b=z+step
      if(lines.length) {
        const local=lines.filter(e=>e.r>x&&e.l<r&&e.b>z&&e.t<b)
        if(local.length) {
          clipped([[x,z],[x,b],[r,z]],local)
          clipped([[x,b],[r,b],[r,z]],local)
          continue
        }
        if(!visible(x+1,z+1)) continue
      }
      const a=vertex(x,z),c=vertex(x,b),d=vertex(r,b),e=vertex(r,z)
      if(step===2 || (x!==left&&z!==top&&r!==left+n&&b!==top+n)) {
        indices.push(a,c,e,c,d,e)
        continue
      }
      const mid=vertex(x+step/2,z+step/2)
      function side(first,last,boundary,dx,dz,u,v) {
        if(boundary) for(let k=2;k<step;k+=2) {
          const next=vertex(u+k*dx,v+k*dz)
          indices.push(mid,first,next)
          first=next
        }
        indices.push(mid,first,last)
      }
      side(a,c,x===left,0,1,x,z)
      side(c,d,b===top+n,1,0,x,b)
      side(d,e,r===left+n,0,-1,r,b)
      side(e,a,z===top,-1,0,r,z)
    }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}
