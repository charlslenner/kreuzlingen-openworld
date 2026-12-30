import { MathUtils } from 'three'
import { EMPLOYEE, SCOOTER, STATION } from './config.js'
import { VEHICLE_STATE } from './scooter.js'
import { layout } from './shopLayout.js'
import { distance, face, ShopAisles, shopGate } from './shopAisles.js'
import { NpcQueue } from './npcQueue.js'
import { SHOP as cfg } from './npcRoutineConfig.js'
import { memoryGaze,placeRisk } from './npcMemoryReaction.js'

export { shopGate }
const {clamp,lerp}=MathUtils
const {coolers,coffee,table,counter,islands,press,bakery,fruit}=layout
function shelf(name,x,z,yaw) {
  const c=Math.cos(yaw),s=Math.sin(yaw)
  return {name,x,z,yaw,reach:{x:x+.54*s-.14*c,y:1.23,z:z+.54*c+.14*s}}
}
const chiller=shelf('Kühlwand',coolers.x,coolers.front+.51,Math.PI)
const cafe=shelf('Kaffeemaschine',coffee.x,coffee.front+.51,Math.PI)
const shelves=[
  shelf('Früchte',fruit.x,fruit.back-.51,0),
  shelf('Zeitschriften',press.left-.51,press.front+.51,Math.PI/2),
  shelf('Backwaren',bakery.x,bakery.front+.51,Math.PI),
  ...islands.map((q,i)=>shelf('Regal '+(i+1),q.x,q.back-.51,0))
]
// Dieselben Anker wie in shopCheckout.register. Die linke Hand bedient
// die Tastatur am Terminal, der Mitarbeiter tippt hinten auf den Schirm.
const [,terminal,screen]=layout.displays
const payment={x:terminal.x+.073,z:terminal.z,y:terminal.base+.154}
const service={x:counter.left-.385,z:screen.z,yaw:Math.PI/2,
  reach:{x:screen.x-.067,z:screen.z+.104,y:screen.h-.132}}
const line=[.22,1.19,2.15].map(d=>({x:counter.right+.39,z:terminal.z-d,y:0,yaw:-Math.PI/2}))
const approach={x:counter.right+1.33,z:-4.16}
const afterCounter={x:islands[1].x,z:-1.52}
const forecourt={x:-3.28,z:2.33,yaw:.4}
const standing={x:table.left-.45,z:table.z,yaw:Math.PI/2}
const outside={x:-1.89,z:2.18,yaw:-.25}
const beside={x:-3.84,z:2.86,yaw:.32}
// Helle geschlossene Front zwischen der rechten Türhälfte und dem Automaten.
const wall={x:2.58,z:.76,yaw:0,name:'Arbeitspause'}
const wallRest={id:'tamoil-pause',kind:'Tankstellenwand',mode:'lean',radius:-1,npc:false,
  slots:[{x:wall.x,z:.475,y:1.3,yaw:Math.PI,access:{x:wall.x,z:.67,y:0}}]}
const bin={x:STATION.pumps[1]+.12,z:STATION.row-1.76,yaw:0,
  reach:{x:STATION.pumps[1],z:STATION.row-1.2,y:1.16}}
const patrol=[chiller,shelves[3],shelves[0],forecourt,wall,shelves[2],shelves[4],service]
const waitingGestures=['watch','relax','impatient']
const pick=(random,a)=>a[Math.min(a.length-1,Math.floor(random()*a.length))]
const between=(random,[a,b])=>lerp(a,b,random())
const gesture=(p,activity=null,progress=0,reach=null)=>Object.assign(p,{activity,progress,reach})
const clear=p=>{gesture(p);p.prop=null}

// Die Wegentscheidung auf dem Trottoir bleibt beim Tagesplan. Ein Besuch
// besitzt nur die kurzen Wege, Gesten und Fristen bis zur Rückkehr.
export class NpcShopping {
  visits=new Map()

