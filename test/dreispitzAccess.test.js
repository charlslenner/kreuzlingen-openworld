import test from 'node:test'
import assert from 'node:assert/strict'
import { Raycaster, Vector3 } from 'three'
import { CollisionWorld } from '../src/collision.js'
import { Player, HEIGHT } from '../src/player.js'
import { terrain } from '../src/terrain.js'
import { DREISPITZ, dreispitzLocal, dreispitzWorld } from '../src/dreispitzSite.js'
import { dreispitzColliders } from '../src/dreispitzCollision.js'
import { approachSteps, dreispitzLocalFloor, galleryHeight, stageHeight } from '../src/dreispitzLevels.js'
import { createDreispitzAccess } from '../src/dreispitzAccess.js'

function setup(hz,u,t,h) {
  const world=new CollisionWorld(),player=new Player()
  const bodies=dreispitzColliders(world)
  const [x,z]=dreispitzWorld(u,-t)
  player.reset({x,z,y:DREISPITZ.y+h-terrain(x,z),yaw:DREISPITZ.yaw})
  const position=()=>{
    const [a,b]=dreispitzLocal(player.position.x,player.position.z)
    return [a,-b,player.worldY-DREISPITZ.y]
  }
  let speed=0,yaw=DREISPITZ.yaw
  const input={axes:()=>({forward:speed,right:0})}
  const step=()=>player.update(1/hz,input,yaw,world)
  function walk(a,b,level=0) {
    for(let i=0;i<14*hz;i++) {
      const [x,t,h]=position(),d=Math.hypot(a-x,b-t)
      speed=d<.05?0:Math.min(d*4,1)
      if(!speed) {
        for(let j=0;j<hz*.28;j++) step()
        assert.ok(player.grounded && Math.abs(position()[2]-level)<.03,
          'Falsche Standhöhe '+position()+' erwartet '+level)
        return
      }
      yaw=DREISPITZ.yaw+Math.atan2(x-a,b-t)
      step()
      assert.ok(Math.abs(position()[2]-h)<.34,'Höhensprung bei '+position())
    }
    assert.fail('Ziel '+[a,b]+' nicht erreicht bei '+position())
  }
  return {world,player,input,position,step,walk,release:bodies.dispose}
}

test('Dreispitz · Vom schrägen Strassenrand links, mittig und rechts auf den Platz und zurück',()=>{
  for(const x of [5.4,13,20]) {
    const ground=terrain(...dreispitzWorld(x,6.5))-DREISPITZ.y
    const {walk,release}=setup(60,x,-6.5,ground)
    walk(x,1)
    walk(x,-6.5,ground)
    release()
  }
})

for(const hz of [30,60,120]) test('Dreispitz · Freitreppe, alle Gänge, Bühne und sämtliche Logen bei '+hz+' Hz',()=>{
  const ground=terrain(...dreispitzWorld(13,6.5))-DREISPITZ.y
  const {walk,world,release}=setup(hz,13,-6.5,ground)
  walk(13,1)
  walk(13,11.418)
  walk(25.6,11.418)
  walk(25.6,12.15)
  walk(39.7,12.15)
  walk(39.7,22.97)
  walk(46.49,22.97)
  walk(32.8,22.97)
  walk(39.7,22.97)
  walk(39.7,37.52)
  walk(45.04,37.52)
  walk(45.04,41.36,stageHeight)
  walk(43.1,41.36,stageHeight)
  walk(43.1,46.77,stageHeight)
  walk(36,46.77,stageHeight)
  walk(36,41.34,stageHeight)
  walk(45.04,41.34,stageHeight)
  walk(45.04,37.61)
  walk(32.8,37.61)
  walk(32.8,32.98)
  walk(25.6,32.98)
  walk(25.6,41.61)
  walk(29.44,41.61)
  walk(29.44,49.52,galleryHeight)
  walk(25.6,49.52,galleryHeight)
  for(const t of [36,25,15]) {
    walk(25.6,t,galleryHeight)
    walk(31.21,t,galleryHeight)
    walk(25.6,t,galleryHeight)
  }
  walk(25.6,9.21,galleryHeight)
  walk(46.55,9.21,galleryHeight)
  walk(25.6,9.21,galleryHeight)
  walk(25.6,49.52,galleryHeight)
  walk(29.44,49.52,galleryHeight)
  walk(29.44,41.61)
  walk(25.6,41.61)
  walk(25.6,32.18)
  walk(13,32.18)
  walk(13,-6.5,ground)
  release()
  assert.equal(world.cells.size,0)
})

test('Dreispitz · Sprünge unter den Türstürzen und der Galerie bleiben im Erdgeschoss',()=>{
  for(const [x,t,ceiling] of [[22.84,11.418,2.79],[31.84,13.01,2.49],[25,22,2.88]]) {
    const {input,player,position,step,release}=setup(60,x,t,0)
    input.jump=true
    let peak=0
    for(let i=0;i<60;i++) {
      step()
      peak=Math.max(peak,position()[2])
    }
    assert.ok(Math.abs(peak+HEIGHT-ceiling)<.005)
    assert.ok(player.grounded && Math.abs(position()[2])<.005)
    release()
  }
})

test('Dreispitz · Treppenbelag und Laufhöhe stimmen an der Strasse und im Foyer überein',()=>{
  const root=createDreispitzAccess()
  root.updateMatrixWorld()
  const ray=new Raycaster()
  const check=(x,z)=>{
    ray.set(new Vector3(x,5,z),new Vector3(0,-1,0))
    const [hit]=ray.intersectObject(root)
    assert.ok(hit)
    assert.ok(Math.abs(hit.point.y-dreispitzLocalFloor(x,z,0))<.001)
  }
  for(let j=0;j<21;j++) check(29.44,-42.6-(j+.5)*.289)
  for(const {edge,back} of approachSteps) check(5.4,-(edge+back)/2)
  root.traverse(m=>{m.geometry?.dispose();m.material?.dispose()})
})

test('Dreispitz · Glas, Bestuhlung, Flügel und Galeriebrüstung sperren die Sichtlinie',()=>{
  const {world,release}=setup(60,25,15,0)
  function distance(x,t,h,a,b) {
    const [u,v]=dreispitzWorld(x,-t),[p,q]=dreispitzWorld(a,-b)
    const d=Math.hypot(p-u,q-v)
    return world.sight({x:u,z:v,y:h+DREISPITZ.y},{x:(p-u)/d,y:0,z:(q-v)/d},d)
  }
  assert.ok(distance(20,15,1,25,15)<3)
  assert.ok(distance(20,11.42,1,25,11.42)>4.9)
  assert.ok(distance(39.7,20,.76,41,20)<.85)
  assert.ok(distance(40,41,1.69,40,44)<1.4)
  assert.ok(distance(30,24,4.25,33,24)<2)
  assert.ok(distance(30,24,5,33,24)>2.9)
  release()
})
