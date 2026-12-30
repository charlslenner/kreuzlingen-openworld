import assert from 'node:assert/strict'
import { bahnhof,haupt,kreisel,loewen } from '../src/area.js'
import { gap } from '../src/npcRoutine.js'

// Wechselnde Beobachtungsorte. Die Kollisionen sind wie im Verkehrscheck
// durchgehend geladen. Echte Entladungen werden separat im Chunk-Test geprüft.
const locations=[[0,22],kreisel.platform.point(60,-1.46),bahnhof.point(162,13),
  haupt.at(540,12),[339,46],loewen.at(125,-12),[0,22],kreisel.main.at(42,21),
  bahnhof.point(205,15),[0,22]]

export function monitor(session) {
  const {rest,interactions}=session,shop=rest.shop
  const people=[...rest.states.values()]
  const actors=new Set(people.map(r=>r.health.pose))
  assert.equal(actors.size,35)
  const last=new Map(),places=new Set(),stuck=new Set()
  let jumps=0,orphaned=0,peak=0,longest=0,firstDoor=null
  return {
    move(frame) {
      if(frame%5400) return
      const [x,z]=locations[(frame/5400)%locations.length]
      session.player.position.set(x,0,z)
    },
    sample(frame) {
      peak=Math.max(peak,shop.queue.length)
      if(frame%3) return
      assert.equal(rest.states.size,35)
      for(const {actor,slot} of interactions.claims.values()) {
        if(!actors.has(actor) || slot.mode==='queue' && !people.some(r=>r.health.pose===actor && shop.visits.has(r.health)) ||
           slot.mode!=='queue' && actor.interaction?.slot!==slot) orphaned++
      }
      for(const r of people) {
        const {health:h,citizen:c,trip:t}=r,p=h.pose
        assert.equal(h.routine,r)
        const visit=shop.visits.get(h),duty=h===session.employee.health?shop.duty:null
        if(!c && !visit && !duty || c?.car || c?.exit || h.active) {last.delete(h);continue}
        const old=last.get(h),stage=visit?.stage??duty?.stage??t?.stage
        if(!firstDoor && stage && r.plan?.kind==='shop' && p.z<0) firstDoor=rest.time
        if(old && gap(old,p)>1.26) jumps++
        // An der Kasse kann der Mitarbeiter mehrere Kunden am selben
        // Ort bedienen. Eine abgeschlossene Zahlung ist messbarer Fortschritt.
        const served=duty?shop.stats.served:0
        const still=old && stage===old.stage && served===old.served && gap(old,p)<.025?old.still+.1:0
        // Der Dienst ruht ausserhalb des Simulationsradius, solange
        // keine Kundschaft anwesend ist. Das ist kein blockierter Weg.
        if(duty && !shop.visits.size && gap(p,session.subject.position)>32) {
          last.delete(h)
          continue
        }
        longest=Math.max(longest,still)
        if((still>48 || t?.retries>8 || visit?.age>145) && !stuck.has(r.id)) {
          stuck.add(r.id)
          console.log('Blockierung',r.id,rest.time,p.x,p.z,stage,r.plan?.id,t?.index)
        }
        if(t?.success) places.add(r.plan.label)
        last.set(h,{x:p.x,z:p.z,stage,still,served})
      }
    },
    result() {
      return {people:actors.size,stuck:[...stuck],longestStationary:Math.round(longest),jumps,
        orphaned,peakQueue:peak,firstDoor,places:[...places]}
    }
  }
}