  constructor(session) {
    this.session=session
    this.aisles=new ShopAisles(session)
    this.queue=new NpcQueue(session.interactions,'tamoil-kunden','Kasse',line,cfg.queueDelay)
    this.reset()
  }

  reset() {
    for(const health of this.visits.keys()) this.cancel(health)
    this.queue.reset()
    this.duty={stage:'Kasse',next:0,target:service,remaining:3,stay:3}
    this.stats={started:0,completed:0,aborted:0,served:0,drinks:0,discarded:0,failed:0}
    this.riderVisits=0
  }

  start(health,random,variant,stay=0) {
    const p=health.pose
    if(health.active || !health.hp || p.interaction || this.visits.has(health)) return false
    const rider=stay>0
    if(!variant) {
      const r=health.routine,n=r?.needs
      // Der erste Einkauf am Morgen und spätere Besuche haben ein
      // unterschiedliches Gewicht. Auch bei Durst bleiben Alternativen.
      if(r?.code.includes('E') && !r.history.length)
        variant=n.thirst>cfg.thirst || random()<cfg.drinkChance?'drink':n.shop>cfg.basket?'bag':'browse'
      else {
        const roll=random()
        const browse=cfg.browseChance*(1+(n?.curiosity??0)-(n?.shop??0)*.5)
        const bag=cfg.bagChance*(1+(n?.shop??0)-(n?.thirst??0)*.8)
        variant=roll<browse?'browse':roll<browse+bag?'bag':'drink'
      }
    }
    const product=random()<cfg.coffeeChance?'cup':random()<cfg.canChance?'can':'bottle'
    const shelf=variant==='drink'?product==='cup'?cafe:chiller:pick(random,shelves)
    const extra=!rider && (variant==='browse' || random()<cfg.secondShelf) && placeRisk(health,shopGate)<.32
    const first=extra?pick(random,shelves.filter(q=>q!==shelf)):shelf
    const visit={variant,random,stay,rider,age:0,product,shelf,first,paid:false,aborted:false,
      speed:rider?SCOOTER.walkSpeed:clamp(health.routine?.pace??cfg.speed,1.12,1.58),
      patience:between(random,cfg.patience),inside:rider || random()<cfg.tableChance}
    this.visits.set(health,visit)
    this.stats.started++
    health.cancelShopping=()=>this.cancel(health)
    this.go(health,visit,first.name,first,'inspect',rider?cfg.brief:between(random,cfg.inspect))
    return true
  }

  cancel(health,complete=false) {
    const v=this.visits.get(health)
    if(!v) return
    if(complete && !v.aborted) this.stats.completed++
    else { v.aborted=true; this.stats.aborted++ }
    this.queue.leave(health.pose)
    if(v.leaning) health.cancelRest?.()
    this.visits.delete(health)
    health.cancelShopping=null
    clear(health.pose)
  }

  go(health,v,stage,target,action=null,duration=0) {
    gesture(health.pose)
    Object.assign(v,{stage,target,path:null,action,duration,elapsed:0,blocked:0,retry:0})
  }

  leave(health,v,aborted=false) {
    const p=health.pose
    this.queue.leave(p)
    v.aborted||=aborted
    if(!v.paid) p.prop=null
    // Vor dem Rückweg darf der Fahrer die restliche Aufenthaltszeit
    // nutzen. Den Eingang hält er währenddessen frei.
    if(v.rider && !v.outbound) {
      const target=v.inside && v.paid?standing:cafe
      this.go(health,v,'Abmarsch',target,'relax',Math.max(0,v.stay-v.age))
    } else this.outward(health,v)
  }

