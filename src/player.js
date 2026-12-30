import { MathUtils, Vector3 } from 'three'

import { floorHeight } from './roadSurface.js'
import { deckOffset } from './bridges.js'
import { terrain, worldY } from './terrain.js'
import { country } from './area.js'
import { motorwayFits } from './a7.js'
import { COMBAT, MELEE_TARGET, MOVEMENT, SWIM, WORLD } from './config.js'
import { waterAt as egelseeWaterAt } from './egelseeLevels.js'
import { berneggWaterAt } from './berneggPool.js'
import { closes, punchReach } from './strike.js'
import { attackable } from './meleeTarget.js'

export const RADIUS = WORLD.radius
export const BODY = 0.31
export const HEIGHT = 1.82

export class Player {
  position = new Vector3()
  velocity = new Vector3()
  hp = COMBAT.health
  down = 0
  hurt = 0
  hitSide = 0

  get worldY() { return worldY(this.position) }

  reset({ x, y=0, z, yaw }) {
    this.position.set(x, y, z)
    this.velocity.set(0, 0, 0)
    this.yaw = yaw
    this.grounded = true
    this.phase = this.incline = 0
    this.landing=this.airTime=this.turnLean=this.brace=0
    this.steps=0
    this.guard=this.stopStep=this.pivot=this.takeoff=this.landForce=0
    this.glance=this.glanceGoal=this.observeIn=this.shoulder=this.contact=0
    this.stopSide=1
    this.jumped=false
    this.swimming=false
    this.immersion=this.swimBlend=this.swimPhase=this.swimPace=this.splash=0
    this.water=null
    this.moveIntent=false
    this.speed = 0
    this.approach = this.punch = this.ride = this.parachute = null
    this.socialPose = null
  }

  observe(dt,world,vehicles,people) {
    const p=this.position
    if((this.observeIn-=dt)<=0) {
      this.observeIn=.12
      const s=Math.sin(this.yaw),c=Math.cos(this.yaw)
      let nearest=MOVEMENT.glanceRadius
      this.glanceGoal=0
      for(const vehicle of vehicles) {
        if(Math.abs(vehicle.speed)<2) continue
        const q=vehicle.position,x=q.x-p.x,z=q.z-p.z
        if(x*x+z*z>=nearest*nearest || x*s+z*c>1 || Math.abs(p.y-q.y)>1.8) continue
        const d=Math.hypot(x,z)
        if(d<.01) continue
        const eye={x:p.x,y:worldY(p)+1.57,z:p.z}
        if(world.sight(eye,{x:x/d,y:(worldY(q)+1.29-eye.y)/d,z:z/d},d,vehicle)<d-.1) continue
        nearest=d
        this.glanceGoal=MathUtils.clamp(Math.atan2(z*s-x*c,-x*s-z*c),-.73,.73)
      }
    }
    this.glance=MathUtils.damp(this.glance,this.glanceGoal,5,dt)
    let lean=0
    for(const q of people.obstacles) {
      const x=q.x-p.x,z=q.z-p.z,d=x*x+z*z
      if(d>1.15 || Math.abs(p.y-(q.y??0))>1.5) continue
      const side=x*Math.cos(this.yaw)-z*Math.sin(this.yaw)
      lean=(Math.sign(side)||1)*(1-MathUtils.smoothstep(d,.28,1.15))
      if(d<.34 && this.speed>1) this.contact=.2
    }
    this.contact=Math.max(0,this.contact-dt)
    this.shoulder=MathUtils.damp(this.shoulder,lean,14,dt)
  }

