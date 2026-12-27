import test from 'node:test'
import assert from 'node:assert/strict'
import { Ray, Vector3 } from 'three'
import { a7 } from '../src/a7.js'
import { Batch } from '../src/geometry.js'
import { drawTunnel } from '../src/a7Tunnels.js'

const {spans,extensions}=a7.route
const tubes=[...extensions,...spans.filter(s=>s.tunnel)]

function geometry(span) {
  const b=new Batch()
  drawTunnel(b,span)
  return b
}

// Den sichtbaren Innenraum einschliesslich der Dreiecksorientierung prüfen.
// Der Strahl geht vom Abschnittsmittelpunkt senkrecht oder zur Seitenwand.
function distance({a,b},mesh,lateral) {
  const ray=new Ray(new Vector3((a.x+b.x)/2,1+(a.h+b.h)/2,(a.z+b.z)/2),
    new Vector3(-a.dz*lateral,lateral?0:1,a.dx*lateral))
  // Knapp neben der gemeinsamen Dreieckskante am Scheitel messen.
  if(!lateral) ray.origin.add(new Vector3(-a.dz*.12,0,a.dx*.12))
  const p=mesh.positions,r=new Vector3(),s=new Vector3(),t=new Vector3(),result=new Vector3()
  let d=Infinity
  for(let i=0;i<p.length;i+=9) {
    if(ray.intersectTriangle(r.fromArray(p,i),s.fromArray(p,i+3),t.fromArray(p,i+6),true,result))
      d=Math.min(d,ray.origin.distanceTo(result))
  }
  return d
}

test('A7 – acht Röhren mit beidseitiger Verkleidung und geschlossener Decke',()=>{
  const roofs=Array(8).fill(0)
  let total=0,portals=0
  for(const span of tubes) {
    const mesh=geometry(span)
    for(const a of [mesh.positions,mesh.normals,mesh.colors]) {
      assert.equal(a.length,mesh.positions.length)
      assert.ok(a.every(Number.isFinite))
    }
    const h=distance(span,mesh,0)+1
    assert.ok(h>=4.5&&h<7.1,'Decke bei '+span.a.s+' auf '+h)
    roofs[span.a.tunnel]=Math.max(h,roofs[span.a.tunnel])
    for(const side of [-1,1]) {
      const d=distance(span,mesh,side)
      assert.ok(d>=3.6&&d<4.15,'Wand bei '+span.a.s+' in '+d)
    }
    total+=mesh.positions.length/9
    if(span.entrance||span.exit) portals++
  }
  assert.equal(portals,14) // Die zwei Nordportale gehören zum Stadtmodell.
  for(const [id,h] of roofs.entries()) {
    if(id===0||id===7) assert.ok(h>6.8)
    else assert.ok(h<=5.26)
  }
  assert.ok(total<180000)
})

test('A7 – Girsberg schliesst in beiden Richtungen ohne Spalt an den Stadttunnel an',()=>{
  for(const id of [0,7]) {
    const city=extensions.filter(q=>q.a.tunnel===id)
    const [first,last]=[city[0],city.at(-1)]
    const tip=id===0?spans[0]:spans.at(-1)
    const join=id===0?tip.a:tip.b
    assert.ok(Math.abs(first.a.s-a7.route.portals[id][id===0?0:1])<.001)
    assert.ok(Math.abs(distance(first,geometry(first),0)+1-4.86)<.001)
    const before=geometry(last).positions,after=geometry(tip).positions
    const points=p=>{
      const seam=new Set()
      for(let i=0;i<p.length;i+=3) {
        const long=(p[i]-join.x)*join.dx+(p[i+2]-join.z)*join.dz
        if(Math.abs(long)<.001) seam.add(p.slice(i,i+3).map(v=>v.toFixed(4)).join(','))
      }
      return seam
    }
    const rim=points(before)
    assert.ok(rim.size>24)
    assert.deepEqual(points(after),rim)
  }
})
