import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Box3, Scene, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { CollisionWorld } from '../src/collision.js'
import { createEmployeeNPC } from '../src/employeeNpc.js'
import { counterHand } from '../src/counterPose.js'
import { closes, opens, punches } from '../src/strike.js'

async function setup() {
  const bytes=await readFile(new URL('../src/models/studiofigur.glb',import.meta.url))
  const asset=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(Uint8Array.from(bytes).buffer,'')
  const scene=new Scene(),world=new CollisionWorld()
  const employee=createEmployeeNPC(scene,world)
  const {health}=employee,pose=health.pose
  const root=scene.getObjectByName('Tamoil-Mitarbeiter')
  const mesh=asset.scene.getObjectByName('Studiocharakter')
  const observer=new Vector3(0,0,.9)
  Object.assign(pose,{x:0,z:0,yaw:0})
  health.hp=80
  employee.setModel(asset)
  assert.equal(employee.health,health)
  assert.equal(health.hp,80)
  assert.equal(root.parent,scene)
  const draw=()=>{
    employee.draw(observer)
    scene.updateMatrixWorld(true)
  }
  draw()
  return {scene,root,mesh,pose,employee,health,draw,world,observer}
}

test('Der Studiocharakter ersetzt das Ersatzmodell am gleichen Ort und behält die laufende Bewegung',async()=>{
  const {scene,mesh,pose,employee,draw}=await setup()
  const visible=[]
  scene.traverseVisible(n=>{if(n.isMesh) visible.push(n)})
  assert.deepEqual(visible,[mesh])
  assert.ok(mesh.isSkinnedMesh && mesh.material.vertexColors && !mesh.material.map)
  assert.equal(mesh.skeleton.bones.length,10)
  assert.ok(mesh.geometry.index.count/3<35000)
  const p=new Vector3(),bounds=new Box3()
  const {position,skinWeight}=mesh.geometry.attributes
  for(let i=0;i<position.count;i++) {
    mesh.getVertexPosition(i,p)
    bounds.expandByPoint(p)
    let sum=0
    for(let j=0;j<4;j++) sum+=skinWeight.getComponent(i,j)
    assert.ok(Math.abs(sum-1)<.001)
  }
  assert.ok(Math.abs(bounds.min.y)<.003 && Math.abs(bounds.max.y-1.86)<.01)
  const knee=mesh.skeleton.getBoneByName('ShinR')
  const before=knee.getWorldPosition(p)
  Object.assign(pose,{gait:1,phase:Math.PI*.5})
  draw()
  assert.ok(knee.getWorldPosition(new Vector3()).distanceTo(before)>.13)
  employee.draw(new Vector3(300,0,500))
  assert.equal(mesh.parent.visible,false)
  draw()
  assert.equal(scene.getObjectByName('Studiocharakter'),mesh)
  assert.equal(mesh.parent.visible,true)
})

test('Beide sichtbaren Fäuste des Studiocharakters folgen Schlag und Deckung bei 30, 60 und 120 Hz',async()=>{
  const {mesh,health,draw}=await setup()
  const {position,skinIndex}=mesh.geometry.attributes
  const points=[[],[]],p=new Vector3(),bounds=new Box3()
  for(let i=0;i<position.count;i++) {
    const bone=mesh.skeleton.bones[skinIndex.getX(i)]
    if(position.getY(i)<.893 && bone.name.startsWith('Elbow')) {
      points[bone.name==='ElbowL'?1:0].push(i)
    }
  }
  for(const ids of points) assert.ok(ids.length>150)
  const target=new Vector3()
  const weight=()=>mesh.morphTargetInfluences[mesh.morphTargetDictionary.Faust]
  assert.equal(weight(),0)
  for(const hz of [30,60,120]) for(const id of punches.keys()) {
    for(let frame=Math.ceil(opens(id)*hz);frame<=closes(id)*hz;frame++) {
      const a=health.counter={age:frame/hz,guard:1,id,reach:.69,side:id%2?1:-1}
      draw()
      assert.equal(weight(),1)
      for(const side of [-1,1]) {
        bounds.makeEmpty()
        for(const i of points[side>0?1:0]) bounds.expandByPoint(mesh.getVertexPosition(i,p))
        counterHand(target,a,side)
        const gap=bounds.getCenter(p).distanceTo(target)
        assert.ok(gap<.025,hz+' Hz, Schlag '+id+', Seite '+side+', Abstand '+gap)
        assert.ok(bounds.getSize(p).length()<.19)
      }
    }
  }
  health.counter=null
  draw()
  assert.equal(weight(),0)
})
