import * as T from 'three'
import { WORLD } from './config.js'
import { shadowPoint, bindShadows, fadeSunShadows, shadowCentre, shadowRange, sunSlope, sunHeight } from './shadowFade.js'

const [trafficStart]=shadowRange(WORLD.shadows.Moving)
const casterLayer=2

// Die Lichtkamera schaut senkrecht auf die Stadt. Scherung in x und z
// ergibt die Sonnenrichtung, die Tiefe ist stets die absolute Höhe.
// Bei Ortswechsel bleibt das Raster auch in der Tiefe identisch.
export class SunLayer {
  area=new T.Vector4()
  frustum=new T.Frustum()
  matrix=new T.Matrix4()

  constructor({extent:r,size,step}) {
    this.step=step
    this.texel=2*r/size
    this.area.set(0,0,1/(2*r),1/size)
    const camera=this.camera=new T.OrthographicCamera(-r,r,r,-r,0,2*sunHeight)
    camera.rotation.x=-Math.PI/2
    camera.layers.set(casterLayer)
    camera.projectionMatrix.elements[8]=-sunSlope.x/r
    camera.projectionMatrix.elements[9]=-sunSlope.y/r
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    // D16 bei ±192 m deckt auch den Seerücken mit knapp 6 mm pro
    // Tiefenschritt ab. Der ungenutzte Farbkanal ist ein einzelnes Byte.
    const depthTexture=new T.DepthTexture(size,size,T.UnsignedShortType)
    depthTexture.compareFunction=T.LessEqualCompare
    depthTexture.magFilter=depthTexture.minFilter=T.LinearFilter
    this.target=new T.WebGLRenderTarget(size,size,{format:T.RedFormat,depthTexture})
  }

