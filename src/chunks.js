import { Group } from 'three'
import { WORLD } from './config.js'
import { createIndex, distance, keyFor } from './spatial.js'
import { neighbourhood, registerObstacles } from './neighbourhood.js'
import { groundTile, releaseGround } from './groundTiles.js'
import { groundGeometry } from './terrainMesh.js'
import { conform, placeDetails } from './conform.js'
import { foundation } from './terrain.js'
import { country } from './area.js'
import { TreeLayer, plantBatches, treeRecords } from './vegetation.js'

export function detailLevel(metres,previous) {
  const {near,medium,hysteresis}=WORLD
  if(metres<near || previous===0 && metres<near+hysteresis) return 0
  if(metres<medium || previous<=1 && metres<medium+hysteresis) return 1
  return 2
}

function releaseMesh(mesh) {
  if(!mesh) return
  for(const child of mesh.children) {
    if(child.userData.sharedPlant) {
      child.dispose()
      continue
    }
    child.geometry.dispose()
    if(child.isInstancedMesh) child.dispose()
    if(child.material.map) {
      child.material.map.dispose()
      child.material.map.image.width=child.material.map.image.height=0
    }
    child.material.dispose()
  }
  mesh.removeFromParent()
  mesh.geometry?.dispose()
  // Material is shared across all batches and the permanent station.
}

export class ChunkManager {
  active=new Map()
  queue=[]
  lastX=Infinity
  lastZ=Infinity

  constructor(scene,world,{index=createIndex(),makeGround=groundTile,makeLabels,prepareInstances}={}) {
    this.scene=scene
    this.world=world
    this.index=index
    this.makeGround=makeGround
    this.makeLabels=makeLabels
    this.prepareInstances=prepareInstances
    this.overhang=0
    for(const cell of index.cells.values()) {
      const {bounds:[l,t,r,b],left,top}=cell
      cell.borderTrees=cell.trees.length && country.nearby(l-10,t-10,r+10,b+10).length>0
      this.overhang=Math.max(this.overhang,left-l,top-t,r-left-WORLD.chunk,b-top-WORLD.chunk)
    }
  }

  ready(x,z,margin=0) {
    const n=WORLD.chunk
    for(let i=Math.floor((x-margin)/n);i<=Math.floor((x+margin)/n);i++)
      for(let j=Math.floor((z-margin)/n);j<=Math.floor((z+margin)/n);j++)
        if(!this.active.has(keyFor(i,j))) return false
    return true
  }

  get pending() { return this.queue.length>0 }

  useTreeModels(models,subject) {
    this.treeModels=models
    this.lastX=Infinity
    this.plan(subject.position,subject.velocity)
  }

  // Update before physics. Data is bundled, so colliders can never be held
  // up by a network request, GPU upload or an unfinished detail transition.
  plan({x,z},velocity={x:0,z:0}) {
    if(Math.hypot(x-this.lastX,z-this.lastZ)<1) return
    this.lastX=x
    this.lastZ=z
    const {chunk,view,preload,hysteresis}=WORLD
    const radius=view+preload
    // Add a forward corridor at driving speed without loading a larger
    // circle in every direction. Coverage includes one extra chunk.
    const speed=Math.hypot(velocity.x,velocity.z)
    const lead=Math.min(chunk,Math.max(0,speed-9)*3)
    const aheadX=x+velocity.x*lead/(speed||1), aheadZ=z+velocity.z*lead/(speed||1)
    const range=radius+this.overhang+lead
    const reach=cell=>Math.min(distance(cell.bounds,x,z),distance(cell.bounds,aheadX,aheadZ))
    for(const [key,entry] of this.active) {
      if(reach(entry.cell)>radius+hysteresis) {
        this.unload(entry)
        this.active.delete(key)
      }
    }
    for(let i=Math.floor((x-range)/chunk);i<=Math.floor((x+range)/chunk);i++)
      for(let j=Math.floor((z-range)/chunk);j<=Math.floor((z+range)/chunk);j++) {
        if(this.active.has(keyFor(i,j))) continue
        const cell=this.index.cell(i,j)
        if(reach(cell)>radius) continue
        const release=registerObstacles(cell,this.world)
        const {left,top}=cell
        cell.outside??=!country.inside(left+chunk/2,top+chunk/2) &&
          !country.nearby(left,top,left+chunk,top+chunk).length
        this.active.set(cell.key,{cell,release,ground:null,mesh:null,level:undefined})
      }

    this.queue.length=0
    for(const entry of this.active.values()) {
      const {cell,level}=entry
      if(cell.outside && !cell.buildings.length && !cell.streetObjects && !cell.paint.length) continue
      const d=distance(cell.bounds,x,z)
      const next=detailLevel(d,level)
      const siteNext=cell.siteBounds ? detailLevel(distance(cell.siteBounds,x,z),entry.siteLevel) : undefined
      entry.visible=d<=view
      if(entry.mesh) entry.mesh.visible=entry.visible
      if(entry.ground) entry.ground.visible=entry.visible
      const useModels=Boolean(this.treeModels && cell.trees.length)
      if(entry.target!==next || entry.siteTarget!==siteNext || entry.useModels!==useModels) entry.work=null
      entry.target=next
      entry.siteTarget=siteNext
      entry.useModels=useModels
      // Die Karte ist lokal. Kronen unabhängig von der Warteschlange
      // für Gebäude und Boden bereitstellen, auch bei schneller Fahrt.
      if(useModels && !entry.trees && level===undefined) entry.trees=treeRecords(cell)
      if(next===level && entry.siteLevel===siteNext && useModels===Boolean(entry.trees)) continue
      const ahead=distance(cell.bounds,x+velocity.x*3,z+velocity.z*3)
      entry.priority=Math.min(d,ahead)+(level===undefined ? 0 : 12)
      this.queue.push(entry)
    }
    this.syncTrees()
    this.queue.sort((a,b)=>a.priority-b.priority)
  }

