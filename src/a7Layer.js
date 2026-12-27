import { A7, WORLD } from './config.js'
import { A7Batch } from './a7Batch.js'
import { MotorwayBatch } from './a7Light.js'
import { a7, a7Position } from './a7.js'
import { prepareLandscape } from './a7Landscape.js'
import { drawField, prepareFields } from './a7Fields.js'
import { drawSpan, drawSideRoad, motorwaySolids, bridgeSolid } from './a7Mesh.js'
import { placeSigns, signPanel } from './a7Signs.js'

const key=(i,j)=>i*65536+j
const cells=new Map()
let fieldsReady=false
function spanKey(a,b) {
  return key(Math.floor((a.x+b.x)/2/WORLD.chunk),Math.floor((a.z+b.z)/2/WORLD.chunk))
}
function index() {
  function owner(a,b) {
    const k=spanKey(a,b)
    if(!cells.has(k)) cells.set(k,{spans:[],sides:[]})
    return cells.get(k)
  }
  const route=a7.route
  for(const span of placeSigns(route)) owner(span.a,span.b).spans.push(span)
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

  plan(x,z,velocity) {
    const vx=velocity?.x??0,vz=velocity?.z??0
    if((this.x-x)**2+(this.z-z)**2<A7.planStep**2 &&
      (this.vx-vx)**2+(this.vz-vz)**2<4**2) return
    this.x=x
    this.z=z
    this.vx=vx
    this.vz=vz
    // Die gesamte A7 verläuft nordöstlich im gedrehten Szenenraster.
    if(x< -270||z< -140||x+z<420) {
      if(this.active.size||this.queue.length) this.dispose()
      return
    }
    if(!cells.size) index()
    // In Kurven der Fahrbahn folgen, beim Rangieren dem Bewegungsvektor.
    const speed=Math.hypot(vx,vz)
    const lead=this.lead=Math.min(A7.preload,speed*A7.leadSeconds)
    let dx=speed?vx/speed*lead:0,dz=speed?vz/speed*lead:0
    const road=lead>A7.planStep&&a7Position(x,z)
    if(road) {
      const along=(vx*road.dx+vz*road.dz)/speed
      const next=road.s+Math.sign(along)*lead
      if(Math.abs(along)>.65&&road.s>=0&&road.s<=a7.length&&next>=0&&next<=a7.length) {
        const ahead=a7.at(next,road.d)
        dx=ahead.x-x
        dz=ahead.z-z
      }
    }
    this.aheadX=x+dx
    this.aheadZ=z+dz
    // Rundumblick erhalten. Nur den Streifen bis zum vorausberechneten
    // Standort zusätzlich aufbauen.
    const lengthSq=dx*dx+dz*dz
    function distanceSq(cx,cz) {
      const u=cx-x,v=cz-z
      const t=lengthSq?Math.min(1,Math.max(0,(u*dx+v*dz)/lengthSq)):0
      return (u-t*dx)**2+(v-t*dz)**2
    }
    const landscape=x+z>1910
    this.queue.length=0
    for(const [id,entry] of this.active) {
      const reach=entry.cell?A7.view:A7.scenery
      if((!entry.cell&&!landscape) || distanceSq(entry.cx,entry.cz)>(reach+entry.size*.8+WORLD.hysteresis)**2) {
        release(entry)
        this.active.delete(id)
      }
    }
    for(const fields of [false,true]) {
      if(fields&&!landscape) continue
      const size=fields?A7.field:WORLD.chunk,reach=fields?A7.scenery:A7.view
      const range=reach+size*.8
      const right=Math.floor((Math.max(x,this.aheadX)+range)/size)
      const bottom=Math.floor((Math.max(z,this.aheadZ)+range)/size)
      for(let i=Math.floor((Math.min(x,this.aheadX)-range)/size);i<=right;i++)
        for(let j=Math.floor((Math.min(z,this.aheadZ)-range)/size);j<=bottom;j++) {
          const k=key(i,j),id=fields?k+2**32:k
          if(this.active.has(id)) continue
          const cell=fields?null:cells.get(k)
          if(!cell&&!fields) continue
          const cx=(i+.5)*size,cz=(j+.5)*size
          if(distanceSq(cx,cz)>range*range) continue
          const entry={size,cx,cz,cell,colliders:[]}
          this.active.set(id,entry)
          if(cell) {
            for(const span of cell.spans) motorwaySolids(this.world,span,entry.colliders)
            for(const side of cell.sides) if(side.deck) bridgeSolid(this.world,side,entry.colliders)
          }
        }
    }
    for(const e of this.active.values()) if(!e.done) {
      const near=Math.hypot(x-e.cx,z-e.cz)
      e.priority=Math.min(near,Math.sqrt(distanceSq(e.cx,e.cz))+lead*.25)+(e.cell?-45:65)
      this.queue.push(e)
    }
    // Den Landschaftsindex vor der Tunnelausfahrt portionsweise aufbauen.
    if(!fieldsReady&&!landscape) this.queue.push({prepare:true,priority:A7.view})
    this.queue.sort((a,b)=>a.priority-b.priority)
  }

  ready(x,z,margin=0) {
    if((x-this.x)**2+(z-this.z)**2>=(A7.view-margin)**2) return false
    const road=a7Position(x,z)
    return !!road&&this.active.has(spanKey(road.span.a,road.span.b))
  }

  // Anders als die Stadt liegen die A7-Netze schon in Weltkoordinaten.
  // Gegen die tatsächlichen Ausmasse prüfen. Die vorab geladenen Felder
  // bleiben für die Tiefenkarten und für einen sofortigen Schwenk erhalten.
  prepareView(view,eye) {
    for(const {mesh,cell} of this.active.values()) {
      if(!mesh) continue
      const box=mesh.geometry.boundingBox
      const reach=cell?A7.view:A7.scenery
      const dx=Math.max(0,box.min.x-eye.x,eye.x-box.max.x)
      const dz=Math.max(0,box.min.z-eye.z,eye.z-box.max.z)
      if(dx*dx+dz*dz<=reach*reach&&view.intersectsBox(box)) mesh.layers.enable(0)
      else mesh.layers.disable(0)
      for(const panel of mesh.children) panel.layers.mask=mesh.layers.mask
    }
  }

  step() {
    const e=this.queue[0],{cell,size,cx,cz}=e
    if(!cell&&!fieldsReady) {
      fieldsReady=prepareFields(A7.field)
      if(!fieldsReady) return
    }
    if(e.prepare) {
      this.queue.shift()
      return
    }
    if(cell) {
      // Dichte Abschnitte über mehrere Arbeitsschritte verteilen und
      // erst als vollständiges Netz an die Szene übergeben.
      if(!e.batch) {
        e.batch=new MotorwayBatch()
        e.next=0
      }
      const {batch}=e,limit=batch.positions.length+A7.batchVertices*3
      const n=cell.spans.length
      while(e.next<n+cell.sides.length) {
        const i=e.next++
        if(i<n) drawSpan(batch,cell.spans[i])
        else drawSideRoad(batch,cell.sides[i-n])
        if(batch.positions.length>=limit) return
      }
    } else {
      e.batch=new A7Batch()
      drawField(e.batch,cx-size/2,cz-size/2,size)
    }
    e.mesh=e.batch.flush(this.scene)
    e.batch=null
    if(cell) for(const span of cell.spans) if(span.sign) signPanel(e.mesh,span)
    if(e.mesh) {
      e.mesh.geometry.computeBoundingBox()
      // Die bedruckte Vorderseite liegt knapp vor der eigentlichen Tafel.
      if(e.mesh.children.length) e.mesh.geometry.boundingBox.expandByScalar(.2)
    }
    e.done=true
    this.queue.shift()
  }

  dispose() {
    for(const entry of this.active.values()) release(entry)
    this.active.clear()
    this.queue.length=0
    this.x=this.z=Infinity
  }
}
