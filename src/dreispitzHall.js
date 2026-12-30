import { enterableHouse } from './enterableHouse.js'
import { DREISPITZ, dreispitzLocal, dreispitzWorld } from './dreispitzSite.js'
import { createDreispitzModel } from './dreispitzModel.js'
import { createDreispitzAccess } from './dreispitzAccess.js'
import { dreispitzColliders } from './dreispitzCollision.js'
import { galleryHeight, galleryFlight, landing } from './dreispitzLevels.js'

function inside({x,y,z}) {
  return x>22.7 && x<47.7 && z<0 && z> -50.5 && y>=-.35 && y<6.94
}

function location(p) {
  const {x,y,z}=p,t=-z
  if(!inside(p)) {
    if(y>=-.35 && y<3 && x>=0 && x<=22.7 && t>=0 && t<=46.1)
      return 'Dreispitz · Esplanade'
    return ''
  }
  if(x>=galleryFlight.left && x<=galleryFlight.right && t>=galleryFlight.start && t<landing)
    return 'Dreispitz · Galerietreppe'
  if(x<32) return y>=galleryHeight-.38?'Dreispitz · Oberes Foyer':'Dreispitz · Foyer'
  if(t<10.66) return 'Dreispitz · Galerie'
  return t>=40.31?'Dreispitz · Bühne':'Dreispitz · Saal'
}

export function createDreispitz(scene,world,load=createDreispitzModel,refresh=()=>{}) {
  function build(root) {
    const model=load(root),access=createDreispitzAccess()
    root.add(access)
    return {...model,dispose() {
      model.dispose()
      access.removeFromParent()
      access.traverse(mesh=>{
        if(!mesh.isMesh) return
        mesh.geometry.dispose()
        mesh.material.dispose()
      })
    }}
  }
  return enterableHouse(scene,world,build,refresh,{
    title:'Dreispitz',site:DREISPITZ,local:dreispitzLocal,project:dreispitzWorld,
    houseColliders:dreispitzColliders,pedestrian:true,inside,location,
    distance(x,z) {
      const [u,v]=dreispitzLocal(x,z)
      return Math.hypot(Math.max(0,-2.1-u,u-47.7),Math.max(0,-56.2-v,v-6))
    }
  })
}
