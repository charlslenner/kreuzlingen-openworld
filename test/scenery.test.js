import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera } from 'three'
import { backdrop,buildings,country,centre,emmishofen,roads,project } from '../src/area.js'
import { terrain,foundation } from '../src/terrain.js'
import raster from '../src/terrain.json' with {type:'json'}
import horizon from '../src/horizon.json' with {type:'json'}
import { createIndex } from '../src/spatial.js'
import { registerObstacles } from '../src/neighbourhood.js'
import { CollisionWorld } from '../src/collision.js'
import { Car } from '../src/car.js'
import { BODY,HEIGHT,Player } from '../src/player.js'
import { SCOOTER,WORLD,FLEET_SPECS } from '../src/config.js'
import { Session } from '../src/session.js'
import { FollowCamera } from '../src/camera.js'
import { startBikeCrash } from '../src/motorcycleCrash.js'
import { Scooter,scooterDismount } from '../src/scooter.js'
import { access,doorPoint } from '../src/boarding.js'
import { resolveTrafficContacts,updateCoasting } from '../src/vehicleContacts.js'

// Lot auf die beiden Fahrbahnquerungen und einen Abschnitt ohne Zollhaus.
const crossings=[[286.94,-579.76],[569,-499],[10,-838]].map(q=>{
  const [x,z]=project(q)
  assert.ok(country.inside(x,z))
  const {u,v,d}=country.nearest(x,z)
  return {yaw:Math.atan2(-u,-v),at:r=>[x+u-r*u/d,z+v-r*v/d]}
})

test('Beide Raster schliessen lückenlos an, ohne einen Schweizer Knoten zu überschreiben',()=>{
  const {size,step}=raster,half=(size-1)/2
  const seen=new Uint8Array(size*size)
  for(const part of [raster,horizon]) {
    let count=0
    for(const [j,start,text] of part.rows) {
      const bytes=Buffer.from(text,'base64')
      let k=j*size+start
      for(let i=0;i<bytes.length;i++) {
        if(bytes[i]===128) i+=2
        assert.equal(seen[k]++,0)
        k++
        count++
      }
    }
    assert.equal(count,part===raster?1147427:175784)
  }
  for(let j=0;j<size;j++) for(let i=0;i<size;i++) {
    const x=step*(i-half)-centre[0],z=step*(j-half)-centre[1]
    if(x*x+z*z<=1298**2) assert.equal(seen[j*size+i],1)
  }
  for(const {at} of crossings) {
    let y=terrain(...at(4))
    for(let d=4;d>=-200;d-=.5) {
      const next=terrain(...at(d))
      assert.ok(Number.isFinite(next) && Math.abs(next-y)<.12,[d,y,next].join())
      y=next
    }
  }
  assert.ok(Math.abs(terrain(...emmishofen.at(628))+5.42)<.04)
})

test('Einmalige Zollgebäude, zwei Schrankenpaare und fortgesetzte Strassen und Gleise',()=>{
  const index=createIndex(),cells=[...index.cells.values()]
  assert.equal(cells.flatMap(c=>c.streetObjects??[]).filter(o=>o.gate).length,2)
  const owners=cells.flatMap(c=>c.buildings)
  const keys=owners.map(b=>b.p.map(String).sort().join('/'))
  assert.equal(new Set(keys).size,owners.length)
  for(const name of ['zollDach','zolldach','durchfahrt','untersicht'])
    assert.equal(owners.filter(h=>h.frontage?.id===name).length,1)
  const swiss=new Set(roads.flatMap(r=>r.p))
  assert.ok(backdrop.roads.filter(r=>r.kind==='rail'&&r.p.some(p=>swiss.has(p))).length>=5)
  for(const {at} of crossings.slice(0,2)) {
    const [x,z]=at(0)
    const close=([u,v])=>Math.hypot(u-x,v-z)
    assert.ok(backdrop.buildings.filter(h=>h.p.some(p=>close(p)<200)).length>95)
    assert.ok(backdrop.roads.some(r=>r.p.some(p=>swiss.has(p)&&close(p)<2)))
  }
  for(const h of backdrop.buildings) {
    assert.ok(!buildings.includes(h) && h.scenery)
    const top=foundation(h)
    if(h.frontage) continue
    for(const p of h.p) assert.ok(terrain(...p)>=h.foot && terrain(...p)<=top+.056)
  }
  const world=new CollisionWorld()
  const remote={buildings:backdrop.buildings,trees:backdrop.trees,lamps:[],signs:[]}
  const release=registerObstacles(remote,world)
  assert.equal(world.cells.size,0)
  release()
  for(const c of cells) if(c.visibleRoads) {
    for(const r of c.roads) assert.ok(c.visibleRoads.includes(r) && roads.includes(r))
  }
})

