import { Group, MathUtils } from 'three'
import { NpcHealth } from './combat.js'
import { EMPLOYEE } from './config.js'
import { createEmployeeModel } from './employeeModel.js'
import { inRange } from './npc.js'
import { BODY } from './player.js'
import { angle } from './scooterRoute.js'

const {radius,walkSpeed,wait}=EMPLOYEE
export const employeeHome=Object.freeze({x:2.48,z:-2.86,yaw:1.15})

// Cross the central aisle beyond the rider's indoor stop. Use the west side
// of the open doorway and pause only beside the entrance, away from the sill.
const aisle=[1,-2.86], east=[1,-6.6], west=[-.88,-6.6]
const shop=[-2.08,-2.95,-2.4], entrance=[-1.8,-1.08,1.45]
const threshold=[-.88,-.54], apron=[-.88,2.29]
const stops=[aisle,east,west,shop,entrance,threshold,apron,[-3.35,2.29,.6],
  apron,threshold,entrance,west,east,aisle,[employeeHome.x,employeeHome.z,employeeHome.yaw]]

export function createEmployeeNPC(scene,world,{random=Math.random}={}) {
  const root=new Group()
  root.name='Tamoil-Mitarbeiter'
  scene.add(root)
  const animate=createEmployeeModel(root)
  const pose={...employeeHome,gait:0,phase:0}
  let next=0,remaining=3,time=0
  const health=new NpcHealth(pose,employeeHome,{onRespawn:()=>{
    Object.assign(pose,employeeHome,{gait:0,phase:0})
    next=0
    remaining=3
  }})
  animate(health,time)

  return {
    health,
    occupies(x,z,clearance) {
      return (pose.x-x)**2+(pose.z-z)**2<(radius+clearance)**2
    },
    update(dt,position,player,visible,blocked,chunks) {
      if(health.active) {
        health.update(dt,position,world,visible,blocked,
          !chunks || chunks.ready(pose.x,pose.z,1))
        return
      }
      if(!inRange(position,pose)) return
      time+=dt
      const [x,z,facing]=stops[next]
      if(remaining>0) {
        remaining-=dt
        pose.gait=Math.max(0,pose.gait-dt*5)
        const yaw=stops[(next+stops.length-1)%stops.length][2]
        pose.yaw+=MathUtils.clamp(angle(yaw-pose.yaw),-2.2*dt,2.2*dt)
        return
      }
      const dx=x-pose.x,dz=z-pose.z,gap=Math.hypot(dx,dz)
      const occupied=(u,v)=>blocked?.(u,v) || (player?.y<1.65 &&
        (player.x-u)**2+(player.z-v)**2<(BODY+radius)**2)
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
