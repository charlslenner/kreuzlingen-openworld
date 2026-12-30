import assert from 'node:assert/strict'
import { Combat } from '../src/combat.js'
import { MEMORY } from '../src/npcMemoryConfig.js'
import { vehicleId } from '../src/vehicleIdentity.js'

// Beide Durchläufe benutzen die gleichen Startwerte und Kartenorte.
// Im Mischlauf werden nur Position und Eingaben des Spielers vorgegeben.
export function memoryMonitor(s,mixed) {
  const people=s.memories.people
  const combat=new Combat(s.world,[...s.people.others,...s.people.targets],s.people)
  const targets=new Map(people.map(h=>[h,h.memory]))
  const actors=new Set(),counts={},last=new Map()
  const cars=new Map(s.vehicles.map(v=>[vehicleId(s,v),v]))
  const entered=new Map()
  const player=s.player,p=player.position,lady=s.lady.health.pose
  const original=s.car.position.clone(),yaw=s.car.yaw
  const dt=1/30
  let interrupted=0,resumed=0,wrong=0,identified=0,peak=0,hit=false
  let saved,attackUntil=-1
  assert.equal(cars.size,25)
  assert.ok(!cars.has(null))
  assert.equal(targets.size,35)
  function move(frame) {
    if(!mixed) return
    const t=frame/30,local=t%180
    // Ein Einkauf wird durch einen echten Treffer unterbrochen.
    if(!hit && t>11 && t<46 && attackUntil<0) {
      const h=s.people.people[0].health,q=h.pose
      if(h.routine.trip && !h.crossing && q.z>3) {
        const x=q.x+.95*Math.sin(q.yaw),z=q.z+.95*Math.cos(q.yaw)
        if(!s.world.clearBox(x,z,0,.28,.28,1.8)) return
        saved=p.clone()
        player.reset({x,z,y:q.y,yaw:q.yaw})
        attackUntil=t+.56
        combat.update(dt,player,true,false)
        return
      }
    }
    if(attackUntil>0) {
      combat.update(dt,player,false,false)
      hit||=combat.struck
      if(t>attackUntil) {
        p.copy(saved)
        player.punch=null
        attackUntil=-1
        combat.reset()
      }
      return
    }
    // Drei Besuche am Pylon. Zuerst zweimal schieben, dann zweimal
    // mit deutlichem Abstand vorbeigehen und den Vorplatz verlassen.
    if(Math.floor(t/180)%3) return
    // Separater Teststand für die Fahrererkennung. Der stehende Mustang
    // zeigt zum Pylon. Die beiden Signale gehen über die echte Hupentaste.
    if(local>=160 && local<165) {
      if(local===160) {
        s.car.removeFootprint?.()
        s.vehicle=s.car
        s.car.state='PLAYER_CONTROLLED'
        s.car.position.set(lady.x-4,0,lady.z)
        s.car.yaw=-Math.PI/2
        // Der Aufbauwechsel des Prüfstands ist keine überstrichene Fahrt.
        s.people.contacts.cars.delete(s.car)
      }
      if(local===162 || local===163) s.input.horn=true
    } else if(local===165) {
      s.vehicle=null
      s.car.position.copy(original)
      s.car.yaw=yaw
      s.people.contacts.cars.delete(s.car)
      s.park()
      player.reset({...saved,yaw:0})
    }
    if(local>=60 && local<154) {
      if(local===60) saved=p.clone()
      const u=(local-60)%32
      player.yaw=lady.yaw
      player.moveIntent=local<68 && (u>1 && u<2.65 || u>4 && u<5.7)
      if(local<68) p.set(lady.x-(player.moveIntent?1.07:2),0,lady.z)
      else if(u<5) p.set(lady.x-3,0,lady.z-2+u)
      else p.set(0,0,6)
    } else if(local===154) p.copy(saved)
  }
  function sample(frame) {
    let total=0
    for(const h of people) {
      const m=h.memory,r=h.routine
      if(r.interrupted && !entered.has(h)) {
        interrupted++
        entered.set(h,r.plan)
      } else if(!r.interrupted && entered.has(h)) {
        if(!h.active && h.hp && r.plan && r.plan===entered.get(h)) resumed++
        entered.delete(h)
      }
      if(frame%6===0) {
        assert.equal(targets.get(h),m)
        assert.ok(m.events.length<=MEMORY.events && m.vehicles.size<=MEMORY.vehicles &&
          m.contacts.size<=MEMORY.contacts && m.places.length<=MEMORY.places)
        total+=m.events.length
      }
      const current=m.events[0]
      if(!current || current===last.get(m)) continue
      for(const e of m.events) {
        if(e===last.get(m) || e.time<s.memories.time-dt-.00001) break
        actors.add(h.personality.index)
        counts[e.kind]=(counts[e.kind]??0)+1
        if(e.driver==null) continue
        identified++
        // Unabhängige Kontrolle an den tatsächlichen Sitzen des Prüflaufs.
        const car=cars.get(e.vehicle)
        const expected=car===s.vehicle?'player':car===s.bike && car.state==='NPC_DRIVING'?32:car?.driver?.health.personality.index
        if(e.driver!==expected || !car || s.buses.includes(car)) wrong++
      }
      last.set(m,current)
    }
    peak=Math.max(peak,total)
  }
  function result() {
    const sum=key=>people.reduce((n,h)=>n+h.memory.stats[key],0)
    return {mixed,people:targets.size,withEvents:actors.size,counts,hit,interrupted,resumed,
      pending:entered.size,stored:sum('stored'),expired:sum('expired'),evicted:sum('evicted'),
      duplicates:sum('duplicates'),recognized:sum('recognized'),upgraded:sum('upgraded'),
      remaining:people.reduce((n,h)=>n+h.memory.events.length,0),peak,identified,wrong}
  }
  return {move,sample,result}
}