  outward(health,v) {
    v.outbound=true
    if(v.paid && v.variant==='drink' && !v.consumed) {
      const waiting=Array.from(this.visits.values()).some(other=>other!==v && other.target===outside)
      const preferSide=placeRisk(health,outside)>placeRisk(health,beside)+.12 &&
        !Array.from(this.visits.values()).some(other=>other!==v && other.target===beside)
      this.go(health,v,'Trinken',waiting || preferSide?beside:outside,'drink',cfg.drink)
    }
    else if(v.consumed && health.pose.prop) this.go(health,v,'Entsorgen',bin,'discard',cfg.discard)
    else this.go(health,v,'Rückweg',shopGate)
  }

  checkout(health,v,dt) {
    const p=health.pose,{queue}=this
    v.waited+=dt
    const slot=queue.advance(p)
    if(!slot || v.waited>=v.patience && !v.paying) {
      this.leave(health,v,true)
      return
    }
    if(!this.aisles.walk(health,v,slot,dt,v.speed)) {
      gesture(p)
      return
    }
    if(!face(p,slot.yaw,dt)) return
    queue.arrive(p)
    const employee=this.session.employee?.health
    if(slot.index===0 && employee && !employee.active && employee.hp && !employee.pose.interaction &&
      distance(employee.pose,service)<.045 && this.duty.stage==='Bedienen') {
      v.paying=(v.paying??0)+dt
      gesture(p,'pay',Math.min(1,v.paying/cfg.pay),payment)
      if(v.paying<cfg.pay) return
      this.stats.served++
      v.paid=true
      queue.leave(p)
      if(v.variant==='bag') p.prop='bag'
      // Über den Fenstergang abgehen, nie durch die Warteschlange.
      this.go(health,v,'Kasse verlassen',afterCounter)
    } else {
      v.paying=0
      const cycle=v.waited/cfg.waitCycle
      gesture(p,waitingGestures[Math.floor(cycle)%3],cycle%1)
    }
  }

  finishStep(health,v) {
    const p=health.pose
    if(v.action==='inspect') {
      if(v.target!==v.shelf)
        this.go(health,v,v.shelf.name,v.shelf,'inspect',between(v.random,cfg.inspect))
      else if(v.variant==='browse') this.leave(health,v)
      else if(v.variant==='drink') {
        p.prop=v.product
        this.go(health,v,'Getränk nehmen',v.shelf,'take',cfg.take)
        gesture(p,'take',0,v.shelf.reach)
      } else this.go(health,v,'Zur Kasse',approach)
    } else if(v.action==='take') this.go(health,v,'Zur Kasse',approach)
    else if(v.action==='drink') {
      v.consumed=true
      if(health.routine) health.routine.needs.thirst=0
      this.stats.drinks++
      this.leave(health,v)
    } else if(v.action==='discard') {
      p.prop=null
      this.stats.discarded++
      this.outward(health,v)
    } else if(v.target===afterCounter) {
      const tableFree=!this.session.interactions.claims.has('tamoil-stehtisch/0') &&
        !Array.from(this.visits.values()).some(other=>other!==v && other.target===standing)
      if(v.variant==='drink' && v.inside && tableFree && placeRisk(health,standing)<.38 &&
         (!v.rider || v.stay-v.age>cfg.drink+cfg.returnTime+1.5))
        this.go(health,v,'Trinken',standing,'drink',cfg.drink)
      else { v.inside=false; this.leave(health,v) }
    } else if(v.target===approach) {
      if(!this.queue.join(p)) return this.leave(health,v,true)
      v.waited=0
      this.go(health,v,'Anstehen',this.queue.slots[this.queue.index(p)])
    } else if(v.target===shopGate && v.rider && this.session.bike?.state===VEHICLE_STATE.PARKED &&
        v.random()<cfg.leanChance && this.duty.target!==wall && !this.session.interactions.objects.has(wallRest.id)) {
      this.go(health,v,'Pause',wall)
    } else if(v.target===wall && this.lean(health)) v.leaning=true
    else this.cancel(health,true)
  }