test('Gehen, Sprint und Sprung enden vor der Landesgrenze mit Körperabstand',()=>{
  for(const {yaw,at} of crossings) for(const running of [false,true]) {
    const player=new Player(),world=new CollisionWorld(),[x,z]=at(3)
    player.reset({x,z,yaw})
    const input={axes:()=>({forward:1,right:0,running})}
    for(let i=0;i<75;i++) {
      input.jump=i===5
      player.update(1/30,input,yaw,world)
      const p=player.position
      assert.ok(country.containsDisc(p.x,p.z,BODY))
    }
    assert.ok(country.nearest(player.position.x,player.position.z).d<.4)
  }
})

test('Alle dreizehn Autos bleiben mit ihrer ganzen Fläche innerhalb von Landesgrenze und Spielkreis',()=>{
  const rim={yaw:-Math.PI/2,at:r=>[centre[0]+WORLD.radius-r,centre[1]]}
  const world=new CollisionWorld()
  for(const {yaw,at} of [...crossings,rim]) for(const spec of [undefined,...FLEET_SPECS]) {
    for(const mode of ['vorwärts','rückwärts','drift']) {
      const car=new Car(spec),reverse=mode==='rückwärts',slide=mode==='drift'
      const [u,v]=at(reverse?4:8)
      car.position.set(u,0,v)
      car.yaw=yaw+(reverse?Math.PI:slide?.21:0)
      car.speed=reverse?-car.spec.reverseSpeed:car.spec.topSpeed
      car.lateral=slide?4:0
      const controls={gas:!reverse,brake:reverse,handbrake:slide,steer:slide?.88:0}
      assert.ok(country.fits(u,v,car.yaw,car.spec.halfWidth,car.spec.halfLength),[mode,u,v,car.yaw].join())
      for(let i=0;i<45;i++) {
        car.update(1/30,controls,world)
        const {x,z}=car.position
        assert.ok(country.fits(x,z,car.yaw,car.spec.halfWidth,car.spec.halfLength),[mode,i,x,z,car.yaw].join())
      }
    }
  }
})

test('Rückstoss, Ausstieg und Übernahme respektieren den freien Raum am Zoll',()=>{
  const world=new CollisionWorld(),{yaw,at}=crossings[0]
  const car=new Car(),rear=new Car()
  const position=(v,d)=>{const [x,z]=at(d);v.position.set(x,0,z);v.yaw=yaw}
  position(car,car.spec.halfLength+.08)
  position(rear,3*car.spec.halfLength-.12)
  rear.speed=21
  assert.equal(resolveTrafficContacts([rear,car],world),1)
  for(let i=0;i<60;i++) {
    updateCoasting(car,1/60,world)
    assert.ok(country.fits(car.position.x,car.position.z,car.yaw,car.spec.halfWidth,car.spec.halfLength))
  }
  const session={world,player:new Player(),occupied:()=>false,aboveFloor:()=>0}
  for(const spec of [undefined,...FLEET_SPECS]) {
    const vehicle=new Car(spec)
    position(vehicle,vehicle.spec.halfWidth+.08)
    vehicle.yaw-=Math.PI/2
    vehicle.driver={}
    assert.equal(doorPoint(session,vehicle,-1,false),null)
    const free=doorPoint(session,vehicle,1,false)
    assert.ok(free && country.containsDisc(free.x,free.z,BODY))
    session.player.reset(free)
    assert.equal(access(session,vehicle),null)
    vehicle.driver=null
    assert.ok(access(session,vehicle))
  }
})

test('Beim Motorradsturz zum Landesinnern ausweichen, danach auf der freien Seite aufrichten',()=>{
  const {yaw,at}=crossings[0],[x,z]=at(SCOOTER.fallenHalfWidth+.12)
  const world=new CollisionWorld(),bike=new Scooter(world,{x,z,yaw:yaw+Math.PI/2})
  const session=new Session(world,new FollowCamera(new PerspectiveCamera(),world),
    {setMode(){},drive:()=>({}),axes:()=>({forward:0,right:0})},bike)
  bike.setState('PARKED','PLAYER_DRIVING')
  session.vehicle=bike
  assert.equal(scooterDismount(world,bike,1,HEIGHT,BODY),null)
  assert.ok(scooterDismount(world,bike,-1,HEIGHT,BODY))
  bike.impact=22
  bike.damage={last:{x:-1}}
  assert.ok(startBikeCrash(session))
  for(let i=0;i<135;i++) {
    session.update(1/60)
    updateCoasting(bike,1/60,world)
    bike.syncFootprint()
    const p=session.player.position
    assert.ok(country.containsDisc(p.x,p.z,BODY))
    assert.ok(country.fits(bike.x,bike.z,bike.yaw,SCOOTER.fallenHalfWidth,SCOOTER.halfLength))
  }
  assert.ok(session.interact())
  for(let i=0;i<180 && session.transition;i++) session.update(1/60)
  assert.ok(session.scootering && !bike.fall && country.fits(bike.x,bike.z,bike.yaw,SCOOTER.halfWidth,SCOOTER.halfLength))
})
