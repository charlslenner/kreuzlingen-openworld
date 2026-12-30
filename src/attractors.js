import { WORLD } from './config.js'
import { INTERACTION as cfg, INTERACTION_LABELS } from './interactionConfig.js'

const cell = v => Math.floor(v/cfg.cell)
const key = (i,j) => i+','+j
const distance2 = (p,q) => (p.x-q.x)**2+(p.z-q.z)**2

// Ortsdaten überleben die Grafikabschnitte. Nur die laufenden Verträge
// referenzieren Personen. Ein Platz hat genau einen Inhaber, auch im Anmarsch.
export class Attractors {
  objects=new Map()
  cells=new Map()
  claims=new Map()
  users=new Map()
  clock=0

  register({id,slots,kind,mode='sit',...options}) {
    if(this.objects.has(id)) return this.objects.get(id)
    if(!id || !slots?.length) throw Error('Interaktionsort ohne Kennung oder Platz')
    const object={id,kind,capacity:slots.length,slots:[]}
    for(const [i,point] of slots.entries()) {
      const slot={id:id+'/'+i,objectId:id,kind,mode,radius:cfg.radius,min:cfg.min,max:cfg.max,
        chance:cfg.chance,npc:true,interruptible:true,...options,...point}
      const {x,z,y,yaw,access:a}=slot
      if(!a || ![x,z,y,yaw,a.x,a.y,a.z].every(Number.isFinite)) throw Error('Ungültiger Platz '+slot.id)
      slot.label??=INTERACTION_LABELS[slot.mode]
      slot.chunk=key(Math.floor(x/WORLD.chunk),Math.floor(z/WORLD.chunk))
      slot.cell=key(cell(a.x),cell(a.z))
      object.slots.push(slot)
      if(!this.cells.has(slot.cell)) this.cells.set(slot.cell,new Set())
      this.cells.get(slot.cell).add(slot)
    }
    this.objects.set(id,object)
    return object
  }

  remove(id) {
    const object=this.objects.get(id)
    if(!object) return
    for(const slot of object.slots) {
      const claim=this.claims.get(slot.id)
      if(claim) this.cancel(claim.actor)
      const bucket=this.cells.get(slot.cell)
      bucket.delete(slot)
      if(!bucket.size) this.cells.delete(slot.cell)
    }
    this.objects.delete(id)
  }

  available(slot) {
    if(!this.cells.get(slot.cell)?.has(slot) || this.claims.has(slot.id)) return false
    for(const {slot:q} of this.claims.values()) {
      if(slot.group && slot.group===q.group) return false
      if(Math.abs(slot.access.y-q.access.y)<1.5 &&
         (distance2(slot,q)<cfg.gap**2 || distance2(slot.access,q.access)<cfg.gap**2)) return false
    }
    return true
  }

  near({x,z},r) {
    const result=[]
    for(let i=cell(x-r);i<=cell(x+r);i++) for(let j=cell(z-r);j<=cell(z+r);j++) {
      const bucket=this.cells.get(key(i,j))
      if(bucket) for(const slot of bucket) {
        const a=slot.access
        if((x-a.x)**2+(z-a.z)**2<=r*r && this.available(slot)) result.push(slot)
      }
    }
    return result
  }

  busyNear(slot,r) {
    let n=0
    for(const {slot:q} of this.claims.values())
      if(Math.abs(slot.y-q.y)<1.6 && distance2(slot,q)<r*r) n++
    return n
  }

  reserve(actor,slot) {
    if(this.users.has(actor) || !this.available(slot)) return false
    const claim={actor,slot,occupied:false,expires:this.clock+cfg.lease}
    this.claims.set(slot.id,claim)
    this.users.set(actor,claim)
    return true
  }

  arrive(actor) {
    const claim=this.users.get(actor)
    if(!claim || claim.occupied) return false
    claim.occupied=true
    return true
  }

  cancel(actor) {
    const claim=this.users.get(actor)
    if(!claim) return
    this.claims.delete(claim.slot.id)
    this.users.delete(actor)
  }

  tick(dt) {
    this.clock+=dt
    for(const {actor,expires} of this.users.values()) if(expires<=this.clock) this.cancel(actor)
  }

  reset() {
    for(const actor of this.users.keys()) this.cancel(actor)
    this.clock=0
  }
}
