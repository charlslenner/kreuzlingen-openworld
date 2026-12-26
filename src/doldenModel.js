import { houseModel } from './houseModel.js'
import { WORLD } from './config.js'
import { levels } from './doldenLevels.js'

const shellDistance=WORLD.near+16

// Das Gebäudemodell ist von der Physik unabhängig. Ein Ortswechsel während
// des Ladens darf keinen zweiten Satz Geometrien in die Szene hängen.
export function createDoldenModel(parent) {
  return houseModel(parent,new URL('./models/doldenhof.glb',import.meta.url),(children,x,y,z)=>{
    const distance=Math.hypot(x,z)
    const indoors=Math.abs(x)<12.1 && Math.abs(z)<5.9
    for(const mesh of children) {
      const name=mesh.name
      if(name==='Aussen' || name==='Rampe') continue
      if(name==='Fern') mesh.visible=distance>shellDistance
      else if(name==='Details') mesh.visible=distance<=shellDistance
      else if(name==='Keller') mesh.visible=distance<shellDistance && (y<-.4 || Math.hypot(x-11,z+18)<28)
      else if(name==='Terrasse') mesh.visible=distance<WORLD.near*.75 && y>-.7
      else {
        const dy=y-levels[Number(name.at(-1))+1]
        // Die Treppe reicht ins nächste Geschoss hinein. Von aussen
        // bleiben die dahinterliegenden Wände durch die Verglasung sichtbar.
        if(name.startsWith('Kern')) mesh.visible=distance<=shellDistance && (!indoors || Math.abs(dy)<4.3)
        else mesh.visible=distance<WORLD.near*.55 && dy>(indoors?-1.4:-3.6) && dy<3.15
      }
    }
  })
}
