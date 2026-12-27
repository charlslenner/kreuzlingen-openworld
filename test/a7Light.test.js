import test from 'node:test'
import assert from 'node:assert/strict'
import { HemisphereLight, Scene, Vector3, Color } from 'three'
import { A7 } from '../src/config.js'
import { a7, a7Position } from '../src/a7.js'
import { createHills, reliefMap } from '../src/a7Horizon.js'
import { MotorwayBatch, grain, updateTunnelLight, tunnelDepth } from '../src/a7Light.js'
import { drawSpan } from '../src/a7Mesh.js'
import { drawNorthCut } from '../src/a7North.js'
import { passages } from '../src/passages.js'
import hills from '../src/a7Hills.json' with {type:'json'}
import roads from '../src/a7Roads.json' with {type:'json'}

test('A7 – alle Werte des DHM25 bleiben im Texturformat erhalten und decken die Fernsicht ab',()=>{
  const {west,south,width,height,heights,step}=hills
  const relief=reliefMap()
  const bytes=relief.image.data
  assert.equal(heights.length,width*height)
  for(let i=0;i<heights.length;i++) {
    assert.equal(bytes[i*2]*256+bytes[i*2+1],heights[i])
    assert.ok(heights[i]>300&&heights[i]<800)
  }
  for(const [x,z] of [...roads.outbound,...roads.inbound]) {
    const u=x+roads.origin[0]-west,v=roads.origin[1]-z-south
    assert.ok(Math.min(u,v,(width-1)*step-u,(height-1)*step-v)>=A7.horizon)
  }
  const mesh=createHills(new Color(),grain)
  assert.equal(mesh.material.depthWrite,false)
  assert.equal(mesh.material.depthTest,false)
  assert.equal(mesh.visible,false)
  assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite))
  assert.ok(mesh.geometry.index.count/3<25000)
  mesh.material.uniforms.heights.value.dispose()
  mesh.material.dispose()
  mesh.geometry.dispose()
  relief.dispose()
})

test('A7 – alle Portale blenden das Deckenlicht ein und am Stadtrand wieder aus',()=>{
  const {portals}=a7.route
  for(const [id,[from,to]] of portals.entries()) {
    assert.equal(tunnelDepth(id,from),0)
    assert.equal(tunnelDepth(id,to),0)
    assert.equal(tunnelDepth(id,(from+to)/2),1)
    for(let j=0;j<=24;j++) assert.ok(Math.abs(tunnelDepth(id,from+j)-tunnelDepth(id,to-j))<1e-6)
  }
  assert.equal(tunnelDepth(0,0),1)
  assert.equal(tunnelDepth(7,a7.length),1)
  const hemi=new HemisphereLight(0xe8effa,0xc2bcb0,1.5)
  const sky=hemi.color.clone(),earth=hemi.groundColor.clone()
  const p=a7.at(125),v=new Vector3(p.x,p.y,p.z)
  updateTunnelLight(hemi,v,a7Position(p.x,p.z),0)
  assert.ok(hemi.color.r>sky.r && hemi.groundColor.g<earth.g)
  updateTunnelLight(hemi,new Vector3(),null)
  assert.ok(hemi.color.equals(sky)&&hemi.groundColor.equals(earth))
})

test('A7 – Beleuchtung und Belag bilden über alle Röhren und Einfahrten vollständige Puffer',()=>{
  const scene=new Scene(),{spans,extensions}=a7.route
  const batch=new MotorwayBatch()
  let material
  for(const road of passages.filter(p=>p.kind==='motorway')) {
    for(const span of road.spans) if(!span.covered) drawNorthCut(batch,span,road,0)
  }
  for(const span of [...extensions,...spans.filter((v,i)=>v.entrance||v.exit||!(i%29)||v.end)]) {
    drawSpan(batch,span)
    if(batch.positions.length<40000 && span!==spans.at(-1)) continue
    const mesh=batch.flush(scene),{position,color,road}=mesh.geometry.attributes
    assert.equal(road.count,position.count)
    assert.equal(color.count,position.count)
    for(const array of [position.array,road.array,color.array]) assert.ok(array.every(Number.isFinite))
    for(let j=3;j<road.array.length;j+=4) assert.ok(road.array[j]>=-1 && road.array[j]<=2)
    material??=mesh.material
    assert.equal(material,mesh.material)
    mesh.geometry.dispose()
    mesh.removeFromParent()
  }
  assert.ok(material)
})
