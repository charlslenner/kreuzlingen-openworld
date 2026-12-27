import test from 'node:test'
import assert from 'node:assert/strict'
import { Euler,PerspectiveCamera,Vector3 } from 'three'
import { FollowCamera } from '../src/camera.js'
import { CollisionWorld,rectangle } from '../src/collision.js'
import { CAMERA,FLIGHT,MOVEMENT } from '../src/config.js'
import { terrain,worldY } from '../src/terrain.js'

function setup(aspect,height=60) {
  const world=new CollisionWorld()
  const camera=new PerspectiveCamera(58,aspect,.1,640)
  const view=new FollowCamera(camera,world)
  const helicopter={position:new Vector3(0,height,0),velocity:new Vector3(),speed:0,
    yaw:Math.PI,cameraYaw:0,grounded:height===0}
  const player={position:helicopter.position.clone(),velocity:new Vector3(),yaw:0,speed:0}
  const session={helicopter,player,piloting:true}
  view.reset(player)
  view.switchMode(true,false,false,'pilot')
  function tick(dt=1/60) {
    view.update(dt,session.piloting?helicopter:player,false,session.piloting,null,null,false,session)
    camera.updateMatrixWorld()
  }
  function visible(body,rotation,x,y,z) {
    const point=new Vector3(x,y,z).applyEuler(rotation)
    point.add(new Vector3(body.position.x,worldY(body.position),body.position.z)).project(camera)
    assert.ok(Math.abs(point.x)<1 && Math.abs(point.y)<1 && Math.abs(point.z)<1,
      'Bildrand '+aspect+' bei '+view.pitch+' / '+view.yaw+' : '+point.toArray())
  }
  return {world,camera,view,helicopter,player,session,tick,visible}
}

test('Rotoren und Schirm bleiben beim freien Schwenk im Hoch- und Querformat sichtbar',()=>{
  for(const aspect of [393/852,852/393,1]) {
    const {view,helicopter:h,player,session,tick,visible}=setup(aspect)
    for(let i=0;i<100;i++) tick()
    for(const airborne of [false,true]) {
      if(airborne) {
        session.piloting=false
        player.parachute={open:1,bank:.3}
        view.switchMode(false,false,false,'parachute')
        for(let i=0;i<100;i++) tick()
      }
      view.beginLook()
      for(const pitch of [CAMERA.minPitch,.45,CAMERA.maxPitch]) {
        for(let i=0;i<36;i++) {
          view.drag(-Math.PI/18,(pitch-view.pitch)/.9,1)
          tick()
          if(airborne) {
            const rot=new Euler(0,player.yaw,player.parachute.bank,'YXZ')
            visible(player,rot,0,0,0)
            for(const x of [-3.45,0,3.45]) for(const z of [-1.26,1.26])
              visible(player,rot,x,x===0?5.2:3.94,z)
          } else {
            const rot=new Euler(.19,h.yaw,-.22,'YXZ')
            for(let j=0;j<16;j++) {
              const a=j*Math.PI/8
              visible(h,rot,FLIGHT.rotorRadius*Math.cos(a),2.62,FLIGHT.rotorRadius*Math.sin(a))
              visible(h,rot,-.23,1.57+.78*Math.sin(a),-4.8+.78*Math.cos(a))
            }
          }
        }
      }
      view.endLook()
    }
  }
})

test('Bei 30, 60 und 120 Hz bleibt der Blick über dem Gelände und folgt erst nach dem Loslassen',()=>{
  for(const hz of [30,60,120]) {
    const {view,helicopter:h,tick,session,player}=setup(2)
    const dt=1/hz
    h.speed=FLIGHT.speed
    h.velocity.set(0,FLIGHT.climb,-h.speed)
    const y=worldY(h.position)
    for(let i=1;i<=hz*2;i++) {
      h.position.z-=h.speed*dt
      h.position.y=y+i*dt*FLIGHT.climb-terrain(0,h.position.z)
      tick(dt)
    }
    assert.ok(Math.abs(view.focus.y-worldY(h.position)-1.46)<.01)
    assert.ok(Math.abs(view.focus.z-h.position.z)<.01)
    view.beginLook()
    view.drag(240,0)
    const yaw=view.yaw
    for(let i=0;i<hz;i++) tick(dt)
    assert.equal(view.yaw,yaw)
    view.endLook()
    for(let i=1;i<MOVEMENT.lookDelay*hz;i++) tick(dt)
    assert.equal(view.yaw,yaw)
    for(let i=0;i<2*hz;i++) tick(dt)
    assert.ok(Math.abs(view.yaw)<.001)
    player.position.copy(h.position)
    player.parachute={open:0}
    session.piloting=false
    player.yaw=Math.PI/2
    view.switchMode(false,false,false,'parachute')
    for(let i=0;i<2*hz;i++) {
      player.parachute.open=Math.min(1,i*dt/FLIGHT.deploy)
      tick(dt)
    }
    assert.ok(Math.abs(view.yaw-player.yaw)<.001)
    view.reset(player)
    assert.equal(view.distance,CAMERA.walk)
    assert.equal(view.airMode,null)
  }
})

test('Eigener Rumpf bleibt aus dem Sichtstrahl ausgenommen, ein Haus dahinter nicht',()=>{
  const {world,view,helicopter:h,tick,camera}=setup(2,0)
  world.add(rectangle(0,0,2,4),2.8,0,h)
  for(let i=0;i<100;i++) tick()
  assert.ok(view.distance>11 && view.pitch<.45)
  world.box(0,6,12,.5,8)
  tick()
  assert.ok(view.pitch>.8 && view.distance>11)
  for(let i=0;i<90;i++) tick()
  const pitch=view.pitch
  for(let i=0;i<90;i++) {
    tick()
    assert.equal(view.pitch,pitch)
  }
  assert.ok(world.sight(view.focus,view.direction,view.distance,h)>=view.distance)
  assert.ok(camera.position.y>8)
})
