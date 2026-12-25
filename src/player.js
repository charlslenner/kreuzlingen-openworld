import { MathUtils, Vector3 } from 'three'

import { floorHeight } from './roadSurface.js'
import { deckOffset } from './bridges.js'
import { terrain, worldY } from './terrain.js'
import { country } from './area.js'
import { MOVEMENT, WORLD } from './config.js'

export const RADIUS = WORLD.radius
export const BODY = 0.31
export const HEIGHT = 1.82

export class Player {
  position = new Vector3()
  velocity = new Vector3()

  get worldY() { return worldY(this.position) }

  reset({ x, y=0, z, yaw }) {
    this.position.set(x, y, z)
    this.velocity.set(0, 0, 0)
    this.yaw = yaw
    this.grounded = true
    this.phase = this.incline = 0
    this.landing=this.airTime=this.turnLean=this.brace=0
    this.steps=0
    this.jumped=false
    this.speed = 0
    this.punch = this.ride = null
  }

  update(dt, input, yaw, world, pedestrian) {
    const pos = this.position, v = this.velocity
    const { right, forward, running } = input.axes()
    const speed = (running ? MOVEMENT.run : MOVEMENT.walk) / Math.max(1, Math.hypot(right, forward))
    const dx = (right * Math.cos(yaw) - forward * Math.sin(yaw)) * speed
    const dz = (-forward * Math.cos(yaw) - right * Math.sin(yaw)) * speed
    const moving=!!(dx || dz)
    let turn=0
    if (moving) {
      const angle = Math.atan2(-dx, -dz) - this.yaw
      turn=Math.atan2(Math.sin(angle),Math.cos(angle))
      this.yaw+=turn*(1-Math.exp(-MOVEMENT.turn*dt))
    }
    const previous=this.speed,wasGrounded=this.grounded
    const accel = !wasGrounded ? MOVEMENT.airControl : !moving ? MOVEMENT.braking :
      v.x*dx+v.z*dz<0 ? MOVEMENT.changeDirection : MOVEMENT.acceleration
    this.jumped=!!(input.jump && wasGrounded)
    if (this.jumped) v.y=MOVEMENT.jumpSpeed
    input.jump = false
    const prevX = pos.x, prevZ = pos.z
    // Small steps keep the body on the correct side of even thin panes.
    const steps = Math.max(1,Math.ceil(dt * 120))
    const h=dt/steps, response=1-Math.exp(-accel*h)
    for (let i = 0; i < steps; i++) {
      v.x+=(dx-v.x)*response
      v.z+=(dz-v.z)*response
      v.y -= MOVEMENT.gravity*h
      const {x,z,y:oldY}=pos
      pos.addScaledVector(v, h)
      pedestrian?.separate(pos)
      // Im Flug bleibt die Höhe im Raum unabhängig vom Boden darunter.
      const airborne=!this.grounded || v.y>0
      const deck=deckOffset(pos.x,pos.z)
      if((deck>0 && deck>oldY+.38 && deck-.32<oldY+HEIGHT) ||
        (oldY>0 && deckOffset(x,z)>.38 && oldY-deck>.45 && this.grounded)) {
        pos.x=x
        pos.z=z
      }
      if(airborne) pos.y+=terrain(x,z)-terrain(pos.x,pos.z)
      this.grounded = world.resolve(pos, oldY, v, this.grounded)
      // Wenn ein Regal den Spieler zurück in die Person drückt, bleibt
      // der letzte freie Teilschritt erhalten.
      if(pedestrian?.blocksPlayer(pos) || !country.containsDisc(pos.x,pos.z,BODY)) {
        if(airborne) pos.y+=terrain(pos.x,pos.z)-terrain(x,z)
        pos.x=x
        pos.z=z
      }
    }
    const distance=Math.hypot(pos.x-prevX,pos.z-prevZ)
    this.speed=dt>0?distance/dt:0
    this.turnLean=MathUtils.damp(this.turnLean,MathUtils.clamp(turn,-1,1)*Math.min(1,this.speed/5),12,dt)
    this.brace=MathUtils.damp(this.brace,MathUtils.clamp((previous-this.speed)/Math.max(.01,dt*50),-1,1),13,dt)
    this.landing=(!wasGrounded && this.grounded) ? Math.min(1,this.airTime*2.2) : Math.max(0,this.landing-dt*3.8)
    this.airTime=this.grounded?0:this.airTime+dt
    // Beim Steigen den Oberkörper leicht nach vorne nehmen.
    const sample=d=>{
      const x=pos.x-d*Math.sin(this.yaw),z=pos.z-d*Math.cos(this.yaw)
      return terrain(x,z)+floorHeight(x,z,pos.y)
    }
    const rise=this.grounded?MathUtils.clamp(sample(.5)-sample(-.5),-.2,.2):0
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
