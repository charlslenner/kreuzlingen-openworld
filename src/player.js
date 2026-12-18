import { MathUtils, Vector3 } from 'three'

import { MOVEMENT, WORLD } from './config.js'

export const RADIUS = WORLD.radius
export const BODY = 0.31
export const HEIGHT = 1.82

export class Player {
  position = new Vector3()
  velocity = new Vector3()

  reset({ x, y=0, z, yaw }) {
    this.position.set(x, y, z)
    this.velocity.set(0, 0, 0)
    this.yaw = yaw
    this.grounded = true
    this.phase = 0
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
      const oldY = pos.y
      pos.addScaledVector(v, h)
      this.grounded = world.resolve(pos, oldY, v, this.grounded)
    }
    this.speed = Math.hypot(pos.x - prevX, pos.z - prevZ) / dt
    const stride=MathUtils.smoothstep(this.speed,MOVEMENT.walk,MOVEMENT.run)
    this.phase += this.speed * dt * MathUtils.lerp(3.45,2.18,stride)
  }
}
