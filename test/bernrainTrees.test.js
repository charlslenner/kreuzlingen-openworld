import test from 'node:test'
import assert from 'node:assert/strict'
import { bernrain,trees } from '../src/area.js'
import { CollisionWorld,contains } from '../src/collision.js'
import { createIndex } from '../src/spatial.js'
import { registerObstacles } from '../src/neighbourhood.js'
import { widths } from '../src/markings.js'
import { terrain } from '../src/terrain.js'

const grove=trees.filter(p=>p.bernrain)
const {local,at}=bernrain

test('Bernrain – Stämme ausserhalb von Fahrbahnen, Wegen und Hauseingängen',()=>{
  const index=createIndex(),world=new CollisionWorld(),release=[]
  const cells=[...index.cells.values()].filter(c=>c.trees.some(t=>t.bernrain))
  assert.equal(cells.flatMap(c=>c.trees).filter(t=>t.bernrain).length,grove.length)
  assert.ok(grove.length>100&&new Set(grove.map(String)).size===grove.length)
  for(const c of cells) release.push(registerObstacles({...c,trees:[]},world))
  for(const cell of cells) for(const tree of cell.trees.filter(t=>t.bernrain)) {
    const [x,z]=tree,[s,d]=local(tree),where='Baum bei '+[s,d]
    assert.ok(['Maple1','Maple3'].includes(tree.species)&&tree.height>4)
    assert.ok(d<-(s<497?6.27:4.94)||d>(s<121?6.67:7.36),where)
    assert.ok(world.clearBox(x,z,0,.23,.23,tree.height),where)
    assert.ok(!cell.emmishofenPlots.some(p=>p.roadway&&contains(p.p,x,z)),where)
    for(const {kind,p:[[a,b],[u,v]]} of cell.roads) {
      const dx=u-a,dz=v-b
      const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)))
      assert.ok(Math.hypot(x-a-t*dx,z-b-t*dz)>widths[kind]/2+.32,where+' '+kind)
    }
  }
  for(const remove of release) remove()
  assert.equal(world.cells.size,0)
  for(const s of [402.51,424.42,473.49,527.83])
    assert.ok(grove.some(p=>Math.abs(local(p)[0]-s)<2&&local(p)[1]<-9.5))
})

test('Bernrain – Sicht zum Kirchturm und freie Vorplätze von St. Stefan und Klinik',()=>{
  for(const tree of grove) {
    const [s,d]=local(tree)
    assert.ok(!(d>0&&d<22&&s>151&&s<171))
    assert.ok(!(d>0&&d<15&&s>178&&s<188))
    assert.ok(!(d< -6&&d> -14&&s>221&&s<229))
    if(s>235&&s<275&&d<0&&d> -13)assert.ok(tree.slender&&tree.height<7.5)
  }
  const [u,v]=at(161.32,16.03)
  for(const s of [0,50]) {
    const [x,z]=at(s,2.15),dx=u-x,dz=v-z
    const start=terrain(x,z)+2,end=terrain(u,v)+32
    for(const tree of grove) {
      const [a,b]=tree
      const t=((a-x)*dx+(b-z)*dz)/(dx*dx+dz*dz)
      if(t<=0||t>=1)continue
      const width=tree.height*(tree.slender?.22:.45)
      if(Math.hypot(x+t*dx-a,z+t*dz-b)<width)
        assert.ok(terrain(a,b)+tree.height<start+t*(end-start),'Blick ab '+s+' bei '+local(tree))
    }
  }
})
