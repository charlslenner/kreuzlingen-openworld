import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Box3, Matrix4, PerspectiveCamera, Mesh, MeshLambertMaterial, PlaneGeometry, Scene, Texture } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { CAR } from '../src/config.js'
import { spawn, country, trees as positions } from '../src/area.js'
import { ChunkManager } from '../src/chunks.js'
import { CollisionWorld, contains } from '../src/collision.js'
import { TreeLayer, treeRecords, treeModels } from '../src/vegetation.js'

test('Local GLBs supply articulated models and reusable tree instances',async()=>{
  // Node can check geometry, clips and texture bindings. Chrome tests pixel decoding.
  globalThis.self=globalThis
  globalThis.createImageBitmap=async()=>({width:1,height:1})
  try {
    const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    const [car,player,trees]=await Promise.all(['sportwagen','spielfigur','baeume'].map(async name=>{
      const bytes=await readFile(new URL('../src/models/'+name+'.glb',import.meta.url))
      return loader.parseAsync(Uint8Array.from(bytes).buffer,'')
    }))
    const bounds=new Box3().setFromObject(car.scene,true)
    assert.ok(bounds.min.z>=-CAR.halfLength-.01)
    assert.ok(bounds.max.z<=CAR.halfLength+.01)
    assert.ok(bounds.max.x<=CAR.halfWidth+.01)
    assert.ok(Math.abs(bounds.min.y)<.01 && bounds.max.y<=CAR.height+.01)
    for(const corner of ['FrontLeft','FrontRight','RearLeft','RearRight']) {
      const pivot=car.scene.getObjectByName(corner)
      assert.equal(pivot.getObjectByName(corner+'_Roll').parent,pivot)
      assert.ok(Math.abs(pivot.position.z-(corner.startsWith('Front')?-1:1)*CAR.wheelbase/2)<.001)
      assert.ok(Math.abs(pivot.position.y-CAR.tyreRadius)<.001)
    }
    assert.deepEqual(player.animations.map(a=>a.name).sort(),['Idle','Jump','Run','Walk'])
    let skinned=0, clothingMaps=0
    player.scene.traverse(node=>{
      if(!node.isSkinnedMesh) return
      skinned++
      if(node.material.map) clothingMaps++
    })
    assert.ok(skinned>0 && clothingMaps>0)

    const models=treeModels(trees.scene)
    const points=[[10,24],[22,-14],[-4,3]]
    const [near,medium,far]=[0,60,140].map(x=>{
      const group=new TreeLayer(models)
      group.update([{visible:true,trees:treeRecords({trees:points})}],x,0)
      return group
    })
    const triangles=group=>group.children.reduce((n,mesh)=>n+mesh.count*mesh.geometry.index.count/3,0)
    assert.ok(triangles(near)>triangles(medium) && triangles(medium)>triangles(far))
    const layer=new TreeLayer(models)
    const pair=treeRecords({trees:[[0,-12],[0,12]].map(p=>Object.assign(p,{species:'Maple1',height:6}))})
    layer.update([{visible:true,trees:pair}],0,0)
    const camera=new PerspectiveCamera(60,1,.05,100)
    camera.position.y=3
    camera.updateMatrixWorld()
    layer.prepare(camera)
    assert.ok(layer.children.every(batch=>batch.count===1))
    layer.prepare(camera,true)
    assert.ok(layer.children.every(batch=>batch.count===2))
    layer.dispose()

    const border=new TreeLayer(models)
    const pt=positions.find(p=>!country.containsDisc(...p,1))
    const records=treeRecords({trees:[pt],borderTrees:true})
    border.update([{visible:true,trees:records}],...pt)
    assert.equal(border.cuts.size,1)
    const clipped=border.children[0].children[0].geometry
    let released=false
    clipped.addEventListener('dispose',()=>{released=true})
    for(const mesh of border.children[0].children) {
      const pos=mesh.geometry.attributes.position
      assert.ok(pos.count>0)
      for(let i=0;i<pos.count;i++){
        const x=pos.getX(i),z=pos.getZ(i)
        assert.ok(country.inside(x,z)||country.nearest(x,z).d<.001)
      }
    }
    border.update([],0,0)
    assert.ok(released)
    border.dispose()

    const scene=new Scene(), world=new CollisionWorld()
    const chunks=new ChunkManager(scene,world,{makeGround:()=>new Mesh(
      new PlaneGeometry(),new MeshLambertMaterial({map:new Texture({width:1,height:1})})
    )})
    chunks.warmStart(spawn)
    const entry=[...chunks.active.values()].find(entry=>entry.mesh && entry.cell.trees.length)
    const [x,z]=entry.cell.trees[0]
    const trunk=world.nearby({x,z}).find(obstacle=>contains(obstacle.p,x,z))
    assert.ok(trunk)
    chunks.useTreeModels(models,{position:spawn})
    chunks.pump(Infinity)
    assert.ok(world.nearby({x,z}).includes(trunk))
    const batch=chunks.treeLayer.getObjectByName('Baum_Maple3_near')
    const geom=batch.geometry
    let instanceDisposed=0, geometryDisposed=0
    batch.addEventListener('dispose',()=>instanceDisposed++)
    geom.addEventListener('dispose',()=>geometryDisposed++)
    chunks.dispose()
    assert.equal(instanceDisposed,1)
    assert.equal(geometryDisposed,0)
    assert.equal(scene.children.length,0)
    chunks.warmStart(spawn)
    const reloaded=chunks.treeLayer.getObjectByName(batch.name)
    assert.equal(reloaded.geometry,geom)
    const oldMatrix=new Matrix4(), newMatrix=new Matrix4()
    batch.getMatrixAt(0,oldMatrix)
    reloaded.getMatrixAt(0,newMatrix)
    assert.deepEqual(oldMatrix.elements,newMatrix.elements)
    chunks.dispose()
  } finally {
    delete globalThis.createImageBitmap
    delete globalThis.self
  }
})