  centre(point) {
    const {area,texel,camera,step}=this
    if(this.seen && Math.max(Math.abs(point.x-area.x),Math.abs(point.y-area.y))<=step) return false
    // Bei bewegten Modellen bleibt das Raster relativ zur Figur stabil.
    area.x=step?Math.round(point.x/texel)*texel:point.x
    area.y=step?Math.round(point.y/texel)*texel:point.y
    camera.position.set(area.x+sunSlope.x*sunHeight,sunHeight,-area.y-sunSlope.y*sunHeight)
    camera.updateMatrixWorld()
    this.frustum.setFromProjectionMatrix(
      this.matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    if(step) this.seen=new WeakMap()
    return true
  }

  // Neue Abschnitte sofort in die vorhandene Tiefe eintragen. Keine
  // Referenzen auf entladene Geometrien oder ausgewechselte Detailstufen.
  add(roots,mesh) {
    if(!mesh?.visible) return
    const version=mesh.userData.shadowRevision??0
    if(this.seen.get(mesh)===version) return
    this.seen.set(mesh,version)
    if(mesh.isMesh && !mesh.children.length && mesh.frustumCulled && !this.frustum.intersectsObject(mesh)) return
    roots.push(mesh)
  }
}

function depth(map=null,alphaTest=0) {
  return new T.MeshDepthMaterial({
    colorWrite:false,map,alphaTest,side:T.DoubleSide,
    polygonOffset:true,polygonOffsetFactor:1.6,polygonOffsetUnits:2
  })
}

// Eigener Durchgang ohne Lichtberechnung und Farbfüllung. Die Matrizen
// wurden von Three vor onBeforeRender bereits für das Hauptbild bestimmt.
export function setupSunShadows(scene,chunks,landmark,outline,actors,...houses) {
  const pass=new T.Scene()
  pass.matrixWorldAutoUpdate=false
  const solid=depth(),masked=new Map(),registered=new WeakSet()
  const roots=pass.children,meshes=[],materials=[],masks=[]
  const layers=Object.fromEntries(Object.entries(WORLD.shadows).map(
    ([key,options])=>[key,new SunLayer(options)]))
  const scenery=[layers.Far,layers.Mid,layers.Near],vehicles=[layers.Moving,layers.Traffic]
  bindShadows(layers)

  // Eigene Lack- und Glas-Shader und die später geladene Spielfigur behalten
  // ihre individuellen Anpassungen und ihren Programm-Cache.
  function register(material) {
    if(registered.has(material) || material.onBeforeCompile===fadeSunShadows) return
    registered.add(material)
    const key=material.customProgramCacheKey()+'-sun'
    const previous=material.onBeforeCompile
    material.onBeforeCompile=(shader,renderer)=>{
      previous.call(material,shader,renderer)
      fadeSunShadows(shader)
    }
    material.customProgramCacheKey=()=>key
  }

  let moving=false,traffic=false
  const view=new T.Frustum(),projection=new T.Matrix4(),sphere=new T.Sphere(),point=new T.Vector2()
  function relevant(mesh) {
    // Die Spielfigur bleibt in der Nahkarte. Passanten besitzen eine
    // eigene Hülle um das Becken und werfen auch in der Verkehrskarte Schatten.
    if(mesh.isSkinnedMesh && !mesh.userData.citizen) return !traffic
    const geometry=mesh.geometry
    if(!geometry.boundingSphere) geometry.computeBoundingSphere()
    sphere.copy(mesh.isSkinnedMesh?mesh.boundingSphere:geometry.boundingSphere).applyMatrix4(mesh.matrixWorld)
    const {x,y,z}=sphere.center
    // Acht Meter Reserve für Schatten ausserhalb des Bildausschnitts.
    const radius=sphere.radius*1.5+1
    sphere.radius+=8
    if(!view.intersectsSphere(sphere)) return false
    shadowPoint(x,y,z,point)
    const edge=Math.max(Math.abs(point.x-shadowCentre.x),Math.abs(point.y-shadowCentre.y))
    return traffic?edge+radius>=trafficStart:edge-radius<=WORLD.shadows.Moving.extent
  }

  function releaseMask({target}) {
    target.removeEventListener('dispose',releaseMask)
    masked.get(target)?.dispose()
    masked.delete(target)
  }

  function prepare(mesh) {
    if(!mesh.isMesh) return
    const material=mesh.material
    if(moving) {
      if(material.isMeshBasicMaterial) return
      register(material)
      mesh.receiveShadow=true
      if(material.transparent || !relevant(mesh)) return
    } else if(!mesh.castShadow) return
    meshes.push(mesh)
    materials.push(material)
    masks.push(mesh.layers.mask)
    mesh.layers.enable(casterLayer)
    if(material.alphaTest) {
      if(!masked.has(material)) {
        masked.set(material,depth(material.map,material.alphaTest))
        material.addEventListener('dispose',releaseMask)
      }
      mesh.material=masked.get(material)
    } else mesh.material=solid
  }

  function render(renderer,layer,clear) {
    if(!clear&&!roots.length) return
    try {
      pass.traverseVisible(prepare)
      if(!meshes.length && (!clear || moving && layer.empty)) return
      layer.empty=!meshes.length
      renderer.setRenderTarget(layer.target)
      renderer.autoClear=clear
      renderer.render(pass,layer.camera)
    } finally {
      for(let i=0;i<meshes.length;i++) {
        meshes[i].material=materials[i]
        meshes[i].layers.mask=masks[i]
      }
      roots.length=meshes.length=materials.length=masks.length=0
    }
  }

  function capture(renderer,layer) {
    const clear=layer.centre(shadowCentre)
    layer.add(roots,landmark)
    layer.add(roots,outline)
    for(const house of houses) layer.add(roots,house)
    layer.add(roots,chunks.train?.shadow)
    for(const entry of chunks.active.values()) layer.add(roots,entry.mesh)
    if(chunks.motorway) for(const entry of chunks.motorway.active.values()) layer.add(roots,entry.mesh)
    if(layer!==layers.Near)
      for(const mesh of chunks.skylineGroup.children) layer.add(roots,mesh)
    if(clear && chunks.treeLayer && layer!==layers.Far) {
      chunks.treeLayer.prepareShadows(layer.frustum)
      roots.push(chunks.treeLayer)
    }
    render(renderer,layer,clear)
  }

  scene.onBeforeRender=(renderer,_,camera)=>{
    const target=renderer.getRenderTarget(), clear=renderer.autoClear
    try {
      moving=false
      for(const layer of scenery) capture(renderer,layer)
      chunks.treeLayer?.prepare(camera)
      moving=true
      view.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
      chunks.motorway?.prepareView?.(view,camera.position)
      for(const layer of vehicles) {
        traffic=layer===layers.Traffic
        layer.centre(shadowCentre)
        roots.push(actors)
        render(renderer,layer,true)
      }
    } finally {
      renderer.autoClear=clear
      renderer.setRenderTarget(target)
    }
  }

  return {
    layers,
    invalidate(){
      for(const layer of Object.values(layers)) { layer.seen=null; layer.empty=false }
    },
    dispose(){
      scene.onBeforeRender=T.Scene.prototype.onBeforeRender
      bindShadows(null)
      for(const layer of Object.values(layers)) layer.target.dispose()
      for(const target of masked.keys()) releaseMask({target})
      solid.dispose()
    }
  }
}
