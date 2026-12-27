import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { Car } from '../src/car.js'
import { Scooter, VEHICLE_STATE } from '../src/scooter.js'
import { CAR, SCOOTER, STATION } from '../src/config.js'
import { ChunkManager } from '../src/chunks.js'
import { CollisionWorld } from '../src/collision.js'
import { station } from '../src/station.js'

function setup(t,withStation=false) {
  const scene=new Scene(),world=new CollisionWorld(),chunks=new ChunkManager(scene,world)
  t.after(()=>chunks.dispose())
  if(withStation) {
    const ctx=new Proxy({},{get:()=>()=>ctx})
    globalThis.document={createElement:()=>({getContext:()=>ctx})}
    try { station(scene,world) }
    finally { delete globalThis.document }
  }
  return {world,chunks}
}

function start({world,chunks},spec,x,z,yaw) {
  const bike=spec===SCOOTER
  const vehicle=bike?new Scooter(world,{x,z,yaw:yaw+Math.PI},{}):new Car()
  if(bike) vehicle.setState(VEHICLE_STATE.PARKED,VEHICLE_STATE.PLAYER_DRIVING)
  else {
    vehicle.position.set(x,0,z)
    vehicle.yaw=yaw
  }
  const p=vehicle.position
  function tick(input) {
    chunks.plan(p,vehicle.velocity)
    if(bike) vehicle.update(1/30,input,chunks)
    else vehicle.update(1/30,input,world,chunks)
    assert.equal(vehicle.impact,0,[bike?'Motorrad':'Auto',p.x,p.z].join())
  }
  return {vehicle,p,tick}
}

// Nach dem Start gibt der Test nur noch Lenkung, Gas und Bremse vor.
// Der Schluss der Linie liegt am Haltepunkt.
function drive(game,spec,path) {
  const [x,z]=path[0],yaw=Math.atan2(x-path[1][0],z-path[1][1])
  const {vehicle,p,tick}=start(game,spec,x,z,yaw)
  const gap=([x,z])=>Math.hypot(p.x-x,p.z-z)
  let i=0,brake=false
  for(let step=0;step<900;step++) {
    while(i+1<path.length && gap(path[i+1])<gap(path[i])) i++
    assert.ok(gap(path[i])<.7,'Abweichung bei '+[p.x,p.z])
    const target=path[Math.min(path.length-1,i+10)]
    const angle=(vehicle.cameraYaw??vehicle.yaw)-Math.atan2(p.x-target[0],p.z-target[1])
    const lock=spec.lock/(1+(vehicle.speed/spec.cornerSpeed)**2)
    const steer=Math.atan(2*spec.wheelbase*Math.sin(angle)/Math.max(.1,gap(target)))/lock
    brake ||= gap(path.at(-1))<.65
    tick({gas:!brake&&vehicle.speed<2.8,brake,steer:Math.max(-1,Math.min(1,steer))})
    if(brake && vehicle.speed===0) break
  }
  assert.ok(brake && vehicle.speed===0 && gap(path.at(-1))<.5)
}

test('Konstanzerstrasse – mit beiden Fahrzeugen in sechs schmale Zufahrten abbiegen und anhalten',t=>{
  const game=setup(t)
  for(const [x,end] of [[-28.5,20],[-44.6,46],[-107.6,49],[-113.87,21],[-148.6,53],[-173.5,55]]) {
    const side=end<30?-1:1,z=side<0?32.22:35.9,r=5.75
    const path=[]
    for(let d=8;d>0;d-=.25) path.push([x-side*(r+d),z])
    for(let i=0;i<36;i++) {
      const angle=i*Math.PI/72
      path.push([x-side*r*(1-Math.sin(angle)),z+side*r*(1-Math.cos(angle))])
    }
    for(let v=z+side*r;side*(end-v)>0;v+=side*.25) path.push([x,v])
    path.push([x,end])
    for(const spec of [CAR,SCOOTER]) drive(game,spec,path)
  }
})

test('Motorrad – am parkierten Auto vorbei um die rechte Tamoil-Zapfsäule und zurück zur Strasse',t=>{
  const game=setup(t,true)
  game.world.add(new Car().footprint(),CAR.height)
  const x=STATION.pumps[2],r=3.9,path=[]
  for(let d=24;d>0;d-=.25) path.push([x-r,STATION.row+d])
  for(let i=0;i<50;i++) {
    const angle=i*Math.PI/50
    path.push([x-r*Math.cos(angle),STATION.row-r*Math.sin(angle)])
  }
  // Vor dem Trottoir zwei Meter nach innen versetzen, am Mast vorbei.
  for(let d=0;d<=24;d+=.25) {
    const t=Math.max(0,Math.min(1,(d-9)/9))
    path.push([x+r-1+Math.cos(t*Math.PI),STATION.row+d])
  }
  drive(game,SCOOTER,path)
})

test('Beide Fahrzeuge gleiten bei flachem Kontakt an der Tankinsel entlang',t=>{
  const game=setup(t,true)
  const edge=STATION.pumps[2]-STATION.islandWidth/2
  for(const spec of [CAR,SCOOTER]) {
    const angle=.12,x=edge-spec.halfWidth-(17-9.4)*Math.tan(angle)
    const {vehicle,p,tick}=start(game,spec,x,17,-angle)
    for(let i=0;i<160 && p.z>5;i++) {
      tick({gas:vehicle.speed<3})
      assert.ok(game.world.clearBox(p.x,p.z,vehicle.yaw,spec.halfWidth,spec.halfLength,spec.riderHeight??spec.height))
    }
    assert.ok(p.z<=5 && vehicle.speed>2.5)
    // Ohne Ablenkung wäre die Fahrt deutlich weiter rechts zu Ende.
    assert.ok(x+(17-p.z)*Math.tan(angle)-p.x>.25)
  }
})

test('Konstanzerstrasse – aus über 140 km/h vor dem Kreisel anhalten',t=>{
  const game=setup(t)
  for(const spec of [CAR,SCOOTER]) {
    const {vehicle,p,tick}=start(game,spec,-5,32.22,Math.PI/2)
    // Mit dem aktuellen Tempo den Bremspunkt neu bestimmen. Dazu kommen
    // Druckaufbau und die Strecke bis zum nächsten Simulationsschritt.
    const decel=1.08*(spec.playerBraking??spec.braking)
    for(let i=0;i<400;i++) {
      const v=vehicle.speed
      if(p.x+232<=v*v/(2*decel)+.04*v) break
      tick({gas:true})
    }
    assert.ok(vehicle.speed>140/3.6 && p.x> -205)
    for(let i=0;i<150 && vehicle.speed>0;i++) tick({brake:true})
    assert.equal(vehicle.speed,0)
    assert.ok(p.x> -236 && p.x< -230)
    assert.ok(Math.abs(p.z-32.22)<.05)
  }
})
