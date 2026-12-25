import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { buildings, project, schuetzen, schuetzen34 } from '../src/area.js'
import { elevation } from '../src/landmarks.js'
import { NeighbourhoodBatch } from '../src/buildingSurfaces.js'
import { CollisionWorld } from '../src/collision.js'
import { ChunkManager } from '../src/chunks.js'
import { createIndex } from '../src/spatial.js'
import { CAR } from '../src/config.js'

const {at}=schuetzen,index=createIndex()
const cells=[...index.cells.values()]
function house(id) {
  const matches=buildings.filter(b=>b.frontage?.id===id&&b.frontage.street==='Schützenstrasse')
  assert.equal(matches.length,1,id)
  return matches[0]
}
function model(b,lod) {
  const m=new NeighbourhoodBatch()
  for(const _ of b.frontage.draw(m,b,lod)) { /* alle Fassaden */ }
  return m
}

test('Schützenstrasse West – eindeutige Werk- und Wohnbauten in allen drei Detailstufen',()=>{
  const plots=[
    ['amcor',[92.14,147.55]],['amcorTurm',[90.2,150.81]],['amcorSchacht',[91.36,148.78]],
    ['amcorTechnik',[78.48,149.86]],['amcorSilo',[78.57,153.88]],['amcorSiloSued',[75.06,159.18]],
    ['amcorBuero',[25.81,119.67]],['finkenNord','665357'],['finkenHof','665356'],
    ['gartentor','664884'],['minervaBeige','191689844']
  ]
  for(const [id,key] of plots) {
    const b=house(id)
    if(Array.isArray(key)) assert.deepEqual(b.p[0],project(key))
    else assert.equal(b.egid,key)
    assert.equal(cells.filter(c=>c.buildings.includes(b)).length,1)
    let last=Infinity
    for(const lod of [0,1,2]) {
      const {positions,normals,colors}=model(b,lod)
      assert.ok(positions.length<last&&positions.length>0,id)
      last=positions.length
      assert.equal(positions.length,normals.length,id)
      assert.equal(positions.length,colors.length,id)
      assert.ok([positions,normals,colors].every(a=>a.every(Number.isFinite)),id)
      assert.ok(positions.some((q,i)=>i%3===1&&Math.abs(q-b.frontage.top)<.001),id)
    }
  }
  assert.equal(schuetzen34.egid,'191660695')
  assert.ok(schuetzen34.site&&!schuetzen34.frontage)
  for(const egid of ['665401','665397'])
    assert.equal(buildings.find(b=>b.egid===egid).frontage.street,'Rebstockplatz')
  const signs=cells.flatMap(c=>c.signs).flatMap(s=>s.labels.map(l=>l.name))
  for(const name of ['amcor','UNUS']) assert.equal(signs.filter(n=>n===name).length,1)
})

test('Die sechs Sehnen der Werksecke tragen durchgehend die Traufe, die Villa behält ihre drei Rundgauben',()=>{
  const works=house('amcor'),arc=works.frontage.footprint.slice(1,8)
  assert.deepEqual(arc[0],works.p[1])
  assert.deepEqual(arc[6],works.p[5])
  for(let i=1;i<arc.length;i++) assert.ok(elevation(arc[i-1],arc[i]).length<2)
  const villa=house('gartentor'),front=elevation(villa.p[3],villa.p[4])
  for(const lod of [0,1,2]) {
    const m=model(works,lod)
    for(const [x,z] of arc) assert.ok(m.positions.some((u,i,p)=>
      i%3===0&&u===x&&p[i+2]===z&&Math.abs(p[i+1]-11.65)<.001))
    const {positions}=model(villa,lod),tops=new Set()
    for(let i=0;i<positions.length;i+=3) {
      if(Math.abs(positions[i+1]-11.27)>.001) continue
      const [x,v]=front.local(positions.slice(i,i+3))
      if(v>.3) tops.add(Math.round(x*100))
    }
    assert.deepEqual([...tops].sort((a,b)=>a-b),[-2.67,0,2.67].map(d=>Math.round((front.length/2+d)*100)))
  }
})

test('Werkzufahrt, Tiefgaragenportal und offenes Parkgeschoss sind befahrbar bis zur sichtbaren Begrenzung',()=>{
  const world=new CollisionWorld(),chunks=new ChunkManager(new Scene(),world,{index})
  const garage=elevation(at(-6.84,-5.49),at(-7.84,-5.49))
  const yard=elevation(at(85,6),at(86,6))
  const white=buildings.find(b=>b.egid==='665401')
  const parking=elevation(white.p[12],white.p[13])
  const clear=(e,u,v,car=false)=>{
    const [x,z]=e.point(u,v),[a,b]=e.point(u,v-1)
    chunks.plan({x,z})
    return world.clearBox(x,z,Math.atan2(x-a,z-b),car?CAR.halfWidth:.15,car?CAR.halfLength:.15,car?CAR.height:1.8)
  }
  for(let i=0;i<2;i++) {
    for(let d=0;d<=4;d+=.5) assert.ok(clear(yard,0,-d,true),'Werkhof '+d)
    for(let d=0;d<=6;d+=.5) assert.ok(clear(garage,0,-d,true),'Rampe '+d)
    for(const x of [-2.67,2.67]) assert.ok(!clear(garage,x,-4.52))
    assert.ok(clear(garage,0,-8.07))
    assert.ok(!clear(garage,0,-9.11))
    for(const x of [3.33,9.6]) assert.ok(clear(parking,x,2.8,true))
    assert.ok(!clear(parking,.62,4.87))
    const [x,z]=at(503)
    chunks.plan({x,z})
  }
  chunks.dispose()
  assert.equal(world.cells.size,0)
})
