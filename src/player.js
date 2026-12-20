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
    this.speed = 0
    this.punch = this.ride = null
  }

  update(dt, input, yaw, world) {
    const pos = this.position, v = this.velocity
    const { right, forward, running } = input.axes()
    const speed = (running ? MOVEMENT.run : MOVEMENT.walk) / Math.max(1, Math.hypot(right, forward))
    const dx = (right * Math.cos(yaw) - forward * Math.sin(yaw)) * speed
    const dz = (-forward * Math.cos(yaw) - right * Math.sin(yaw)) * speed
    if (dx || dz) {
      const angle = Math.atan2(-dx, -dz) - this.yaw
      this.yaw += Math.atan2(Math.sin(angle), Math.cos(angle)) * (1 - Math.exp(-15 * dt))
    }
    const accel = this.grounded ? 18 : 5
    v.x = MathUtils.damp(v.x, dx, accel, dt)
    v.z = MathUtils.damp(v.z, dz, accel, dt)
    if (input.jump && this.grounded) v.y = 6.25
    input.jump = false
    const prevX = pos.x, prevZ = pos.z
    // Small steps keep the body on the correct side of even thin panes.
    const steps = Math.ceil(dt * 120)
    for (let i = 0; i < steps; i++) {
      const h = dt / steps
      v.y -= 16.5 * h
      const {x,z,y:oldY}=pos
      pos.addScaledVector(v, h)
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
      if(!country.containsDisc(pos.x,pos.z,BODY)) {
        if(airborne) pos.y+=terrain(pos.x,pos.z)-terrain(x,z)
        pos.x=x
        pos.z=z
      }
    }
    this.speed = Math.hypot(pos.x - prevX, pos.z - prevZ) / dt
    // Beim Steigen den Oberkörper leicht nach vorne nehmen.
    const sample=d=>{
      const x=pos.x-d*Math.sin(this.yaw),z=pos.z-d*Math.cos(this.yaw)
      return terrain(x,z)+floorHeight(x,z,pos.y)
    }
    const rise=this.grounded?MathUtils.clamp(sample(.5)-sample(-.5),-.2,.2):0
    this.incline=MathUtils.damp(this.incline,-.42*rise*Math.min(1,this.speed/2),12,dt)
    const stride=MathUtils.smoothstep(this.speed,MOVEMENT.walk,MOVEMENT.run)
    this.phase += this.speed * dt * MathUtils.lerp(3.45,2.18,stride)
  }
}
