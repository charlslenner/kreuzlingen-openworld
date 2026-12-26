import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Box3, Group, Raycaster, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { project, buildings, country } from '../src/area.js'
import { datum } from '../src/terrain.js'
import { haldenFootprints, HALDEN, haldenLocal, haldenWorld } from '../src/haldenSite.js'
import { createHaldenModel } from '../src/halden.js'
import { rampHeight } from '../src/haldenLevels.js'
import plan from '../src/haldenPlan.json' with {type:'json'}

test('EGID 191964642 · Standort, Südfassade, Adresse und Ersatz der fünf Gebäudeteile',()=>{
  const [x,z]=project(haldenFootprints[0].at(-1))
  assert.deepEqual([HALDEN.x,HALDEN.z],[x,z])
  assert.equal(datum+HALDEN.y,454.14)
  assert.ok(Math.abs(haldenLocal(...project(haldenFootprints[0][2]))[1])<1e-6)
  const address=haldenLocal(...project([-26.11,916.669]))
  assert.ok(Math.hypot(address[0]-12.33,address[1]+9)<.5)
  for(const p of haldenFootprints) {
    const ring=p.map(project)
    assert.ok(!buildings.some(b=>String(b.p)===String(ring)))
    for(const a of ring) assert.ok(country.inside(...a))
  }
  for(const x of [-7,36.65]) for(const z of [-13.75,7.4])
    assert.ok(country.containsDisc(...haldenWorld(x,z),1))
})

test('Haldenstrasse · das komprimierte Modell lässt alle beweglichen Türöffnungen frei',async t=>{
  t.mock.method(GLTFLoader.prototype,'loadAsync',async function(url) {
    const bytes=await readFile(new URL(url))
    return this.parseAsync(Uint8Array.from(bytes).buffer,'')
  })
  const root=new Group(),model=createHaldenModel(root)
  model.update(15.7,0,-7.45)
  await model.ready
  root.updateMatrixWorld()
  const mesh=name=>root.getObjectByName(name)
  const wall=new Box3().setFromObject(mesh('Aussen'))
  assert.ok(Math.abs(wall.max.y-10.096)<.002 && wall.min.x< -4.14 && wall.max.x>31.53)
  assert.ok(mesh('Glas').material.transparent)
  const cast=(name,x,y,z,dx,dy,dz,max)=>{
    const ray=new Raycaster(new Vector3(x,y,z),new Vector3(dx,dy,dz),0,max)
    return ray.intersectObject(mesh(name),false)[0]
  }
  assert.ok(!cast('Aussen',11.9,1,-9,1,0,0,.83))
  assert.ok(!cast('Rampe',17.35,-2,-11.75,1,0,0,1))
  for(const x of [-6,-1,3,10,15,17.5,19,25]) {
    const hit=cast('Rampe',x,.5+rampHeight(x),-11.75,0,-1,0,.8)
    assert.ok(hit && Math.abs(hit.point.y-rampHeight(x))<.005)
  }
  assert.equal(plan.doors.length,40)
  for(const [x,t,y,u,v] of plan.doors) {
    const a=v-t>u-x?1:0,b=1-a
    const origin=[(x+u)/2-.3*a,y+1,-(t+v)/2-.3*b]
    assert.ok(!cast(y<0?'Keller':'Kern',...origin,a,0,b,.6),String(origin))
  }
  for(let i=0;i<3;i++) {
    model.update(14,2.85*i,-4)
    for(let k=0;k<3;k++) assert.equal(mesh('Wohnung'+k).visible,k===i)
  }
  model.update(15,-3.5,-7)
  assert.ok(mesh('Keller').visible && !mesh('Wohnung0').visible)
  model.dispose()
  assert.equal(root.children.length,0)
})
