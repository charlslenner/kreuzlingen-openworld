import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { a7, roadPoint } from '../src/a7.js'
import { terrain } from '../src/terrain.js'
import { Batch } from '../src/geometry.js'
import { CollisionWorld } from '../src/collision.js'
import { drawSign, placeSigns, signPanel, signSolids } from '../src/a7Signs.js'

const route=a7.route
const city=placeSigns(route)
const main=route.spans.filter(s=>s.sign)
const signs=[...city,...main]

test('A7 – Beschilderung beider Röhren, Überdeckungen, Verzweigung und Rückfahrt',()=>{
  assert.ok(city.every(s=>s.city&&s.signOnly))
  assert.ok(main.every(s=>!s.tunnel))
  const covers=signs.filter(s=>s.sign.kind==='tunnel')
  assert.deepEqual(covers.map(s=>s.sign.name),
    ['Girsberg','Junkholz','Fuchswies','Aspiholz','Aspiholz','Fuchswies','Junkholz','Girsberg'])
  assert.deepEqual(covers.map(s=>s.sign.metres),[1770,50,200,140,140,200,50,1725])
  for(let i=1;i<covers.length;i++) {
    const ahead=route.tunnels[i][0]-covers[i].a.s
    assert.ok(ahead>80&&ahead<100)
  }
  const numbers=signs.filter(s=>s.sign.number).map(s=>[s.sign.name,s.sign.number])
  for(const [name,n] of [['Grüneck',5],['Kreuzlingen Süd',6],['Kreuzlingen Nord',7]])
    assert.ok(numbers.some(([key,number])=>name===key&&number===n))
  assert.equal(main.filter(s=>s.sign.kind==='chevron').length,7)
  const exit=main.filter(s=>s.sign.kind==='exit')
  assert.deepEqual(exit.map(s=>s.sign.distance),[1000,500,0])
  for(const {a,sign} of exit) {
    assert.ok(a.s<route.off)
    assert.ok(Math.abs(route.off-a.s-(sign.distance||98))<=route.step/2)
  }
  const turns=main.filter(s=>s.sign.kind==='left')
  assert.ok(turns[0].a.s<route.turn&&turns[1].a.s>route.turn)
  for(const {sign} of signs) assert.ok(sign.w*96<=720&&sign.h*96<=260)
})

test('A7 – Schilderbrücken, Masten und Fahrbahn nutzen getrennte Freiräume',()=>{
  const b=new Batch(),world=new CollisionWorld(),release=[]
  for(const span of signs) {
    drawSign(b,span)
    signSolids(world,span,release)
  }
  assert.ok(b.positions.length>0&&b.positions.every(Number.isFinite))
  assert.ok(b.normals.every(Number.isFinite))
  assert.ok(b.colors.every(Number.isFinite))
  for(const {a,sign} of signs) {
    const yaw=Math.atan2(a.dx,a.dz)
    for(const offset of a.ramp>.6?[0]:[-1.78,1.78]) {
      const [x,y,z]=roadPoint(a,offset)
      assert.ok(world.clearBox(x,z,yaw,1.1,2.5,4.5,null,y-terrain(x,z)))
    }
    if(sign.overhead) {
      assert.ok(!world.clearBox(a.x,a.z,yaw,.95,1.2,5.9,null,a.h-terrain(a.x,a.z)))
    }
  }
  for(const remove of release) remove()
  assert.equal(world.cells.size,0)
})

test('A7 – alle beschrifteten Tafeln stehen mit der Vorderseite zum Verkehr',t=>{
  const scene=new Scene()
  // Die grossen Richtungspfeile und Piktogramme werden im Browser geprüft.
  // Die Attrappe erfasst hier nur die Ausrichtung und die Textinhalte.
  const labels=[]
  const ctx=new Proxy({fillText:label=>labels.push(String(label))},{
    get:(target,key)=>target[key]??(()=>{})
  })
  const previous=globalThis.document
  t.after(()=>{
    if(previous===undefined) delete globalThis.document
    else globalThis.document=previous
  })
  globalThis.document={createElement:()=>ctx.canvas={getContext:()=>ctx}}
  for(const span of signs) {
    const n=scene.children.length
    labels.length=0
    signPanel(scene,span)
    if(span.sign.kind==='chevron') {
      assert.equal(scene.children.length,n)
      continue
    }
    const mesh=scene.children.at(-1),angle=mesh.rotation.y
    assert.equal(scene.children.length,n+1)
    assert.ok(span.a.dx*Math.sin(angle)+span.a.dz*Math.cos(angle)<-.96)
    if(span.sign.name) assert.ok(labels.includes(span.sign.name))
    if(span.sign.metres) assert.ok(labels.includes(span.sign.metres+' m'))
    mesh.geometry.dispose()
    mesh.material.map.dispose()
    mesh.material.dispose()
  }
})
