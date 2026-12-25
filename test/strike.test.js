import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Scene,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {Combat,NpcHealth} from '../src/combat.js'
import {CollisionWorld} from '../src/collision.js'
import {Player} from '../src/player.js'
import {Car} from '../src/car.js'
import {characterModel} from '../src/characterModel.js'
import {carPose} from '../src/boarding.js'
import {punches,fist,opens,closes} from '../src/strike.js'
import {worldY} from '../src/terrain.js'
import {FLEET_SPECS} from '../src/config.js'

function npc(x,z) {
  const pose={x,y:0,z,phase:0,gait:0,yaw:0}
  return new NpcHealth(pose,{...pose})
}

test('Sechs Schlagfenster treffen über 30, 60 und 120 Hz sowie bei übersprungenen Bildern je ein Ziel',()=>{
  for(const dt of [1/120,1/60,1/30,.24]) {
    const p=new Player(),world=new CollisionWorld()
    p.reset({x:0,z:0,yaw:0})
    const a=npc(0,-.95),b=npc(0,-1.01)
    const combat=new Combat(world,[()=>b,()=>a])
    for(let id=0;id<6;id++) {
      a.reset()
      let contacts=0
      for(let t=0;t<.609;t+=dt) {
        combat.update(dt,p,t===0,false)
        if(combat.struck) {
          contacts++
          assert.ok(combat.age>=punches[id].peak-.019)
        }
      }
      assert.equal(combat.variant,id)
      assert.equal(combat.side,id%2?1:-1)
      assert.equal(contacts,1)
      assert.equal(a.hp,80)
      assert.equal(b.hp,100)
    }
  }
})

test('Neben die Schulter, hinter eine Tür und ausser Reichweite geschlagene Fäuste bleiben wirkungslos',()=>{
  const world=new CollisionWorld(),p=new Player()
  p.reset({x:0,z:0,yaw:0})
  const targets=[npc(.61,-.84),npc(0,-1.27),npc(0,.44),npc(.1,-.82)]
  world.box(0,-.6,.42,.06,1.61)
  const combat=new Combat(world,targets.map(n=>()=>n))
  combat.update(.32,p,true,false)
  assert.equal(combat.struck,false)
  assert.ok(targets.every(t=>t.hp===100))
  combat.update(.23,p,false,false)
  combat.update(.05,p,true,false)
  assert.equal(combat.swung,false)
  combat.update(.03,p,false,false)
  assert.equal(combat.swung,true)
  combat.update(.4,p,false,true)
  assert.equal(p.punch,null)
})

test('Vier physikalische Reaktionen gleichzeitig, gedämpfte Gelenke, Freigabe und Bodenereignis',()=>{
  const world=new CollisionWorld(),listeners=[]
  const people=Array.from({length:7},(_,i)=>npc(i,0))
  for(const person of people) {
    person.onSound=kind=>listeners.push(kind)
    person.vehicleHit(6,0,-1,.7,{}, {x:0,z:2})
  }
  for(let i=0;i<135;i++) {
    for(const person of people) {
      person.update(1/60,{x:0,z:3},world,()=>true)
      assert.ok(Math.abs(person.reaction?.twist??0)<=.55)
      assert.ok(person.lift>=0)
    }
    if(i===8) assert.equal(people.filter(p=>p.reaction?.pool).length,4)
  }
  assert.equal(listeners.filter(a=>a==='ground').length,7)
  assert.equal(listeners.filter(a=>a==='rise').length,7)
  assert.ok(people.every(p=>!p.reaction && !p.impulse && !p.fall))
})

test('Knöchel der Schlaghand folgen dem Trefferpunkt und alle Sitz- und Sturzposen bleiben endlich',async()=>{
  globalThis.self=globalThis
  globalThis.createImageBitmap=async()=>({width:1,height:1})
  try {
    const bytes=readFileSync(new URL('../src/models/spielfigur.glb',import.meta.url))
    const glb=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(Uint8Array.from(bytes).buffer,'')
    const scene=new Scene(),avatar=characterModel(scene),p=new Player()
    avatar.install(glb)
    p.reset({x:0,y:0,z:0,yaw:0})
    const point=name=>glb.scene.getObjectByName(name).getWorldPosition(new Vector3())
    const check=()=>{
      avatar.draw(p,1/60,false)
      scene.updateMatrixWorld()
      glb.scene.traverse(node=>assert.ok(node.matrixWorld.elements.every(Number.isFinite),node.name))
    }
    for(let id=0;id<punches.length;id++) {
      const age=punches[id].peak
      p.punch={side:id%2?1:-1,age,id}
      check()
      const error=point('Middle2'+(id%2?'R':'L')).distanceTo(fist(new Vector3(),age,id))
      assert.ok(error<.092,punches[id].name+' '+error)
    }
    // Die Referenz ist die Weltposition des Knöchels, unabhängig davon,
    // wie die Pose den Winkel zwischen Becken, Schulter und Hand aufteilt.
    const up=new Vector3(0,1,0)
    for(const [id,move] of punches.entries()) {
      const suffix=id%2?'R':'L'
      for(const reach of [.45,move.reach,move.reach+(move.hook?.04:id===4?.06:.105)]) {
        for(const yaw of [-2.84,.73,1.52]) {
          p.reset({x:3.1,z:23,yaw})
          p.guard=1
          if(yaw===1.52) p.incline=.045
          const aim=yaw<0?.34:-.28
          const origin=new Vector3(p.position.x,worldY(p.position),p.position.z)
          let shoulder,foot
          for(const age of [opens(id),move.peak-.01,move.peak,move.peak+.022,closes(id)]) {
            p.punch={id,age,reach,aim,side:id%2?1:-1,hit:age>move.peak}
            check()
            const target=fist(new Vector3(),age,id,p.punch.hit,reach).applyAxisAngle(up,yaw+aim).add(origin)
            const error=point('Middle2'+suffix).distanceTo(target)
            assert.ok(error<.005,`${move.name} bei ${age} s, ${reach} m, Abweichung ${error} m`)
            const arm=point('UpperArm'+suffix),elbow=point('LowerArm'+suffix)
            assert.ok(Math.abs(arm.distanceTo(elbow)-.182)<.001)
            assert.ok(Math.abs(elbow.distanceTo(point('Wrist'+suffix))-.235)<.001)
            if(shoulder) assert.ok(shoulder.distanceTo(arm)<.035)
            shoulder=arm
            foot??=point('FootL')
            assert.ok(foot.distanceTo(point('FootL'))<.012)
          }
        }
      }
    }
    p.reset({x:0,z:0,yaw:0})
    p.punch=null
    for(const spec of [undefined,...FLEET_SPECS]) {
      const car=new Car(spec)
      car.position.set(0,0,0)
      car.yaw=car.pitch=car.contact=car.bank=0
      p.ride=carPose(car,car.position,1,0)
      check()
      assert.ok(point('Head').y<car.spec.height-.11)
    }
    p.ride=null
    for(const side of [-1,1]) for(let i=0;i<=18;i++) {
      p.crash={side,elapsed:i/10,fall:Math.sin(i*Math.PI/18),lift:0}
      check()
      assert.ok(point('Head').y>.15)
      assert.ok(point('FootR').y>-.025)
    }
  } finally {
    delete globalThis.self
    delete globalThis.createImageBitmap
  }
})
