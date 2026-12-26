import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Box3, Frustum, Matrix4, OrthographicCamera, PerspectiveCamera, Mesh, MeshLambertMaterial, PlaneGeometry, Scene, Texture, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { WORLD } from '../src/config.js'
import { characterModel } from '../src/characterModel.js'
import { Player } from '../src/player.js'
import { spawn, country, trees as positions } from '../src/area.js'
import { ChunkManager } from '../src/chunks.js'
import { CollisionWorld, contains } from '../src/collision.js'
import { TreeLayer, treeRecords, treeModels } from '../src/vegetation.js'

test('Im Sprung folgen die Schuhe den Knöcheln, beim Landen federt der Körper über den Füssen ein',async()=>{
  globalThis.self=globalThis
  globalThis.createImageBitmap=async()=>({width:1,height:1})
  try {
    const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    const bytes=await readFile(new URL('../src/models/spielfigur.glb',import.meta.url))
    const asset=await loader.parseAsync(Uint8Array.from(bytes).buffer,'')
    const avatar=characterModel(new Scene()),p=new Player()
    avatar.install(asset)
    p.reset({x:0,z:0,yaw:.78})
    const point=(name,d=0)=>asset.scene.getObjectByName(name).localToWorld(new Vector3(0,d,0))
    avatar.draw(p,.2,false)
    const rest=point('Body').y
    p.grounded=false
    p.position.y=1.05
    avatar.draw(p,.2,false)
    for(const side of ['L','R']) {
      const ankle=point('LowerLeg'+side,.41)
      const foot=point('Foot'+side)
      assert.ok(foot.distanceTo(ankle)<.1)
      assert.ok(foot.y>p.worldY+.08)
    }
    p.position.y=0
    p.grounded=true
    p.landing=.64
    avatar.draw(p,.09,false)
    assert.ok(point('Body').y<rest-.035)
    for(const side of ['L','R']) assert.ok(Math.abs(point('Foot'+side).y-p.worldY)<.04)
  } finally {
    delete globalThis.createImageBitmap
    delete globalThis.self
  }
})

