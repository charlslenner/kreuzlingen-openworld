import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Group,Raycaster,Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createBerneggModel } from '../src/berneggModel.js'

async function decode(url) {
  return this.parseAsync(Uint8Array.from(await readFile(new URL(url))).buffer,'')
}

test('Bernegg · leere Garage, freies Flügeltor und keine Filmkulisse im Spielmodell',async t=>{
  t.mock.method(GLTFLoader.prototype,'loadAsync',decode)
  const root=new Group(),model=createBerneggModel(root)
  model.update(0,0,30)
  model.gate(1)
  await model.ready
  root.updateMatrixWorld(true)
  const meshes=root.getObjectByName('Hof').parent.children
  const gates=['TorWest','TorOst'].map(name=>root.getObjectByName(name))
  const ray=new Raycaster(new Vector3(1,1.75,34),new Vector3(0,0,-1),0,7)
  assert.equal(ray.intersectObjects(gates,false).length,0)
  model.gate(0)
  root.updateMatrixWorld(true)
  assert.ok(ray.intersectObjects(gates,false).length>0)
  for(const mesh of meshes) {
    const p=mesh.geometry.attributes.position,v=new Vector3()
    for(let i=0;i<p.count;i++) {
      v.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld)
      assert.ok(Math.abs(v.x)<39 && v.z>=-43 && v.z<32.86,mesh.name)
      // Der niedrige Randstein des Hofs schliesst am Ökonomiegebäude an.
      if(v.y>.05) assert.ok(!(v.x< -17.19 && v.x> -28 && v.z<13 && v.z> -19.5),mesh.name)
    }
  }
  ray.far=7.9
  for(const x of [-13.5,-11.75,-10.5,-8.4,-7.27,-6.4]) for(const y of [.27,1.1,2.5]) {
    ray.ray.origin.set(x,y,8.5)
    const hits=ray.intersectObjects(meshes,false)
    assert.equal(hits.length,0,[x,y,hits[0]?.object.name,hits[0]?.point.toArray()])
  }
  model.dispose()
})

test('Bernegg · alle 32 Terrassenplatten liegen über dem sichtbaren Fugenbett',async t=>{
  t.mock.method(GLTFLoader.prototype,'loadAsync',decode)
  const root=new Group(),model=createBerneggModel(root)
  t.after(()=>model.dispose())
  await model.ready
  root.updateMatrixWorld(true)
  const garden=root.getObjectByName('Garten')
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,.075)
  function check(x,y,expected) {
    ray.ray.origin.set(x,0,-y)
    const heights=ray.intersectObject(garden,false).map(hit=>hit.point.y)
    const where='Terrasse bei '+[x,y]+' m, gemessene Höhen '+heights
    assert.equal(heights.length,expected.length,where)
    // Der Export rundet die Koordinaten auf 1/900 m.
    expected.forEach((h,i)=>assert.ok(Math.abs(heights[i]-h)<.001,where))
  }
  // Abseits der Dreiecksdiagonalen messen, auch in allen inneren Fugen.
  for(let x=-15;x<=15;x+=2) {
    for(const y of [8.45,10.2]) {
      check(x+.36,y,[-.039,-.057])
      if(x<15) check(x+1,y,[-.057])
    }
    check(x+.36,9.015,[-.057])
  }
})

test('Bernegg · Sichtwechsel, Ortswechsel und Freigabe während des Ladens',async t=>{
  t.mock.method(GLTFLoader.prototype,'loadAsync',decode)
  const root=new Group(),model=createBerneggModel(root)
  await model.ready
  const visible=name=>root.getObjectByName(name).visible
  model.update(8,0,2)
  assert.ok(visible('Wohnen') && !visible('Suite'))
  model.update(8,4.3,2)
  assert.ok(!visible('Wohnen') && visible('Suite'))
  model.update(0,0,160)
  assert.ok(visible('Aussen') && !visible('FeinAussen') && !visible('Halle'))
  const meshes=root.getObjectByName('Hof').parent.children
  let released=0
  for(const mesh of meshes) mesh.geometry.addEventListener('dispose',()=>released++)
  model.dispose()
  model.dispose()
  assert.equal(released,meshes.length)
  assert.equal(root.children.length,0)
  const reload=createBerneggModel(root)
  reload.dispose()
  await reload.ready
  assert.equal(root.children.length,0)
})
