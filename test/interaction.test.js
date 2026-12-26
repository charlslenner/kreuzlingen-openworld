import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene,Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { readFile } from 'node:fs/promises'
import { Player } from '../src/player.js'
import { Combat,NpcHealth,NPC_STATE } from '../src/combat.js'
import { CollisionWorld } from '../src/collision.js'
import { characterModel } from '../src/characterModel.js'
import { punches,closes,fist,choosePunch } from '../src/strike.js'
import { notice,attend,warnDriver } from '../src/attention.js'
import { Car } from '../src/car.js'
import { GameAudio } from '../src/audio.js'
import { personalities } from '../src/personality.js'

const empty=()=>new CollisionWorld()
function npc(x,z,personality) {
  const pose={x,z,y:0,yaw:0,phase:0,gait:0}
  return new NpcHealth(pose,{...pose},{personality})
}

test('Deckung überbrückt die Schlagpause, eine vorsichtige Person zieht sich bei Serientreffern zurück',()=>{
  for(const hz of [30,60,120]) {
    const p=new Player(),w=empty(),target=npc(0,-.9,personalities.citizens[2]),fight=new Combat(w,[()=>target])
    p.reset({x:0,z:0,yaw:0})
    const dt=1/hz,hits=[]
    for(let frame=0;frame<3*hz;frame++) {
      const t=frame/hz
      fight.update(dt,p,frame%(.6*hz)===0 && t<1.3,false)
      target.update(dt,p.position,w,()=>true)
      if(fight.struck) hits.push(t)
      if(t>.18 && t<1.26) assert.equal(p.guard,1)
      if(t>=1.32) assert.equal(target.state,NPC_STATE.FLEEING)
    }
    assert.equal(hits.length,2)
    assert.equal(target.hp,60)
    assert.ok(target.pose.z< -3)
    assert.equal(p.guard,0)
    assert.equal(p.punch,null)
  }
})

test('Distanz, Gangrichtung und Seite verändern Schlagwahl und Durchschwingen',()=>{
  assert.equal(choosePunch(-1,-1,.64,0,0,false,0),4)
  assert.equal(choosePunch(1,-1,.92,0,2,false,0),5)
  assert.equal(choosePunch(-1,-1,.97,.26,0,false,0),2)
  for(let i=0;i<6;i++) {
    const t=closes(i)
    const hand=hit=>fist(new Vector3(),t+.06,i,hit)
    assert.ok(hand(false).z<hand(true).z-.04)
    assert.ok(fist(new Vector3(),t,i,true).equals(fist(new Vector3(),t,i,false)))
  }
})

test('Sichtlinien, unterschiedliche Verzögerung, erneute Freigabe und vorsichtige Folgefahrt',()=>{
  const w=empty(),a=npc(0,0),b=npc(.6,0)
  const from={x:1,y:0,z:5}
  const wall=w.box(0,2,6,.25,3)
  for(const kind of ['punch','impact','horn']) assert.ok(!notice(w,a,1,kind,from,8))
  wall()
  const first=notice(w,a,1,'punch',from,1)
  const second=notice(w,b,2,'punch',from,1)
  assert.ok(first.duration>1.5 && first.age!==second.age)
  assert.ok(!notice(w,a,1,'punch',from,1))
  assert.equal(attend(a,.01),undefined)
  assert.ok(attend(a,.38).alarm>.2)
  attend(a,6)
  assert.equal(a.notice,null)
  const car=new Car()
  car.ai=true
  car.driver={}
  car.position.set(0,0,0)
  car.yaw=Math.PI
  warnDriver(w,car,from,null,5)
  assert.ok(car.caution>1 && car.watchAngle>0)
  car.caution=0
  car.yaw=0
  warnDriver(w,car,from,null,5)
  assert.equal(car.caution,0)
})

test('Ein Motor bleibt während Übergabe, Einsteigen und Fahrbereitschaft dieselbe Quelle',()=>{
  const audio=new GameAudio({getElementById:()=>({})}),car=new Car()
  const s={vehicles:[car],buses:[],vehicle:null}
  audio.ctx={currentTime:0}
  let starts=0,stops=0
  audio.vehicle=body=>{
    if(audio.engines.has(body)) return
    starts++
    audio.engines.set(body,{stop(){stops++}})
  }
  const update=()=>audio.motors(s,car.position,0,1/60,false)
  car.ai=true
  update()
  car.ai=false
  s.vehicle=car
  s.transition={running:true}
  for(let i=0;i<120;i++) update()
  s.transition=null
  update()
  assert.equal(starts,1)
  assert.equal(stops,0)
  s.vehicle=null
  update()
  assert.equal(stops,1)
})

test('Standfuss bleibt in allen sechs Schlagphasen verankert und die Schuhe rollen im Gehen ab',async()=>{
  globalThis.self=globalThis
  globalThis.createImageBitmap=async()=>({width:1,height:1})
  try {
    const bytes=await readFile(new URL('../src/models/spielfigur.glb',import.meta.url))
    const glb=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(Uint8Array.from(bytes).buffer,'')
    const model=characterModel(new Scene()),p=new Player()
    model.install(glb)
    p.reset({x:0,z:0,yaw:.9})
    const foot=()=>glb.scene.getObjectByName('FootL').getWorldPosition(new Vector3())
    model.draw(p,.02,false)
    const anchor=foot()
    for(let id=0;id<punches.length;id++) {
      for(let frame=0;frame<36;frame++) {
        p.punch={age:frame/60,id,side:id%2?1:-1}
        p.guard=Math.min(1,(id*36+frame)/6)
        model.draw(p,1/60,false)
        assert.ok(foot().distanceTo(anchor)<.012)
        assert.equal(glb.scene.parent.scale.y,1)
      }
    }
    p.reset({x:0,z:18,yaw:0})
    const w=empty()
    for(const running of [false,true]) {
      let fixed=null,checks=0
      for(let i=0;i<180;i++) {
        p.update(1/60,{axes:()=>({forward:1,right:0,running})},0,w)
        model.draw(p,1/60,false)
        const t=p.phase/(2*Math.PI)
        if(i<40 || t>(running?.125:.24)) { fixed=null;continue }
        const pos=foot()
        if(fixed) {assert.ok(pos.distanceTo(fixed)<.012);checks++}
        fixed=pos
      }
      assert.ok(checks>=8)
    }
  } finally {
    delete globalThis.self
    delete globalThis.createImageBitmap
  }
})
