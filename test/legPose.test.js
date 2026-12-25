import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { Scene,Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { characterModel } from '../src/characterModel.js'
import { COMBAT } from '../src/config.js'
import { legLoad,legPoint } from '../src/legStrike.js'
import { Player } from '../src/player.js'
import { attacks,closes,opens,punchAlignment,visualPunchAge } from '../src/strike.js'

test('Knie und Schuhballen des GLB folgen der Kontaktbahn, das Standbein trägt bis zum Absetzen',async()=>{
  globalThis.self=globalThis
  globalThis.createImageBitmap=async()=>({width:1,height:1})
  try {
    const bytes=await readFile(new URL('../src/models/spielfigur.glb',import.meta.url))
    const glb=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
      .parseAsync(Uint8Array.from(bytes).buffer,'')
    const model=characterModel(new Scene()),p=new Player(),up=new Vector3(0,1,0)
    model.install(glb)
    const point=(name,y=0,z=0)=>glb.scene.getObjectByName(name).localToWorld(new Vector3(0,y,z))
    for(const id of [6,7]) for(const side of [-1,1]) {
      const move=attacks[id],cooldown=id===7?COMBAT.kickCooldown:COMBAT.cooldown
      const active=side>0?'R':'L',other=side>0?'L':'R'
      assert.ok(move.peak+move.settle<=cooldown)
      for(const hz of [30,60,120]) for(const startGuard of [0,1]) for(const hit of [false,true]) {
        const aim=hit?.32:-.27
        p.reset({x:3.1,z:23,yaw:side*1.17})
        p.guard=startGuard
        model.draw(p,0,false)
        const plant=point('Foot'+other),origin=new Vector3(p.position.x,p.worldY,p.position.z)
        let lastBall,lastKnee,contacts=0,high=0
        for(let i=1;i<=Math.ceil(hz*cooldown);i++) {
          const t=i/hz,hitAge=hit && t>=opens(id)?opens(id):null
          const age=visualPunchAge(t,hitAge,cooldown)
          p.guard=Math.min(1,startGuard+10*t)
          p.punch={id,side,age,aim,startGuard,reach:move.reach,hit:hitAge!==null,hitAge}
          model.draw(p,1/hz,false)
          const knee=point('LowerLeg'+active),hip=point('UpperLeg'+active)
          const ball=point('Foot'+active,.168,.007),toe=point('Foot'+active,.22,.024)
          const ankle=point('LowerLeg'+active,.41)
          high=Math.max(high,ball.y-p.worldY)
          assert.ok(Math.abs(hip.distanceTo(knee)-.433)<.001)
          assert.ok(Math.abs(knee.distanceTo(ankle)-.41)<.001)
          assert.ok(knee.clone().sub(hip).angleTo(ankle.clone().sub(knee))<2.48)
          for(const suffix of [active,other]) {
            const shin=point('LowerLeg'+suffix,.41),shoe=point('Foot'+suffix,.015,-.097)
            assert.ok(shin.distanceTo(shoe)<.008)
          }
          assert.ok(toe.y>p.worldY-.005 && point('Foot'+active).y>p.worldY+.018)
          if(age<move.peak+.13) assert.ok(point('Foot'+other).distanceTo(plant)<.008)
          if(lastBall) {
            assert.ok(lastBall.distanceTo(ball)<10/hz)
            assert.ok(lastKnee.distanceTo(knee)<10/hz)
          }
          lastBall=ball
          lastKnee=knee
          if(legLoad(age,id)===1) {
            const target=legPoint(new Vector3(),age,id,side).applyAxisAngle(up,p.yaw+aim*punchAlignment(p.punch))
            target.add(origin)
            assert.ok(target.distanceTo(id===6?knee:ball)<.003)
            if(age>=opens(id) && age<=closes(id)) contacts++
          }
        }
        assert.ok(contacts>0 && high>(id===6?.41:.93))
        const rear=point('Foot'+other)
        p.punch=null
        model.draw(p,0,false)
        assert.ok(lastBall.distanceTo(point('Foot'+active,.168,.007))<.004)
        assert.ok(rear.distanceTo(point('Foot'+other))<.004)
      }
    }
  } finally {
    delete globalThis.self
    delete globalThis.createImageBitmap
  }
})
