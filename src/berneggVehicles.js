import { Group,Mesh,MeshPhongMaterial,DoubleSide } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { TRAFFIC_DETAIL } from './config.js'
import { createCarShadow } from './carModel.js'
import { trafficModels } from './trafficModels.js'
import { detailedBike } from './vehicleModels.js'
import { contactShadow } from './scooterModel.js'
import { motorcycle } from './motorcycle.js'

function cruiser(parent,bike,asset) {
  const root=new Group(),frame=new Group()
  root.name=bike.spec.label
  parent.add(root)
  root.add(frame)
  const shadow=contactShadow(root,.62,1.34,true,bike.spec)
  const draw=asset?detailedBike(frame,bike.spec,asset):motorcycle(frame)
  const distant=asset?.getObjectByName('Vrod_distant')
  const low=distant && new Mesh(distant.geometry,new MeshPhongMaterial({vertexColors:true,side:DoubleSide}))
  if(low) root.add(low)
  return position=>{
    const d=bike.position.distanceToSquared(position)
    root.visible=d<bike.spec.view**2
    if(!root.visible) return
    root.position.set(bike.x,bike.contact,bike.z)
    root.rotation.set(bike.pitch,bike.yaw,bike.bank,'YXZ')
    frame.visible=!low || bike.fall>0 || d<(TRAFFIC_DETAIL.carModel+(frame.visible?TRAFFIC_DETAIL.margin:0))**2
    shadow(bike.steer,bike.fall)
    if(low) {
      low.visible=!frame.visible
      low.rotation.z=bike.state==='PARKED'?.12:bike.lean
    }
    if(frame.visible) draw(bike)
  }
}

// Die Modelle beim ersten Annähern laden. Sie gehören danach zur
// Spielinstanz, damit eine Fahrt auch nach Entladen des Schlosses weitergeht.
export function berneggVehicleModels(parent,{huracan,vrod},refresh) {
  let loading=false,drawCar,drawShadow,drawBike
  const range=(TRAFFIC_DETAIL.view+TRAFFIC_DETAIL.medium)**2
  function load() {
    loading=true
    const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    const asset=url=>loader.loadAsync(url.href).then(gltf=>gltf.scene).catch(error=>{
      console.warn('Ersatzmodell für die Schlossgarage aktiv.',error)
      return null
    })
    asset(new URL('./models/huracan.glb',import.meta.url)).then(scene=>{
      drawCar=trafficModels(parent,[huracan],scene)
      drawShadow=createCarShadow(parent,huracan.spec)
      refresh()
    })
    asset(new URL('./models/vrod.glb',import.meta.url)).then(scene=>{
      drawBike=cruiser(parent,vrod,scene)
      refresh()
    })
  }
  return (position,time)=>{
    const d=huracan.position.distanceToSquared(position)
    if(!loading && (d<range || vrod.position.distanceToSquared(position)<range)) load()
    drawCar?.(position,time)
    drawShadow?.(huracan,d<TRAFFIC_DETAIL.medium**2)
    drawBike?.(position)
  }
}
