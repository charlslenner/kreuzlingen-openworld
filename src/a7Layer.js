import { A7, WORLD } from './config.js'
import { Batch } from './geometry.js'
import { a7, a7Position } from './a7.js'
import { prepareLandscape } from './a7Landscape.js'
import { drawField } from './a7Fields.js'
import { drawSpan, drawSideRoad, placeSigns, motorwaySolids, bridgeSolid, signPanel } from './a7Mesh.js'

const key=(i,j)=>i*65536+j
const cells=new Map()
function index() {
  const {chunk}=WORLD
  function owner(a,b) {
    const i=Math.floor((a.x+b.x)/2/chunk),j=Math.floor((a.z+b.z)/2/chunk)
    const k=key(i,j)
    if(!cells.has(k)) cells.set(k,{spans:[],sides:[]})
    return cells.get(k)
  }
  const route=a7.route
  placeSigns(route)
  for(const span of [...route.spans,...route.extensions]) owner(span.a,span.b).spans.push(span)
  prepareLandscape((a,b,part)=>owner(a,b).sides.push({a,b,...part}))
}

function release(entry) {
  for(const remove of entry.colliders) remove()
  const {mesh}=entry
  if(!mesh) return
  for(const child of mesh.children) {
    child.geometry.dispose()
    const map=child.material.map
    map.dispose()
    map.image.width=map.image.height=0
    child.material.dispose()
  }
  mesh.removeFromParent()
  mesh.geometry.dispose()
}

// Die Strecke verwendet dasselbe 64-m-Raster wie die Stadt. Für die
// Landschaft genügen gröbere Felder ohne Bodentexturen und Kollisionslast.
export class MotorwayLayer {
  active=new Map()
  queue=[]
  x=Infinity
  z=Infinity

  constructor(scene,world) {
    this.scene=scene
    this.world=world
  }

  plan(x,z) {
    if(Math.abs(this.x-x)<12&&Math.abs(this.z-z)<12) return
    this.x=x
    this.z=z
    // Die gesamte A7 verläuft nordöstlich im gedrehten Szenenraster.
    if(x< -180||z< -140||x+z<620) {
      if(this.active.size) this.dispose()
      return
    }
    if(!cells.size) index()
    const landscape=x+z>1910
    this.queue.length=0
    for(const [id,entry] of this.active) {
      const reach=entry.cell?A7.view+A7.preload:A7.scenery
      if((!entry.cell&&!landscape) || Math.hypot(entry.cx-x,entry.cz-z)>reach+entry.size*.8+WORLD.hysteresis) {
        release(entry)
        this.active.delete(id)
      }
    }
    for(const fields of [false,true]) {
      if(fields&&!landscape) continue
      const size=fields?A7.field:WORLD.chunk,reach=fields?A7.scenery:A7.view+A7.preload
      const range=reach+size*.8
      for(let i=Math.floor((x-range)/size);i<=Math.floor((x+range)/size);i++)
        for(let j=Math.floor((z-range)/size);j<=Math.floor((z+range)/size);j++) {
          const k=key(i,j),id=fields?k+2**32:k
          if(this.active.has(id)) continue
          const cell=fields?null:cells.get(k)
          if(!cell&&!fields) continue
          const cx=(i+.5)*size,cz=(j+.5)*size
          if((cx-x)**2+(cz-z)**2>range*range) continue
          const entry={size,cx,cz,cell,colliders:[]}
          this.active.set(id,entry)
          if(cell) {
            for(const span of cell.spans) motorwaySolids(this.world,span,entry.colliders)
            for(const side of cell.sides) if(side.deck) bridgeSolid(this.world,side,entry.colliders)
          }
        }
    }
    for(const e of this.active.values()) if(!e.done) {
      e.priority=Math.hypot(x-e.cx,z-e.cz)+(e.cell?-45:65)
      this.queue.push(e)
    }
    this.queue.sort((a,b)=>a.priority-b.priority)
  }

  ready(x,z,margin) {
    return (x-this.x)**2+(z-this.z)**2<(A7.view-margin)**2 && !!a7Position(x,z)
  }

  step() {
    const e=this.queue.shift(),{cell,size,cx,cz}=e
    const batch=new Batch()
    if(cell) {
      for(const span of cell.spans) drawSpan(batch,span)
      for(const side of cell.sides) drawSideRoad(batch,side)
    } else drawField(batch,cx-size/2,cz-size/2,size)
    e.mesh=batch.flush(this.scene)
    if(cell) for(const span of cell.spans) if(span.sign) signPanel(e.mesh,span)
    e.done=true
  }

  dispose() {
    for(const entry of this.active.values()) release(entry)
    this.active.clear()
    this.queue.length=0
    this.x=this.z=Infinity
  }
}
