import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Group,Raycaster,Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { createEgelseeModel } from '../src/egelsee.js'
import { createEgelseeDoors } from '../src/egelseeDoors.js'
import { fromFamily } from '../src/egelseeSite.js'
import { poolAt } from '../src/egelseeLevels.js'
import { SWIM } from '../src/config.js'
import { characterModel } from '../src/characterModel.js'
import { Player } from '../src/player.js'
import { point } from './houseAccess.js'

async function decode(url) {
  const bytes=await readFile(new URL(url))
  return this.parseAsync(Uint8Array.from(bytes).buffer,'')
}

test('Egelsee · Blender-Geometrie gibt alle Türöffnungen frei und trifft die Wasserlinien',async t=>{
  t.mock.method(GLTFLoader.prototype,'loadAsync',decode)
  const root=new Group(),model=createEgelseeModel(root)
  await model.ready
  model.update(7,0,12)
  root.updateMatrixWorld(true)
  const parts=root.children[0].children
  const water=parts.filter(mesh=>mesh.name.startsWith('Wasser'))
  assert.equal(water.length,2)
  assert.equal(water[0].material,water[1].material)
  assert.ok(water.every(mesh=>mesh.material.transparent && !mesh.material.depthWrite && !mesh.castShadow))
  const ray=new Raycaster()
  for(const [x,z] of [[12,2],[3,31],fromFamily(4,-12),fromFamily(21,-3),fromFamily(21,8),fromFamily(5,8)]) {
    ray.set(new Vector3(x,1,z),new Vector3(0,-1,0))
    const hits=ray.intersectObjects(water,false)
    assert.ok(hits.length && Math.abs(hits[0].point.y-poolAt(x,z).level)<.001,[x,z,hits[0]?.point.y])
  }
  const leaves=new Set()
  const doors=createEgelseeDoors(new Group(),(p,h,b,d)=>{if(d) leaves.add(d)},()=>true)
  assert.equal(leaves.size,18)
  const blocked=[]
  for(const door of leaves) for(const height of [.28,1.2,1.8]) {
    const p=point(door,door.width/2,.61)
    ray.set(new Vector3(p.x,p.y+height,p.z),new Vector3(-Math.sin(p.yaw),0,-Math.cos(p.yaw)))
    ray.far=1.22
    const hits=ray.intersectObjects(parts,false)
    if(hits.length) blocked.push([door.name,height,hits[0].object.name,hits[0].point.toArray()])
  }
  assert.deepEqual(blocked,[])
  assert.ok(root.getObjectByName('FeinSport').visible)
  assert.ok(!root.getObjectByName('FeinFamilie').visible)
  model.update(4,0,93)
  assert.ok(!root.getObjectByName('FeinSport').visible)
  assert.ok(root.getObjectByName('FeinFamilie').visible)
  let released=0,materials=0
  for(const mesh of parts) mesh.geometry.addEventListener('dispose',()=>released++)
  const unique=new Set(parts.map(m=>m.material))
  for(const mat of unique) mat.addEventListener('dispose',()=>materials++)
  doors.dispose()
  model.dispose()
  model.dispose()
  assert.equal(released,parts.length)
  assert.equal(materials,unique.size)
  assert.equal(root.children.length,0)
})

test('Egelsee · bei verspätetem Laden bleibt die Geometrie nach dem Entladen entfernt',async t=>{
  t.mock.method(GLTFLoader.prototype,'loadAsync',decode)
  const parent=new Group(),model=createEgelseeModel(parent)
  model.dispose()
  await model.ready
  assert.equal(parent.children.length,0)
})

test('Egelsee · Kopf, Arme und Beine der echten Spielfigur beim Wassertreten und beim Brustschwimmen',async()=>{
  const asset=await decode.call(new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
    new URL('../src/models/spielfigur.glb',import.meta.url))
  const scene=new Group(),avatar=characterModel(scene),player=new Player()
  player.reset({x:0,z:0,yaw:0})
  avatar.install(asset)
  const p=new Vector3()
  const at=name=>asset.scene.getObjectByName(name).getWorldPosition(p)
  avatar.draw(player,.2,false)
  const height=at('Head').y
  for(const pace of [0,.4,1]) for(const immersion of [SWIM.depth,SWIM.draft]) {
    Object.assign(player,{swimming:true,swimBlend:1,swimPace:pace,grounded:false,speed:pace*SWIM.speed,immersion})
    const water=player.worldY+immersion
    let wide=0,narrow=1,low=1,high=-1
    for(let i=0;i<48;i++) {
      player.swimPhase=i*Math.PI/24
      avatar.draw(player,1/60,false)
      const head=at('Head').y-water
      assert.ok(head>.05 && head<.15)
      for(const suffix of ['L','R']) {
        const wrist=at('Wrist'+suffix)
        wide=Math.max(wide,Math.abs(wrist.x))
        narrow=Math.min(narrow,Math.abs(wrist.x))
        assert.ok(Math.abs(wrist.y-water)<.25)
        const foot=at('Foot'+suffix)
        low=Math.min(low,foot.y-water)
        high=Math.max(high,foot.y-water)
        assert.ok(foot.y>player.worldY-.03 && foot.y<water+.01)
      }
    }
    assert.ok(wide-narrow>.13,[pace,immersion,wide,narrow])
    assert.ok(high-low>.04,[pace,immersion,high,low])
  }
  player.reset({x:0,z:0,yaw:0})
  avatar.draw(player,.2,false)
  assert.ok(Math.abs(at('Head').y-height)<.035)
})
