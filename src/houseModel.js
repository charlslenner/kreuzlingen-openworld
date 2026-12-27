import { DoubleSide,MeshLambertMaterial } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { fadeSunShadows } from './shadowFade.js'

// Nach einem Ortswechsel veraltete Ladeergebnisse gleich wieder freigeben.
export function houseModel(parent,url,visibility,options={}) {
  let object,disposed=false,px=Infinity,py=0,pz=0
  const solid=new MeshLambertMaterial({vertexColors:true,side:DoubleSide,flatShading:true})
  solid.onBeforeCompile=options.shade??fadeSunShadows
  const glass=new MeshLambertMaterial({color:0x95afba,side:DoubleSide,flatShading:true,
    transparent:true,opacity:.24,depthWrite:false})
  glass.forceSinglePass=true

  function update(x,y,z) {
    px=x;py=y;pz=z
    if(!object) return
    visibility(object.children,x,y,z)
  }
  function release() {
    object.removeFromParent()
    object.traverse(node=>node.geometry?.dispose())
    object=null
  }
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const ready=loader.loadAsync(url.href).then(({scene})=>{
    object=scene
    const materials=new Set()
    for(const mesh of scene.children) {
      materials.add(mesh.material)
      mesh.material=options.material?.(mesh)??(mesh.name.startsWith('Glas')?glass:solid)
      mesh.castShadow=options.castShadow?.(mesh)??['Aussen','Rampe','Details','Fern','Garten'].includes(mesh.name)
      mesh.receiveShadow=true
    }
    for(const material of materials) material.dispose()
    if(disposed) { release();return }
    options.prepare?.(scene)
    update(px,py,pz)
    parent.add(scene)
    parent.userData.shadowRevision=(parent.userData.shadowRevision??0)+1
  })
  return {update,ready,dispose(){
    if(disposed) return
    disposed=true
    if(object) release()
    solid.dispose()
    glass.dispose()
    options.dispose?.()
  }}
}
