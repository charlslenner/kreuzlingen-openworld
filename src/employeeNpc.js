import { attend } from './attention.js'
import { Group, MathUtils } from 'three'
import { NpcHealth } from './combat.js'
import { personalities } from './personality.js'
import { EMPLOYEE } from './config.js'
import { createEmployeeModel } from './employeeModel.js'
import { inRange } from './npc.js'
import { BODY, HEIGHT } from './player.js'
import { angle } from './scooterRoute.js'
import { layout } from './shopLayout.js'

const {radius,walkSpeed,wait}=EMPLOYEE
const playerClearance=BODY+radius
const overlaps=(player,x,z)=>player?.y<1.65 && player.y> -HEIGHT &&
  (player.x-x)**2+(player.z-z)**2<playerClearance**2-1e-9
const {counter,tobacco}=layout
export const employeeHome=Object.freeze({
  x:(tobacco.right+counter.left)/2,z:counter.z,yaw:Math.PI/2
})

// Hinter der Kasse seitlich heraus, zwischen Theke und Rollwagen hindurch.
// Die Halte liegen an der Kühlwand und bei der Früchteauslage, abseits
// der Querung und des durchgehenden Fusswegs des Fahrers auf x=0.
const outward=[
  [employeeHome.x,-4.24],[-5.25,-4.24],[-4.86,-4.95],
  [-2.04,-5.1,Math.PI],[-.67,-4.43],[-.67,-1.76],
  [-1.82,-1.27,.98],[-.89,-1.28],[-.88,-.54],[-.88,2.29]
]
const stops=[...outward,[-3.35,2.29,.6],...outward.slice().reverse(),
  [employeeHome.x,employeeHome.z,employeeHome.yaw]]

export function createEmployeeNPC(scene,world,{random=Math.random}={}) {
  const root=new Group()
  root.name='Tamoil-Mitarbeiter'
  scene.add(root)
  const {animate,install}=createEmployeeModel(root)
  const pose={...employeeHome,gait:0,phase:0}
  let next=0,remaining=3,time=0
  const health=new NpcHealth(pose,employeeHome,{personality:personalities.employee,onRespawn:()=>{
    Object.assign(pose,employeeHome,{gait:0,phase:0})
    next=0
    remaining=3
  }})
  animate(health,time)

  return {
    health,
    setModel(asset) {
      if(!asset) return
      install(asset)
      animate(health,time)
    },
    blocksPlayer(player) {
      return health.hp>0 && overlaps(player,pose.x,pose.z)
    },
    // Nur den Anteil in Richtung Mitarbeiter abfangen. Seitlich kann
    // die Figur am Regal vorbeigleiten, der Kamerastrahl bleibt frei.
    separate(player) {
      if(!this.blocksPlayer(player)) return
      const x=player.x-pose.x,z=player.z-pose.z,d=Math.hypot(x,z)
      player.x=pose.x+(d ? x/d : 1)*playerClearance
      player.z=pose.z+(d ? z/d : 0)*playerClearance
    },
    occupies(x,z,clearance) {
      return (pose.x-x)**2+(pose.z-z)**2<(radius+clearance)**2
    },
    update(dt,position,player,visible,blocked,chunks) {
      const attention=attend(health,dt)
      const occupied=(u,v)=>blocked?.(u,v) || overlaps(player,u,v)
      const shop=this.rest?.shop
      const working=shop?.session.employee===this
      if(health.active) {
        if(working) {
          pose.activity=pose.reach=null
          shop.duty.path=null
        }
        health.update(dt,position,world,visible,occupied,
          !chunks || chunks.ready(pose.x,pose.z,1))
        return
      }
      if(!inRange(position,pose) && !health.cancelRest && !(working && shop.visits.size)) return
      time+=dt
      if(working) return shop.work(health,this.rest,dt,occupied,attention)
      if(this.rest?.pause(health,'employee',dt,remaining,occupied)) {
        remaining=Math.max(0,remaining-dt)
        return
      }
      if(attention && attention.age<attention.pause && Math.abs(pose.x)>.96) {
        pose.gait=Math.max(0,pose.gait-dt*7)
        return
      }
      const [x,z,facing]=stops[next]
      if(remaining>0) {
        remaining-=dt
        pose.gait=Math.max(0,pose.gait-dt*5)
        const yaw=stops[(next+stops.length-1)%stops.length][2]
        pose.yaw+=MathUtils.clamp(angle(yaw-pose.yaw),-2.2*dt,2.2*dt)
        return
      }
      const dx=x-pose.x,dz=z-pose.z,gap=Math.hypot(dx,dz)
      const step=Math.min(gap,walkSpeed*dt)
      if(step && !health.move(dt,Math.atan2(dx,dz),step/dt,world,occupied)) {
        pose.gait=Math.max(0,pose.gait-dt*5)
        return
      }
      if(step>=gap) {
        pose.x=x
        pose.z=z
        if(facing!==undefined) remaining=MathUtils.lerp(wait[0],wait[1],random())
        next=(next+1)%stops.length
      }
    },
    needsRender(position,visible) {
      return (inRange(position,pose) && visible(pose)) || (root.visible && visible(root.position))
    },
    draw(position) {
      root.visible=inRange(position,pose)
      if(root.visible) animate(health,time)
    }
  }
}
