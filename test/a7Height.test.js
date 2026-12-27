import test from 'node:test'
import assert from 'node:assert/strict'
import area from '../src/area.json' with { type:'json' }
import roads from '../src/a7Roads.json' with { type:'json' }
import data from '../src/a7Height.json' with { type:'json' }
import scenery from '../src/a7Scenery.json' with { type:'json' }
import { A7 } from '../src/config.js'
import { project } from '../src/area.js'
import { a7Elevation } from '../src/a7Height.js'
import { a7,roadPoint } from '../src/a7.js'
import { prepareLandscape,fieldHeight } from '../src/a7Landscape.js'
import { drawField } from '../src/a7Fields.js'
import { Batch } from '../src/geometry.js'

function covered(x,z) {
  const h=a7Elevation(x,z)
  assert.ok(h>=380&&h<600,'Höhe bei '+[x,z,h])
}

test('A7 – swissALTI3D entlang beider Richtungen, 400 m Rand und Zubringer',()=>{
  assert.deepEqual(data.origin,area.origin)
  assert.equal(data.detail.step,4)
  assert.equal(data.landscape.step,16)
  assert.equal(a7Elevation(0,0),null)
  for(const p of [roads.outbound,roads.inbound]) for(let i=1;i<p.length;i++) {
    const [x,z]=p[i-1],[u,v]=p[i],len=Math.hypot(u-x,v-z)
    const count=Math.ceil(len/12),dx=(u-x)/len,dz=(v-z)/len
    for(let j=0;j<=count;j++) for(const d of [-400,-240,-24,0,24,240,400]) {
      const s=j*len/count
      covered(x+dx*s-dz*d,z+dz*s+dx*d)
    }
  }
  for(const {p} of [...roads.south,...roads.scenery]) for(const q of p) covered(...q)
  const [a,b]=roads.tunnels.outbound[0]
  assert.ok(Math.abs(a7Elevation(...roads.outbound[a])-412.5)<.5)
  assert.ok(Math.abs(a7Elevation(...roads.outbound[b])-496.1)<.5)
})

test('A7 – kartierte Bäume, Waldpunkte, Häuser und Querbrücken im Höhenraster',()=>{
  assert.deepEqual(scenery.origin,area.origin)
  assert.deepEqual(scenery.tiles,roads.tiles)
  for(const items of [scenery.trees,scenery.woods,scenery.buildings,scenery.bridges.flat()]) {
    assert.ok(items.length)
    assert.equal(new Set(items.map(String)).size,items.length)
    for(const [x,z] of items) {
      assert.ok(Math.hypot(x,z)>1750)
      covered(x,z)
    }
  }
  for(const [,,w,d,h,angle] of scenery.buildings) assert.ok(w>=d&&d>0&&h>0&&Number.isFinite(angle))
  assert.equal(scenery.bridgeWidths.length,scenery.bridges.length)
})

test('A7 – Geländefelder bleiben beim Neubau gleich und unter beiden Fahrbahnrändern',()=>{
  prepareLandscape(()=>{})
  const size=A7.field
  function draw(left,top) {
    const b=new Batch()
    drawField(b,left,top,size)
    assert.ok(b.positions.length>0&&b.positions.length%9===0)
    for(const a of [b.positions,b.normals,b.colors]) {
      assert.equal(a.length,b.positions.length)
      assert.ok(a.every(Number.isFinite))
    }
    return b
  }
  for(const p of [scenery.woods[0],scenery.trees[0],scenery.buildings[0]]) {
    const [x,z]=project(p)
    const left=Math.floor(x/size)*size,top=Math.floor(z/size)*size
    const before=draw(left,top)
    draw(left-size,top)
    assert.deepEqual(draw(left,top),before)
  }

  // Dieselbe Diagonale wie im 8-m-Geländenetz. Auch die Zwischenräume
  // zwischen den abgetasteten Gitterpunkten müssen frei bleiben.
  const sample=new Map()
  function vertex(i,j) {
    const id=i*65536+j
    if(!sample.has(id)) sample.set(id,fieldHeight(i*8,j*8))
    return sample.get(id)
  }
  for(const f of a7.route.frames) for(const d of [-f.left,0,f.right]) {
    const [x,h,z]=roadPoint(f,d)
    const i=Math.floor(x/8),j=Math.floor(z/8),u=x/8-i,v=z/8-j
    const a=vertex(i,j),b=vertex(i+1,j),c=vertex(i,j+1),e=vertex(i+1,j+1)
    assert.ok([a,b,c,e].every(Number.isFinite))
    const y=u+v<=1?a*(1-u-v)+b*u+c*v:e*(u+v-1)+b*(1-v)+c*(1-u)
    assert.ok(h-y>.1,'Gelände bei '+[f.s,d])
  }
})
