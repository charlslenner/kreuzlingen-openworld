import { MathUtils } from 'three'
import { Attractors } from './attractors.js'
import { INTERACTION as cfg } from './interactionConfig.js'
import { advanceMotion, motion, place, position } from './interactionMotion.js'
import { interiorTargets } from './interactionInteriors.js'
import { outdoorTargets, stationary, vehicleTarget, wallTargets } from './interactionTargets.js'
import { terrain, worldY } from './terrain.js'

const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const {lerp}=MathUtils
const still=(car,o)=>stationary(car) && gap(car.position,o)<.001 &&
  Math.abs(car.yaw-o.yaw)<.001 && Math.abs(car.position.y-o.y)<.005
const empty=[]
const gravity={y:0}

// Logische Plätze und Reservierungen sind unabhängig vom Mesh und seiner
// Detailstufe. Bewegungen werden erst bei geladener Physik zugelassen.
export class Interactions extends Attractors {
  cars=new Map()
  walls=new Map()
  selected=null
  refresh=0
  variant=0

  constructor(session,chunks) {
    super()
    this.session=session
    this.world=session.world
    this.chunks=chunks
    outdoorTargets(o=>this.register(o))
    interiorTargets(o=>this.register({...o,npc:false}))
  }

  reset() {
    super.reset()
    this.selected=null
    this.refresh=this.variant=0
    for(const {id} of this.cars.values()) this.remove(id)
    this.cars.clear()
    for(const id of this.walls.keys()) this.remove(id)
    this.walls.clear()
  }

  tick(dt) {
    super.tick(dt)
    this.refresh-=dt
    for(const [actor,{slot}] of this.users) {
      // Anstehen benutzt dieselben Verträge, aber keine Möbelpose.
      if(!actor.interaction && slot.mode!=='queue' || actor.down || actor.hp===0 ||
         slot.vehicle && !still(slot.vehicle,slot.origin)) this.cancel(actor)
    }
  }

  near(p,r) {
    const {car,huracan,fleet}=this.session
    this.syncCar(car,'mustang',p,r)
    this.syncCar(huracan,'huracan',p,r)
    if(fleet) for(let i=0;i<fleet.length;i++) this.syncCar(fleet[i],i,p,r)
    if(this.world.nearby) wallTargets(this.world,p,o=>{
      // Nur der lokale Ausschnitt ist von Interesse. Beim Wiederbesuch
      // entsteht aus derselben Wandkante wieder dieselbe Kennung.
      if(this.walls.size>=cfg.wallLimit) {
        for(const [id,slot] of this.walls) {
          if(this.claims.has(slot.id) || gap(slot,p)<r) continue
          this.remove(id)
          this.walls.delete(id)
          break
        }
      }
      this.walls.set(o.id,this.register(o).slots[0])
    },this.walls)
    return super.near(p,r)
  }

  syncCar(car,key,p,r) {
    if(!car) return
    const target=this.cars.get(car)
    if(target) {
      if(still(car,target.origin)) return
      this.remove(target.id)
      this.cars.delete(car)
    }
    if(!stationary(car) || gap(car.position,p)>r+4) return
    const next=vehicleTarget(car,'auto-'+key)
    this.register(next)
    this.cars.set(car,next)
  }

  clearPeople(actor,q,y=q.y) {
    const {player,people,driving}=this.session
    if(actor!==player && !driving && player && gap(player.position,q)<cfg.gap &&
        Math.abs(worldY(player.position)-y)<1.5) return false
    for(const p of people?.obstacles??empty) {
      if(p!==actor && gap(p,q)<cfg.gap && Math.abs(worldY(p)-y)<1.5) return false
    }
    return true
  }

  // Dieselbe Fusskapsel, begehbare Stufen, Geschosswahl und Weltgrenze
  // wie beim freien Gehen. Auch eine kleine seitliche Korrektur bedeutet,
  // dass der direkte Weg versperrt ist. Keine Suche quer durch Mobiliar.
  probe(actor,p,x,z,checkPeople=true) {
    const oldY=p.y??0
    const q={x,y:oldY-.001,z}
    gravity.y=0
    this.world.resolve(q,oldY,gravity,true)
    if(Math.abs(x-q.x)+Math.abs(z-q.z)>.002 || Math.abs(q.y-oldY)>.325 ||
       checkPeople && !this.clearPeople(actor,q,worldY(q))) return null
    return q
  }

