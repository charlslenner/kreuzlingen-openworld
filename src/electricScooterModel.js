import {Group,Vector3,MeshPhongMaterial,MeshBasicMaterial,DoubleSide,MathUtils} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {E_SCOOTER as spec} from './config.js'

const axis=new Vector3(0,1,-spec.rake).normalize()
const finish=new MeshPhongMaterial({vertexColors:true,side:DoubleSide,specular:0x20232a,shininess:26})
const brake=new MeshBasicMaterial({color:0xff2515,side:DoubleSide})

// Eine Geometrie pro beweglichem Teil für alle sechs Exemplare.
// Die geneigte Lenkachse schneidet das Vorderrad im Radmittelpunkt.
export function electricScooterModel(parent,source,kick) {
  const frame=new Group(),near=new Group()
  frame.name='E-Scooter'
  frame.add(near)
  parent.add(frame)
  function part(name,group=near) {
    const mesh=source.getObjectByName(name).clone()
    mesh.material=finish
    mesh.receiveShadow=true
    group.add(mesh)
    return mesh
  }
  part('Rahmen')
  const far=part('Fern',frame),stand=part('Staender'),rear=part('Hinten')
  const fork=part('Gabel'),front=part('Vorne',fork),tail=part('Licht')
  front.position.set(0,0,0)
  return position=>{
    const distance=kick.position.distanceToSquared(position)
    frame.visible=distance<spec.view**2
    if(!frame.visible) return
    near.visible=distance<spec.near**2
    far.visible=!near.visible
    frame.position.set(kick.x,kick.contact,kick.z)
    const parked=1-MathUtils.smoothstep(kick.riderBlend,0,.42)
    frame.rotation.set(kick.pitch,kick.yaw,kick.lean-.032*parked,'YXZ')
    if(!near.visible) return
    fork.quaternion.setFromAxisAngle(axis,kick.steer)
    rear.rotation.x=kick.roll
    front.rotation.x=kick.roll+kick.frontOffset
    rear.position.y=spec.tyreRadius+kick.travel[0]
    front.position.y=kick.travel[2]
    stand.rotation.set(-.626*parked,-.32*parked,0,'YXZ')
    tail.material=kick.braking?brake:finish
  }
}

export function electricScooterModels(parent,kicks) {
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  let draw=[]
  loader.loadAsync(new URL('./models/roller.glb',import.meta.url).href).then(({scene})=>{
    draw=kicks.map(kick=>electricScooterModel(parent,scene,kick))
  }).catch(error=>console.warn('E-Scooter konnten nicht geladen werden.',error))
  return position=>{ for(const update of draw) update(position) }
}
