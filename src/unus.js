import { DoubleSide,InstancedMesh,Matrix4,MeshBasicMaterial,Sphere,Vector3 } from 'three'
import { WORLD } from './config.js'
import { enterableHouse } from './enterableHouse.js'
import { houseModel } from './houseModel.js'
import { UNUS,unusLocal,unusWorld } from './unusSite.js'
import { flats,names,landings } from './unusPlan.js'
import { rampHeight } from './unusLevels.js'
import { unusColliders } from './unusCollision.js'
import { createUnusDoors } from './unusDoors.js'
import { createUnusLift } from './unusLift.js'

const address='Schützenstrasse 34'
const [cx,cz]=unusWorld(16,-15)
function inside({x,y,z}) {
  const t=-z
  // Auch bei der Rückwärtsausfahrt liegt die Kamera noch unter dem
  // Torsturz, solange der Wagen durch die untere Rampenkurve fährt.
  if(x< -8.3) return y< -1.5 && rampHeight(x,t)!==undefined
  return y< -1 && x<=44.5 && t>=-1 && t<=32 ||
    x>=0 && x<=44.62 && t>=0 && t<=11.5 ||
    x>=13.54 && x<=33.17 && t>=11.5 && t<=14.5 ||
    x>=15.05 && x<=33.17 && t>=14.5 && t<=34.16 ||
    x>=15.05 && x<=26.54 && t>=34.16 && t<=37.06
}

export function createUnusModel(parent) {
  const rooms=[]
  // Das Licht der beiden Leuchtenreihen ist bereits in die Bodenfarben
  // eingerechnet. Unter der Decke fällt keine zweite Sonne auf die Halle.
  const garage=new MeshBasicMaterial({vertexColors:true,color:0xbcc4cc,side:DoubleSide})
  // Die Arbeitsdatei enthält zwei Modulvorlagen. Dieselben Netze auch
  // im Spiel teilen und nur die nahe Einrichtung der aktuellen Etage zeichnen.
  function prepare(scene) {
    for(const source of [...scene.children]) {
      if(!/^(Glas|Wohnung)(Basic|Grande)$/.test(source.name)) continue
      const units=flats.filter(f=>source.name.endsWith(f.kind)).map(f=>{
        const [x,t]=f.point(f.depth/2,2.07)
        const matrix=new Matrix4().makeRotationY(f.yaw).setPosition(f.x,f.y,-f.t).multiply(source.matrix)
        return {x,t,y:f.y,matrix}
      })
      const mesh=new InstancedMesh(source.geometry,source.material,units.length)
      mesh.name=source.name
      mesh.receiveShadow=true
      mesh.boundingSphere=new Sphere(new Vector3(22,4,-18),32)
      source.removeFromParent()
      scene.add(mesh)
      rooms.push({mesh,units,shown:[]})
    }
  }
  function visibility(children,x,y,z) {
    const near=Math.hypot(x-16,z+15)<=WORLD.near+16
    for(const mesh of children) {
      if(mesh.isInstancedMesh) continue
      const {name}=mesh
      if(name==='Fern') mesh.visible=!near
      else if(name==='Keller') mesh.visible=near && (y<0 || x<0 || x>13 && x<25 && z< -10 && z> -15)
      else if(name!=='Aussen' && name!=='Rampe') mesh.visible=near
    }
    for(const {mesh,units,shown} of rooms) {
      let count=0
      for(const unit of units) {
        if(y<unit.y-.95 || y>unit.y+2.53 || (unit.x-x)**2+(unit.t+z)**2>(WORLD.near*.2)**2) continue
        if(shown[count]!==unit) {
          shown[count]=unit
          mesh.setMatrixAt(count,unit.matrix)
          mesh.instanceMatrix.needsUpdate=true
        }
        count++
      }
      mesh.count=count
      mesh.visible=count>0
    }
  }
  return houseModel(parent,new URL('./models/unus.glb',import.meta.url),visibility,{
    prepare,
    material:mesh=>mesh.name==='Keller'?garage:undefined,
    dispose() {
      garage.dispose()
      for(const {mesh} of rooms) mesh.dispose()
    }
  })
}

export function createUnus(scene,world,load=createUnusModel,refresh=()=>{}) {
  return enterableHouse(scene,world,load,refresh,{
    name:address,title:address,site:UNUS,local:unusLocal,project:unusWorld,
    distance:(x,z)=>Math.hypot(x-cx,z-cz),
    houseColliders:unusColliders,createDoors:createUnusDoors,createLift:createUnusLift,
    names,landings,inside,facing:p=>-Math.sin(p.yaw)>.55,
    outside:p=>rampHeight(p.x,-p.z)!==undefined ? address+' · Zufahrt' :
      p.x>=-8.3 && p.x<47 && p.z> -40 && p.z<6 ? address : ''
  })
}
