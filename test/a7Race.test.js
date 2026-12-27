import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { a7Course, a7Station } from '../src/a7Course.js'
import { a7 } from '../src/a7.js'
import { A7Progress } from '../src/a7Race.js'
import { CollisionWorld } from '../src/collision.js'
import { ChunkManager } from '../src/chunks.js'
import { Session } from '../src/session.js'

const out=a7Course('outbound'),back=a7Course('inbound')

test('A7 – Spielfahrt startet die Uhr, Halt zählt, Fahrerwechsel beendet die Messung',t=>{
  const world=new CollisionWorld(),chunks=new ChunkManager(new Scene(),world)
  t.after(()=>chunks.dispose())
  const game=new Session(world,{reset(){}},{setMode(){},drive:()=>({steer:0})})
  const {car,a7Progress:clock}=game
  const start=out.at(-1)
  car.detach()
  car.position.set(start.x,start.y,start.z)
  car.yaw=start.yaw
  car.speed=6
  car.velocity.set(start.dx*6,0,start.dz*6)
  game.vehicle=car
  for(let i=0;i<24;i++) {
    chunks.plan(car.position,car.velocity,car.yaw)
    game.update(1/60,chunks)
  }
  assert.equal(clock.direction,'outbound')
  const elapsed=clock.elapsed
  car.stop()
  for(let i=0;i<60;i++) game.updateProgress(1/60)
  assert.ok(Math.abs(clock.elapsed-elapsed-1)<1e-8)
  game.vehicle=null
  game.updateProgress(1/60)
  assert.equal(clock.running,false)
  clock.results.outbound={seconds:1}
  game.reset()
  assert.equal(clock.results.outbound,null)
})

test('A7 – beide Start- und Zielbereiche sowie alle Messstellen sind befahrbar',t=>{
  const world=new CollisionWorld(),chunks=new ChunkManager(new Scene(),world)
  t.after(()=>chunks.dispose())
  assert.equal(out.to,back.from)
  assert.equal(out.finish.x,back.start.x)
  assert.equal(out.finish.z,back.start.z)
  assert.ok(Math.hypot(out.start.x-back.finish.x,out.start.z-back.finish.z)>10)
  for(const course of [out,back]) {
    assert.ok(course.length>15600&&course.length<15800)
    assert.equal(course.checkpoints.length,10)
    assert.equal(course.start.distance,0)
    assert.equal(course.finish.distance,course.length)
    const points=course.checkpoints.map(p=>p.distance)
    for(let i=1;i<points.length;i++) assert.ok(points[i]-points[i-1]>250)
    for(const d of [-20,-10,10,20]) points.push(d,course.length+d)
    for(const m of points) for(const lane of [-1,1]) {
      const p=course.at(m,lane)
      chunks.plan(p)
      assert.ok(chunks.ready(p.x,p.z,3))
      assert.ok(world.clearBox(p.x,p.z,p.yaw,1.14,2.59,2,null,p.y),course.direction+' bei '+m)
    }
  }
})

test('A7 – Fahrspuren und Tangenten über Kreisel, Tunnelnaht, Wende und Oströhre',()=>{
  for(const course of [out,back]) {
    for(const lane of [-1,1]) for(let m=0;m<=course.length;m+=1.7) {
      const p=course.at(m,lane),q=a7Station(p)
      assert.ok(q && Math.abs(q.s-course.from-m)<.03)
      assert.ok(q.dx*p.dx+q.dz*p.dz>.98)
      assert.ok(Math.abs(Math.hypot(p.dx,p.dz)-1)<1e-5)
      const centre=course.at(m,0)
      if(p.s>=a7.route.off&&p.s<=a7.route.on) {
        assert.equal(p.x,centre.x)
        assert.equal(p.z,centre.z)
      } else {
        // Die Mitte der geglätteten Kurve kann wenige Zentimeter neben
        // der geraden Achse eines einzelnen Kollisionsabschnitts liegen.
        const shift=(p.z-centre.z)*p.dx-(p.x-centre.x)*p.dz
        assert.ok(shift*lane>=-1e-8)
      }
      if(m>900&&m<course.length-900) assert.ok(Math.abs(q.d)>1.65)
    }
  }
  const tunnel=out.at(1025)
  assert.ok(tunnel.y< -3)
  assert.equal(a7Station({...tunnel,y:0}),undefined)
})

function sample(tracker,car,position,dt=1/60,reverse=false) {
  car.position=position
  car.yaw=position.yaw+(reverse?Math.PI:0)
  tracker.update(dt,car)
}

// Konstante virtuelle Abtastgeschwindigkeit für ein exakt bekanntes
// Zeitergebnis. Die Fahrphysik selbst prüft scripts/a7Drive.mjs.
test('A7 – Start, acht Zwischenzeiten und Ziel pro Richtung bei 30, 60 und 120 Hz',()=>{
  const speed=320/3.6
  for(const hz of [30,60,120]) {
    const tracker=new A7Progress(),car={}
    let last=0,dir=null
    for(let i=0;i<=(out.length+back.length+22)/speed*hz;i++) {
      const d=i*speed/hz-12.43
      sample(tracker,car,out.at(d),1/hz)
      if(!tracker.running) continue
      if(tracker.direction===dir) assert.ok(tracker.progress>=last)
      assert.ok(tracker.progress>=0&&tracker.progress<=1)
      last=tracker.progress
      dir=tracker.direction
    }
    assert.equal(tracker.running,false)
    for(const course of [out,back]) {
      const {seconds,splits}=tracker.results[course.direction]
      assert.equal(splits.length,course.checkpoints.length)
      assert.equal(seconds,splits.at(-1))
      course.checkpoints.forEach(({distance},i)=>{
        assert.ok(Math.abs(splits[i]-distance/speed)<.0003)
      })
    }
    tracker.reset()
    assert.deepEqual(tracker.results,{inbound:null,outbound:null})
  }
})

test('A7 – falsche Richtung, Pause, Fahrzeugwechsel, Ausstieg und Ortswechsel',()=>{
  const tracker=new A7Progress(),car={}
  const go=(m,reverse=false)=>sample(tracker,car,out.at(m),1/60,reverse)
  go(1,true)
  go(-.5,true)
  go(.5,true)
  assert.equal(tracker.running,false)
  const start=()=>{
    go(-.5)
    go(.5)
    assert.equal(tracker.direction,'outbound')
  }
  start()
  go(1.5)
  go(.5)
  assert.ok(Math.abs(tracker.distance-1.5)<.002)
  const before=tracker.elapsed
  tracker.update(0,car)
  assert.equal(tracker.elapsed,before)
  tracker.update(1/60,car)
  assert.equal(tracker.elapsed,before+1/60)
  sample(tracker,{},out.at(1))
  assert.equal(tracker.running,false)
  start()
  tracker.update(1/60,null)
  assert.equal(tracker.running,false)
  start()
  go(out.checkpoints[3].distance)
  assert.equal(tracker.running,false)
  assert.equal(tracker.results.outbound,null)
  start()
  for(let m=0;m>=-10;m--) go(m,true)
  assert.equal(tracker.running,false)
  start()
  tracker.cancel()
  assert.equal(tracker.running,false)
  for(let m=-3;m<3;m++) {
    const p=back.at(m)
    car.cameraYaw=p.yaw
    sample(tracker,car,p,1/60,true)
  }
  assert.equal(tracker.direction,'inbound')
  assert.equal(tracker.results.outbound,null)
  tracker.reset()
  assert.equal(tracker.vehicle,null)
})