  // Build the immediate neighbourhood before first display or a reset.
  // All normal walk/run transitions consume a bounded slice of each frame.
  warmStart(position) {
    this.plan(position)
    while(this.queue[0]?.priority<=WORLD.near) this.step()
    this.syncTrees()
  }

  syncTrees() {
    if(!this.treeModels) return
    if(!this.treeLayer) {
      this.treeLayer=new TreeLayer(this.treeModels)
      this.scene.add(this.treeLayer)
    }
    this.treeLayer.update(this.active.values(),this.lastX,this.lastZ)
    this.treesChanged=false
  }

  step() {
    const entry=this.queue[0]
    if(!entry) return
    if(!entry.ground) {
      entry.ground=this.makeGround(entry.cell,entry.target)
      entry.groundStep=WORLD.terrainSteps[entry.target]
      entry.ground.visible=entry.visible
      this.scene.add(entry.ground)
      return
    }
    if(this.makeGround===groundTile && entry.groundStep!==WORLD.terrainSteps[entry.target]) {
      entry.ground.geometry.dispose()
      entry.ground.geometry=groundGeometry(entry.cell,entry.target)
      entry.groundStep=WORLD.terrainSteps[entry.target]
      return
    }
    entry.work ??= neighbourhood(entry.cell,entry.target,entry.siteTarget,!entry.useModels)
    const {done,value}=entry.work.next()
    if(!done) return
    // Keep the old mesh until its complete replacement is ready.
    let next=value.flush(this.scene)
    conform(next,value.anchors)
    if(!next && (value.plants.length||entry.cell.details?.length)) {
      next=new Group()
      this.scene.add(next)
    }
    for(const build of entry.cell.details??[]) build(next,entry.target)
    if(this.makeLabels) {
      const signs=entry.target<2 ? [...entry.cell.signs] : []
      if(entry.siteTarget<2) for(const building of entry.cell.buildings)
        for(const s of building.site?.labels??[]) signs.push({...s,anchor:s.local?undefined:foundation(building)})
      if(signs.length) next.add(this.makeLabels(signs))
    }
    placeDetails(next)
    plantBatches(next,value.plants,entry.target)
    if(next && this.prepareInstances) {
      for(const child of next.children) if(child.isInstancedMesh) this.prepareInstances(child)
    }
    if(next) next.visible=entry.visible
    releaseMesh(entry.mesh)
    if(entry.useModels && !entry.trees) {
      entry.trees=treeRecords(entry.cell)
      this.treesChanged=true
    }
    entry.mesh=next
    entry.level=entry.target
    entry.siteLevel=entry.siteTarget
    entry.work=null
    this.queue.shift()
  }

  pump(budget=WORLD.buildBudgetMs) {
    const deadline=performance.now()+budget
    while(this.pending) {
      this.step()
      if(performance.now()>=deadline) break
    }
    if(this.treesChanged) this.syncTrees()
  }

  unload(entry) {
    entry.release()
    entry.work=null
    releaseMesh(entry.mesh)
    if(entry.ground) releaseGround(entry.ground)
  }

  dispose() {
    for(const entry of this.active.values()) this.unload(entry)
    this.treeLayer?.dispose()
    this.treeLayer=null
    this.active.clear()
    this.queue.length=0
    this.lastX=this.lastZ=Infinity
  }
}