  update(dt, input, yaw, world, pedestrian, crowd, chunks) {
    const pos = this.position, v = this.velocity
    const { right, forward, running } = input.axes()
    const afloat=this.swimming
    const pace=running?MOVEMENT.run:MOVEMENT.walk
    const wet=MathUtils.smoothstep(this.immersion,.02,SWIM.depth)
    const rate=MathUtils.lerp(pace,running?SWIM.fast:SWIM.speed,wet)
    const speed = this.down ? 0 : rate / Math.max(1, Math.hypot(right, forward))
    const dx = (right * Math.cos(yaw) - forward * Math.sin(yaw)) * speed
    const dz = (-forward * Math.cos(yaw) - right * Math.sin(yaw)) * speed
    const moving=!!(dx || dz)
    this.moveIntent=moving
    const approach=this.approach,strike=approach??this.punch
    const npc=strike?.target?.()
    const opponent=attackable(npc) && !this.crash && !this.ride && !this.righting ? npc.pose:null
    if(approach && (!opponent || moving || input.jump || !this.grounded || this.down ||
        this.swimming || chunks && !chunks.ready(pos.x,pos.z,1))) approach.cancelled=true
    if(!approach && strike?.step && (!opponent || moving || input.jump || !this.grounded ||
        strike.age>=strike.stepEnd || chunks && !chunks.ready(pos.x,pos.z,1))) strike.step=0
    let turn=0
    // Seitlich oder rückwärts gehen bleibt frei. Die Schlagbahn darf
    // während des Kontaktfensters nicht mit der Eingabe mitschwenken.
    if (moving && !(this.punch?.target && this.punch.age<=closes(this.punch.id))) {
      const angle = Math.atan2(-dx, -dz) - this.yaw
      turn=Math.atan2(Math.sin(angle),Math.cos(angle))
      this.yaw+=turn*(1-Math.exp(-MOVEMENT.turn*dt))
    }
    const previous=this.speed,wasGrounded=this.grounded,fallSpeed=-v.y
    this.pivot=MathUtils.damp(this.pivot,
      MathUtils.smoothstep(Math.abs(turn),1.18,2.9)*Math.min(1,previous/3.2),moving?17:9,dt)
    const accel = afloat ? SWIM.drag : !wasGrounded ? MOVEMENT.airControl : !moving ? MOVEMENT.braking :
      v.x*dx+v.z*dz<0 ? MOVEMENT.changeDirection : MOVEMENT.acceleration
    this.jumped=!!(input.jump && wasGrounded && !this.down)
    if (this.jumped) {
      this.takeoff=1
      this.jumpRun=Math.min(1,previous/MOVEMENT.run)
      v.y=MOVEMENT.jumpSpeed
    } else this.takeoff=Math.max(0,this.takeoff-dt*8.5)
    input.jump = false
    const prevX = pos.x, prevZ = pos.z
    // Small steps keep the body on the correct side of even thin panes.
    const steps = Math.max(1,Math.ceil(dt * 120))
    const h=dt/steps, response=1-Math.exp(-accel*h)
    const beforeStep=strike?.travel||0
    for (let i = 0; i < steps; i++) {
      v.x+=(dx-v.x)*response
      v.z+=(dz-v.z)*response
      v.y -= MOVEMENT.gravity*h
      const {x,z,y:oldY}=pos
      let advance=0
      if(approach && !approach.cancelled && !approach.done) {
        const {dx,dz,travel,entry,cfg}=approach
        const u=opponent.x-x,w=opponent.z-z,front=u*dx+w*dz
        const remaining=approach.distance-travel
        // Fester Endpunkt. Ein entgegenkommendes Ziel verkürzt den Weg,
        // ein fliehendes kann ihn nie verlängern.
        const entering=travel<entry-1e-7
        if(Math.abs(u*dz-w*dx)>cfg.maxSide || front+travel>approach.initialDistance+cfg.maxDrift ||
            Math.abs(worldY(opponent)-worldY(pos))>cfg.maxRise ||
            !entering && front>cfg.attackRange+1e-6 || this.swimming) approach.cancelled=true
        else {
          advance=Math.min(remaining,front-approach.stop,entering?entry-travel:Infinity,
            h*(entering?cfg.stepSpeed:cfg.lungeSpeed))
          if(advance<=1e-7) { advance=0; approach.done=true }
        }
      } else if(!approach && opponent && this.grounded && !this.jumped && strike.age<strike.stepEnd+.045) {
        const u=opponent.x-x,w=opponent.z-z,d=Math.hypot(u,w)
        const front=u*strike.dx+w*strike.dz
        const closing=v.x*u+v.z*w
        // Nur den Anteil zum Körper abfedern. Seitliches Ausweichen
        // und Zurücklaufen bleiben frei, auch falls das Ziel steht.
        if(front>.7*d && closing>0 && d<COMBAT.cushion+.36) {
          const loss=closing/(d*d)*(1-MathUtils.smoothstep(d,COMBAT.cushion,COMBAT.cushion+.36))
          v.x-=u*loss
          v.z-=w*loss
        }
        if(strike.step) {
          const t=strike.age+(i+1)*h
          const goal=strike.step*MathUtils.smoothstep(t,COMBAT.stepStart,strike.stepEnd)
          advance=Math.max(0,Math.min(goal-strike.travel,d-COMBAT.cushion))
          if(front<.91*d || d+strike.travel>strike.initialDistance+MELEE_TARGET.maxDrift ||
              Math.abs(worldY(opponent)-worldY(pos))>MELEE_TARGET.maxRise) strike.step=advance=0
        }
      }
      pos.addScaledVector(v, h)
      if(advance) {
        pos.x+=advance*strike.dx
        pos.z+=advance*strike.dz
        if(approach && (crowd?.occupies(pos.x,pos.z,BODY) || pedestrian?.blocksPlayer(pos) ||
            !world.clearBox(pos.x,pos.z,this.yaw,BODY,BODY,HEIGHT,null,oldY))) {
          pos.x=x
          pos.z=z
          approach.cancelled=true
          advance=0
        }
      }
      pedestrian?.separate(pos)
      crowd?.separatePlayer(pos)
      // Im Flug bleibt die Höhe im Raum unabhängig vom Boden darunter.
      const airborne=!this.grounded && !this.swimming || v.y>0
      const deck=deckOffset(pos.x,pos.z)
      if((deck>0 && deck>oldY+.38 && deck-.32<oldY+HEIGHT) ||
        (oldY>0 && deckOffset(x,z)>.38 && oldY-deck>.45 && this.grounded)) {
        pos.x=x
        pos.z=z
      }
      if(airborne) pos.y+=terrain(x,z)-terrain(pos.x,pos.z)
      this.grounded = world.resolve(pos, oldY, v, this.grounded || this.swimming)
      // Wenn ein Regal den Spieler zurück in die Person drückt, bleibt
      // der letzte freie Teilschritt erhalten.
      if(pedestrian?.blocksPlayer(pos) || (!country.containsDisc(pos.x,pos.z,BODY) &&
         !motorwayFits(pos.x,pos.z,0,BODY,BODY,pos.y)) ||
         advance && (!this.grounded || Math.abs(pos.y-oldY)>.24 || crowd?.occupies(pos.x,pos.z,BODY))) {
        if(airborne) pos.y+=terrain(pos.x,pos.z)-terrain(x,z)
        pos.x=x
        pos.z=z
        if(advance) {
          pos.y=oldY
          v.y=0
          this.grounded=true
        }
      }
      if(advance) {
        const actual=MathUtils.clamp((pos.x-x-v.x*h)*strike.dx+(pos.z-z-v.z*h)*strike.dz,0,advance)
        strike.travel+=actual
        if(approach) {
          if(actual<advance-1e-5) approach.cancelled=true
          if(approach.travel>=approach.distance-1e-7) approach.done=true
        } else if(actual<advance-1e-5) strike.step=0
      }
      const water=egelseeWaterAt(pos.x,pos.z)??berneggWaterAt(pos.x,pos.z)
      this.immersion=water?Math.max(0,water.surface-worldY(pos)):0
      this.water=this.immersion>.01?water:null
      this.swimming=this.grounded && this.immersion>=SWIM.depth
      if(this.swimming) this.grounded=false
    }
    if(!approach && opponent && !strike.leg && strike.age<strike.stepEnd && (moving || strike.travel)) {
      const gap=Math.hypot(opponent.x-pos.x,opponent.z-pos.z)
      strike.reach=Math.min(strike.reach,punchReach(strike.id,gap))
    }
    // Der gezielte Schritt hat eine eigene Standbeinphase. Nur der
    // restliche Weg treibt Laufclip, Laufgeräusch und Geschwindigkeit.
    const step=approach?0:(strike?.travel||0)-beforeStep
    const distance=Math.hypot(pos.x-prevX-(step?strike.dx*step:0),pos.z-prevZ-(step?strike.dz*step:0))
    this.speed=dt>0?distance/dt:0
    this.splash=Math.max(0,this.splash-dt)
    this.swimBlend=MathUtils.smoothstep(this.immersion,SWIM.wade,SWIM.depth)
    if(this.swimming && !afloat) this.splash=.72
    if(this.swimBlend) {
      this.swimPace=MathUtils.damp(this.swimPace,MathUtils.smoothstep(this.speed,.07,SWIM.speed),7,dt)
      this.swimPhase=(this.swimPhase+2*Math.PI*(distance/SWIM.stroke+dt*.35*(1-this.swimPace)))%(2*Math.PI)
    } else this.swimPace=0
    this.turnLean=MathUtils.damp(this.turnLean,MathUtils.clamp(turn,-1,1)*Math.min(1,this.speed/5),12,dt)
    this.brace=MathUtils.damp(this.brace,MathUtils.clamp((previous-this.speed)/Math.max(.01,dt*50),-1,1),13,dt)
    if(!wasGrounded && !afloat && this.grounded && !this.water) {
      this.landForce=MathUtils.clamp(fallSpeed/7.6,.25,1.22)
      this.landing=1
    } else this.landing=Math.max(0,this.landing-dt*3.8)
    if(this.grounded && previous>1.45 && this.speed<=1.45 && !this.stopStep) {
      this.stopStep=1
      this.stopSide=this.phase<Math.PI?1:-1
    } else this.stopStep=moving && this.speed>1.45?0:Math.max(0,this.stopStep-dt/MOVEMENT.stopStep)
    this.airTime=this.grounded || this.swimming?0:this.airTime+dt
    // Beim Steigen den Oberkörper leicht nach vorne nehmen.
    const sample=d=>{
      const x=pos.x-d*Math.sin(this.yaw),z=pos.z-d*Math.cos(this.yaw)
      return terrain(x,z)+floorHeight(x,z,pos.y)
    }
    const rise=this.grounded && !this.water?MathUtils.clamp(sample(.5)-sample(-.5),-.2,.2):0
    this.incline=MathUtils.damp(this.incline,-.42*rise*Math.min(1,this.speed/2),12,dt)
    // Der Weg nach der Kollisionsauflösung treibt beide Füsse und die Geräusche an.
    if(this.grounded && wasGrounded && this.speed>.09) {
      const run=MathUtils.smoothstep(this.speed,MOVEMENT.walk,MOVEMENT.run)
      const stride=MathUtils.lerp(MOVEMENT.walkStride,MOVEMENT.runStride,run)
      const before=Math.floor(this.phase/Math.PI)
      this.phase+=distance*2*Math.PI/stride
      this.steps+=Math.floor(this.phase/Math.PI)-before
      this.phase%=2*Math.PI
    }
  }
}