  step(health,v,dt) {
    const p=health.pose,n=health.notice
    if(v.leaning) {
      if(this.session.bike?.state!==VEHICLE_STATE.PARKED) this.session.interactions.stop(p)
      if(!health.cancelRest || !this.session.rest.advance(health,dt)) this.cancel(health,true)
      return
    }
    if(n && n.age>=0 && n.age<n.pause && Math.abs(p.z)>1.3) {
      p.gait=Math.max(0,p.gait-7*dt)
      return
    }
    v.age+=dt
    if(v.rider && !v.outbound) {
      if(v.age>=v.stay) {
        this.queue.leave(p)
        if(!v.paid) p.prop=null
        this.outward(health,v)
      } else if(v.stay-v.age<cfg.returnTime && !v.paid && !v.paying && v.stage!=='Abmarsch') {
        this.leave(health,v,v.variant!=='browse')
      }
    }
    if(v.stage==='Anstehen') return this.checkout(health,v,dt)
    // Zwei Personen können die Kassengasse von verschiedenen Seiten
    // erreichen. Bereits am Rand anmelden, sonst versperren sie sich
    // beim Versuch, exakt denselben Punkt zu betreten, gegenseitig den Weg.
    if(v.target===approach && distance(p,approach)<cfg.joinRadius) return this.finishStep(health,v)
    if(v.target===bin) {
      // An der einspurigen Insel erst die Person am Fach herunterlassen.
      // Der Abstand reicht für den Rückweg zur anderen Seite des Vorplatzes.
      const gap=distance(p,bin)
      if(gap<cfg.binAccess) for(const [other,visit] of this.visits) {
        if(health===other || visit.target!==bin && visit.target!==shopGate) continue
        if(distance(other.pose,bin)>=gap) continue
        p.gait=Math.max(0,p.gait-7*dt)
        return
      }
    }
    if(!this.aisles.walk(health,v,v.target,dt,v.speed)) {
      if(v.blocked>=cfg.block && v.target!==shopGate && v.stage!=='Abmarsch') {
        this.stats.failed++
        if(v.target===wall) this.cancel(health,true)
        else if(v.action==='drink' && v.target===standing) {
          v.inside=false
          this.leave(health,v)
        } else {
          if(v.action==='discard' || v.action==='drink') {p.prop=null;v.consumed=true}
          this.leave(health,v,true)
        }
      }
      return
    }
    if(v.action && !face(p,v.target.yaw,dt)) return
    if(v.action) {
      const glance=memoryGaze(health)
      v.elapsed+=dt*(1+(v.action==='inspect'?glance?.spacing??0:0))
      gesture(p,v.action,Math.min(1,v.elapsed/Math.max(.01,v.duration)),v.target.reach)
      if(v.elapsed<v.duration || v.stage==='Abmarsch') return
    }
    this.finishStep(health,v)
  }

  advance(health,dt) {
    if(health.active || !health.hp) this.cancel(health)
    const v=this.visits.get(health)
    if(!v) return false
    // Auch bei gebündelten Fernticks nur kurze, geprüfte Schritte.
    while(dt>1e-8 && this.visits.has(health)) {
      const step=Math.min(dt,cfg.maxStep)
      this.step(health,v,step)
      dt-=step
    }
    return this.visits.has(health)
  }

  lean(health) {
    const {rest,interactions:sys}=this.session,p=health.pose
    if(sys.objects.has(wallRest.id) || sys.chunks && !sys.chunks.ready(p.x,p.z,1)) return false
    const q=sys.register(wallRest).slots[0],r=rest.state(health)
    if(!rest.takePlace(r,q,between(r.random,cfg.lean))) {
      sys.remove(wallRest.id)
      return false
    }
    const release=health.cancelRest
    health.cancelRest=()=>{
      release()
      sys.remove(wallRest.id)
    }
    return true
  }

