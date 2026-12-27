import test from 'node:test'
import assert from 'node:assert/strict'
import { project } from '../src/area.js'
import roads from '../src/a7Roads.json' with {type:'json'}
import land from '../src/a7Land.json' with {type:'json'}
import { landClass, drawLandmarks } from '../src/a7Land.js'
import { prepareLandscape } from '../src/a7Landscape.js'
import { Batch } from '../src/geometry.js'
import { A7 } from '../src/config.js'

test('A7 – klassifizierte Bodenmaske folgt der LV95-Lage und enthält nur Klassen',()=>{
  assert.deepEqual(land.origin,roads.origin)
  assert.deepEqual(land.tiles,roads.tiles)
  assert.equal(land.step,8)
  const classes=new Set()
  let cells=0
  for(const [j,start,text] of land.rows) {
    assert.match(text,/^[GDHMESPFWRON]+$/)
    for(let i=0;i<text.length;i++) {
      const p=project([(start+i+.5)*land.step,(j+.5)*land.step])
      assert.equal(landClass(...p),text[i])
      classes.add(text[i])
      cells++
    }
  }
  assert.equal(classes.size,12)
  assert.ok(cells>130000)
})

test('A7 – Wege und Bäche über Feldgrenzen auf der Geländeoberfläche',()=>{
  prepareLandscape(()=>{})
  const size=A7.field,covered=new Set()
  const slope=(x,z)=>.13*x-.06*z
  // Die Probe nutzt eine bekannte geneigte Ebene. Jede geschnittene
  // Wegfläche muss an ihrer eigenen Position genau auf diese Ebene passen.
  for(const [w,start] of land.paths) {
    const type=Math.sign(w)
    if(covered.has(type)) continue
    const [x,z]=project(start)
    const left=Math.floor(x/size)*size,top=Math.floor(z/size)*size
    const batch=new Batch(),triangles=batch.triangles.bind(batch)
    batch.triangles=(points,indices,color,reverse)=>{
      if([0x547f84,0xb8aa8c,0x908c7d,0x757876].includes(color)) {
        const dy=color===0x547f84?.045:color===0xb8aa8c?.079:.11
        if(dy===(w===0?.045:w<0?.079:.11)) covered.add(type)
        for(const [u,h,v] of points) {
          assert.ok(u>=left-1e-7&&u<=left+size+1e-7)
          assert.ok(v>=top-1e-7&&v<=top+size+1e-7)
          assert.ok(Math.abs(h-slope(u,v)-dy)<1e-7)
        }
      }
      triangles(points,indices,color,reverse)
    }
    drawLandmarks(batch,left,top,size,slope)
  }
  assert.equal(covered.size,3)
  assert.ok(land.power.length>20&&land.masts.length>=4)
})
