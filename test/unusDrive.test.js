import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera,Scene } from 'three'
import { Session } from '../src/session.js'
import { CollisionWorld } from '../src/collision.js'
import { FollowCamera } from '../src/camera.js'
import { ChunkManager } from '../src/chunks.js'
import { createIndex } from '../src/spatial.js'
import { createUnus } from '../src/unus.js'
import { UNUS,unusWorld,unusLocal,unusCuts } from '../src/unusSite.js'
import { rampHeight,landings } from '../src/unusLevels.js'
import { terrain,worldY } from '../src/terrain.js'
import { signedArea } from '../scripts/seams.mjs'
import { groundGeometry } from '../src/terrainMesh.js'
import { surfaceType } from '../src/surfaceType.js'

const index=createIndex()

function area(cell,lod) {
  const geometry=groundGeometry(cell,lod),p=geometry.attributes.position,i=geometry.index.array
  let total=0
  for(let k=0;k<i.length;k+=3) {
    const a=i[k],b=i[k+1],c=i[k+2]
    total+=Math.abs((p.getX(b)-p.getX(a))*(p.getY(c)-p.getY(a))-
      (p.getY(b)-p.getY(a))*(p.getX(c)-p.getX(a)))/2
  }
  geometry.dispose()
  return total
}

test('Schützenstrasse 34 · Rampenbogen, Treppe und Liftschacht bleiben im Geländenetz offen',()=>{
  for(const cut of unusCuts) {
    const cells=[...index.cells.values()].filter(c=>c.cuts.includes(cut))
    for(const lod of [0,1,2]) {
      let removed=0
      for(const cell of cells) {
        const cuts=cell.cuts.filter(p=>p!==cut)
        removed+=area({...cell,cuts},lod)-area(cell,lod)
      }
      assert.ok(Math.abs(removed-Math.abs(signedArea(cut)))<.001)
    }
  }
})

test('Schützenstrasse 34 · Beläge auf der Rampe, im UG und in den drei Wohnflügeln',()=>{
  for(const [u,t,h,kind] of [[-17.75,0,0,'asphalt'],[-4,15,-2.98,'concrete'],[7,4,-2.98,'concrete'],
    [7,4,.32,'shop'],[20,26,3.1,'shop'],[29,26,5.88,'shop'],[7,10,.32,'concrete'],[7,-.5,.32,'concrete']]) {
    const [x,z]=unusWorld(u,-t),y=UNUS.y+h-terrain(x,z)
    assert.equal(surfaceType({x,y,z}),kind,[u,t,h].join())
  }
})

// Von der Konstanzerstrasse links in die Zufahrt, dann am unteren
// Rampenbogen rechts durch das Tor bis zwischen die Parkreihen.
const path=[]
function line(a,b,n,sample) {
  for(let i=0;i<n;i++) path.push(unusWorld(...sample(a+(b-a)*i/n)))
}
line(-34,-23.45,50,x=>[x,11.9])
line(0,Math.PI/2,45,a=>[-23.45+5.7*Math.sin(a),6.2+5.7*Math.cos(a)])
line(-6.2,8,72,t=>[-17.75,-t])
line(0,Math.PI/2,60,a=>[-10.45-7.3*Math.cos(a),-8-7.3*Math.sin(a)])
line(-10.45,2.8,66,x=>[x,-15.3])

for(const hz of [30,60,120]) test('Schützenstrasse 34 · Einfahrt, automatisches Tor und Rückfahrt bei '+hz+' Hz',t=>{
  const scene=new Scene(),world=new CollisionWorld()
  const chunks=new ChunkManager(scene,world,{index})
  const house=createUnus(scene,world,()=>({ready:Promise.resolve(),update(){},dispose(){}}))
  t.after(()=>{house.dispose();chunks.dispose()})
  const dt=1/hz
  const camera=new PerspectiveCamera(58,16/9,.1,400)
  const follow=new FollowCamera(camera,world)
  let controls
  const input={setMode(){},drive:()=>controls,axes:()=>({forward:0,right:0})}
  const session=new Session(world,follow,input),{car,player}=session,p=car.position
  session.vehicle=car
  session.vehicles=[car]
  car.removeFootprint()
  p.set(path[0][0],0,path[0][1])
  car.yaw=UNUS.yaw-Math.PI/2
  follow.reset(car)
  follow.switchMode(true)
  chunks.plan(p)
  house.update(0,session)

  const [u,v]=unusWorld(-8.254,-15.3)
  const gateFree=()=>world.clearBox(u,v,UNUS.yaw,.1,car.spec.halfWidth,car.spec.height,
    car.owner,UNUS.y+landings[0]-terrain(u,v))
  assert.ok(!gateFree())
  const pos=()=>[...unusLocal(p.x,p.z),worldY(p)-UNUS.y]
  function tick(command) {
    controls=command
    chunks.plan(p,car.velocity)
    house.update(dt,session)
    session.update(dt,chunks)
    follow.update(dt,car,house.inside,true)
    const [a,b,h]=pos()
    assert.ok(follow.distance>3.8,'Kamera über der Motorhaube bei '+pos())
    const expected=a> -8.30?landings[0]:rampHeight(a,-b)??(terrain(p.x,p.z)-UNUS.y)
    assert.ok(Math.abs(h-expected)<.08,'Bodenkontakt bei '+pos())
    assert.ok(!car.impact,'Aufprall bei '+pos())
    if(Math.abs(a+8.254)<car.spec.halfLength) assert.ok(gateFree())
  }
  function changeSeat() {
    assert.ok(session.interact())
    for(let i=0;i<hz*3 && session.transition;i++) {
      house.update(dt,session)
      session.update(dt,chunks)
    }
    assert.ok(!session.transition)
  }
  const gap=i=>Math.hypot(path[i][0]-p.x,path[i][1]-p.z)
  for(const dir of [1,-1]) {
    const goal=dir>0?path.length-1:0
    let i=dir>0?0:path.length-1
    for(let k=0;k<hz*30 && gap(goal)>.23;k++) {
      while(i!==goal && gap(i+dir)<gap(i)) i+=dir
      let j=i
      while(j!==goal && gap(j)<3.1) j+=dir
      const [x,z]=path[j]
      const yaw=Math.atan2(dir*(p.x-x),dir*(p.z-z))
      const steer=Math.max(-1,Math.min(1,dir*3.8*Math.sin(car.yaw-yaw)))
      const drive=dir*car.speed<2.5
      tick({steer,gas:drive && dir>0,brake:drive && dir<0})
      assert.ok(gap(i)<1,'Spur bei '+pos())
    }
    assert.ok(gap(goal)<=.23,'Fahrt endete bei '+pos())
    for(let i=0;i<hz*5;i++) tick({handbrake:true})
    assert.equal(car.speed,0)
    assert.ok(!gateFree())
    if(dir>0) {
      assert.match(house.location,/UG/)
      changeSeat()
      assert.ok(!session.driving)
      assert.ok(Math.abs(worldY(player.position)-UNUS.y-landings[0])<.01)
      changeSeat()
      assert.equal(session.vehicle,car)
    }
  }
})
