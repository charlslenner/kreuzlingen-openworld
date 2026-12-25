import test from 'node:test'
import assert from 'node:assert/strict'
import { buildings, project } from '../src/area.js'
import { NeighbourhoodBatch } from '../src/buildingSurfaces.js'
import { CollisionWorld } from '../src/collision.js'
import { registerObstacles } from '../src/neighbourhood.js'
import { createIndex } from '../src/spatial.js'
import { terrain, foundation } from '../src/terrain.js'

const houses=buildings.filter(b=>b.frontage?.street==='Schützenstrasse')
function house(id) {
  const found=houses.filter(b=>b.frontage.id===id)
  assert.equal(found.length,1,id)
  return found[0]
}

function model(b,lod) {
  const batch=new NeighbourhoodBatch()
  for(const _ of b.frontage.draw(batch,b,lod)) { /* alle Teilflächen */ }
  return batch
}

test('Gutenbergstrasse, Alleestrasse und Palmenweg behalten ihre Grundrisse und Dachprofile',()=>{
  const cells=[...createIndex().cells.values()]
  for(const [id,corner,peak] of [
    ['gelbeVilla',[456.32,98.52],13.61],['weisseVilla',[462.63,128.53],15.8],
    ['querfirst',[457.41,129.85],16.44],['schulhaus',[392.34,159.02],10.96],
    ['terrasseWest',[436.64,102.17],8.98],['terrasseMitte',[441.47,101.66],9.1],
    ['terrasseOst',[436.64,102.17],8.95],['terrassenvorbau',[445.71,111.22],6.68],
    ['gartenhaus',[417.3,102.6],7.16],['gartenWest',[404.43,104.09],11.31],
    ['alleeVilla',[379.92,107.85],12.53],['grueneLaedenPalmenweg',[219.61,132.69],11.53],
    ['palmenwegAnbau',[219.61,132.69],5.88],
    ['wohnhochhaus',[336.45,165.48],32],['fensterband',[336.14,115.24],13.85],
    ['roteLaeden',[217.05,162.89],12.98],['palmenwegGiebel',[213.44,163.37],13.44],
    ['markisen',[195.09,135.64],15.16],['eingangshof',[175.15,163.81],14.47],
    ['graueMansarde',[153.16,135.76],15.82],['pfirsich',[160.27,165.75],13.13]
  ]) {
    const b=house(id)
    assert.deepEqual(b.p[0],project(corner),id)
    assert.equal(cells.filter(c=>c.buildings.includes(b)).length,1,id)
    assert.equal(b.frontage.top,peak,id)
    if(!b.frontage.base) for(const p of b.p) assert.ok(terrain(...p)<=foundation(b)+.06,id)
    let last=Infinity
    for(const lod of [0,1,2]) {
      const {positions,normals,colors}=model(b,lod)
      assert.ok(positions.length<=last&&positions.length>0,id)
      last=positions.length
      assert.equal(positions.length,normals.length,id)
      assert.equal(positions.length,colors.length,id)
      assert.ok([positions,normals,colors].every(a=>a.every(Number.isFinite)),id)
      const ys=positions.filter((_,j)=>j%3===1)
      assert.ok(ys.some(y=>Math.abs(y-peak)<.01),id+' First oder Dachkante')
      assert.ok(Math.max(...ys)<peak+.5,id+' Dachaufbauten')
    }
  }
  for(const id of ['mansardeSued','mansardeWest','mansardeAufbau','querblock'])
    assert.equal(buildings.filter(b=>b.frontage?.street==='Nationalstrasse'&&b.frontage.id===id).length,1)
})

test('Balkonstapel, Eingangsstufen und ihre Kollisionen haben dieselben Höhen',()=>{
  const tower=house('wohnhochhaus'),entrance=house('eingangshof')
  const slabs=tower.frontage.solids
  assert.equal(new Set(slabs.map(s=>s.base)).size,10)
  assert.equal(slabs.length,40)
  const world=new CollisionWorld()
  const release=registerObstacles({buildings:[tower,entrance],trees:[],lamps:[],signs:[]},world)
  const slab=slabs[0],p=slab.p[0].map((n,j)=>(n+slab.p[2][j])*.5)
  assert.ok(world.clearBox(...p,0,.15,.15,1.85))
  assert.ok(!world.clearBox(...p,0,.15,.15,3.6))
  const steps=entrance.frontage.solids.filter(s=>s.step)
  assert.equal(steps.length,3)
  const rise=(foundation(entrance)+steps[0].top-terrain(...steps.at(-1).foot))/steps.length
  assert.ok(rise>.1&&rise<.21)
  for(const lod of [0,1,2]) assert.deepEqual(model(entrance,lod).groundRanges.map(r=>r.tread),steps)
  release()
  assert.equal(world.cells.size,0)
})
