import assert from 'node:assert/strict'
import test from 'node:test'
import { Frustum, Matrix4, PerspectiveCamera, Scene } from 'three'
import { A7 } from '../src/config.js'
import { CollisionWorld } from '../src/collision.js'
import { a7 } from '../src/a7.js'
import { MotorwayLayer } from '../src/a7Layer.js'

function move(layer,s,kmh) {
  const p=a7.at(s,1.4)
  layer.plan(p.x,p.z,{x:p.dx*kmh/3.6,z:p.dz*kmh/3.6})
  return p
}

test('A7 – Vorlauf folgt Tempo, Kurve und Fahrtrichtung auch bei gleichem Standort',()=>{
  const layer=new MotorwayLayer(new Scene(),new CollisionWorld())
  for(const s of [620,10550,23420,27890]) {
    for(const kmh of [0,220,270,290,320,-320,0]) {
      const p=move(layer,s,kmh)
      const lead=Math.min(A7.preload,Math.abs(kmh)/3.6*A7.leadSeconds)
      const q=a7.at(s+Math.sign(kmh)*lead,1.4)
      assert.ok(Math.abs(layer.lead-lead)<.01)
      assert.ok(Math.hypot(layer.aheadX-q.x,layer.aheadZ-q.z)<.05)
      assert.ok(layer.ready(p.x,p.z,3))
      assert.ok(layer.ready(q.x,q.z,3))
    }
  }
  layer.dispose()
  assert.equal(layer.world.cells.size,0)
})

test('A7 – kein halbfertiger Strassenabschnitt in der Szene, auch beim Ortswechsel',()=>{
  const layer=new MotorwayLayer(new Scene(),new CollisionWorld())
  const p=move(layer,550,320)
  let part
  while(layer.queue.length) {
    part=layer.queue[0]
    layer.step()
    if(part.batch) break
  }
  assert.ok(part.batch&&part.cell)
  assert.ok(!part.mesh&&!part.done)
  assert.ok(layer.ready(p.x,p.z,3))
  move(layer,15700,290)
  assert.ok(!layer.ready(p.x,p.z,3))
  assert.ok(!layer.queue.includes(part))
  assert.ok(!layer.scene.children.length)
  layer.dispose()
  assert.equal(layer.world.cells.size,0)
})

test('A7 – Vorladebereich bleibt beim Kameraschwenk für Kollisions- und Schattenprüfung erhalten',()=>{
  const layer=new MotorwayLayer(new Scene(),new CollisionWorld())
  const p=move(layer,3970,320)
  while(layer.queue.length) layer.step()
  const camera=new PerspectiveCamera(60,2,.1,540)
  camera.position.set(p.x,p.h+1.6,p.z)
  const meshes=layer.scene.children
  const count=layer.world.cells.size
  const seen=sign=>{
    camera.lookAt(p.x+sign*p.dx,p.h+1.6,p.z+sign*p.dz)
    camera.updateMatrixWorld()
    const view=new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(
      camera.projectionMatrix,camera.matrixWorldInverse))
    layer.prepareView(view,camera.position)
    assert.ok(meshes.every(m=>m.visible&&m.castShadow))
    assert.equal(layer.world.cells.size,count)
    return meshes.filter(m=>m.layers.test(camera.layers))
  }
  const forward=seen(1),back=seen(-1)
  assert.ok(forward.some(m=>!back.includes(m)))
  assert.ok(back.some(m=>!forward.includes(m)))
  assert.ok(forward.every(m=>m.geometry.boundingBox))
  assert.deepEqual(seen(1),forward)
  layer.dispose()
})

test('A7 – bei 320 km/h genügt im laufenden Betrieb ein Bauschritt pro Bild',()=>{
  const layer=new MotorwayLayer(new Scene(),new CollisionWorld())
  for(const [hz,from] of [[30,760],[60,3370],[120,27100]]) {
    move(layer,from,320)
    while(layer.queue.length) layer.step()
    for(let i=1;i<=hz*9;i++) {
      const p=move(layer,from+i/hz*320/3.6,320)
      if(layer.queue.length) layer.step()
      assert.ok(layer.ready(p.x,p.z,3))
      assert.ok(!layer.queue.some(e=>e.cell&&Math.hypot(e.cx-p.x,e.cz-p.z)<250))
      assert.ok(layer.active.size<110)
    }
    layer.dispose()
    assert.equal(layer.world.cells.size,0)
    assert.equal(layer.scene.children.length,0)
  }
})

