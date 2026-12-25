import { clipGeometry } from './conform.js'
import { WORLD } from './config.js'
import { plantInstances, plantMaterial } from './foliage.js'
import { country } from './area.js'
import * as T from 'three'
import { siteOffset } from './siteGround.js'
import { terrain } from './terrain.js'
import { seedAt } from './spatial.js'
import { treeHeight } from './neighbourhood.js'

const species=['Maple1','Maple3','Pine1']

// Die GLB enthält auch deckungsgleiche Flächen mit getrennten UVs und
// Normalen. Bei doppelseitigem Material nur das erste Dreieck zeichnen.
function uniqueFaces(geometry) {
  const {position}=geometry.attributes
  const vertices=new Map(),faces=new Set(),indices=[]
  const ids=Array.from({length:position.count},(_,i)=>{
    const key=[position.getX(i),position.getY(i),position.getZ(i)].join()
    if(!vertices.has(key)) vertices.set(key,vertices.size)
    return vertices.get(key)
  })
  const a=geometry.index.array
  for(let i=0;i<a.length;i+=3) {
    const key=[ids[a[i]],ids[a[i+1]],ids[a[i+2]]].sort().join()
    if(faces.has(key)) continue
    faces.add(key)
    indices.push(a[i],a[i+1],a[i+2])
  }
  if(indices.length!==a.length) geometry.setIndex(indices)
  return geometry
}

export function treeModels(scene) {
  scene.updateMatrixWorld(true)
  const materials=new Map()
  function parts(name) {
    const tree=scene.getObjectByName(name)
    if(!tree) throw new Error('Baummodell fehlt: '+name)
    const meshes=[]
    tree.traverse(mesh=>{
      if(!mesh.isMesh) return
      const m=mesh.material
      if(!materials.has(m)) materials.set(m,plantMaterial({
        map:m.map,side:m.side,alphaTest:m.alphaTest,color:m.color
      }))
      meshes.push({geometry:uniqueFaces(mesh.geometry),material:materials.get(m),matrixWorld:mesh.matrixWorld})
    })
    if(!meshes.length) throw new Error('Leeres Baummodell: '+tree.name)
    return meshes
  }
  return species.map(name=>({near:parts(name+'_near'),medium:parts(name+'_medium')}))
}

// Vor dem Schnitt die quantisierten GLB-Attribute dekodieren.
function clippedTree(group,mesh,matrix,tint,edges) {
  const source=mesh.geometry,index=source.index
  const g=new T.BufferGeometry()
  for(const name of ['position','normal','uv']) {
    const a=source.attributes[name],n=a.itemSize
    const values=new Float32Array(index.count*n)
    for(let i=0;i<index.count;i++) for(let j=0;j<n;j++)
      values[i*n+j]=a.getComponent(index.getX(i),j)
    g.setAttribute(name,new T.BufferAttribute(values,n))
  }
  g.applyMatrix4(matrix)
  clipGeometry(g,edges)
  const batch=new T.InstancedMesh(g,mesh.material,1)
  batch.setColorAt(0,tint)
  batch.receiveShadow=batch.castShadow=true
  batch.renderOrder=mesh.material.alphaTest?2:0
  group.add(batch)
}

function treeRecord(point,border) {
  const seed=seedAt(point)>>>0
  const variant=point.species?species.indexOf(point.species):seed%species.length
  const [x,z]=point,h=treeHeight(point)
  const width=point.slender?h*.37:point.avenue?h*.75:h*(.93+(seed>>>8)%15/100)
  const matrix=new T.Matrix4().makeRotationY(seed%360*Math.PI/180)
  matrix.scale(new T.Vector3(width,h,width)).setPosition(x,terrain(x,z)+siteOffset(x,z),z)
  const shade=(point.avenue?1.09:.78)+(seed>>>16)%23/100
  const tint=new T.Color(shade*(.91+(seed>>>5)%19/100),shade*(.97+(seed>>>24)%8/100),shade*(.82+(seed>>>14)%22/100))
  const r=width*.7
  const edges=border&&!country.containsDisc(x,z,r)?country.nearby(x-r,z-r,x+r,z+r):null
  const bounds=new T.Sphere(new T.Vector3(x,matrix.elements[13]+h*.52,z),h*.77)
  return {x,z,variant,matrix,tint,edges,bounds}
}

// Kamera und Sonne nutzen getrennte Listen. Der Schattenpass verwendet
// dieselben reduzierten 3D-Netze wie die mittlere Entfernung.
export class TreeLayer extends T.Group {
  constructor(models) {
    super()
    this.projection=new T.Matrix4()
    this.frustum=new T.Frustum()
    this.pools=models.map(({near,medium},variant)=>{
      const pool=(meshes,level)=>({meshes,variant,level,items:[],batches:[]})
      return {members:[],casters:[],near:pool(near,'near'),medium:pool(medium,'medium'),shadow:pool(medium,'shadow')}
    })
    this.cuts=new Map()
  }

