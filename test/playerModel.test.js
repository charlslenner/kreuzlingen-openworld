import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Box3, Scene, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { carPose } from '../src/boarding.js'
import { Car } from '../src/car.js'
import { characterModel } from '../src/characterModel.js'
import { CollisionWorld } from '../src/collision.js'
import { MOVEMENT } from '../src/config.js'
import { riderSeatZ } from '../src/motorcyclePose.js'
import { HEIGHT, Player } from '../src/player.js'
import { Scooter, scooterPose } from '../src/scooter.js'
import { attacks, fist } from '../src/strike.js'

async function install() {
  const bytes=await readFile(new URL('../src/models/spielfigur.glb',import.meta.url))
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const asset=await loader.parseAsync(Uint8Array.from(bytes).buffer,'')
  const scene=new Scene(),avatar=characterModel(scene),player=new Player()
  player.reset({x:0,z:0,yaw:0})
  avatar.install(asset)
  function draw(hidden=false) {
    avatar.draw(player,.6,hidden)
    scene.updateMatrixWorld(true)
  }
  draw()
  const meshes=[]
  scene.traverseVisible(node=>{if(node.isMesh) meshes.push(node)})
  assert.ok(meshes.length>0 && meshes.every(m=>m.isSkinnedMesh),'Nur die geladene Figur ist sichtbar')
  return {scene,meshes,player,draw}
}

function vertex(mesh,i,out) {
  return mesh.getVertexPosition(i,out).applyMatrix4(mesh.matrixWorld)
}

test('Die sichtbare Spielfigur trägt das dunkelblaue Shirt, helle Jeans und weisse Schuhe',async()=>{
  const {scene,meshes,player,draw}=await install()
  const p=new Vector3(),bounds=new Box3()
  const shirt=[],denim=[],shoes=[]
  const weighted=new Set()
  for(const mesh of meshes) {
    const {position,color,skinIndex,skinWeight}=mesh.geometry.attributes
    assert.ok(mesh.material.vertexColors && color.count===position.count)
    assert.equal(skinIndex.count,position.count)
    assert.equal(skinWeight.count,position.count)
    for(let i=0;i<position.count;i++) {
      let sum=0
      for(let j=0;j<4;j++) {
        const w=skinWeight.getComponent(i,j)
        const bone=mesh.skeleton.bones[skinIndex.getComponent(i,j)]
        assert.ok(w>=0 && bone?.isBone)
        if(w>0) weighted.add(bone.name)
        sum+=w
      }
      assert.ok(Math.abs(sum-1)<.005,'Gewichte von Punkt '+i)
      vertex(mesh,i,p)
      p.y-=player.worldY
      bounds.expandByPoint(p)
      const garment=p.y<.04?shoes:p.y>.3 && p.y<.6?denim:
        p.y>1.06 && p.y<1.34 && Math.abs(p.x)<.14?shirt:null
      if(garment) garment.push(new Vector3().fromBufferAttribute(color,i))
    }
  }
  for(const side of ['L','R']) {
    for(const part of ['UpperLeg','LowerLeg','Foot','UpperArm','LowerArm','Wrist',
      'Thumb2','Index4','Middle4','Ring4','Pinky4']) {
      assert.ok(weighted.has(part+side),'Ohne Einfluss auf die Figur · '+part+side)
    }
  }
  assert.ok(Math.abs(bounds.min.y)<.02 && Math.abs(bounds.max.y-HEIGHT)<.06)
  // Die GLB speichert lineare RGB-Werte. Abstand zu den Farbbereichen
  // lassen, damit Facetten, Nähte und quantisierte Farben erlaubt sind.
  const mean=colors=>colors.reduce((a,b)=>a.add(b),new Vector3()).divideScalar(colors.length)
  const top=mean(shirt),pants=mean(denim),sole=mean(shoes)
  assert.ok(top.x<top.z && top.z<.17)
  assert.ok(pants.x>.15 && pants.x<pants.z && pants.z<.68)
  assert.ok(Math.min(sole.x,sole.y,sole.z)>.52)
  draw(true)
  scene.traverseVisible(node=>assert.ok(!node.isMesh,'Beim Ausblenden bleibt keine zweite Figur stehen'))
})

