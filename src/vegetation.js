import * as T from 'three'
import { siteOffset } from './siteGround.js'
import { terrain } from './terrain.js'
import { seedAt } from './spatial.js'
import { treeHeight } from './neighbourhood.js'

const species=['Maple1','Maple3','Pine1']
const levels=['near','medium','far']

export function treeModels(scene) {
  scene.updateMatrixWorld(true)
  return levels.map(level=>species.map(name=>{
    const tree=scene.getObjectByName(name+'_'+level)
    if(!tree) throw new Error('Baummodell fehlt: '+name+' '+level)
    const meshes=[]
    tree.traverse(mesh=>{ if(mesh.isMesh) meshes.push(mesh) })
    if(!meshes.length) throw new Error('Leeres Baummodell: '+tree.name)
    return meshes
  }))
}

export function instanceTrees(points,lod,models) {
  const group=new T.Group()
  const buckets=species.map(()=>[])
  const transform=new T.Object3D(), matrix=new T.Matrix4(), tint=new T.Color()
  for(const point of points) {
    const seed=seedAt(point)>>>0
    const variant=point.species ? species.indexOf(point.species) : seed%buckets.length
    buckets[variant].push({point,seed})
  }
  for(const [variant,bucket] of buckets.entries()) {
    if(!bucket.length) continue
    for(const mesh of models[lod][variant]) {
      const batch=new T.InstancedMesh(mesh.geometry,mesh.material,bucket.length)
      batch.name='Baum_'+species[variant]+'_'+levels[lod]
      batch.receiveShadow=lod<2
      batch.castShadow=lod===0
      for(const [i,{point,seed}] of bucket.entries()) {
        const [x,z]=point
        const h=treeHeight(point), width=point.slender?h*.37:point.avenue?h*.75:h*(.93+(seed>>>8)%15/100)
        transform.position.set(x,terrain(x,z)+siteOffset(x,z),z)
        transform.rotation.y=seed%360*Math.PI/180
        transform.scale.set(width,h,width)
        transform.updateMatrix()
        batch.setMatrixAt(i,matrix.multiplyMatrices(transform.matrix,mesh.matrixWorld))
        const shade=(point.avenue?1.09:.78)+(seed>>>16)%23/100
        batch.setColorAt(i,tint.setRGB(shade,shade*(.97+(seed>>>24)%8/100),shade*.92))
      }
      batch.computeBoundingSphere()
      group.add(batch)
    }
  }
  return group
}
