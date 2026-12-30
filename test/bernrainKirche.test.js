import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Raycaster, Scene, Vector3 } from 'three'
import { bernrain, buildings, project } from '../src/area.js'
import { bernrainKirche } from '../src/bernrainKirche.js'
import { neighbourhood, registerObstacles } from '../src/neighbourhood.js'
import { terrain, foundation } from '../src/terrain.js'
import { conform } from '../src/conform.js'
import { CollisionWorld } from '../src/collision.js'

const church=buildings.filter(b=>b.frontage?.id?.startsWith('stStefan'))
const tower=church.find(b=>b.frontage.id==='stStefanTurm')
const cell={buildings:church,trees:[],lamps:[],signs:[],paint:[]}
const close=(a,b,t=.001)=>assert.ok(Math.abs(a-b)<t,a+' / '+b)
function point(x,z) {
  const dx=2.26,dz=7.28,l=Math.hypot(dx,dz)
  return project([-326.57+(dx*x+dz*z)/l,467.46+(-dz*x+dx*z)/l])
}

test('St. Stefan behält alle zwölf Teilgrundrisse mit gemeinsamer Sichtweite und ostseitigem Zugang',()=>{
  assert.equal(church.length,12)
  assert.equal(new Set(church.map(b=>b.frontage.id)).size,12)
  assert.equal(new Set(church.map(b=>b.frontage.extent)).size,1)
  assert.equal(tower.h,53)
  const [s,d]=bernrain.local(point(0,6.39))
  close(s,161.72,.12)
  close(d,9.65,.12)
  const copy=church.slice(1).map(b=>({p:b.p,h:b.h}))
  assert.throws(()=>bernrainKirche(copy,project,bernrain),/Teilgrundrisse/)
  assert.ok(copy.every(b=>!b.frontage))
})

test('Turmhaube, Querhaus, beide Buchskegel und Tritte bleiben in allen drei Stufen sichtbar',()=>{
  let previous=Infinity
  for(const lod of [0,1,2]) {
    const work=neighbourhood(cell,lod)
    let r
    do {r=work.next()} while(!r.done)
    const batch=r.value,mesh=batch.flush(new Scene())
    conform(mesh,batch.anchors)
    const geometry=mesh.geometry
    const count=geometry.attributes.position.count
    assert.ok(count<previous)
    previous=count
    for(const attr of Object.values(geometry.attributes)) assert.ok(attr.array.every(Number.isFinite))
    const ground=foundation(tower)
    function highest(u,v) {
      const [x,z]=point(u,v)
      return new Raycaster(new Vector3(x,ground+60,z),new Vector3(0,-1,0)).intersectObject(mesh)[0]?.point.y-ground
    }
    close(highest(0,-3.8),53,.05)
    assert.ok(highest(0,-27.25)>31.9)
    for(const k of [-1,1]) {
      assert.ok(highest(k*14.87,-27.25)>24)
      assert.ok(highest(k*5.38,4.91)>4.5)
    }
    const steps=tower.frontage.solids.filter(s=>s.foot)
    assert.equal(steps.length,7)
    for(const step of steps) {
      const y=step.top+(terrain(...step.foot)-ground)*(1-step.fraction)
      close(highest(0,step.v),y)
    }
    const [x,z]=point(-14.62,-27.25)
    const ceiling=new Raycaster(new Vector3(x,terrain(x,z)+1,z),new Vector3(0,1,0)).intersectObject(mesh)
    close(ceiling[0]?.point.y,foundation(church.find(b=>b.frontage.base))+3.1)
    geometry.dispose()
  }
})

test('Die Freitreppe schliesst beidseitig an den Platz an und endet an der geschlossenen Tür',()=>{
  const world=new CollisionWorld(),release=registerObstacles(cell,world)
  for(const u of [-3.54,0,3.54]) {
    let y=0,prev=terrain(...point(u,6.53))
    for(let i=1;i<=80;i++) {
      const v=6.53-Math.min(i,80-i)*.1
      const [x,z]=point(u,v),pos={x,z,y:y-.01}
      let grounded=world.resolve(pos,y,{y:-.1},true)
      // Beim Abstieg fällt der Fuss vom letzten Tritt auf das normale Gelände.
      if(!grounded&&v>6.39) {
        const old=pos.y
        pos.y-=.32
        grounded=world.resolve(pos,old,{y:-1})
      }
      assert.ok(grounded,[u,v,y].join())
      close(pos.x,x)
      close(pos.z,z)
      y=pos.y
      const h=y+terrain(x,z)
      assert.ok(Math.abs(h-prev)<.32,[u,v,h,prev].join())
      if(i===40) close(h,foundation(tower)+1.24)
      prev=h
    }
    close(y,0)
  }
  assert.ok(!world.clearBox(...point(0,.8),0,.08,.08,2,null,2.4))
  assert.ok(world.clearBox(...point(0,8),0,.2,.2,2))
  release()
  assert.equal(world.cells.size,0)
})

test('Vier bestehende Stützen lassen den Kirchsteig unter der Südfassade frei',()=>{
  const elevated=church.filter(b=>b.frontage.base===3.1)
  assert.equal(elevated.length,2)
  assert.equal(elevated.flatMap(b=>b.frontage.solids).length,4)
  const world=new CollisionWorld(),release=registerObstacles(cell,world)
  const [a,b]=project([-381.01,466.65]),[c,d]=project([-314.46,486.09])
  for(let i=0;i<=300;i++) {
    const x=a+(c-a)*i/300,z=b+(d-b)*i/300
    assert.ok(world.clearBox(x,z,0,.35,.35,2),[i,x,z].join())
  }
  release()
})
