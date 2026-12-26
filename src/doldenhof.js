import { enterableHouse } from './enterableHouse.js'
import { DOLDEN, doldenLocal, doldenWorld } from './doldenSite.js'
import { houseColliders } from './doldenCollision.js'
import { createDoldenLift } from './doldenLift.js'
import { createDoldenDoors } from './doldenDoors.js'
import { names, landings } from './doldenLevels.js'

export function createDoldenhof(scene,world,load,refresh=()=>{}) {
  return enterableHouse(scene,world,load,refresh,{
    name:'Doldenhof',title:'Doldenhof · Freiestrasse 4',site:DOLDEN,local:doldenLocal,project:doldenWorld,
    houseColliders,createDoors:createDoldenDoors,createLift:createDoldenLift,names,landings,
    facing:p=>-Math.sin(p.yaw)>.55,
    inside:p=>p.y< -1 && p.x>=-23 && p.x<=16.5 && p.z>=-11 && p.z<10.51 ||
      Math.abs(p.x)<13.58 && p.z> -7.43 && p.z<8.03,
    outside:(p,distance)=>p.z< -10.66 && p.z> -31 && p.x>7.9 && p.x<14.1
      ? 'Doldenhof · Zufahrt' : distance<26?'Freiestrasse 4':''
  })
}
