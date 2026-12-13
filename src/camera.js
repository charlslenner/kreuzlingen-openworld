import { MathUtils, Vector3 } from 'three'

export class FollowCamera {
  focus = new Vector3()
  direction = new Vector3()

  constructor(camera, world) {
    this.camera = camera
    this.world = world
  }

  reset(player) {
    this.yaw = this.targetYaw = player.yaw
    this.pitch = this.targetPitch = .036
    this.distance = 5.15
    this.focus.copy(player.position)
    this.focus.y += 1.72
  }

  drag(x, y) {
    this.targetYaw -= x * .005
    this.targetPitch = MathUtils.clamp(this.targetPitch + y * .0045, -.38, 1.16)
  }

  update(dt, player, inside) {
    const damp = (from, to) => MathUtils.damp(from, to, 19, dt)
    this.yaw = damp(this.yaw, this.targetYaw)
    this.pitch = damp(this.pitch, this.targetPitch)
    const p = player.position
    this.focus.x = damp(this.focus.x, p.x)
    this.focus.z = damp(this.focus.z, p.z)
    this.focus.y = damp(this.focus.y, p.y + (inside ? 1.34 : 1.72))
    const horizontal = Math.cos(this.pitch)
    this.direction.set(Math.sin(this.yaw)*horizontal, Math.sin(this.pitch), Math.cos(this.yaw)*horizontal)
    const limit = this.world.cameraDistance(this.focus, this.direction, 5.15)
    this.distance = Math.min(limit, MathUtils.damp(this.distance, inside ? 3.8 : 5.15, 6, dt))
    this.camera.position.copy(this.focus).addScaledVector(this.direction, this.distance)
    this.camera.lookAt(this.focus)
    return this.camera.position.distanceToSquared(p) < 2.45 || this.distance < .86
  }
}
