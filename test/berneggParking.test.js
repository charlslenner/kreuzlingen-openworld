import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { BERNEGG,local,world } from '../src/berneggSite.js'
import { createBernegg } from '../src/bernegg.js'
import { Session } from '../src/session.js'
import { CollisionWorld } from '../src/collision.js'
import { ChunkManager } from '../src/chunks.js'
import { createIndex } from '../src/spatial.js'
import { floorHeight } from '../src/roadSurface.js'
import { worldY } from '../src/terrain.js'
import { resolveTrafficContacts } from '../src/vehicleContacts.js'

const index=createIndex()
function setup(t,hz) {
  const scene=new Scene(),collision=new CollisionWorld()
  const chunks=new ChunkManager(scene,collision,{index})
  const house=createBernegg(scene,collision,()=>({
    ready:Promise.resolve(),update(){},gate(){},dispose(){}
  }))
  t.after(()=>{house.dispose();chunks.dispose()})
  const controls={},axes={right:0,forward:0}
  const s=new Session(collision,{reset(){},switchMode(){},movementYaw:()=>BERNEGG.yaw},
    {drive:()=>controls,axes:()=>axes,setMode(){}})
  s.vehicles=[s.car,s.huracan,s.vrod]
  function place(u,v) {
    const [x,z]=world(u,v)
    s.player.reset({x,z,yaw:BERNEGG.yaw,y:floorHeight(x,z)})
    chunks.plan(s.player.position)
    house.update(0,s)
  }
  function tick() {
    chunks.plan(s.subject.position,s.subject.velocity)
    house.update(1/hz,s)
    s.update(1/hz,chunks)
    assert.equal(resolveTrafficContacts(s.vehicles,collision,chunks),0)
    if(s.driving) assert.equal(s.vehicle.impact,0)
  }
  function gateClear() {
    const [x,z]=world(-10,-7.23)
    return collision.clearBox(x,z,BERNEGG.yaw,.5,.2,1.85,null,floorHeight(x,z))
  }
  return {s,house,collision,controls,axes,place,tick,gateClear}
}

test('Bernegg · geschlossenes Rolltor, freier Weg zwischen den Stellplätzen und Zugang von beiden Seiten',t=>{
  const {s,house,axes,place,tick,gateClear}=setup(t,60)
  place(-10,-8.35)
  assert.equal(house.action?.label,'Garagentor öffnen')
  assert.ok(!gateClear() && !s.entry())
  assert.ok(house.interact())
  for(let i=0;i<90;i++) tick()
  assert.ok(gateClear())
  axes.forward=1
  for(let i=0;i<87;i++) tick()
  assert.equal(house.location,'Schloss Bernegg · Garage')
  assert.ok(local(s.player.position.x,s.player.position.z)[1]>-4)
  for(const [vehicle,u,v] of [[s.huracan,-5.85,-3.5],[s.huracan,-9.1,-3.5],
    [s.vrod,-11.8,-4.85],[s.vrod,-13.8,-5.1]]) {
    place(u,v)
    assert.ok(!house.action)
    assert.ok(s.entry()===vehicle)
    assert.ok(Math.abs(worldY(vehicle.position)-vehicle.contact)<.001)
    assert.ok(Math.abs(vehicle.contact-(BERNEGG.y+.016))<.001)
  }
})

for(const hz of [30,60,120]) for(const key of ['huracan','vrod']) {
  const title=key==='huracan'?'Huracán · Ein- und Aussteigen':'V-Rod · Auf- und Absteigen'
  test('Bernegg · '+title+', Ausfahrt mit gehaltenem Gas bei '+hz+' Hz',t=>{
    const {s,house,collision,controls,place,tick,gateClear}=setup(t,hz)
    const car=key==='huracan',vehicle=s[key],other=car?s.vrod:s.huracan
    const {halfWidth,halfLength,riderHeight,height}=vehicle.spec
    const start=vehicle.position.clone(),parked=other.position.clone()
    if(car) place(-5.85,-3.5)
    else place(-11.8,-4.85)
    function change(driving) {
      assert.ok(s.interact())
      for(let i=0;s.transition && i<3*hz;i++) tick()
      assert.ok(!s.transition && s.driving===driving)
      if(driving) assert.ok(s.vehicle===vehicle && s.scootering===!car)
    }
    assert.ok(!gateClear())
    change(true)
    change(false)
    for(let i=0;i<5*hz;i++) tick()
    assert.ok(!gateClear())
    controls.gas=true
    change(true)
    let v
    for(let i=0;i<6*hz;i++) {
      controls.gas=vehicle.speed<4
      tick()
      const {x,y,z}=vehicle.position
      v=local(x,z)[1]
      // Je 25 cm Reserve für kleine Lenkkorrekturen an Zarge und Pflanzkübel.
      assert.ok(collision.clearBox(x,z,vehicle.yaw,halfWidth+.25,halfLength,
        riderHeight??height,vehicle,y),'Freiraum bei '+v)
      if(v< -17) break
    }
    assert.ok(v< -17 && gateClear(),'Ausfahrt bei '+v)
    assert.ok(other.position.equals(parked))
    s.reset()
    house.reset()
    assert.ok(vehicle===s[key] && vehicle.position.equals(start))
    assert.ok(!gateClear())
  })
}
