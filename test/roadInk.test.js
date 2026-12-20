import test from 'node:test'
import assert from 'node:assert/strict'
import { createIndex } from '../src/spatial.js'
import { WORLD } from '../src/config.js'
import { haupt,kreisel,roads } from '../src/area.js'
import { rebstockAxis } from '../src/rebstockStreet.js'
import { edges } from '../src/baerenStops.js'

const {cells,cell}=createIndex()
const all=[...new Set([...cells.values()].flatMap(c=>c.legends))]

test('Bodenschriften bleiben über Abschnittsgrenzen vollständig und unverzerrt',()=>{
  for(const [kind,n] of [['BUS',5],[20,2],[30,8],['Pfeil',2],['Weg',7]])
    assert.equal(all.filter(m=>m.kind===kind).length,n)
  for(const mark of all) {
    const {x,z,ux,uz,span}=mark
    assert.ok(Math.abs(Math.hypot(ux,uz)-1)<1e-9)
    for(const u of [-span/2,0,span/2]) for(const v of [-1.5,0,1.5]) {
      const i=Math.floor((x+u*ux-v*uz)/WORLD.chunk)
      const j=Math.floor((z+u*uz+v*ux)/WORLD.chunk)
      assert.equal(cell(i,j).legends.filter(m=>m===mark).length,1)
    }
  }
})

test('BUS und Richtungspfeile folgen der jeweiligen Fahrspur',()=>{
  function check(kind,[x,z],[a,b]) {
    const mark=all.find(m=>m.kind===kind&&Math.hypot(x-m.x,z-m.z)<.1)
    assert.ok(mark)
    assert.ok((a-x)*mark.ux+(b-z)*mark.uz>.98*Math.hypot(a-x,b-z))
  }
  const {at}=rebstockAxis(roads)
  check('BUS',at(342.65,-2.68),at(340,-2.68))
  const point=kreisel.platform.point
  for(const {d} of edges) for(const s of [36,73])
    check('BUS',point(s,d),point(s+Math.sign(d)*3,d))
  for(const side of [-1,1])
    check('Pfeil',haupt.at(18+2*side,1.69*side),haupt.at(18+4*side,1.69*side))
})
