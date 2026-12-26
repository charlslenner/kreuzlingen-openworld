import { DataTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter, MeshBasicMaterial, MeshLambertMaterial } from 'three'
import { WORLD } from './config.js'
import { Batch, randomSequence } from './geometry.js'
import { fadeSunShadows } from './shadowFade.js'
import { thurbo } from './thurboSite.js'
import { addThurboPhysics } from './thurboPhysics.js'

// Der GTW gehört zum Bahnhof. Nur eine Instanz über alle berührten Zellen,
// keine Lenker, Motorquellen oder Belegungswechsel des Strassenverkehrs.
function release(root) {
  const materials=new Set()
  root.removeFromParent()
  for(const mesh of root.children) {
    mesh.geometry.dispose()
    materials.add(mesh.material)
  }
  for(const m of materials) {
    m.map?.dispose()
    m.dispose()
  }
}

// Alle drei Abteile teilen ein kleines, reproduzierbares Stoffmuster.
// Die Mipmaps beruhigen die feinen Sprenkel in entfernten Sitzreihen.
function interiorMaterial() {
  const bytes=new Uint8Array(128*128*4),random=randomSequence(526)
  for(let i=0;i<128*128;i++) {
    const r=random()
    const value=i%128>=103?30:r<.52?11:r<.84?23:r<.939?52:r<.982?106:235
    bytes[4*i]=bytes[4*i+1]=bytes[4*i+2]=value
    bytes[4*i+3]=255
  }
  const map=new DataTexture(bytes,128,128)
  map.generateMipmaps=true
  map.minFilter=LinearMipmapLinearFilter
  map.magFilter=LinearFilter
  map.needsUpdate=true
  const material=new MeshBasicMaterial({map,vertexColors:true,side:DoubleSide})
  material.color.setScalar(255/30)
  return material
}

function boardingSteps(root,material) {
  const b=new Batch()
  for(const x of thurbo.doors) {
    for(const {from,to,y} of thurbo.steps(x)) {
      b.box(x,y-.034,(from+to)/2,1.49,.068,to-from,0x6e7980)
      b.box(x,y-.085,from+.014,1.47,.17,.028,0x303842)
      b.box(x,y+.002,to-.026,1.49,.004,.052,0xffc334)
      for(let i=1;i<=5;i++) b.box(x,y+.002,from+.059*i,1.41,.004,.012,0x424a50)
    }
  }
  const mesh=b.flush(root,false,material)
  mesh.name='Schiebetritte'
  return mesh
}

function install(root) {
  const [x,z]=thurbo.point(0)
  root.name='Thurbo • Gleis 3'
  root.position.set(x,0,z)
  root.rotation.y=thurbo.yaw
  const outside=new MeshLambertMaterial({vertexColors:true,side:DoubleSide})
  outside.onBeforeCompile=fadeSunShadows
  const cabin=interiorMaterial()
  const glass=new MeshBasicMaterial({vertexColors:true,side:DoubleSide,
    transparent:true,opacity:.44,depthWrite:false,forceSinglePass:true})
  const originals=new Set()
  const close=[]
  for(const mesh of root.children) {
    // Einmal beim Dekodieren an die Längsneigung des Schienenkopfs anpassen.
    const g=mesh.geometry,p=g.attributes.position
    for(let i=0;i<p.count;i++) p.setY(i,p.getY(i)+thurbo.railY(p.getX(i)))
    g.computeBoundingBox()
    g.computeBoundingSphere()
    originals.add(mesh.material)
    mesh.material=mesh.name==='glas'?glass:mesh.name.startsWith('innen')?cabin:outside
    mesh.receiveShadow=mesh.material===outside
    if(mesh.name!=='mittel' && mesh.name!=='fern') close.push(mesh)
  }
  for(const m of originals) m.dispose()
  const mid=root.getObjectByName('mittel'),far=root.getObjectByName('fern')
  close.push(boardingSteps(root,outside))
  // Die gleiche einfache Silhouette bleibt in den statischen Tiefenkarten.
  // Nur die Hauptkamera wechselt zwischen den drei Detailstufen.
  far.castShadow=true
  return {root,close,mid,far}
}

export class ThurboStop {
  constructor(scene,world,load) {
    this.scene=scene
    this.world=world
    this.load=load
  }

  inside({x,y,z}) {
    if(!this.remove || y<.51 || y>3.1) return false
    const [u,v]=thurbo.local(x,z)
    return u>3.72 && u<thurbo.length-3.72 && Math.abs(v)<1.5
  }

  plan(x,z) {
    const [u,v]=thurbo.local(x,z)
    const d=this.distance=Math.hypot(Math.max(0,-u,u-thurbo.length),Math.max(0,Math.abs(v)-1.5))
    if(d>WORLD.view+WORLD.preload+(this.remove?WORLD.hysteresis:0)) {
      if(this.remove || this.failed) this.dispose()
      return
    }
    if(this.failed) return
    if(!this.remove) {
      this.remove=addThurboPhysics(this.world,thurbo)
      if(this.load) this.ready=this.prepare(this.remove)
    }
    if(this.model) this.show()
  }

  async prepare(ticket) {
    try {
      const {scene}=await this.load()
      // Ein Ortswechsel oder WebGL-Neustart kann vor dem Dekoder fertig sein.
      if(this.remove!==ticket) return release(scene)
      this.model=install(scene)
      this.show()
      this.scene.add(scene)
    } catch(error) {
      if(this.remove!==ticket) return
      // Bei fehlender Datei weder eine unsichtbare Wand noch eine
      // Ladeschleife erzeugen. Neuer Versuch bei erneuter Annäherung.
      console.warn('Thurbo auf Gleis 3 konnte nicht geladen werden.',error)
      this.dispose()
      this.failed=true
    }
  }

  show() {
    const {root,close,mid,far}=this.model
    const d=this.distance,h=WORLD.hysteresis
    root.visible=d<=WORLD.view
    this.shadow=root.visible?far:null
    const level=d<WORLD.trainNear+(this.level===0?h:0)?0:
      d<WORLD.trainMedium+(this.level<=1?h:0)?1:2
    if(level===this.level) return
    this.level=level
    for(const m of close) m.visible=level===0
    mid.visible=level===1
    if(level===2) far.layers.enable(0)
    else far.layers.disable(0)
  }

  dispose() {
    this.remove?.()
    if(this.model) release(this.model.root)
    this.failed=false
    this.remove=this.model=this.shadow=this.level=this.ready=undefined
  }
}
