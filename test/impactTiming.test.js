import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Scene,Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { GameAudio } from '../src/audio.js'
import { FollowCamera } from '../src/camera.js'
import { characterModel } from '../src/characterModel.js'
import { CollisionWorld } from '../src/collision.js'
import { Combat,NpcHealth } from '../src/combat.js'
import { COMBAT } from '../src/config.js'
import { Player } from '../src/player.js'
import { closes,fist,opens,punches,punchReach,visualPunchAge } from '../src/strike.js'

test('Nur nach Kontakt bremst die Pose und holt vor der nächsten Eingabe weich auf',()=>{
  const {slowRate,slowHold,slowRelease,slowSync}=COMBAT
  assert.ok(slowSync<.6)
  for(const [id,move] of punches.entries()) {
    for(const hit of [opens(id),move.peak,closes(id)]) {
      assert.equal(visualPunchAge(hit,hit),hit)
      assert.ok(Math.abs(visualPunchAge(hit+slowHold,hit)-hit-slowRate*slowHold)<1e-9)
      const end=hit+slowHold+slowRelease
      assert.ok(Math.abs(end-visualPunchAge(end,hit)-(1-slowRate)*(slowHold+slowRelease/2))<1e-9)
      let previous=0
      for(let i=1;i<=600;i++) {
        const time=i/1000,age=visualPunchAge(time,hit)
        assert.equal(visualPunchAge(time,null),time)
        if(time<=hit+Number.EPSILON || time>=slowSync) assert.ok(Math.abs(age-time)<Number.EPSILON)
        else assert.ok(age<time)
        const rate=(age-previous)*1000
        assert.ok(rate>=slowRate-1e-9 && rate<1.4)
        previous=age
      }
    }
  }
})

test('60 Schläge je Schrittfolge, keine Zeitdrift, ein Kameraimpuls und ein Aufprallton je Treffer',()=>{
  assert.equal(COMBAT.cooldown,.6)
  for(const steps of [[1/30],[1/60],[1/120],[.013,.043,.022,.007],[.05,.23,.017]]) {
    const player=new Player(),world=new CollisionWorld(),follow=new FollowCamera({},world)
    player.reset({x:0,z:0,yaw:0})
    const pose={x:0,y:0,z:-.95,phase:0,gait:0,yaw:0}
    const npc=new NpcHealth(pose,{...pose})
    const combat=new Combat(world,[()=>npc]),variants=new Set()
    const sound=new GameAudio({getElementById:()=>({})})
    sound.ctx={currentTime:0}
    for(let i=0;i<60;i++) {
      npc.reset()
      follow.reset(player)
      const hit=i%5!==4
      const remove=hit?null:world.box(0,-.48,1,.02,2)
      let contacts=0,layers=0,bass=0,previous=0
      sound.shot=(...args)=>{
        layers++
        if(args[7]) {
          assert.ok(combat.struck)
          bass++
        }
      }
      for(let t=0,j=0;t<.6-1e-9;j++) {
        const dt=Math.min(steps[j%steps.length],.6-t)
        t+=dt
        combat.update(dt,player,true,false)
        assert.equal(combat.swung,j===0)
        assert.equal(combat.side,i%2?1:-1)
        assert.ok(Math.abs(combat.age-t)<1e-8)
        if(combat.struck) {
          contacts++
          variants.add(combat.variant)
          assert.ok(combat.strike.hitAge>=opens(combat.variant) && combat.strike.hitAge<=closes(combat.variant))
          follow.punch(combat.side,combat.power)
        }
        sound.actorSounds(player,combat)
        const {age,hitAge}=combat.strike
        assert.ok(age>previous)
        if(!contacts) assert.equal(hitAge,null)
        if(!contacts || t>=COMBAT.slowSync) assert.equal(age,combat.age)
        else if(t>hitAge) assert.ok(age<combat.age)
        previous=age
      }
      remove?.()
      assert.equal(contacts,Number(hit))
      assert.equal(npc.hp,hit?80:100)
      assert.equal(bass,contacts)
      assert.equal(layers,hit?4:2) // Je zwei Klänge für den Schwung und den Aufprall.
      assert.equal(follow.kickSpeed,hit?combat.power*1.15:0)
    }
    assert.equal(variants.size,6)
  }
})

test('Am Spielermodell federt der Ellbogen nach dem Kontakt und gleitet in die Deckung',async()=>{
  globalThis.self=globalThis
  globalThis.createImageBitmap=async()=>({width:1,height:1})
  try {
    const bytes=await readFile(new URL('../src/models/spielfigur.glb',import.meta.url))
    const glb=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(Uint8Array.from(bytes).buffer,'')
    const model=characterModel(new Scene()),player=new Player()
    model.install(glb)
    player.reset({x:0,z:0,yaw:0})
    player.guard=1
    const point=name=>glb.scene.getObjectByName(name).getWorldPosition(new Vector3())
    for(const [id,move] of punches.entries()) {
      const side=id%2?1:-1,suffix=side<0?'L':'R'
      function pose(time,hitAge,reach=move.reach) {
        const age=visualPunchAge(time,hitAge)
        player.punch=time<.6?{age,id,side,hit:hitAge!=null,hitAge,reach}:null
        model.draw(player,0,false) // Gleicher Zeitpunkt im Leerlaufclip.
        const knuckle=point('Middle2'+suffix),shoulder=point('UpperArm'+suffix)
        const elbow=point('LowerArm'+suffix),wrist=point('Wrist'+suffix)
        const bend=elbow.clone().sub(shoulder).angleTo(wrist.sub(elbow))
        return {knuckle,shoulder,elbow,bend,foot:point('FootL')}
      }
      for(const t of [opens(id),move.peak,closes(id)]) {
        const contact=pose(t,t),air=pose(t,null)
        assert.ok(contact.knuckle.distanceTo(fist(new Vector3(),t,id))<.005)
        assert.ok(contact.elbow.distanceTo(air.elbow)<.001)
      }
      const t=move.peak,start=pose(t,t),caught=pose(t+.07,t),air=pose(t+.07,null)
      assert.ok(caught.bend>start.bend+.08)
      assert.ok(air.shoulder.z<start.shoulder.z && caught.shoulder.z>start.shoulder.z)
      const give=caught.knuckle.z-start.knuckle.z
      assert.ok(give>.02 && give<.055)
      assert.ok(caught.foot.distanceTo(start.foot)<.012)
      // Bei spätem Kontakt und wenig Platz zwischen Hand und Schulter
      // darf der Ellbogen beim Rückzug nicht auf die andere Seite kippen.
      for(const reach of [.45,punchReach(id,1.24)]) {
        for(const hit of [closes(id),null]) {
          let previous=pose(closes(id),hit,reach)
          for(let age=closes(id)+1/120;age<.6;age+=1/120) {
            const next=pose(age,hit,reach)
            assert.ok(next.bend<2.83)
            assert.ok(next.elbow.distanceTo(previous.elbow)<.09)
            assert.ok(next.knuckle.distanceTo(previous.knuckle)<.09)
            previous=next
          }
        }
      }
      const guard=pose(.6,null)
      for(const hit of [t,null]) {
        const end=pose(.599,hit)
        assert.ok(guard.knuckle.distanceTo(end.knuckle)<.001)
        assert.ok(guard.elbow.distanceTo(end.elbow)<.001)
      }
    }
  } finally {
    delete globalThis.self
    delete globalThis.createImageBitmap
  }
})
