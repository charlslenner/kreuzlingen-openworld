import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { Session } from '../src/session.js'
import { FollowCamera } from '../src/camera.js'
import { CollisionWorld } from '../src/collision.js'
import { PostBus, busDoors } from '../src/postBus.js'
import { createIndex } from '../src/spatial.js'
import { registerObstacles } from '../src/neighbourhood.js'

function setup(map=false) {
  const world=new CollisionWorld(), bus=new PostBus(world)
  if(map) for(const cell of createIndex().cells.values()) registerObstacles(cell,world)
  const follow=new FollowCamera(new PerspectiveCamera(58,2,.05,225),world)
  // Fahrbefehle dürfen als Fahrgast nie abgefragt werden.
  const input={setMode(...args){this.mode=args},drive(){assert.fail('Fahrbefehl')}}
  const session=new Session(world,follow,input,null,bus)
  for(let i=0;i<250;i++) bus.update(.05,session)
  assert.equal(bus.doorOpen,1)
  const stand=(v=busDoors[0],u=2.8)=>session.player.reset(bus.doorPoint(v,u))
  stand()
  return {world,bus,follow,input,session,stand}
}

test('Einstieg nur zu Fuss, an einer offenen Tür und auf der Trottoirseite',()=>{
  const {session,bus,world,stand}=setup()
  for(const v of busDoors) {
    stand(v)
    assert.equal(session.entry(),bus)
    stand(v,-2.8)
    assert.equal(session.entry(),null)
  }
  stand(-4)
  assert.equal(session.entry(),null)
  stand()
  session.player.grounded=false
  assert.equal(session.entry(),null)
  stand()
  const {x,z}=bus.doorPoint(busDoors[0],2)
  const remove=world.box(x,z,1,.1,2)
  assert.equal(session.entry(),null)
  remove()
  bus.wait=.2
  assert.equal(session.interact(),false)
  bus.wait=0
  assert.equal(session.interact(),false)
})

test('Mitfahrt über den Kreisel mit Drohnenkamera und vorgemerktem Ausstieg',()=>{
  const {bus,world,session,input,follow}=setup(true)
  const car=session.car.position.clone()
  assert.equal(session.interact(),true)
  assert.equal(session.subject,bus)
  assert.deepEqual(input.mode,[true,false,true])
  for(let i=0;i<1650 && session.passenger;i++) {
    session.update(.05)
    if(!session.passenger) break
    bus.update(.05,session)
    follow.update(.05,bus,false,true)
    if(i===180) {
      assert.ok(bus.speed>0)
      assert.equal(session.exitPoint(),null)
      assert.ok(session.interact() && session.exitRequested)
      assert.ok(session.interact() && !session.exitRequested)
      session.interact()
      follow.beginLook()
      follow.drag(180,10)
      follow.endLook()
    }
    if(i>25 && (i<180 || i>240)) {
      const offset=follow.camera.position.clone().sub(bus.position)
      assert.ok(offset.y>9)
      assert.ok(offset.dot(new Vector3(Math.sin(bus.yaw),0,Math.cos(bus.yaw)))<0)
    }
  }
  assert.ok(!session.driving && !session.exitRequested && !follow.passenger)
  assert.ok(bus.doorOpen>=.9 && bus.pose.x<10)
  const {x,z}=session.player.position
  assert.ok(z>40 && world.clearBox(x,z,0,.31,.31,1.82))
  assert.deepEqual(input.mode,[false])
  assert.deepEqual(session.car.position,car)
  assert.equal(world.clearBox(car.x,car.z,0,.2,.2,1),false)
})

test('Bei blockierter Tür bleibt der Ausstieg sicher und Reset beendet die Mitfahrt',()=>{
  const {bus,session,world,stand,follow}=setup()
  stand(busDoors[1])
  assert.ok(session.interact())
  const remove=busDoors.map(v=>{
    const {x,z}=bus.doorPoint(v,2.8)
    return world.box(x,z,.6,.6,2)
  })
  assert.equal(session.interact(),false)
  remove[1]()
  assert.ok(session.interact())
  assert.ok(session.player.position.x>23)
  assert.ok(session.interact())
  bus.wait=0
  session.interact()
  session.reset()
  assert.ok(!session.passenger && !follow.passenger && !session.exitRequested)
  assert.equal(session.subject,session.player)
})
