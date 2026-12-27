import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {BERNEGG,world,local,berneggFootprints} from '../src/berneggSite.js'
import {createBernegg} from '../src/bernegg.js'
import {project,buildings,centre,country} from '../src/area.js'
import data from '../src/area.json' with {type:'json'}
import {terrain} from '../src/terrain.js'
import {floorHeight} from '../src/roadSurface.js'
import {CollisionWorld} from '../src/collision.js'
import {createIndex} from '../src/spatial.js'
import {ChunkManager} from '../src/chunks.js'
import {Session} from '../src/session.js'

const index=createIndex()
test('Berneggstrasse 6 · Inventarpunkt im Mitteltrakt, Nebenhaus und Grenzen bleiben erhalten',()=>{
  const [x,z]=project([2729264-data.origin[0],data.origin[1]-1278462])
  const [u,v]=local(x,z)
  assert.ok(Math.hypot(u+4,v)<1e-6)
  assert.ok(Math.abs(Math.hypot(x-centre[0],z-centre[1])-914.54)<.01)
  assert.ok(buildings.some(b=>b.egid==='665698'))
  for(const p of berneggFootprints) assert.ok(!buildings.some(b=>String(b.p)===String(p.map(project))))
  for(const i of [-33,39]) for(const j of [-60,43]) {
    const [a,b]=world(i,j)
    assert.ok(country.containsDisc(a,b,1))
    assert.ok(Math.hypot(a-centre[0],b-centre[1])<1000)
  }
})

function setup(t,hz) {
  const scene=new Scene(),collision=new CollisionWorld()
  const chunks=new ChunkManager(scene,collision,{index})
  let gate
  const house=createBernegg(scene,collision,()=>({
    ready:Promise.resolve(),update(){},gate(a){gate=a},dispose(){}
  }))
  const controls={},input={drive:()=>controls,setMode(){},axes:()=>({forward:0,right:0})}
  const s=new Session(collision,{reset(){},switchMode(){},movementYaw:()=>0},input)
  const {car,player}=s
  s.vehicles=[car]
  const dt=1/hz
  function place(obj,u,v) {
    const [x,z]=world(u,v)
    obj.position.set(x,floorHeight(x,z),z)
    obj.yaw=BERNEGG.yaw
    chunks.plan(obj.position)
    house.update(0,s)
  }
  function idle(seconds) {
    for(let i=0;i<hz*seconds;i++) house.update(dt,s)
  }
  function clear(u,v,yaw=0,w=.2,d=.2) {
    const [x,z]=world(u,v)
    return collision.clearBox(x,z,BERNEGG.yaw+yaw,w,d,car.spec.height,car,floorHeight(x,z))
  }
  function tick() {
    chunks.plan(s.subject.position,s.subject.velocity)
    house.update(dt,s)
    s.update(dt,chunks)
    assert.ok(!car.impact,'Kontakt bei '+local(car.position.x,car.position.z))
    return local(car.position.x,car.position.z)[1]
  }
  t.after(()=>{house.dispose();chunks.dispose()})
  return {s,car,player,controls,house,place,idle,clear,tick,gate:()=>gate}
}

test('Bernegg · Gartentor, Garagentor zu Fuss, Zustand beim Ortswechsel und Reset',t=>{
  const {player,place,idle,clear,house,gate}=setup(t,60)
  place(player,0,-42)
  assert.equal(gate(),0)
  assert.equal(clear(0,-31),false)
  place(player,0,-36)
  idle(1.3)
  assert.equal(gate(),1)
  assert.ok(clear(0,-31))
  place(player,-10,-8.32)
  idle(4)
  assert.equal(gate(),0)
  assert.equal(house.action?.label,'Garagentor öffnen')
  assert.ok(house.interact())
  idle(2)
  assert.ok(clear(-10,-7.23))
  place(player,800,0)
  assert.ok(!house.root.visible)
  place(player,-10,-6.42)
  assert.ok(clear(-10,-7.23))
  house.reset()
  assert.ok(!clear(-10,-7.23))
})

for(const hz of [30,60,120]) test('Bernegg · Sportwagen durch die Tore, parkieren, aussteigen und zurück bei '+hz+' Hz',t=>{
  const {s,car,controls,house,place,idle,clear,tick,gate}=setup(t,hz)
  s.removeParked()
  s.vehicle=car
  place(car,-1.5,-40)
  assert.equal(gate(),0)
  function drive(goal,dir) {
    let y
    for(let i=0;i<hz*14;i++) {
      controls.handbrake=false
      controls.gas=dir>0 && car.speed<2.7
      controls.brake=dir<0 && car.speed> -2.7
      y=tick()
      if((y-goal)*dir>=0) break
    }
    assert.ok((y-goal)*dir>=0,'Position '+y)
    controls.brake=controls.gas=false
    controls.handbrake=true
    for(let i=0;i<hz;i++) tick()
    assert.equal(car.speed,0)
  }
  drive(-24.6,1)
  assert.equal(gate(),1)
  // Die gesamte rechteckige Fahrzeugfläche entlang zweier tangential
  // verbundener Gegenbögen zwischen Kübeln und Beeten prüfen.
  const r=7,a=Math.acos(1-8.5/(2*r))
  for(let i=0;i<=70;i++) {
    const b=i*a/70,x=r*(1-Math.cos(b)),y=r*Math.sin(b)
    for(const [u,v] of [[-1.5-x,-24+y],[-10+x,-24+2*r*Math.sin(a)-y]])
      assert.ok(clear(u,v,b,car.spec.halfWidth,car.spec.halfLength),'Kurve '+[u,v])
  }
  place(car,-10,-14)
  drive(-4,1)
  assert.equal(house.location,'Schloss Bernegg · Garage')
  assert.ok(s.interact())
  for(let i=0;i<hz*3;i++) tick()
  assert.ok(!s.driving && !s.transition)
  idle(5)
  assert.ok(!clear(-10,-7.23))
  assert.ok(s.interact())
  for(let i=0;i<hz*3;i++) tick()
  assert.ok(s.driving && !s.transition)
  assert.ok(clear(-10,-7.23))
  drive(-14,-1)
})