test('Sohlen, Kopf und Schlaghände folgen dem Skelett auch bei Sprung, Tritt und im Sitz',async()=>{
  const {scene,meshes,player,draw}=await install()
  const p=new Vector3()
  // In der Standpose nach Lage auswählen. So fällt auch eine versehentliche
  // Zuordnung zum falschen Knochen auf, selbst wenn dessen Animation stimmt.
  const samples=[]
  function track(name,select,tolerance) {
    const bone=scene.getObjectByName(name)
    const center=bone.getWorldPosition(new Vector3())
    const points=[],bounds=new Box3()
    for(const mesh of meshes) {
      for(let i=0;i<mesh.geometry.attributes.position.count;i++) {
        vertex(mesh,i,p)
        if(!select(p,center)) continue
        points.push({mesh,i,local:bone.worldToLocal(p.clone())})
        bounds.expandByPoint(p)
      }
    }
    assert.ok(points.length,name+' hat keine sichtbare Geometrie')
    samples.push({bone,points,bounds,tolerance})
    return bounds
  }
  const soles=[-1,1].map((side,i)=>track(i?'FootR':'FootL',
    v=>side*v.x>0 && v.y<player.worldY+.035,.003))
  for(const sole of soles) {
    const size=sole.getSize(new Vector3())
    assert.ok(size.z>.23 && size.x>.08 && size.x<.2)
  }
  // Der Nacken reicht bis 1,68 m und dreht anteilig mit.
  track('Head',v=>v.y>player.worldY+1.7,.003)
  const hands=['L','R'].map(s=>track('Middle2'+s,(v,c)=>v.distanceTo(c)<.035,.055))
  function pose(label) {
    draw()
    for(const {bone,points,bounds,tolerance} of samples) {
      bounds.makeEmpty()
      const target=new Vector3()
      for(const {mesh,i,local} of points) {
        target.copy(local).applyMatrix4(bone.matrixWorld)
        vertex(mesh,i,p)
        bounds.expandByPoint(p)
        assert.ok(p.distanceTo(target)<tolerance,label+' · '+bone.name+' · Punkt '+i)
      }
    }
  }
  for(const speed of [MOVEMENT.walk,MOVEMENT.run]) {
    player.speed=speed
    for(const i of [0,1]) {
      player.phase=i*Math.PI
      pose('Schritt '+i)
      assert.ok(Math.abs(soles[i].min.y-player.worldY)<.02)
      assert.ok(soles[1-i].min.z-soles[i].max.z>.2)
    }
  }
  player.grounded=false
  player.position.y=.85
  pose('Sprung')
  assert.ok(soles.every(b=>b.min.y>player.worldY))
  player.reset({x:0,z:0,yaw:0})
  player.guard=1
  for(const [id,move] of attacks.entries()) {
    player.punch={id,age:move.peak,side:id%2?1:-1,reach:move.reach,startGuard:1}
    pose(move.name)
    if(move.leg) assert.ok(soles[id%2].min.y>player.worldY+.3)
    else {
      const target=fist(new Vector3(),move.peak,id)
      target.y+=player.worldY
      assert.ok(hands[id%2].getCenter(p).distanceTo(target)<.055,move.name)
    }
  }
  player.reset({x:0,z:0,yaw:0})
  const car=new Car()
  car.position.set(0,0,0)
  car.yaw=car.pitch=car.contact=car.bank=0
  player.ride=carPose(car,car.position,1,0)
  pose('Fahrersitz')
  player.ride=null
  pose('Ausstieg')
  assert.ok(soles.every(b=>Math.abs(b.min.y-player.worldY)<.02))
  const bike=new Scooter(new CollisionWorld(),{x:0,z:0,yaw:.7})
  Object.assign(bike,{speed:8,steer:.28,lean:-.2})
  player.ride=scooterPose(bike,{x:0,z:0,yaw:0,side:-1},1,0,riderSeatZ)
  pose('Motorrad')
})
