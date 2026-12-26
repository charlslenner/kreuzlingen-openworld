import test from 'node:test'
import assert from 'node:assert/strict'
import { Mesh, PlaneGeometry, MeshBasicMaterial, Scene, Texture } from 'three'
import { model } from '../scripts/city.mjs'
import { origin } from '../scripts/tiles.mjs'
import { bahnhof, buildings, canopy, centre, haupt, loewen, places, roads, shop, spawn, surface } from '../src/area.js'
import { rebstockAxis } from '../src/rebstockStreet.js'
import { WORLD,CAR } from '../src/config.js'
import { createIndex } from '../src/spatial.js'
import { streetAt } from '../src/orientation.js'
import { decodeSurface } from '../src/groundTiles.js'
import { CollisionWorld,contains } from '../src/collision.js'
import { ChunkManager } from '../src/chunks.js'
import { createNPC, inRange, seat } from '../src/npc.js'
import { extraLandmarkEgids } from '../src/landmarks.js'
import residential from '../src/residentialSurvey.json' with { type: 'json' }

test('CityGML uses terrain, semantic triangles, and the projecting roof only once',()=>{
  const surface=(type,...points)=>{
    const list=[...points,points[0]].flatMap(([x,z,y])=>[origin[0]+x,origin[1]-z,y])
    return '<bldg:'+type+'Surface gml:id="a"><gml:posList>'+list.join(' ')+'</gml:posList></bldg:'+type+'Surface>'
  }
  const xml='<gen:doubleAttribute name="GELAENDEPUNKT"><gen:value>404</gen:value></gen:doubleAttribute>'+
    surface('Ground',[0,0,400],[6,0,400],[0,4,400])+
    surface('Wall',[0,0,400],[0,0,409],[6,0,409])+
    surface('Roof',[-1,0,409],[0,4,412],[6,0,409])
  const b=model(xml)
  assert.equal(b.h,8)
  assert.equal(b.eave,5)
  assert.equal(b.roof.length,3)
  assert.equal(b.wall.length,3)
  assert.ok(b.v.some(([x])=>x===-1))
  assert.ok(b.p.every(([x])=>x>=0))
  assert.equal(model('<bldg:Building/>'),undefined)
})

test('Surveyed meshes stay local and leave the station intact',()=>{
  const outside=new Set([...extraLandmarkEgids,...residential.models.map(b=>b.egid)])
  const real=buildings.filter(b=>b.v && b.surveyLevel===undefined && !outside.has(b.egid))
  assert.equal(WORLD.detailRadius,200)
  assert.equal(real.length,119)
  assert.equal(real.reduce((sum,b)=>sum+b.wall.length+b.roof.length,0)/3,6588)
  for(const {v,h,p,wall,roof,facades} of real) {
    assert.equal(facades.length,p.length)
    assert.equal(h,Math.max(...v.map(q=>q[1])))
    assert.ok(v.every(pt=>pt.every(Number.isFinite)))
    assert.ok([...wall,...roof].every(i=>v[i]))
    assert.ok(p.some(([x,z])=>Math.hypot(x-centre[0],z-centre[1])<201))
    assert.ok(!p.some(q=>contains(shop.p,...q)||contains(canopy.p,...q)))
  }
  assert.ok(real.some(b=>b.eave<2 && Math.max(...b.facades)>8))
  assert.ok(!buildings.some(b=>contains(b.p,0,0)||contains(b.p,spawn.x,spawn.z)))
})

test('RLE surface is bounded, with greenery and pavement and no photo pixels',()=>{
  const pixels=decodeSurface(surface)
  assert.equal(pixels.length,448**2)
  assert.deepEqual([...new Set(pixels)].sort(),[0,1,2,3])
  for(let i=0;i<pixels.length;i++) if(pixels[i])
    assert.ok(Math.hypot(i%448-223.5,Math.floor(i/448)-223.5)<200)
  assert.throws(()=>decodeSurface({span:4,rle:''}))
})

