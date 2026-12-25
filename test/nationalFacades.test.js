import test from 'node:test'
import assert from 'node:assert/strict'
import { buildings } from '../src/area.js'
import { createIndex } from '../src/spatial.js'
import { NeighbourhoodBatch } from '../src/buildingSurfaces.js'
import { registerObstacles } from '../src/neighbourhood.js'
import { elevation } from '../src/landmarks.js'
import { CollisionWorld } from '../src/collision.js'
import { terrain, foundation } from '../src/terrain.js'

const houses=buildings.filter(b=>b.frontage?.street==='Nationalstrasse')
const house=(id,street='Nationalstrasse')=>buildings.find(b=>b.frontage?.street===street&&b.frontage.id===id)

test('Nationalstrasse, eindeutige Teilgrundrisse und gestufte Fassaden auf dem Geländesockel',()=>{
  assert.equal(houses.length,33)
  assert.equal(new Set(houses.map(b=>b.frontage.id)).size,houses.length)
  const cells=[...createIndex().cells.values()]
  for(const b of houses) {
    const {id,draw,solids,top,base}=b.frontage
    assert.equal(cells.filter(c=>c.buildings.includes(b)).length,1,id)
    assert.ok(!b.site&&!b.v&&Number.isFinite(foundation(b)),id)
    if(!base) for(const p of b.p) assert.ok(foundation(b)>=terrain(...p)-.075,id)
    for(const s of solids) assert.ok(s.p.flat().every(Number.isFinite)&&s.top>(s.base??0),id)
    let previous=Infinity
    for(const lod of [0,1,2]) {
      const batch=new NeighbourhoodBatch()
      for(const _ of draw(batch,b,lod)) { /* bis zum Dach */ }
      const {positions,normals,colors}=batch
      assert.ok(positions.length<=previous&&positions.length>0,id)
      assert.equal(positions.length,normals.length,id)
      assert.equal(positions.length,colors.length,id)
      assert.ok(positions.every(Number.isFinite)&&colors.every(Number.isFinite)&&normals.every(Number.isFinite),id)
      const highest=positions.filter((_,j)=>j%3===1).reduce((a,b)=>Math.max(a,b))
      assert.ok(highest>=top-.1,id)
      previous=positions.length
    }
  }
  assert.ok(house('bahnhof','Bahnhofstrasse')&&house('avec','Bahnhofstrasse'))
  assert.ok(house('plaza','Löwenstrasse'))
})

test('Offene Anlieferungen am Marktweg und am Bahnhof, geschlossene Hallen dahinter',()=>{
  const world=new CollisionWorld()
  const release=registerObstacles({buildings:houses,trees:[],lamps:[],signs:[]},world)
  for(const [id,i,u,v,back] of [['glasfront',7,6,-3,-8],['laderampe',1,6,-2.4,-7]]) {
    const {p}=house(id),e=elevation(p[i],p[i+1])
    const clear=(d,h)=>world.clearBox(...e.point(u,d),0,.63,.91,h)
    assert.ok(clear(v,2.3),id)
    assert.ok(!clear(v,5.4),id)
    assert.ok(!clear(back,2.3),id)
  }
  release()
  assert.equal(world.cells.size,0)
})

test('Stufen der Wohnhäuser, des rosa Portals und der Bahnhofsecke folgen dem Gelände',()=>{
  for(const [id,n] of [['villa26',8],['palmenEingang',8],['palmenBlock',5],['rosaGiebel',7],['treppenhaus',4]]) {
    const b=house(id,id==='treppenhaus'?'Bahnhofstrasse':'Nationalstrasse')
    const steps=b.frontage.solids.filter(s=>s.step)
    assert.equal(steps.length,n,id)
    const batch=new NeighbourhoodBatch()
    for(const _ of b.frontage.draw(batch,b,0)) { /* Treppenprofil aufbauen */ }
    assert.deepEqual(batch.groundRanges.map(range=>range.tread),steps,id)
    const foot=terrain(...steps.at(-1).foot)
    const rise=(foundation(b)+steps[0].top-foot)/n
    assert.ok(rise>.1&&rise<.21,id)
  }
})
