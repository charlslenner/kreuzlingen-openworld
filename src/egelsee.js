import { DoubleSide,MeshBasicMaterial,MeshLambertMaterial } from 'three'
import { WORLD } from './config.js'
import { EGELSEE,egelseeLocal,egelseeWorld,toFamily } from './egelseeSite.js'
import { inFamily,inPassage } from './egelseeLevels.js'
import { egelseeColliders } from './egelseeCollision.js'
import { createEgelseeDoors } from './egelseeDoors.js'
import { enterableHouse } from './enterableHouse.js'
import { houseModel } from './houseModel.js'
import { egelseeWater } from './egelseeWater.js'
import { egelseeLight } from './egelseeLight.js'

export function createEgelseeModel(parent) {
  const water=egelseeWater()
  const light=new MeshBasicMaterial({vertexColors:true})
  const shade=egelseeLight(water.time,water.centre)
  const floats=new MeshLambertMaterial({vertexColors:true,side:DoubleSide,flatShading:true})
  floats.defines={FLOATS:1}
  floats.onBeforeCompile=shade
  const model=houseModel(parent,new URL('./models/egelsee.glb',import.meta.url),(children,x,y,z)=>{
    const sport=Math.hypot(x-7,z-11),hof=Math.hypot(x+21,z-56),family=Math.hypot(x,z-100)
    // Hinter der nächsten Halle sind auch durch die Fenster keine
    // Innenräume mehr zu sehen. Den Dachumriss für die Sonne behalten.
    const range=inside({x,y,z})?WORLD.near+4:WORLD.medium
    for(const mesh of children) {
      const {name}=mesh
      const d=name.endsWith('Familie')?family:name.endsWith('Hof')?hof:sport
      const detail=name.endsWith('Hof')?WORLD.near*.5:WORLD.near*.85
      mesh.visible=name.startsWith('Aussen') || name==='WegSport' ||
        d<(name.startsWith('Fein')?detail:range)
    }
  },{
    shade,
    material(mesh) {
      if(mesh.name.startsWith('Wasser')) {
        mesh.renderOrder=1
        return water.material
      }
      if(mesh.name.startsWith('Licht')) return light
      if(mesh.name.startsWith('Leinen')) return floats
    },
    castShadow:mesh=>mesh.name.startsWith('Aussen') || mesh.name==='WegSport',
    dispose() { water.material.dispose();light.dispose();floats.dispose() }
  })
  return {...model,update(x,y,z,dt=0,player={}) {
    model.update(x,y,z)
    water.update(x,z,dt,player)
  }}
}

function inside({x,z,y}) {
  if(x>=-14 && x<=28.5 && z>=-14.3 && z<=36.5)
    return y<3.3 || x<3.3 || z>=-3.3
  return inPassage(x,z) || z>70 && inFamily(...toFamily(x,z))
}

function location(p,player) {
  const {x,z,y}=p
  const name='Bad Egelsee'
  if(!inside(p)) {
    if(z>=-51 && z< -14 && x>=-46 && x<12.5) return 'Hauptstrasse · Bad Egelsee 88a'
    if(z>=-14.3 && z< -3.3 && x>3 && x<=28.5) return name+' · Eingang'
    if(z>90 && z<110 && x>19 && x<26) return name+' · Schulzugang'
    return ''
  }
  let section
  if(player.water) section=player.water.name
  else if(z< -3.3) section=y>=3.3?'Empfang':'Garderoben'
  else if(z<36.5) section=x< -3.15 && y>2.6?(z>=25.45?'Theorieraum':'Tribüne'):'Sportbad'
  else if(inPassage(x,z)) section=x<-24 && z>=59?'Dampfbad':
    x<-23 && z<59?'Ruheraum':z>51?'Bistro':'Verbindungsgang'
  else {
    const [u,v]=toFamily(x,z)
    section=v>=16?'Schulgarderoben':u>28 && v<.45?'Ruheraum':'Familienbad'
  }
  return name+' · '+section
}

export function createEgelsee(scene,world,load=createEgelseeModel,refresh=()=>{}) {
  return enterableHouse(scene,world,load,refresh,{
    title:'Bad Egelsee',site:EGELSEE,local:egelseeLocal,project:egelseeWorld,
    houseColliders:egelseeColliders,createDoors:createEgelseeDoors,pedestrian:true,inside,location,
    distance(x,z) {
      // Die Anlage reicht über drei 64-m-Abschnitte. Den nächsten
      // Gebäuderand statt der entfernten Ecke des Sportbeckens verwenden.
      const [i,j]=egelseeLocal(x,z)
      return Math.hypot(Math.max(0,-36-i,i-29),Math.max(0,-36-j,j-129))
    }
  })
}
