import test from 'node:test'
import assert from 'node:assert/strict'
import { Mesh, PlaneGeometry, MeshBasicMaterial, Scene, Texture } from 'three'
import { buildings, roads } from '../src/area.js'
import { ChunkManager } from '../src/chunks.js'
import { CollisionWorld } from '../src/collision.js'
import { Car } from '../src/car.js'
import { BODY, HEIGHT } from '../src/player.js'
import { CAR } from '../src/config.js'
import { NeighbourhoodBatch } from '../src/buildingSurfaces.js'
import { konstanzerAxis } from '../src/konstanzerStreet.js'
import { createIndex } from '../src/spatial.js'

const axis=konstanzerAxis(roads)
const facades=buildings.filter(b=>b.frontage?.street==='Konstanzerstrasse')
const geometry=(house,lod)=>{
  const batch=new NeighbourhoodBatch()
  for(const _ of house.frontage.draw(batch,house,lod)) { /* bis zum letzten Teil zeichnen */ }
  return batch
}
function setup() {
  const world=new CollisionWorld()
  const makeGround=()=>new Mesh(new PlaneGeometry(),new MeshBasicMaterial({map:new Texture({width:1,height:1})}))
  return {world,chunks:new ChunkManager(new Scene(),world,{makeGround})}
}

test('Konstanzerstrasse hat eindeutige Grundrisse und lässt alle acht geschützten Standorte aus',()=>{
  const {cells}=createIndex()
  const protectedIds=['665395','191660695','191351280','665399','665390','664875','664887','190066213']
  for(const id of protectedIds) {
    const house=buildings.find(b=>b.egid===id)
    assert.ok(house.site && !house.frontage,id)
  }
  assert.equal(facades.length,17)
  const owners=[...cells.values()].flatMap(c=>c.buildings)
  for(const house of facades) {
    assert.equal(owners.filter(b=>b===house).length,1)
    const levels=[0,1,2].map(lod=>geometry(house,lod))
    for(const b of levels) {
      assert.ok(b.positions.every(Number.isFinite) && b.normals.every(Number.isFinite))
      assert.equal(b.positions.length,b.colors.length)
    }
    assert.ok(levels[0].positions.length>levels[1].positions.length)
    assert.ok(levels[1].positions.length>levels[2].positions.length)
  }
})

test('Giebel zum Finkernweg und fünf Giebel mit geneigten Glasfeldern zur Konstanzerstrasse',()=>{
  const timber=geometry(facades.find(b=>b.egid==='665372'),0)
  const attic=timber.positions.some((x,i)=>i%3===0 && x>-34.16 && timber.positions[i+1]>9.6 &&
    timber.normals[i]>.99 && timber.positions[i+2]>21 && timber.positions[i+2]<27)
  assert.ok(attic)
  const row=facades.filter(b=>b.h===12.81)
  assert.equal(row.length,4)
  let panes=0
  for(const house of row) {
    const {positions:p}=geometry(house,0)
    for(let i=0;i<p.length;i+=9) {
      if(p[i+1]!==4.37 || p[i+4]!==4.37 || p[i+7]!==3.09) continue
      assert.ok(p[i+8]>p[i+2]+1.35 && p[i+8]<axis.zAt(p[i+6])-4.3)
      panes++
    }
  }
  assert.equal(panes,30)
})

test('Beide Trottoirs, Fahrspuren und sechs seitliche Zufahrten bleiben frei',()=>{
  const {world,chunks}=setup()
  assert.equal(axis.segments.length,7)
  for(let x=-10;x>=-236;x-=.25) {
    const z=axis.zAt(x)
    chunks.plan({x,z})
    for(const offset of [-4.87,5.1]) assert.ok(world.clearBox(x,z+offset,0,BODY,BODY,HEIGHT),'Trottoir '+x)
    for(const offset of [-2.05,2.05])
      assert.ok(world.clearBox(x,z+offset,Math.PI/2,CAR.halfWidth+.05,CAR.halfLength+.05,CAR.height),'Fahrspur '+x)
  }
  for(const [x,a,b] of [[-28.5,20,32],[-44.6,35,46],[-107.6,35,49],[-113.87,21,32],[-148.6,35,53],[-173.5,35,55]])
    for(let z=a;z<b;z+=.25) assert.ok(world.clearBox(x,z,0,1.11,2.36,CAR.height),'Zufahrt '+x)
  chunks.dispose()
})

test('Sportwagen fährt von der Tamoil an beiden Inseln vorbei bis zur Einfahrt des Kreisels',()=>{
  const {world,chunks}=setup()
  const car=new Car()
  car.position.set(-5,0,32.22)
  car.yaw=Math.PI/2
  for(let i=0;i<900 && car.position.x>-236;i++) {
    chunks.plan(car.position,car.velocity)
    car.update(1/60,{gas:true,brake:false,steer:0},world,chunks)
    assert.ok(car.speed>0,'Hindernis bei '+car.position.x)
  }
  assert.ok(car.position.x<=-236)
  assert.ok(car.speed>100/3.6 && car.speed<CAR.topSpeed)
  chunks.dispose()
})

test('Inseln, Treppe, Geländer und Vordach kollidieren vor Grafikaufbau und nach Abschnittswechseln',()=>{
  const {world,chunks}=setup()
  const hit=(x,z,h=HEIGHT)=>!world.clearBox(x,z,0,.12,.12,h)
  for(let i=0;i<2;i++) {
    chunks.plan({x:-75,z:32})
    assert.ok(chunks.pending)
    for(const x of [-15.57,-225.37]) assert.ok(hit(x,axis.zAt(x)))
    assert.ok(hit(-33.2,19.4) && hit(-52,27.43))
    assert.ok(!hit(-76,28.55) && hit(-76,28.55,3.5))
    chunks.pump(Infinity)
    chunks.plan({x:610,z:420})
    assert.ok(!hit(-33.2,19.4) && !hit(-52,27.43) && !hit(-76,28.55,3.5))
  }
  chunks.dispose()
  assert.equal(world.cells.size,0)
})
