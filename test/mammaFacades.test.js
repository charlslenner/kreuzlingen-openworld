import test from 'node:test'
import assert from 'node:assert/strict'
import { buildings, project } from '../src/area.js'
import { elevation } from '../src/landmarks.js'
import { NeighbourhoodBatch } from '../src/buildingSurfaces.js'
import { foundation } from '../src/terrain.js'
import { CollisionWorld } from '../src/collision.js'
import { registerObstacles } from '../src/neighbourhood.js'
import { createIndex } from '../src/spatial.js'

const fronts=buildings.filter(b=>b.frontage?.street==='Mamma Mia–Plaza')
const house=id=>buildings.find(b=>b.frontage?.id===id)

test('Von der Pizzeria zum Plaza bleibt jeder Grundriss einmalig und über alle Detailstufen gedeckt',()=>{
  const index=createIndex()
  assert.equal(fronts.length,21)
  assert.equal(new Set(fronts.map(b=>b.frontage.id)).size,fronts.length)
  for(const b of fronts) {
    const {id,draw,solids,top}=b.frontage
    assert.equal([...index.cells.values()].filter(c=>c.buildings.includes(b)).length,1,id)
    assert.ok(Number.isFinite(foundation(b)))
    for(const s of solids) assert.ok(s.top>(s.base??0)&&s.p.flat().every(Number.isFinite),id)
    let previous=Infinity
    for(const lod of [0,1,2]) {
      const batch=new NeighbourhoodBatch()
      for(const _ of draw(batch,b,lod)) { /* alle Teilflächen */ }
      const vertices=batch.positions
      assert.ok(vertices.length<=previous&&vertices.every(Number.isFinite),id)
      previous=vertices.length
      let high=-Infinity
      for(let i=1;i<vertices.length;i+=3) high=Math.max(high,vertices[i])
      assert.ok(Math.abs(high-top)<1.01,id+' Dachhöhe '+high)
    }
  }
  const tower=house('bandhochhaus'),podium=house('fust')
  const base=foundation(tower)+tower.frontage.base
  assert.ok(base<=foundation(podium)+podium.frontage.top&&base>=foundation(podium)+3.46)
})

test('Aussenbestuhlung, Marktstände und Eingänge folgen den richtigen Gebäudeseiten',()=>{
  for(const [id,corner,edge,door,rack,name] of [
    ['mammaMia',[388.98,663.94],1,18.24,16.01,'MAMMA MIA'],
    ['national',[305.8,402.49],3,8.27,5.49,'METRO MARKT']
  ]) {
    const b=house(id),{p,frontage}=b
    assert.deepEqual(p[0],project(corner))
    assert.ok(frontage.labels.some(s=>s.labels.some(l=>l.name===name)))
    const e=elevation(p[edge],p[edge+1]),world=new CollisionWorld()
    const release=registerObstacles({buildings:[b],trees:[],lamps:[],signs:[]},world)
    for(let d=.6;d<=3;d+=.2) assert.ok(world.clearBox(...e.point(door,d),0,.29,.29,1.82),id)
    assert.ok(!world.clearBox(...e.point(rack,1.23),0,.1,.1,1.82))
    release()
    assert.equal(world.cells.size,0)
  }
  const corner=house('doppelgiebel')
  assert.deepEqual(corner.p[0],project([330.6,393.91]))
  assert.equal(corner.frontage.solids.filter(s=>s.step).length,3)
  assert.ok(corner.frontage.solids.some(s=>s.base>4&&s.top>8))
})
