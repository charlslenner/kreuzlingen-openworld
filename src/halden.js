import { WORLD } from './config.js'
import { enterableHouse } from './enterableHouse.js'
import { houseModel } from './houseModel.js'
import { HALDEN,haldenLocal,haldenWorld } from './haldenSite.js'
import { landings,names } from './haldenLevels.js'
import { haldenColliders } from './haldenCollision.js'
import { createHaldenDoors } from './haldenDoors.js'
import { createHaldenLift } from './haldenLift.js'

export function createHaldenModel(parent) {
  return houseModel(parent,new URL('./models/halden7.glb',import.meta.url),(children,x,y,z)=>{
    const distance=Math.hypot(x-15.765,z+5),indoors=x>0 && x<31.53 && z> -10 && z<0
    for(const mesh of children) {
      const {name}=mesh
      if(name==='Details' || name==='Kern') mesh.visible=distance<WORLD.near+16
      if(name==='Garten') mesh.visible=distance<WORLD.near+32 && y> -1.3
      if(name==='Keller') mesh.visible=distance<WORLD.near && (y<1.5 || indoors)
      if(name.startsWith('Wohnung')) {
        const dy=y-landings[Number(name.at(-1))+1]
        mesh.visible=distance<WORLD.near*.58 && dy>(indoors?-1.5:-3.8) && dy<2.8
      }
    }
  })
}

export function createHalden(scene,world,load=createHaldenModel,refresh=()=>{}) {
  return enterableHouse(scene,world,load,refresh,{
    title:'Haldenstrasse 7',name:'Haldenstrasse 7',site:HALDEN,local:haldenLocal,project:haldenWorld,
    houseColliders:haldenColliders,createDoors:createHaldenDoors,createLift:createHaldenLift,names,landings,
    facing:p=>p.y>5?Math.sin(p.yaw)>.55:-Math.cos(p.yaw)>.55,
    inside:p=>p.y< -1 && p.x>=-5.85 && p.x<36.65 && p.z<=7.4 && (p.z>=-10 || p.x>17.7 && p.z>=-13.5) ||
      p.x>=0 && p.x<31.53 && p.z>=-10 && p.z<=0,
    outside:p=>p.z<=-10 && p.z>=-13.5 && p.x>=-7 && p.x<=17.75?'Haldenstrasse 7 · Zufahrt':
      Math.hypot(p.x-15.7,p.z+5)<27?'Haldenstrasse 7':''
  })
}
