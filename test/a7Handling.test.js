import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Scene, Vector3 } from 'three'
import { a7, a7Position } from '../src/a7.js'
import { FollowCamera } from '../src/camera.js'
import { Car } from '../src/car.js'
import { ChunkManager } from '../src/chunks.js'
import { CollisionWorld } from '../src/collision.js'
import { CAMERA, CAR, FLEET_SPECS, SCOOTER } from '../src/config.js'
import { alignVehicle } from '../src/roadSurface.js'
import { Scooter } from '../src/scooter.js'
import { worldY } from '../src/terrain.js'

const vehicles=[CAR,FLEET_SPECS.find(v=>v.model==='avant'),SCOOTER,FLEET_SPECS.find(v=>v.model==='gt')]
const rates=[30,60,120]
const speed=spec=>spec.playerTopSpeed??spec.topSpeed

// Nur am Anfang auf die Achse setzen. Anschliessend fahren die Fahrzeuge
// mit ihren eigenen Reifen, Teilschritten, Aufbauten und Kontaktimpulsen.
function drive(chunks,world,spec,hz,start,rail,check) {
  const p=a7.at(start,rail*1.5),yaw=Math.atan2(-p.dx,-p.dz)-rail*.115
  const bike=spec===SCOOTER
  const v=bike?new Scooter(world,{...p,yaw:yaw-Math.PI}):new Car(spec)
  if(bike) v.setState('PARKED','PLAYER_DRIVING')
  else {
    v.position.set(p.x,p.y,p.z)
    v.yaw=yaw
  }
  v.speed=speed(spec)
  v.velocity.set(-Math.sin(yaw)*v.speed,0,-Math.cos(yaw)*v.speed)
  chunks.plan(v.position,v.velocity,yaw)
  alignVehicle(v,spec,world)
  let impact=0,edge=Infinity
  for(let i=0;i<2*hz;i++) {
    const t=i/hz
    const steer=rail || check ? 0 : t<.3?1:t<.6?-1:0
    chunks.plan(v.position,v.velocity,v.cameraYaw??v.yaw)
    if(bike) v.update(1/hz,{steer,gas:!rail},chunks)
    else v.update(1/hz,{steer,gas:!rail},world,chunks)
    impact=Math.max(impact,v.impact)
    for(const x of [-spec.halfWidth,spec.halfWidth]) for(const z of [-spec.halfLength,spec.halfLength]) {
      const point=v.point(x,z)
      const pos=a7Position(point.x??point[0],point.z??point[1])
      assert.ok(pos)
      edge=Math.min(edge,pos.edge)
    }
    check?.(v,t)
  }
  const {s,d}=a7Position(v.position.x,v.position.z)
  return {travel:s-start,d,impact,edge,remaining:v.speed}
}

test('A7 – Gegenlenken und streifender Kontakt mit beiden Leitplanken bei 30, 60 und 120 Hz',t=>{
  const world=new CollisionWorld(),chunks=new ChunkManager(new Scene(),world)
  t.after(()=>chunks.dispose())
  for(const spec of vehicles) for(const rail of [0,-1,1]) {
    const runs=rates.map(hz=>drive(chunks,world,spec,hz,10720,rail))
    const label=Math.round(speed(spec)*3.6)+' km/h · '+rail
    for(const run of runs) {
      assert.ok(run.travel>1.7*speed(spec) && run.remaining>.7*speed(spec),label)
      assert.ok(run.edge>0,label)
      if(rail) assert.ok(run.impact>5 && run.edge<.1,label)
      else assert.ok(!run.impact && run.edge>1.5 && Math.abs(run.d)<2.1,label)
      for(const key of ['travel','d','remaining','impact'])
        assert.ok(Math.abs(run[key]-runs[0][key])<.02,label+' · '+key)
    }
  }
})

test('A7 – Höhenvorhalt und freier Blick im Girsberg in beiden Richtungen',t=>{
  const world=new CollisionWorld(),chunks=new ChunkManager(new Scene(),world)
  t.after(()=>chunks.dispose())
  const corner=new Vector3()
  for(const spec of vehicles) for(const hz of rates) for(const start of [720,27640]) {
    const label=[Math.round(speed(spec)*3.6)+' km/h',hz+' Hz',start].join(' · ')
    const views=[852/393,393/852].map(aspect=>new FollowCamera(new PerspectiveCamera(58,aspect,.1,640),world))
    const run=drive(chunks,world,spec,hz,start,0,(v,time)=>{
      for(const f of views) {
        const camera=f.camera
        if(time===0) {
          f.reset({position:v.position,yaw:v.cameraYaw??v.yaw})
          f.switchMode(true,spec===SCOOTER)
        }
        if(time===1) f.beginLook()
        if(time>=1 && time<1.3) f.drag(140/(.3*hz),0)
        if(time===1.5) f.endLook()
        const yaw=f.yaw,previous=camera.fov
        f.update(1/hz,v,false,true)
        if(time<.75) continue
        const y=worldY(v.position),height=spec===SCOOTER?1.4:1.12+Math.max(0,spec.height-1.35)*.68
        assert.ok(Math.abs(f.focus.y-y-height)<.005,label)
        if(time<1) {
          const lead=Math.hypot(f.focus.x-v.position.x,f.focus.z-v.position.z)
          assert.ok(Math.abs(lead-CAMERA.maxAhead)<.04,label)
        } else {
          assert.ok(Math.abs(f.yaw-yaw)<1e-10,label)
          assert.ok(camera.fov<=CAMERA.orbitFov && Math.abs(camera.fov-previous)*hz<240,label)
        }
        camera.updateMatrixWorld()
        const c=Math.cos(v.yaw),s=Math.sin(v.yaw)
        for(const x of [-spec.halfWidth,spec.halfWidth]) for(const z of [-spec.halfLength,spec.halfLength]) {
          for(const h of [0,spec.riderHeight??spec.height]) {
            corner.set(v.position.x+x*c+z*s,y+h-z*Math.sin(v.pitch),v.position.z-x*s+z*c).project(camera)
            assert.ok(Math.max(Math.abs(corner.x),Math.abs(corner.y))<.97 && Math.abs(corner.z)<1,label)
          }
        }
      }
    })
    assert.ok(!run.impact && run.remaining>.98*speed(spec),label)
  }
})

