import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Scene,Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { createEmployeeNPC } from '../src/employeeNpc.js'
import { CollisionWorld } from '../src/collision.js'
import { station } from '../src/station.js'
import { terrain } from '../src/terrain.js'

for(const model of ['Studiocharakter','Ersatzmodell'])
test(model+' bleibt bei 56 cm Abstand beim Haken und Sturz vor der Scheibe',async()=>{
  const world=new CollisionWorld(),scene=new Scene()
  const canvas=new Proxy({},{get:()=>()=>canvas})
  globalThis.document={createElement:()=>({getContext:()=>canvas})}
  try { station(new Scene(),world) } finally { delete globalThis.document }
  const employee=createEmployeeNPC(scene,world)
  if(model==='Studiocharakter') {
    const bytes=await readFile(new URL('../src/models/studiofigur.glb',import.meta.url))
    employee.setModel(await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
      .parseAsync(Uint8Array.from(bytes).buffer,''))
  }
  const root=scene.getObjectByName('Tamoil-Mitarbeiter')
  const {health}=employee
  // Freies Fensterstück zwischen der Tabakwand und der Theke.
  const point=new Vector3(),player=new Vector3(-8.1,0,-.912)
  // Gemessene Kontakte bei minimalem Körperabstand. Die Nachbarn
  // blockieren das Ausweichen, für den Sturz zählt der reale Platz.
  const contacts=[[4,-.098,-.089],[3,.054,.009],[0,-.101,.018],[1,.099,.078],[2,-.048,.048]]
  for(const hz of [30,60,120]) {
    health.reset()
    Object.assign(health.pose,{x:player.x,z:-.352,yaw:Math.PI,phase:0,gait:0})
    assert.ok(world.clearBox(player.x,-.352,0,.25,.25,1.74))
    assert.ok(!world.clearBox(player.x,-.342,0,.25,.25,1.74))
    for(const [id,offset,height] of contacts) {
      assert.ok(health.hit(player,id,offset,Math.PI,height))
      let back=-Infinity,gap=Infinity
      const duration=health.hp ? .6 : 1.2
      for(let frame=0;frame<duration*hz;frame++) {
        employee.update(1/hz,player,player,()=>true,()=>health.hp>0)
        employee.draw(player)
        root.updateMatrixWorld(true)
        let low=Infinity
        root.traverseVisible(part=>{
          if(!part.isMesh || part.material.transparent) return
          const a=part.geometry.attributes.position
          for(let i=0;i<a.count;i++) {
            part.getVertexPosition(i,point).applyMatrix4(part.matrixWorld)
            back=Math.max(back,point.z)
            gap=Math.min(gap,Math.hypot(point.x-player.x,point.z-player.z))
            low=Math.min(low,point.y-terrain(point.x,point.z))
          }
        })
        assert.ok(Math.abs(low)<.02,'Bodenkontakt '+low)
      }
      assert.ok(back<-.1,hz+' Hz, Variante '+id+', Scheibe '+back)
      assert.ok(gap>.17,hz+' Hz, Variante '+id+', Abstand zur Körperachse '+gap)
    }
    assert.equal(health.fall,1)
    assert.equal(health.reaction,null)
  }
})

test('Bei spätem Wandkontakt gleitet die erhobene Hand in die engere Deckung',()=>{
  const world=new CollisionWorld(),scene=new Scene()
  world.box(0,-.35,4,.2,2)
  const employee=createEmployeeNPC(scene,world)
  const root=scene.getObjectByName('Tamoil-Mitarbeiter')
  const arm=root.children[0].children.filter(o=>o.isGroup)[2]
  const forearm=arm.children.find(o=>o.isGroup)
  const hand=()=>forearm.localToWorld(new Vector3(0,-.29,0))
  const {health}=employee
  for(const hz of [30,60,120]) for(const z of [.1,.12,.15]) {
    const player=new Vector3(0,0,z+.9)
    health.reset()
    Object.assign(health.pose,{x:0,z,yaw:0,gait:0,phase:0})
    employee.draw(player)
    let previous=hand()
    assert.ok(health.hit(player,0,0,0))
    for(let i=0;i<hz*.6;i++) {
      employee.update(1/hz,player,player,()=>true)
      employee.draw(player)
      const next=hand()
      assert.ok(next.distanceTo(previous)*hz<8,'Handgeschwindigkeit beim Abstützen')
      previous=next
    }
    assert.ok(health.reaction.blocked && health.reaction.travel>.05)
  }
})