test('Local GLBs supply articulated models and reusable tree instances',async()=>{
  // Node can check geometry, clips and texture bindings. Chrome tests pixel decoding.
  globalThis.self=globalThis
  globalThis.createImageBitmap=async()=>({width:1,height:1})
  try {
    const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    const [player,trees]=await Promise.all(['spielfigur','baeume'].map(async name=>{
      const bytes=await readFile(new URL('../src/models/'+name+'.glb',import.meta.url))
      return loader.parseAsync(Uint8Array.from(bytes).buffer,'')
    }))
    assert.deepEqual(player.animations.map(a=>a.name).sort(),['Idle','Jump','Run','Walk'])
    let skinned=0
    player.scene.traverse(node=>{
      if(!node.isSkinnedMesh) return
      skinned++
      assert.ok(node.material.vertexColors)
      assert.equal(node.geometry.attributes.color.count,node.geometry.attributes.position.count)
    })
    assert.equal(skinned,1)

    const models=treeModels(trees.scene)
    // Beide Stufen stammen aus derselben GLB und teilen die Blattmaske.
    for(const {near,medium} of models) {
      const triangles=meshes=>meshes.reduce((n,m)=>n+m.geometry.index.count/3,0)
      assert.ok(triangles(medium)<triangles(near)*.7)
      assert.equal(medium[1].material,near[1].material)
    }
    const road=new TreeLayer(models)
    const points=['Maple1','Maple3','Pine1'].map((species,i)=>Object.assign([(i-1)*3,0],{species,height:7}))
    const entries=[{visible:true,trees:treeRecords({trees:points})}]
    const view=new PerspectiveCamera(58,2,.05,230)
    function drive(distance) {
      view.position.set(0,3,distance)
      view.updateMatrixWorld()
      road.update(entries,0,distance)
      road.prepare(view)
    }
    drive(10)
    assert.equal(road.children.length,6)
    const batches=[...road.children]
    const versions=batches.map(m=>[m.instanceMatrix.version,m.instanceColor.version])
    for(const distance of [23,24,25,36,37,67,69,76,67,33,24,12]) {
      drive(distance)
      assert.equal(road.children.length,batches.length)
      for(const [i,m] of road.children.entries()) {
        assert.equal(m,batches[i])
        assert.equal(m.count,1)
        assert.deepEqual([m.instanceMatrix.version,m.instanceColor.version],versions[i])
        assert.ok(m.geometry.index.count/3>500)
        assert.ok(!m.castShadow&&m.receiveShadow)
        if(m.material.alphaTest) assert.ok(m.material.depthWrite&&!m.material.transparent)
      }
    }
    drive(90)
    assert.ok(batches.every(m=>!m.visible&&m.count===0))
    const reduced=road.children.filter(m=>m.visible)
    assert.equal(reduced.length,6)
    const uploads=reduced.map(m=>m.instanceMatrix.version)
    for(const d of [93,94,95,106,107,156,110,94,71]) {
      drive(d)
      assert.ok(reduced.every(m=>m.visible&&!m.castShadow&&m.count===1))
      assert.deepEqual(reduced.map(m=>m.instanceMatrix.version),uploads)
    }
    drive(WORLD.treeView+10)
    assert.ok(reduced.every(m=>!m.visible&&m.count===0))
    assert.ok(batches.every(m=>!m.visible&&m.count===0))
    drive(12)
    assert.ok(batches.every(m=>m.visible&&m.count===1))
    drive(WORLD.view+10)
    assert.ok(road.pools.every(pool=>pool.members.length===0))
    road.dispose()
    const light=new OrthographicCamera(-62,62,62,-62,1,175)
    light.position.set(0,60,0)
    light.up.set(0,0,-1)
    light.lookAt(0,0,0)
    light.updateMatrixWorld()
    const shadows=new Frustum().setFromProjectionMatrix(
      new Matrix4().multiplyMatrices(light.projectionMatrix,light.matrixWorldInverse))
    const layer=new TreeLayer(models)
    const pair=treeRecords({trees:[[0,-12],[0,12]].map(p=>Object.assign(p,{species:'Maple1',height:6}))})
    layer.update([{visible:true,trees:pair}],0,0)
    const camera=new PerspectiveCamera(60,1,.05,100)
    camera.position.y=3
    camera.updateMatrixWorld()
    layer.prepare(camera)
    assert.ok(layer.children.every(batch=>batch.count===1))
    layer.prepareShadows(shadows)
    const casters=layer.children.filter(m=>m.castShadow)
    assert.equal(casters.length,2)
    assert.ok(casters.every(m=>m.visible && m.count===2))
    // Auch vor der früheren 76-m-Grenze noch ausser Sichtweite befindliche
    // Stämme stehen beim Vorladen bereits für die Sonne zur Verfügung.
    layer.update([{visible:true,trees:pair}],0,WORLD.view+15)
    layer.prepareShadows(shadows)
    assert.ok(casters.every(m=>m.count===2))
    layer.update([{visible:true,trees:pair}],0,0)
    layer.prepare(camera)
    assert.ok(layer.children.every(m=>m.count===(m.castShadow?0:1)))
    layer.dispose()

    const border=new TreeLayer(models)
    const pt=positions.find(p=>!country.containsDisc(...p,1))
    // Auch eine Krone über der Landesgrenze behält ihr ganzes gemeinsames
    // GLB-Netz. Entladen gibt den Instanzpuffer frei, nie das Vorlagenmesh.
    const records=treeRecords({trees:[pt]})
    const model=models[records[0].variant].near[0].geometry
    let released=false,bufferReleased=false
    model.addEventListener('dispose',()=>{released=true})
    const look=new PerspectiveCamera(68,1,.05,300)
    look.position.set(pt[0],4,pt[1]+9)
    look.lookAt(...records[0].bounds.center.toArray())
    look.updateMatrixWorld()
    for(const delta of [0,30,112,198,94,0]) {
      border.update([{visible:true,trees:records}],pt[0]+delta,pt[1])
      border.prepare(look)
      if(delta<45) assert.ok(border.children.some(b=>b.count===1 && b.geometry===model))
      assert.ok(!released)
    }
    border.children.find(b=>b.geometry===model).addEventListener('dispose',()=>{bufferReleased=true})
    border.update([],0,0)
    border.prepare(look)
    assert.ok(border.children.every(m=>m.count===0))
    border.dispose()
    assert.ok(bufferReleased&&!released)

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
    const startView=new PerspectiveCamera(120,2,.05,230)
    startView.position.set(spawn.x,3,spawn.z)
    startView.updateMatrixWorld()
    chunks.treeLayer.prepareShadows(shadows)
    chunks.treeLayer.prepare(startView)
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
    chunks.treeLayer.prepareShadows(shadows)
    chunks.treeLayer.prepare(startView)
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
