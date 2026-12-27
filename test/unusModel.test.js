import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Box3,Group,Matrix4,Raycaster,Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { flats,landings } from '../src/unusPlan.js'
import { rampHeight } from '../src/unusLevels.js'
import { createUnusModel } from '../src/unus.js'

test('Schützenstrasse 34 · Einrichtung auf allen drei Etagen, Fernstufe und Freigabe',async t=>{
  t.mock.method(GLTFLoader.prototype,'loadAsync',async function(url) {
    const bytes=await readFile(new URL(url))
    return this.parseAsync(Uint8Array.from(bytes).buffer,'')
  })
  const root=new Group(),model=createUnusModel(root)
  const mesh=name=>root.getObjectByName(name)
  model.update(0,0,130)
  await model.ready
  assert.ok(mesh('Fern').visible && !mesh('Details').visible)
  assert.equal(flats.filter(f=>f.kind==='Basic').length,15)
  const matrix=new Matrix4()
  for(const {id,kind,x,y,t,point} of flats) {
    model.update(x,y,-t)
    const room=mesh('Wohnung'+kind)
    assert.ok(room.visible && room.count===mesh('Glas'+kind).count)
    assert.ok(!mesh('Fern').visible && mesh('Details').visible)
    const [u,v]=point(1,2)
    let found=0
    for(let i=0;i<room.count;i++) {
      room.getMatrixAt(i,matrix)
      const centre=new Vector3(1000,0,-2000).applyMatrix4(matrix)
      if(centre.distanceTo(new Vector3(u,y,-v))<.001) found++
      assert.ok(Math.abs(centre.y-y)<.001,'Falsche Etage neben '+id)
    }
    assert.equal(found,1,'Einrichtung '+id)
  }
  model.update(20,-2.98,-11)
  assert.ok(mesh('Keller').visible)
  let released=0
  for(const kind of ['Basic','Grande']) for(const name of ['Wohnung','Glas']) {
    const m=mesh(name+kind)
    assert.ok(m.isInstancedMesh && !m.visible)
    m.addEventListener('dispose',()=>released++)
  }
  model.dispose()
  assert.equal(released,4)
  assert.equal(root.children.length,0)
})

test('Schützenstrasse 34 · begehbare Öffnungen im komprimierten Blender-Modell',async()=>{
  const bytes=await readFile(new URL('../src/models/unus.glb',import.meta.url))
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const {scene}=await loader.parseAsync(Uint8Array.from(bytes).buffer,'')
  scene.updateMatrixWorld()
  const mesh=name=>scene.getObjectByName(name)
  const shell=new Box3().setFromObject(mesh('Aussen'))
  assert.ok(Math.abs(shell.max.y-10.21)<.002 && shell.max.x>45 && shell.min.z< -39)
  const near=['Aussen','Glas','Details','Kern']
  function cast(groups,from,to) {
    const start=new Vector3(...from),delta=new Vector3(...to).sub(start)
    const ray=new Raycaster(start,delta.clone().normalize(),0,delta.length())
    return ray.intersectObjects(groups.map(mesh),false)[0]
  }
  for(const {id,point,y,wall,front} of flats) {
    const at=(a,b,h=1)=>{
      const [x,t]=point(a,b)
      return [x,y+h,-t]
    }
    // In den Lauben sind die Nummernschilder fest. Nur die Fernstufe
    // enthält geschlossene Türblätter anstelle der beweglichen Teile.
    for(const [a,b,c] of [[-wall-.18,2.955,.2],[front-.58,2.99,front+.42]]) {
      const start=at(a,b),end=at(c,b)
      assert.ok(cast(['Fern'],start,end),'Fernansicht '+id)
      assert.ok(!cast(near,start,end),'Durchgang '+id)
    }
    assert.ok(cast(['Glas'],at(front-.6,1.4),at(front+.1,1.4)),'Fenster '+id)
    assert.ok(cast(['Aussen'],at(1,3),at(1,3,-.1)),'Boden '+id)
  }
  for(const kind of ['Basic','Grande']) {
    const rooms=['Wohnung'+kind,'Glas'+kind]
    assert.ok(!cast(rooms,[1.22,1,-2.73],[1.22,1,-1.91]),'Badtür '+kind)
    assert.ok(cast(rooms,[1.22,.9,-2.95],[1.22,.9,-3.91]),'Küche '+kind)
    assert.ok(cast(rooms,[.5,1,-1.5],[.5,1,-.9]),'Duschglas '+kind)
  }
  for(const y of landings) {
    assert.ok(!cast(near,[22.25,y+1,-13.45],[23.42,y+1,-13.45]),'Lift '+y)
    assert.ok(!cast(near,[20.06,y+1,-11],[20.06,y+1,-12.14]),'Treppenhaus '+y)
  }
  assert.ok(!cast(near,[13,1.4,-12.6],[14,1.4,-12.6]),'Hauseingang')
  assert.ok(!cast(['Keller'],[18.5,-1.94,-20],[18.5,-1.94,-21]),'Waschküche')
  assert.ok(!cast(['Rampe','Keller'],[-9,-1.94,-15.3],[-7,-1.94,-15.3]),'Garagentor')
  for(const a of [0,.25,.5,.75,1]) {
    const x=-10.45-7.3*Math.cos(a*Math.PI/2),t=8+7.3*Math.sin(a*Math.PI/2)
    const road=cast(['Rampe'],[x,1,-t],[x,-4,-t])
    assert.ok(road && Math.abs(road.point.y-rampHeight(x,t))<.005)
  }
  for(const child of scene.children) {
    child.geometry.dispose()
    child.material.dispose()
  }
})