  path(actor,p,a,checkPeople=true) {
    const d=gap(p,a),h=worldY(p)
    if(Math.abs(h-a.y)>cfg.maxRise || this.chunks && !this.chunks.ready(a.x,a.z,.38)) return false
    if(d>.01 && this.world.sight({x:p.x,y:h+1.39,z:p.z},
      {x:(a.x-p.x)/d,y:(a.y-h)/d,z:(a.z-p.z)/d},d)<d-.01) return false
    const n=Math.max(1,Math.ceil(d/.16))
    let q=p
    for(let i=1;i<=n;i++) {
      q=this.probe(actor,q,lerp(p.x,a.x,i/n),lerp(p.z,a.z,i/n),checkPeople)
      if(!q) return false
    }
    return Math.abs(worldY(q)-a.y)<.12
  }

  reachable(actor,slot) {
    if(!this.available(slot) || slot.vehicle && !still(slot.vehicle,slot.origin) ||
       !this.clearPeople(actor,slot,slot.access.y)) return false
    // Oberhalb des Möbels muss auch das kurze Einrücken frei sein.
    // Das schliesst z. B. eine zwischenzeitlich geschlossene Glastür aus.
    const a=slot.access,d=gap(a,slot)
    if(d>.01 && !slot.vehicle && this.world.sight({x:a.x,y:a.y+1.57,z:a.z},
      {x:(slot.x-a.x)/d,y:0,z:(slot.z-a.z)/d},d)<d-.01-(slot.inset??0)) return false
    let p=position(actor)
    for(const q of slot.via??empty) {
      if(!this.path(actor,p,q)) return false
      p={x:q.x,y:q.y-terrain(q.x,q.z),z:q.z}
    }
    return this.path(actor,p,slot.access)
  }

  start(actor,slot,duration=Infinity) {
    if(!slot || actor.interaction || actor.down || actor.hp===0 ||
       !this.reachable(actor,slot) || !this.reserve(actor,slot)) return false
    actor.interaction=motion(actor,slot,duration,this.variant++%3)
    if(actor.position) {
      actor.velocity.set(0,0,0)
      actor.speed=actor.incline=actor.landing=actor.brace=actor.stopStep=actor.pivot=actor.turnLean=0
      actor.moveIntent=actor.jumped=false
    }
    if(actor.position) this.selected=null
    return true
  }

  exitClear(actor,s) {
    const a=s.access
    const p={x:a.x,z:a.z,y:a.y-terrain(a.x,a.z)}
    return !!this.probe(actor,p,a.x,a.z)
  }

  findExit(actor,s) {
    const a=s.access
    // Bei einem besetzten Austritt ein kurzes Stück seitlich ausweichen.
    // Das ursprüngliche Platzobjekt bleibt für spätere Gäste unverändert.
    for(const side of [-1,1]) {
      const x=a.x+Math.cos(s.slot.yaw)*side*cfg.sideStep,z=a.z-Math.sin(s.slot.yaw)*side*cfg.sideStep
      const next=this.probe(actor,{y:a.y-terrain(x,z)},x,z)
      if(!next || !this.path(actor,{x:a.x,z:a.z,y:a.y-terrain(a.x,a.z)},nextPoint(next),false)) continue
      s.exit=s.access=nextPoint(next)
      return true
    }
    return false
  }

  stop(actor) {
    if(actor.interaction) actor.interaction.stopping=true
  }

  cancel(actor) {
    const s=actor.interaction
    if(s) {
      if(s.alignment>0) {
        if(!this.exitClear(actor,s)) this.findExit(actor,s)
        const {x,y,z}=s.access,p=position(actor)
        place(p,x,y,z)
        const resolved=this.probe(actor,p,x,z,false)
        if(resolved) p.y=resolved.y
      }
      if(actor.position) actor.speed=0
      else actor.gait=0
      actor.interaction=null
    }
    super.cancel(actor)
  }

