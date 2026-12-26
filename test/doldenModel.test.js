import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Box3, Group, Raycaster, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { WORLD } from '../src/config.js'
import { createDoldenModel } from '../src/doldenModel.js'
import { rampFloor, rampLeft } from '../src/doldenLevels.js'

test('Doldenhof · Blender-Geometrie mit freien Portalen, Etagenwechsel und Entladen',async t=>{
  // Nur den Transport ersetzen. Denselben Decoder und dieselben Materialien
  // verwenden wie der Produktivbuild mit ?url bzw. eingebetteter Einzeldatei.
  t.mock.method(GLTFLoader.prototype,'loadAsync',async function(url) {
    const bytes=await readFile(new URL(url))
    return this.parseAsync(Uint8Array.from(bytes).buffer,'')
  })
  const root=new Group(),model=createDoldenModel(root)
  model.update(1,0,-7)
  await model.ready
  root.updateMatrixWorld()
  const mesh=name=>root.getObjectByName(name)
  const cast=(name,x,y,z,dx,dy,dz,max)=>{
    const ray=new Raycaster(new Vector3(x,y,z),new Vector3(dx,dy,dz),0,max)
    return ray.intersectObject(mesh(name),false)[0]
  }
  const wall=new Box3().setFromObject(mesh('Aussen'))
  assert.ok(wall.max.y>11.47 && wall.max.y<12)
  assert.ok(wall.min.x>-15 && wall.max.x<15)
  assert.ok(mesh('Details').visible && !mesh('Fern').visible)
  // Hauseingang, südliche Schiebefront, Wohnung 01 und innere Zarge.
  assert.ok(!cast('Aussen',.72,1,-6.5,0,0,1,1.4))
  assert.ok(!cast('Aussen',-3.8,1,6.3,0,0,-1,1.3))
  assert.ok(!cast('Kern0',-1.75,1.2,-.10,-1,0,0,.6))
  assert.ok(cast('Kern0',-1.75,1.2,.37,-1,0,0,.6))
  for(let floor=0;floor<4;floor++) {
    model.update(0,[0,2.8,5.6,8.585][floor],-3)
    assert.ok(mesh('Wohnung'+floor).visible)
    assert.ok(mesh('Kern'+floor).visible)
    assert.ok(!mesh('Wohnung'+((floor+2)%4)).visible)
  }
  model.update(0,-3.32,-3)
  assert.ok(mesh('Keller').visible)
  assert.ok(!cast('Keller',9.84,-2,-6,0,0,1,1.1))
  assert.ok(!cast('Keller',-19.365,-2,-6.6,0,0,-1,.7))
  assert.ok(cast('Keller',-19.925,-2,-7.61,1,0,0,.55))
  for(const y of [6.4,9.7,14.3,24,26.6]) {
    const hit=cast('Rampe',rampLeft(y)+2,1,-y,0,-1,0,5)
    assert.ok(hit && Math.abs(hit.point.y-rampFloor(y))<.005)
  }
  assert.ok(cast('Keller',.7,-2,2,0,-1,0,2))
  model.update(WORLD.near+17,0,0)
  assert.ok(mesh('Fern').visible && !mesh('Details').visible)
  assert.ok(cast('Fern',-3.8,1,6.3,0,0,-1,1.3))
  assert.ok(!mesh('Keller').visible && !mesh('Wohnung0').visible)
  const disposed=new Set(),all=root.children[0].children
  for(const item of all) item.geometry.addEventListener('dispose',()=>disposed.add(item))
  model.dispose()
  assert.equal(disposed.size,all.length)
  assert.equal(root.children.length,0)
  const aborted=createDoldenModel(root)
  aborted.dispose()
  await aborted.ready
  assert.equal(root.children.length,0)
})
