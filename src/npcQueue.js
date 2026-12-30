import { INTERACTION } from './interactionConfig.js'

// Die Reihenfolge ergibt sich ausschliesslich aus den Verträgen der
// Attractors. Auch eine auslaufende Reservierung lässt keine Person in
// einer zweiten Liste zurück. Platz 0 liegt direkt an der Bedienung.
export class NpcQueue {
  constructor(system,id,kind,points,delay=.34) {
    this.system=system
    this.id=id
    this.kind=kind
    this.delay=delay
    this.slots=points.map((p,index)=>({...p,index,id:id+'/'+index,access:p}))
  }

  index(actor) {
    const slot=this.system.users.get(actor)?.slot
    return slot?.objectId===this.id?slot.index:-1
  }

  get length() {
    let count=0
    for(const q of this.slots) if(this.system.claims.has(q.id)) count++
    return count
  }

  join(actor) {
    const sys=this.system
    if(sys.users.has(actor)) return false
    // Eine soeben entstandene Lücke gehört der nachrückenden Person.
    const index=this.slots.findLastIndex(q=>sys.claims.has(q.id))+1
    if(index>=this.slots.length) return false
    this.slots=sys.register({id:this.id,kind:this.kind,mode:'queue',npc:false,
      radius:-1,slots:this.slots}).slots
    if(!sys.reserve(actor,this.slots[index])) {
      if(!this.length) sys.remove(this.id)
      return false
    }
    return true
  }

  advance(actor) {
    const sys=this.system,i=this.index(actor)
    if(i<0) return null
    const claim=sys.users.get(actor)
    claim.expires=sys.clock+INTERACTION.lease
    const next=this.slots[i-1]
    if(next && sys.available(next)) {
      claim.stepAt??=sys.clock+this.delay
      if(sys.clock>=claim.stepAt) {
        sys.cancel(actor)
        if(!sys.reserve(actor,next)) return null
        return next
      }
    }
    return claim.slot
  }

  arrive(actor) {
    return this.index(actor)>=0 && this.system.arrive(actor)
  }

  leave(actor) {
    if(this.index(actor)>=0) this.system.cancel(actor)
    if(!this.length) this.reset()
  }

  reset() {
    this.system.remove(this.id)
  }
}