  update(entries,x,z) {
    for(const pool of this.pools) pool.members.length=pool.casters.length=0
    for(const cut of this.cuts.values()) cut.userData.loaded=false
    for(const entry of entries) {
      if(!entry.trees) continue
      for(const tree of entry.trees) {
        const pool=this.pools[tree.variant]
        const distanceSq=(tree.x-x)**2+(tree.z-z)**2
        if(!tree.edges) {
          if(distanceSq<WORLD.treeShadow**2) pool.casters.push(tree)
          if(distanceSq<=WORLD.view**2) {
            const limit=WORLD.treeDetail+(tree.detailed?WORLD.hysteresis:0)
            tree.detailed=distanceSq<limit**2
            pool.members.push(tree)
          }
          continue
        }
        let cut=this.cuts.get(tree)
        if(!cut) {
          if(distanceSq>WORLD.treeShadow**2) continue
          cut=new T.Group()
          for(const mesh of pool.near.meshes)
            clippedTree(cut,mesh,new T.Matrix4().multiplyMatrices(tree.matrix,mesh.matrixWorld),tree.tint,tree.edges)
          this.cuts.set(tree,cut)
          this.add(cut)
        }
        cut.userData.loaded=true
      }
    }
    for(const [tree,cut] of this.cuts) if(!cut.userData.loaded) this.releaseCut(tree,cut)
  }

  inView({bounds},camera) {
    return bounds.center.distanceToSquared(camera.position)<(WORLD.treeView+bounds.radius)**2 &&
      this.frustum.intersectsSphere(bounds)
  }

  // Auch hinter der Kamera vorhandene Kronen können die Strasse vor der
  // Figur verschatten. Nur beim Neuaufbau der jeweiligen Lichtstufe laufen.
  prepareShadows(frustum) {
    for(const [tree,cut] of this.cuts) cut.visible=frustum.intersectsSphere(tree.bounds)
    for(const {casters,shadow} of this.pools) {
      shadow.count=0
      shadow.first=Infinity
      for(const tree of casters)
        if(frustum.intersectsSphere(tree.bounds)) this.include(shadow,tree)
      this.upload(shadow)
      for(const mesh of shadow.batches) {
        mesh.visible=shadow.count>0
        mesh.count=shadow.count
      }
    }
  }

  prepare(camera) {
    this.frustum.setFromProjectionMatrix(
      this.projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    for(const [tree,cut] of this.cuts) cut.visible=this.inView(tree,camera)
    for(const {near,medium,shadow,members} of this.pools) {
      for(const mesh of shadow.batches) {
        mesh.visible=false
        mesh.count=0
      }
      near.count=medium.count=0
      near.first=medium.first=Infinity
      for(const tree of members) {
        if(this.inView(tree,camera)) this.include(tree.detailed?near:medium,tree)
      }
      this.upload(near)
      this.upload(medium)
    }
  }

  include(pool,tree) {
    const i=pool.count++
    if(pool.items[i]===tree) return
    pool.items[i]=tree
    pool.first=Math.min(i,pool.first)
    pool.last=i
  }

  upload({items,meshes,batches,variant,count,first,last,level}) {
    if(first===Infinity && count===items.length) return
    items.length=count
    const matrix=new T.Matrix4()
    for(const [i,mesh] of meshes.entries()) {
      let batch=batches[i]
      if(!batch||batch.instanceMatrix.count<count) {
        batch?.removeFromParent()
        batch?.dispose()
        const capacity=2**Math.ceil(Math.log2(Math.max(count,16)))
        batch=batches[i]=new T.InstancedMesh(mesh.geometry,mesh.material,capacity)
        batch.name='Baum_'+species[variant]+'_'+level
        batch.castShadow=level==='shadow'
        batch.receiveShadow=level!=='shadow'
        first=0
        last=count-1
        batch.renderOrder=mesh.material.alphaTest?2:0
        batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
        // Sichtbarkeit wird je Stamm mit der aktuellen Kamera geprüft.
        batch.frustumCulled=false
        this.add(batch)
      }
      batch.visible=count>0
      batch.count=count
      if(!count || first===Infinity) continue
      for(let j=first;j<=last;j++) {
        batch.setMatrixAt(j,matrix.multiplyMatrices(items[j].matrix,mesh.matrixWorld))
        batch.setColorAt(j,items[j].tint)
      }
      batch.instanceColor.setUsage(T.DynamicDrawUsage)
      for(const attribute of [batch.instanceMatrix,batch.instanceColor]) {
        attribute.addUpdateRange(first*attribute.itemSize,(last-first+1)*attribute.itemSize)
        attribute.needsUpdate=true
      }
    }
  }

  releaseCut(tree,cut) {
    for(const batch of cut.children) {
      batch.geometry.dispose()
      batch.dispose()
    }
    cut.removeFromParent()
    this.cuts.delete(tree)
  }

  dispose() {
    for(const [tree,cut] of this.cuts) this.releaseCut(tree,cut)
    for(const batch of this.children) batch.dispose()
    this.removeFromParent()
  }
}

export function treeRecords(cell) {
  return cell.trees.map(point=>treeRecord(point,cell.borderTrees))
}

export function plantBatches(parent,plants,lod) {
  const groups=new Map()
  for(const p of plants) {
    if(!country.inside(p.x,p.z)) continue
    if(!groups.has(p.kind)) groups.set(p.kind,[])
    groups.get(p.kind).push(p)
  }
  for(const [kind,items] of groups) {
    plantInstances(parent,'Pflanzen_'+kind,kind,lod,items.length,(pose,i)=>{
      const {x,y,z,w,h,d,color,yaw,datum}=items[i]
      const seed=seedAt([x,z])>>>0
      const ground=datum??(terrain(x,z)+siteOffset(x,z))
      pose.position.set(x,y+ground,z)
      pose.rotation.y=yaw+(seed%360)*Math.PI/180*Math.min(w/d,d/w)**10
      pose.scale.set(w,h,d)
      return color
    })
  }
}
