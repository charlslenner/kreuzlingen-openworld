import { Group } from 'three'
import { A7, WORLD } from './config.js'
import { MotorwayLayer } from './a7Layer.js'
import { centre } from './area.js'
import { createIndex, distance, keyFor } from './spatial.js'
import { neighbourhood, registerObstacles } from './neighbourhood.js'
import { groundTile, releaseGround } from './groundTiles.js'
import { groundGeometry } from './terrainMesh.js'
import { conform, placeDetails } from './conform.js'
import { foundation } from './terrain.js'
import { skyline, SkylineLayer } from './skyline.js'
import { TreeLayer, plantBatches, treeRecords } from './vegetation.js'
import { ThurboStop } from './thurbo.js'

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
  staging=new Group()
  distant=new Map()
  distantQueue=[]
  lastX=Infinity
  lastZ=Infinity

  constructor(scene,world,{index=createIndex(),makeGround=groundTile,makeLabels,prepareInstances,multiDraw=false,loadTrain}={}) {
    this.scene=scene
    this.motorway=new MotorwayLayer(scene,world)
    this.train=new ThurboStop(scene,world,loadTrain)
    this.skylineGroup=new SkylineLayer(multiDraw)
    this.world=world
    this.index=index
    this.makeGround=makeGround
    this.makeLabels=makeLabels
    this.prepareInstances=prepareInstances
    this.overhang=0
    let diagonal=WORLD.chunk*Math.SQRT2
    for(const cell of index.cells.values()) {
      const {bounds:[l,t,r,b],left,top}=cell
      diagonal=Math.max(diagonal,Math.hypot(r-l,b-t))
      this.overhang=Math.max(this.overhang,left-l,top-t,r-left-WORLD.chunk,b-top-WORLD.chunk)
    }
    // Nächster Punkt der ausgedehnten Kachel bis zum gegenüberliegenden
    // Dach, einschliesslich Höhe und Abstand der Buskamera.
    this.cameraFar=WORLD.buildingView+diagonal+WORLD.chunk
  }

  ready(x,z,margin=0) {
    if(this.outside) return this.motorway.ready(x,z,margin)
    const n=WORLD.chunk
    for(let i=Math.floor((x-margin)/n);i<=Math.floor((x+margin)/n);i++)
      for(let j=Math.floor((z-margin)/n);j<=Math.floor((z+margin)/n);j++)
        if(!this.active.has(keyFor(i,j))) return false
    return true
  }

  get pending() { return this.queue.length>0 || this.distantQueue.length>0 || this.motorway.queue.length>0 }

  useTreeModels(models,subject) {
    this.treeModels=models
    this.lastX=Infinity
    this.plan(subject.position,subject.velocity)
  }

  // Update before physics. Data is bundled, so colliders can never be held
  // up by a network request, GPU upload or an unfinished detail transition.
  plan({x,z},velocity={x:0,z:0},yaw=0) {
    if(Math.hypot(x-this.lastX,z-this.lastZ)<1 && Math.cos(yaw-this.yaw)>.97 &&
      Math.hypot(velocity.x-this.vx,velocity.z-this.vz)<3) return
    this.yaw=yaw
    this.vx=velocity.x
    this.vz=velocity.z
    this.lastX=x
    this.lastZ=z
    this.train.plan(x,z)
    this.motorway.plan(x,z,velocity)
    // Im geschlossenen Girsberg die Stadtkacheln freigeben. Auf der
    // Rückfahrt bleibt im Tunnel Zeit, den Stadtrand wieder aufzubauen.
    if((x-centre[0])**2+(z-centre[1])**2>A7.cityLimit**2) {
      if(!this.outside) {
        this.clearCity()
        this.syncTrees()
      }
      this.outside=true
      return
    }
    this.outside=false
    const {chunk,view,preload,hysteresis}=WORLD
    const radius=view+preload
    // Bei hoher Geschwindigkeit nur in Fahrtrichtung weiter vorladen.
    // Am Rand reicht der Datenpuffer noch einen Abschnitt über die Sicht.
    const speed=Math.hypot(velocity.x,velocity.z)
    const buffer=chunk+Math.max(0,WORLD.radius-Math.hypot(x-centre[0],z-centre[1]))
    const lead=Math.min(2*chunk,buffer,Math.max(0,speed-9)*3,Math.max(chunk,speed*WORLD.drivePreload))
    const aheadX=x+velocity.x*lead/(speed||1), aheadZ=z+velocity.z*lead/(speed||1)
    const range=radius+this.overhang
    // Bei 320 km/h die ersten 37 m der Strecke schon in der kommenden
    // Detailstufe aufbauen. Sichtbar bleibt der aktuelle Bildausschnitt.
    const seconds=Math.min(lead/(speed||1),WORLD.driveDetail)
    const nextX=x+velocity.x*seconds,nextZ=z+velocity.z*seconds
    const detail=bounds=>Math.min(distance(bounds,x,z),distance(bounds,nextX,nextZ))
    const lookX=x-chunk*Math.sin(yaw),lookZ=z-chunk*Math.cos(yaw)
    const priority=(cell,d)=>Math.min(d,distance(cell.bounds,nextX,nextZ),distance(cell.bounds,aheadX,aheadZ)+lead*.25,
      distance(cell.bounds,lookX,lookZ)+chunk/3)
    const reach=cell=>Math.min(distance(cell.bounds,x,z),distance(cell.bounds,aheadX,aheadZ))
    for(const [key,entry] of this.active) {
      if(reach(entry.cell)>radius+hysteresis) {
        this.unload(entry)
        this.active.delete(key)
      }
    }
    for(let i=Math.floor((Math.min(x,aheadX)-range)/chunk);i<=Math.floor((Math.max(x,aheadX)+range)/chunk);i++)
      for(let j=Math.floor((Math.min(z,aheadZ)-range)/chunk);j<=Math.floor((Math.max(z,aheadZ)+range)/chunk);j++) {
        if(this.active.has(keyFor(i,j))) continue
        const cell=this.index.cell(i,j)
        if(reach(cell)>radius) continue
        const release=registerObstacles(cell,this.world)
        this.active.set(cell.key,{cell,release,ground:null,mesh:null,level:undefined})
      }

    this.queue.length=0
    for(const entry of this.active.values()) {
      const {cell,level}=entry
      const d=distance(cell.bounds,x,z)
      const next=detailLevel(Math.min(d,distance(cell.bounds,nextX,nextZ)),level)
      const siteNext=cell.siteBounds ? detailLevel(detail(cell.siteBounds),entry.siteLevel) : undefined
      entry.distance=d
      this.present(cell.key)
      const useModels=Boolean(this.treeModels && cell.trees.length)
      if(entry.target!==next || entry.siteTarget!==siteNext || entry.useModels!==useModels) {
        entry.work?.return()
        entry.work=null
      }
      entry.target=next
      entry.siteTarget=siteNext
      entry.useModels=useModels
      // Die Karte ist lokal. Kronen unabhängig von der Warteschlange
      // für Gebäude und Boden bereitstellen, auch bei schneller Fahrt.
      if(useModels && !entry.trees && level===undefined) entry.trees=treeRecords(cell)
      if(next===level && entry.siteLevel===siteNext && useModels===Boolean(entry.trees)) continue
      entry.priority=priority(cell,d)+(level===undefined ? 0 : 12)
      this.queue.push(entry)
    }
    this.planSkyline(x,z,aheadX,aheadZ,reach,priority)
    this.syncTrees()
    this.queue.sort((a,b)=>a.priority-b.priority)
  }

  // Die Fernansicht besitzt weder Hindernisse noch Texturen. Sie bleibt
  // während der Vorbereitung der nächsten Stufe als vollständige Kachel da.
  planSkyline(x,z,aheadX,aheadZ,reach,priority) {
    const {chunk,buildingView,buildingMedium,preload,hysteresis}=WORLD
    const radius=buildingView+preload
    const range=radius+this.overhang+hysteresis
    this.distantQueue.length=0
    for(const [key,item] of this.distant) {
      const near=this.active.get(key)
      if(reach(item.cell)>radius+hysteresis ||
        near?.visible && near.distance<buildingMedium-chunk-hysteresis) {
        this.skylineGroup.release(item)
        this.distant.delete(key)
      }
    }
    for(let i=Math.floor((Math.min(x,aheadX)-range)/chunk);i<=Math.floor((Math.max(x,aheadX)+range)/chunk);i++)
      for(let j=Math.floor((Math.min(z,aheadZ)-range)/chunk);j<=Math.floor((Math.max(z,aheadZ)+range)/chunk);j++) {
        const key=keyFor(i,j)
        let item=this.distant.get(key)
        if(!item) {
          if(this.active.get(key)?.distance<buildingMedium-chunk) continue
          const cell=this.index.cell(i,j)
          if(reach(cell)>radius) continue
          item={cell}
          this.distant.set(key,item)
        }
        const d=distance(item.cell.bounds,x,z)
        item.inRange=d<=buildingView+(item.inRange?hysteresis:0)
        this.present(key)
        if(!item.done) {
          item.priority=priority(item.cell,d)+(this.active.get(key)?.visible?chunk:0)
          this.distantQueue.push(item)
        }
      }
    this.distantQueue.sort((a,b)=>a.priority-b.priority)
  }

  present(key) {
    const entry=this.active.get(key),far=this.distant.get(key)
    if(entry) {
      const limit=WORLD.buildingMedium+(entry.visible?WORLD.hysteresis:0)
      const keep=!far?.done && (entry.visible || entry.distance<=WORLD.view)
      const visible=entry.level!==undefined && (entry.distance<=limit || keep)
      if(visible!==entry.visible && entry.trees?.some(t=>t.scenery)) this.treesChanged=true
      entry.visible=visible
      if(entry.mesh) entry.mesh.visible=entry.visible
      if(entry.ground) entry.ground.visible=entry.visible
    }
    if(far?.done) this.skylineGroup.show(far,far.inRange && !entry?.visible)
  }

  buildSkyline(item) {
    item.work??=skyline(item.cell)
    const {done,value}=item.work.next()
    if(!done) return
    if(!this.skylineGroup.parent) this.scene.add(this.skylineGroup)
    this.skylineGroup.install(item,value)
    item.work=null
    item.done=true
    this.present(item.cell.key)
    this.distantQueue.shift()
  }

  // Build the immediate neighbourhood before first display or a reset.
  // All normal walk/run transitions consume a bounded slice of each frame.
  warmStart(position) {
    this.plan(position)
    while(this.queue[0]?.priority<=WORLD.near || this.motorway.queue[0]?.priority<=A7.field+WORLD.near) this.step()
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
    const far=this.distantQueue[0]
    const road=this.motorway.queue[0]
    if(road && road.priority<=Math.min(entry?.priority??Infinity,far?.priority??Infinity)) return this.motorway.step()
    if(far && (!entry || far.priority<entry.priority)) return this.buildSkyline(far)
    if(!entry) return
    if(!entry.ground) {
      entry.ground=this.makeGround(entry.cell,entry.target)
      entry.groundStep=WORLD.terrainSteps[entry.target]
      entry.ground.visible=entry.visible
      this.scene.add(entry.ground)
      return
    }
    if(this.makeGround===groundTile && entry.groundStep!==WORLD.terrainSteps[entry.target]) {
      const geometry=groundGeometry(entry.cell,entry.target)
      entry.ground.geometry.dispose()
      entry.ground.geometry=geometry
      entry.groundStep=WORLD.terrainSteps[entry.target]
      return
    }
    entry.work??=this.build(entry)
    const {done,value:next}=entry.work.next()
    if(!done) return
    if(next) this.scene.add(next)
    releaseMesh(entry.mesh)
    if(entry.useModels && !entry.trees) {
      entry.trees=treeRecords(entry.cell)
      this.treesChanged=true
    }
    entry.mesh=next
    entry.level=entry.target
    this.present(entry.cell.key)
    entry.siteLevel=entry.siteTarget
    entry.work=null
    this.queue.shift()
  }

  // Geometrie, Geländeanpassung und Schilderatlas sind getrennte Schritte.
  // Bei einer Richtungsänderung entsorgt return() auch halbfertige Arbeit.
  *build(entry) {
    const {cell,target,siteTarget}=entry
    const buildings=Math.min(1,target),sites=Math.min(1,siteTarget??buildings)
    const value=yield* neighbourhood(cell,target,sites,!entry.useModels,buildings)
    let next,ready=false
    try {
      next=value.flush(this.staging)
      yield
      conform(next,value.anchors)
      if(!next && (value.plants.length||cell.details?.length||cell.signs.length)) next=new Group()
      for(const build of cell.details??[]) build(next,target)
      yield
      if(this.makeLabels) {
        const signs=target<2 ? [...cell.signs] : []
        if(siteTarget<2) for(const building of cell.buildings)
          for(const s of building.site?.labels??[]) signs.push({...s,anchor:s.local?undefined:foundation(building)})
        if(signs.length) next.add(this.makeLabels(signs))
      }
      placeDetails(next)
      plantBatches(next,value.plants,target)
      if(next && this.prepareInstances) {
        for(const child of next.children) if(child.isInstancedMesh) this.prepareInstances(child)
      }
      ready=true
      return next
    } finally {
      if(!ready) releaseMesh(next)
    }
  }

  pump(budget=this.outside?A7.buildBudgetMs:WORLD.buildBudgetMs) {
    const deadline=performance.now()+budget
    while(this.pending) {
      this.step()
      if(performance.now()>=deadline) break
    }
    if(this.treesChanged) this.syncTrees()
  }

  unload(entry) {
    entry.release()
    entry.work?.return()
    entry.work=null
    releaseMesh(entry.mesh)
    if(entry.ground) releaseGround(entry.ground)
  }

  clearCity() {
    for(const entry of this.active.values()) this.unload(entry)
    for(const item of this.distant.values()) this.skylineGroup.release(item)
    this.skylineGroup.removeFromParent()
    this.distant.clear()
    this.distantQueue.length=0
    this.active.clear()
    this.queue.length=0
  }

  dispose() {
    this.train.dispose()
    this.motorway.dispose()
    this.clearCity()
    this.treeLayer?.dispose()
    this.treeLayer=null
    this.lastX=this.lastZ=Infinity
  }
}