  // Die aktuelle Station des Rundgangs bleibt bei einer Rückberufung
  // erhalten. Der Weg wird nach der letzten Bedienung neu geprüft.
  work(health,rest,dt,occupied,attention) {
    const p=health.pose,d=this.duty,random=rest.state(health).random
    let requested=this.queue.length>0 || this.session.scooterNPC?.health.tripState==='WALK_TO_SHOP'
    for(const v of this.visits.values()) {
      if(!v.aborted && !v.paid && v.variant!=='browse' && (v.rider || v.age>cfg.notice)) requested=true
    }
    if(health.cancelRest) {
      if(requested && p.interaction) this.session.interactions.stop(p)
      if(rest.advance(health,dt,occupied)) return
    }
    if(attention && attention.age<attention.pause && Math.abs(p.z)>1.3) {
      p.gait=Math.max(0,p.gait-6*dt)
      return
    }
    if(requested && !d.requested) {
      d.requested=true
      d.resume=d.target
      this.go(health,d,'Zur Kasse',service)
    } else if(!requested && d.requested) {
      d.requested=false
      this.go(health,d,'Rundgang',d.resume)
    }
    if(!this.aisles.walk(health,d,d.target,dt,requested?cfg.hurry:EMPLOYEE.walkSpeed,occupied)) {
      if(!requested && d.blocked>cfg.block) this.go(health,d,'Rundgang',service)
      return
    }
    if(requested) {
      const first=this.session.interactions.claims.get(this.queue.slots[0].id)
      const customer=first?.actor
      const yaw=customer?Math.atan2(customer.x-p.x,customer.z-p.z):service.yaw
      if(!face(p,yaw,dt)) return
      d.stage='Bedienen'
      if(first?.occupied && customer.activity==='pay') gesture(p,'serve',customer.progress,service.reach)
      else gesture(p)
      return
    }
    if(!face(p,d.target.yaw,dt)) return
    if(d.stage==='Rundgang') {
      const q=d.target
      d.stage=q===service?'Kasse':q===forecourt?'Zapfsäulen':q.name
      d.stay=between(random,q===service?EMPLOYEE.wait:cfg.shift)
      d.remaining=d.stay
      if(q===wall && this.lean(health)) {
        d.remaining=0
        return
      }
      if((q===service || q===forecourt) && random()<cfg.restChance &&
         rest.offer(health,'employee',d.remaining)) return
    }
    // Nur den freiwilligen Aufenthalt kürzen, nie den Griff zum Regal
    // oder den Dienst an der Kasse. Der nächste Kontrollpunkt bleibt bestehen.
    const glance=memoryGaze(health)
    d.remaining-=dt*(1+(d.target===forecourt || d.target===wall?1.8*(glance?.spacing??0):0))
    const t=1-clamp(d.remaining/d.stay,0,1)
    if(d.target===service || d.target===forecourt || d.target===wall) gesture(p,d.target===service?'arms':'relax',t)
    else if(t<.5) gesture(p,'inspect',t*2)
    else gesture(p,'arrange',t*2-1,d.target.reach)
    if(d.remaining<=0) {
      // Der Motorradfahrer kann die Wand auf dem Weg zum Parkplatz
      // bereits ansteuern. Der eigentliche Platz wird erst vor Ort belegt.
      if(patrol[d.next]===wall && (random()>=cfg.leanChance ||
          Array.from(this.visits.values()).some(v=>v.target===wall))) d.next++
      this.go(health,d,'Rundgang',patrol[d.next])
      d.next=(d.next+1)%patrol.length
    }
  }

  bikePause(health,rest) {
    const random=rest.state(health).random
    return between(random,cfg.lookAtBike)
  }

  riderStart(health,rest,wait) {
    const random=rest.state(health).random
    const stay=this.riderVisits++?wait:Math.max(wait,cfg.firstWait)
    this.start(health,random,stay<cfg.minimumTime?'browse':'drink',stay)
    return stay
  }
}
