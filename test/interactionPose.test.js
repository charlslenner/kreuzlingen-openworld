import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { MathUtils, Scene, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { Player } from '../src/player.js'
import { characterModel } from '../src/characterModel.js'
import { citizenRigs } from '../src/citizenRig.js'
import { NpcHealth } from '../src/combat.js'
import { interactionPose, playerRestRig } from '../src/interactionPose.js'

async function asset(name) {
  const bytes=await readFile(new URL('../src/models/'+name+'.glb',import.meta.url))
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(Uint8Array.from(bytes).buffer,'')
}

async function setup() {
  const scene=new Scene(),model=characterModel(scene),player=new Player()
  player.reset({x:0,z:0,yaw:0})
  model.install(await asset('spielfigur'))
  const mesh=scene.getObjectByName('Spielfigur')
  function draw(mode,height,progress=1,extra={}) {
    player.interaction=mode?{mode,height,progress,...extra}:null
    model.draw(player,0,false)
    scene.updateMatrixWorld(true)
  }
  function bone(name) {
    return mesh.skeleton.getBoneByName(name).getWorldPosition(new Vector3())
  }
  // Tatsächliche Kleidung und Sohlen nach der Hautverformung abtasten.
  function contact(axis,select,sign=1) {
    const p=new Vector3()
    let extreme=Infinity
    for(let i=0;i<mesh.geometry.attributes.position.count;i++) {
      mesh.getVertexPosition(i,p).applyMatrix4(mesh.matrixWorld)
      if(select(p)) extreme=Math.min(extreme,sign*p[axis])
    }
    return sign*extreme
  }
  draw()
  return {draw,bone,contact}
}

test('Spieler-GLB berührt Sitzflächen, Stufen, Mauern und die Auflagen von Bett und Liege',async()=>{
  const {draw,contact,bone}=await setup()
  const idle=bone('Head')
  const seat=()=>contact('y',p=>Math.abs(p.z)<.21)
  for(const h of [.16,.3615,.4645,.52,.595,.79,.925]) {
    draw('sit',h)
    assert.ok(Math.abs(seat()-h)<.024,'Sitzhöhe '+h+' m')
    if(h<.5) assert.ok(Math.abs(contact('y',p=>p.z<-.25))<.009,'Sohlen '+h+' m')
    assert.ok(bone('LowerLegL').z<-.29)
  }
  for(const mode of ['lean','shoulder']) {
    draw(mode,1.3)
    assert.ok(Math.abs(contact('z',p=>p.y>1,-1)-.21)<.024)
    assert.ok(bone('WristL').distanceTo(bone('WristR'))<.15)
  }
  for(const h of [.91,1.014,1.12,1.278]) {
    draw('rail',h)
    const arm=contact('y',p=>p.z<-.362 && p.z>-.43 && p.y>h-.26 && Math.abs(p.x)>.18)
    assert.ok(Math.abs(arm-h)<.032,'Unterarm bei '+arm+' m am Holm '+h+' m')
  }
  for(const [mode,height,pillow,heel] of [['bed',.829,.23,.039],['lounger',.5915,.375,.034]]) {
    draw(mode,height,1,{lie:1,rest:{pillow,heel}})
    assert.ok(Math.abs(seat()-height)<.021)
    assert.ok(Math.abs(contact('y',p=>p.z<-.55)-height-heel)<.01)
    assert.ok(Math.abs(contact('y',p=>p.z>.75)-height-pillow)<.032)
  }
  draw('edge',0)
  assert.ok(Math.abs(seat())<.02 && bone('FootL').y<-.24)
  draw(null)
  assert.ok(bone('Head').distanceTo(idle)<1e-5)
})

test('Füsse bleiben beim Absenken und Aufrichten am Ort, Bewegung bei 30, 60 und 120 Hz umkehrbar',async()=>{
  const {draw,bone}=await setup()
  const frames=[]
  for(const hz of [30,60,120]) {
    const down=[]
    for(let i=0;i<=hz*2;i++) {
      const j=Math.min(i,hz*2-i),t=j/hz
      draw('sit',.4645,t)
      const head=bone('Head')
      if(i<=hz) down.push(head)
      else assert.ok(head.distanceTo(down[j])<1e-5)
      if(t>.22) {
        const x=.405*(1-MathUtils.smoothstep(t,.13,.84))
        const heel=bone('FootL')
        assert.ok(Math.abs(x-heel.z-.40)<.019)
        assert.ok(Math.abs(heel.y-.024)<.003)
      }
    }
    frames.push(down)
  }
  for(let i=0;i<=30;i++) for(const j of [1,2])
    assert.ok(frames[0][i].distanceTo(frames[j][i*(2**j)])<1e-5)
  const pose=interactionPose(playerRestRig,{mode:'sit',height:.465,progress:1,time:7,
    variant:2,slot:{cross:true}})
  assert.ok(pose.legs[0].x>pose.legs[1].x)
  assert.ok(Math.abs(pose.legs[0].z-pose.legs[1].z)>.3)
})

test('Grosse und kleine Passanten behalten Skelett und Grösse beim Sitzen und Detailwechsel',async()=>{
  const scene=new Scene(),rigs=citizenRigs(scene,await asset('passanten'),12)
  for(let id=0;id<12;id++) {
    const pose={x:0,y:0,z:0,yaw:0,gait:0,phase:0,look:0}
    const person={id,pose,health:new NpcHealth(pose,{x:0,z:0,yaw:0})}
    const {mesh,height}=rigs.profile(id),skeleton=mesh.skeleton
    pose.interaction={mode:'sit',height:.4645,progress:1,variant:id%3}
    for(const distance of [3,24,3]) {
      rigs.draw(person,distance,1,{})
      scene.updateMatrixWorld(true)
      assert.equal(mesh.skeleton,skeleton)
      assert.equal(mesh.scale.y,height)
      assert.ok(Math.abs(mesh.position.y-.4645-.12*height)<1e-4)
      const foot=skeleton.getBoneByName('FootL').getWorldPosition(new Vector3())
      assert.ok(foot.z>.35 && foot.y>.07 && foot.y<.11)
    }
    pose.interaction=null
    rigs.draw(person,3,2,{lean:0,pitch:0,look:0,turn:0})
    assert.ok(mesh.position.y>.84)
  }
  rigs.dispose()
})
