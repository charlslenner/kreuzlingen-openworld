import test from 'node:test'
import assert from 'node:assert/strict'
import { loewen } from '../src/area.js'
import { createIndex } from '../src/spatial.js'
import { registerObstacles } from '../src/neighbourhood.js'
import { CollisionWorld } from '../src/collision.js'
import { Session } from '../src/session.js'
import { createFleet } from '../src/fleet.js'
import { Traffic } from '../src/traffic.js'
import { Pedestrians } from '../src/pedestrians.js'
import { stepTraffic } from '../src/city.js'
import { alignVehicle } from '../src/roadSurface.js'

const world=new CollisionWorld()
world.dynamicVehicles=true
for(const cell of createIndex().cells.values()) registerObstacles(cell,world)
for(const bay of [126,368.75]) test('Parkhalt an der Löwenstrasse bei '+bay+' m',()=>{
  const s=new Session(world,{reset(){},switchMode(){}},{setMode(){},drive:()=>({})})
  const fleet=s.fleet=createFleet()
  const traffic=s.traffic=new Traffic(fleet,world,923)
  const people=s.people=new Pedestrians(null,world,fleet,[],923)
  s.vehicles=[s.car,...fleet]
  const [x,z]=loewen.at(bay,6)
  s.player.reset({x,z,yaw:0})
  const nav=traffic.drivers[8],car=nav.car,driver=car.driver
  if(bay===126) {
    nav.distance=70
    const p=nav.at(0)
    car.position.set(p.x,0,p.z)
    car.yaw=p.yaw
    alignVehicle(car,car.spec,world)
    nav.velocity()
  }
  for(const v of fleet) v.syncFootprint(world)
  const phases=new Set()
  for(let i=0;i<1800;i++) {
    if(s.transition) s.update(1/30)
    stepTraffic(1/30,s,null,()=>false)
    if(nav.visit) phases.add(nav.visit.phase)
    if(car.state==='PARKED') {
      assert.equal(car.ai,false)
      assert.equal(driver.car,null)
      assert.equal(car.driver,null)
      assert.equal(car.returningDriver,driver)
      assert.ok(people.walkers.includes(driver.pose))
      if(bay===126) {
        const [x,z]=car.point(-car.spec.halfWidth-.65,car.spec.seatZ)
        s.player.reset({x,z,yaw:car.yaw})
        assert.ok(s.interact())
      }
    }
  }
  assert.ok(phases.has('walk'),JSON.stringify([...phases]))
  assert.equal(nav.visit,null)
  assert.equal(car.returningDriver,null)
  assert.equal(new Set(people.people).size,30)
  if(bay===126) {
    assert.equal(car.driver,null)
    assert.equal(car.ai,false)
    assert.equal(s.subject,car)
    assert.equal(car.state,'PLAYER_CONTROLLED')
  } else {
    assert.deepEqual([...phases],['in','exit','walk','enter','merge','out'])
    assert.equal(driver.car,car)
    assert.equal(car.driver,driver)
    assert.ok(car.ai && nav.travelled>85)
    assert.equal(nav.relocations,0)
  }
  for(const v of s.vehicles) v.removeFootprint?.()
  people.dispose()
})