test('HUD follows named roads across chunks and signs reference real OSM features',()=>{
  const {cells,cell}=createIndex()
  const at=(x,z)=>streetAt(cell(Math.floor(x/64),Math.floor(z/64)),x,z)
  for(const x of [-65,-63,15,64]) assert.equal(at(x,35),'Konstanzerstrasse')
  assert.equal(at(-28,26),'Finkernweg')
  assert.equal(at(-24,63),'Weiherstrasse')
  assert.equal(at(265,50),'Konstanzerstrasse')
  assert.equal(at(265,70),undefined)
  assert.equal(at(...bahnhof.lane(105,-2)),'Bahnhofstrasse')
  assert.equal(at(...haupt.at(795,2)),'Hauptstrasse')
  assert.equal(at(...loewen.at(230,2)),'Löwenstrasse')
  assert.equal(at(spawn.x,spawn.z),undefined)
  const signs=[...cells.values()].flatMap(c=>c.signs)
  const stripes=[...cells.values()].flatMap(c=>c.paint).filter(s=>s.color===0xffda3f)
  assert.equal(stripes.filter(s=>s.x>-220).length,21)
  assert.equal(stripes.filter(s=>Math.abs(s.x+221.8)<.01).length,8)
  assert.equal(signs.filter(s=>s.kind==='street').length,9)
  const stops=signs.filter(s=>s.kind==='bus')
  assert.equal(stops.length,2)
  for(const {name,kind,pt:[x,z]} of places) {
    assert.equal(kind,'bus')
    assert.ok(stops.some(s=>s.x===x && s.z===z && s.labels[0].name===name),name)
  }
})

test('An den Einmündungen bleibt der Name bis zum tatsächlichen Abbiegen stabil',()=>{
  const {cell}=createIndex(),axis=rebstockAxis(roads)
  const name=(x,z,v,last)=>streetAt(cell(Math.floor(x/WORLD.chunk),Math.floor(z/WORLD.chunk)),x,z,v,last)
  for(const sign of [-1,1]) {
    let last
    for(let i=0;i<640;i++) {
      const s=sign===1 ? 16+i/2 : 336-i/2
      const [x,z]=axis.at(s,2*sign),[u,v]=axis.at(s+sign,2*sign)
      last=name(x,z,{x:14*(u-x),z:14*(v-z)},last)
      assert.equal(last,'Konstanzerstrasse',String([x,z]))
    }
  }
  for(const [x,z,street] of [[175.69,37.11,'Grödelistrasse'],[75.19,33.96,'Schützenstrasse']]) {
    const main='Konstanzerstrasse'
    assert.equal(name(x,z,{x:-14,z:0},main),main)
    assert.equal(name(x,z,{x:0,z:0},main),main)
    assert.equal(name(x,z-2,{x:0,z:-6},main),street)
    assert.equal(name(x,z-2,{x:0,z:0},street),street)
  }
})

test('Sign atlas and post collision survive the right part of the chunk lifecycle',()=>{
  const makeMesh=()=>new Mesh(new PlaneGeometry(),new MeshBasicMaterial({map:new Texture({width:512,height:96})}))
  const world=new CollisionWorld(),chunks=new ChunkManager(new Scene(),world,{makeGround:makeMesh,makeLabels:makeMesh})
  chunks.warmStart(spawn)
  const entry=chunks.active.get('0,0'),label=entry.mesh.children[0]
  const bus=entry.cell.signs.find(s=>s.kind==='bus')
  assert.ok(world.nearby(bus).some(o=>contains(o.p,bus.x,bus.z)))
  let disposed=0
  for(const item of [label.geometry,label.material,label.material.map]) item.addEventListener('dispose',()=>disposed++)
  chunks.plan({x:210,z:20})
  chunks.pump(Infinity)
  assert.equal(disposed,3)
  assert.equal(label.material.map.image.width,0)
  assert.ok(world.nearby(bus).some(o=>contains(o.p,bus.x,bus.z)))
  chunks.dispose()
  assert.equal(world.cells.size,0)
})

test('Seated NPC clears the car and entrance, animates locally and sleeps away from the station',()=>{
  const scene=new Scene(),world=new CollisionWorld()
  const context={fillRect(){},fillText(){}}
  globalThis.document={createElement:()=>({getContext:()=>context})}
  try {
    const npc=createNPC(scene,world),root=scene.children[0]
    const smoke=[]
    root.traverse(obj=>{if(obj.material?.transparent) smoke.push(obj)})
    assert.equal(smoke.length,3)
    assert.ok(inRange(spawn))
    assert.ok(!inRange({x:seat.x+WORLD.npcRange+1,z:seat.z}))
    npc.draw(6.55,spawn)
    assert.ok(smoke.some(c=>c.visible))
    npc.draw(.1,{x:300,z:100})
    assert.ok(!root.visible && smoke.every(c=>!c.visible))
    assert.ok(!world.clearBox(seat.x,seat.z,0,.1,.1,1))
    const {x,z,yaw}=CAR.parking
    assert.ok(world.clearBox(x,z,yaw,CAR.halfWidth,CAR.halfLength,CAR.height))
    assert.ok(world.clearBox(1.6,11.4,spawn.yaw,1.25,12,2))
  } finally {delete globalThis.document}
})

