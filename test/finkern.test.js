import test from 'node:test'
import assert from 'node:assert/strict'
import { Mesh, MeshBasicMaterial, PlaneGeometry, Scene, Texture } from 'three'
import { buildings, roads, schuetzen34, shop } from '../src/area.js'
import { NeighbourhoodBatch } from '../src/buildingSurfaces.js'
import { Car } from '../src/car.js'
import { ChunkManager } from '../src/chunks.js'
import { CollisionWorld, contains } from '../src/collision.js'
import { finkernAxis } from '../src/finkernStreet.js'
import { elevation } from '../src/landmarks.js'
import { Scooter, VEHICLE_STATE } from '../src/scooter.js'
import { createIndex } from '../src/spatial.js'
import { station } from '../src/station.js'

const {axis,segments}=finkernAxis(roads)
const lane=elevation([-25.38,12.8],[-24.38,10.8])
const point=(s,d=axis(s))=>lane.point(s,-d)
const houses=buildings.filter(b=>b.frontage?.street==='Finkernweg')

function setup() {
  const world=new CollisionWorld(),scene=new Scene()
  const makeGround=()=>new Mesh(new PlaneGeometry(),new MeshBasicMaterial({map:new Texture({width:1,height:1})}))
  const chunks=new ChunkManager(scene,world,{makeGround})
  return {world,scene,chunks}
}

test('Finkernweg belegt 13 eindeutige Grundrisse und erhält Fachwerk, Station und Schützenstrasse',()=>{
  const {cells}=createIndex()
  const owners=[...cells.values()].flatMap(c=>c.buildings)
  assert.equal(houses.length,13)
  assert.deepEqual(houses.map(b=>b.egid).filter(Boolean).sort(),['2753155','2753156','665337'])
  assert.equal(buildings.find(b=>b.egid==='665372').frontage.street,'Konstanzerstrasse')
  assert.ok(schuetzen34.site && !schuetzen34.frontage)
  assert.ok(buildings.find(b=>b.egid==='665395').site)
  const counts=[0,0,0]
  for(const house of houses) {
    assert.equal(owners.filter(b=>b===house).length,1)
    assert.ok(!house.site)
    for(const lod of [0,1,2]) {
      const b=new NeighbourhoodBatch()
      for(const _ of house.frontage.draw(b,house,lod)) { /* vollständiger Aufbau */ }
      assert.ok(b.positions.length>0 && b.positions.every(Number.isFinite))
      assert.equal(b.positions.length,b.normals.length)
      assert.ok(b.normals.every(Number.isFinite))
      counts[lod]+=b.positions.length/9
    }
  }
  assert.ok(counts[0]>counts[1] && counts[1]>counts[2])
  const fittings=[...cells.values()].flatMap(c=>c.streetObjects??[]).flatMap(o=>o.solids??[])
  const garages=fittings.filter(o=>contains(o.p,0,-15))
  assert.equal(garages.length,1)
  for(const pt of garages[0].p) assert.ok(![shop,...buildings].some(b=>contains(b.p,...pt)))
  assert.equal(segments.size,7)
})

test('Quergiebel und Kellergeschoss zeigen zum Finkernweg, Treppe und Garagentore zum Hof',()=>{
  const house=houses.find(b=>b.egid==='665337')
  const street=elevation(house.p[5],house.p[7])
  const court=elevation(house.p[2],house.p[5])
  const b=new NeighbourhoodBatch()
  for(const _ of house.frontage.draw(b,house,0)) { /* bis zum Dach */ }
  const coords=[]
  for(let i=0;i<b.positions.length;i+=3) coords.push(street.local(b.positions.slice(i,i+3)))
  assert.ok(coords.some(([u,v,y])=>Math.abs(u-6.06)<.1 && v>.4 && y>12.8))
  assert.ok(coords.some(([u,v,y])=>u>5 && u<7 && v>.05 && y<1))
  assert.ok(house.frontage.solids.some(o=>contains(o.p,...court.point(4.9,.8))))
  assert.ok(contains(house.p,...point(53,10)))
  assert.ok(!contains(house.p,...point(53,4)))
})

test('Hecke, Zaun, Insel und Garagen vor dem Zeichnen aktiv, Hof und Parknische frei',()=>{
  const {world,chunks}=setup()
  const free=(s,d)=>world.clearBox(...point(s,d),0,.14,.14,1.78)
  for(let visit=0;visit<2;visit++) {
    chunks.plan({x:0,z:-18})
    assert.ok(chunks.pending)
    for(const [s,d] of [[14,-3.1],[53,3.23],[4.25,3.22],[52.7,-3.26],[58,-2.58]])
      assert.ok(!free(s,d),s)
    assert.ok(!world.clearBox(0,-15,0,.12,.12,1.78))
    for(let s=-15;s<83;s+=.25) for(const d of [-1.87,0,1.87])
      assert.ok(free(s,axis(s)+d),'Strassenrand '+s+' / '+d)
    for(let d=-6;d<=0;d+=.25)
      assert.ok(world.clearBox(...point(44,d),Math.atan(2),1.11,2.36,1.36))
    for(let x=-3;x<=5;x+=.25) assert.ok(world.clearBox(x,-20.9,Math.PI/2,1.11,2.36,1.36))
    chunks.pump(Infinity)
    chunks.plan({x:660,z:360})
    assert.ok(free(14,-3.1) && free(53,3.23) && free(4.25,3.22))
    assert.ok(world.clearBox(0,-15,0,.12,.12,1.78))
  }
  chunks.dispose()
  assert.equal(world.cells.size,0)
})

test('Sportwagen und Motorrad durchfahren die Kurve und den ganzen Abschnitt in beiden Richtungen',()=>{
  const {world,chunks,scene}=setup()
  const ctx=new Proxy({},{get:()=>()=>ctx})
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  try { station(scene,world) }
  finally { delete globalThis.document }
  for(const reverse of [false,true]) for(const bike of [false,true]) {
    const start=reverse?84:-15,dir=reverse?-1:1
    const [x,z]=point(start),[a,c]=point(start+dir)
    const yaw=Math.atan2(x-a,z-c)+(bike?Math.PI:0)
    const vehicle=bike?new Scooter(world,{x,z,yaw},{}):new Car()
    vehicle.position.set(x,0,z)
    vehicle.yaw=yaw
    if(bike) vehicle.setState(VEHICLE_STATE.PARKED,VEHICLE_STATE.PLAYER_DRIVING)
    let s=start
    for(let i=0;i<1300 && dir*(s-start)<98;i++) {
      const {position:p,velocity,speed}=vehicle
      chunks.plan(p,velocity)
      const [u,v]=point(s+dir*3.6)
      const angle=vehicle.yaw-Math.atan2(p.x-u,p.z-v)-(bike?Math.PI:0)
      const input={gas:speed<6,brake:false,steer:Math.max(-1,Math.min(1,Math.sin(angle)*(bike?2.8:4)))}
      if(bike) vehicle.update(1/60,input,chunks)
      else vehicle.update(1/60,input,world,chunks)
      assert.ok(vehicle.speed>0,(bike?'Motorrad':'Auto')+' bei '+s)
      s=lane.local(p.toArray())[0]
    }
    assert.ok(dir*(s-start)>=98)
  }
  chunks.dispose()
})
