import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { Car } from '../src/car.js'
import { CollisionWorld } from '../src/collision.js'
import { ChunkManager } from '../src/chunks.js'
import { createIndex } from '../src/spatial.js'
import { createDoldenhof } from '../src/doldenhof.js'
import { DOLDEN, doldenLocal, doldenWorld } from '../src/doldenSite.js'
import { rampFloor } from '../src/doldenLevels.js'
import { terrain, worldY } from '../src/terrain.js'

const index=createIndex()

for(const hz of [30,60,120]) test('Doldenhof · Einfahrt, Parkhalt und Rückwärtsausfahrt bei '+hz+' Hz',t=>{
  const scene=new Scene(),world=new CollisionWorld(),car=new Car()
  const chunks=new ChunkManager(scene,world,{index})
  // Nur die Grafikdatei auslassen. Haus, Rampenwände und Tor registrieren
  // dieselben Kollisionen wie während der Fahrt im Spiel.
  const house=createDoldenhof(scene,world,()=>({ready:Promise.resolve(),update(){},dispose(){}}))
  t.after(()=>{house.dispose();chunks.dispose()})
  const session={subject:car,vehicles:[car],input:{},driving:true}
  const dt=1/hz,p=car.position
  const [x,z]=doldenWorld(11.66+.08*5,-32)
  p.set(x,0,z)
  car.yaw=DOLDEN.yaw+Math.PI-Math.atan(.08)
  chunks.plan(p)
  house.update(0,session)

  const [u,v]=doldenWorld(9.84,-5.75)
  const gateFree=()=>world.clearBox(u,v,car.yaw,car.spec.halfWidth,.2,car.spec.height,
    car.owner,DOLDEN.y-3.32-terrain(u,v))
  assert.ok(!gateFree(),'Tor ist zunächst geschlossen')

  function tick(controls) {
    chunks.plan(p,car.velocity)
    house.update(dt,session)
    car.update(dt,controls,world,chunks)
    const [,localZ]=doldenLocal(p.x,p.z)
    const height=worldY(p)-DOLDEN.y
    const expected=localZ< -27?terrain(p.x,p.z)-DOLDEN.y:rampFloor(-localZ)
    assert.ok(Math.abs(height-expected)<.08,'Bodenkontakt bei z='+localZ+' und y='+height)
    assert.ok(!car.impact,'Aufprall bei z='+localZ)
    if(Math.abs(localZ+5.75)<car.spec.halfLength) assert.ok(gateFree(),'Tor bleibt bei Durchfahrt offen')
    return localZ
  }

  // Ab Rampenkopf nur Pedale bedienen. Die vollständig eingefahrene
  // Fahrzeugfläche muss den Sensor freigeben, bevor das Tor schliesst.
  for(const direction of [1,-1]) {
    const forward=direction===1
    const goal=forward?5.6:-31
    let pos
    for(let i=0;i<hz*20;i++) {
      const drive=direction*car.speed<3
      pos=tick({gas:forward && drive,brake:!forward && drive})
      if((pos-goal)*direction>=0) break
    }
    assert.ok((pos-goal)*direction>=0,'Fahrt endete bei z='+pos)
    for(let i=0;i<hz*5;i++) tick({handbrake:true})
    assert.equal(car.speed,0)
    assert.ok(!gateFree(),'Tor schliesst nach Freigabe der Zufahrt')
    assert.equal(house.inside,forward)
    if(forward) assert.match(house.location,/UG/)
  }
})