  advance(actor,dt) {
    const s=actor.interaction,claim=this.users.get(actor)
    if(!claim || !s) return false
    if(!dt) return true
    claim.expires=this.clock+cfg.lease
    if(actor.down || actor.hp<s.originHP || s.slot.vehicle && !still(s.slot.vehicle,s.slot.origin) ||
       !advanceMotion(this,actor,s,dt)) this.cancel(actor)
    return !!actor.interaction
  }

  // Ein einziger Entscheid für Beschriftung und Ausführung. Kamerablick,
  // Ausrichtung und Abstand bestimmen die Rangfolge, der alte Platz erhält
  // einen kleinen Vorsprung. Ein Tastendruck prüft die Geometrie erneut.
  choice(vehicle,force=false) {
    const {player:p,follow,house,driving,transition}=this.session
    if(driving || transition || house?.riding || house?.action || p.ride || p.down || p.punch || p.approach ||
        p.hurt || p.parachute || p.swimming || p.crash || !p.grounded || p.speed>cfg.stopSpeed || p.water ||
        vehicle && (!this.cars.has(vehicle) && vehicle!==this.session.car && vehicle!==this.session.huracan &&
          !this.session.fleet?.includes(vehicle))) return this.selected=null
    const pos=p.position
    if(!force && this.refresh>0 && vehicle===this.previousVehicle &&
       (!this.selected || this.available(this.selected))) return this.selected
    this.previousVehicle=vehicle
    this.refresh=cfg.refresh
    const yaw=follow.yaw
    let best=Infinity,chosen=null
    for(const q of this.near(pos,cfg.search)) {
      const d=gap(pos,q.access)
      if(d>q.radius) continue
      const dx=q.x-pos.x,dz=q.z-pos.z,len=Math.max(.001,Math.hypot(dx,dz))
      const look=-(Math.sin(yaw)*dx+Math.cos(yaw)*dz)/len
      const facing=-(Math.sin(p.yaw)*dx+Math.cos(p.yaw)*dz)/len
      if(d>.25 && len>.56 && look<-.22 && facing<.25) continue
      // Nur am hinteren Kotflügel wechselt das Angebot von der Tür zur Seite.
      if(vehicle && (vehicle!==q.vehicle || d>.69 ||
          (pos.x-vehicle.position.x)*Math.sin(vehicle.yaw)+(pos.z-vehicle.position.z)*Math.cos(vehicle.yaw)
          <vehicle.spec.halfLength*.47)) continue
      const score=d*.78+len*.26-look*.67-facing*.29-(this.selected===q?cfg.stickiness:0)
      if(score>=best || !this.reachable(p,q)) continue
      best=score
      chosen=q
    }
    return this.selected=chosen
  }

  label(vehicle) {
    const s=this.session.player.interaction
    if(!s) return this.choice(vehicle)?.label
    if(s.blocked && s.phase==='STANDING_UP') return 'Ausstieg blockiert'
    if(s.stopping) return s.stand || s.lie?'Aufrichten …':'Aufstehen …'
    if(s.phase==='APPROACHING' || s.phase==='ALIGNING') return 'Abbrechen'
    return s.stand || s.lie?'Aufrichten':'Aufstehen'
  }

  interact(vehicle) {
    const {player,input}=this.session
    if(player.interaction) {
      this.stop(player)
      return true
    }
    const slot=this.choice(vehicle,true)
    if(!slot || !this.start(player,slot)) return false
    const {forward,right}=input.axes()
    player.interaction.heldInput=!!(forward || right)
    input.cancelPunch?.()
    return true
  }

  updatePlayer(dt) {
    const {player,input}=this.session,s=player.interaction
    // Dieselbe kurze Sichtprüfung auf vorbeifahrende Fahrzeuge wie im Stand.
    // Am Perron bleibt der Kopf beweglich, während der Rumpf ausgerichtet ist.
    if(s.slot.busStop) s.glance=player.glance
    const {forward,right}=input.axes()
    if(!forward && !right) s.heldInput=false
    if((!s.heldInput || s.progress===1) && (forward || right) ||
       input.jump || input.punch) this.stop(player)
    input.jump=input.punch=false
    this.advance(player,dt)
  }
}

function nextPoint(p) { return {x:p.x,y:worldY(p),z:p.z} }
