import test from 'node:test'
import assert from 'node:assert/strict'
import { project, buildings, centre } from '../src/area.js'
import data from '../src/area.json' with {type:'json'}
import { DOLDEN, doldenFootprints, doldenCut, doldenCoreCut, doldenLocal, doldenWorld as at } from '../src/doldenSite.js'
import { WORLD, CAR } from '../src/config.js'
import { createIndex } from '../src/spatial.js'
import { terrain, datum } from '../src/terrain.js'
import { groundGeometry } from '../src/terrainMesh.js'
import { surfaceType } from '../src/surfaceType.js'
import { CollisionWorld, contains } from '../src/collision.js'
import { registerObstacles } from '../src/neighbourhood.js'

const {chunk:n}=WORLD,index=createIndex()
const cell=([x,z])=>index.cell(Math.floor(x/n),Math.floor(z/n))
const close=(a,b,tolerance=1e-6)=>assert.ok(Math.abs(a-b)<tolerance,[a,b])

test('Freiestrasse 4 · Haus und Attika ersetzen beide Kartenkörper, die Villa bleibt',()=>{
  const p=doldenFootprints[0].map(project),[a,b,c,d]=p
  const sx=a[0]-d[0]+b[0]-c[0],sz=a[1]-d[1]+b[1]-c[1]
  close(DOLDEN.yaw,Math.atan2(-sz,sx))
  at(0,.3).forEach((v,i)=>close(v,(a[i]+b[i]+c[i]+d[i])/4))
  close(DOLDEN.y+datum,406)
  // Amtlicher Adresspunkt, EGID 191973968. Der Eingang liegt im Norden.
  const point=project([2730430.876-data.origin[0],data.origin[1]-1279419.227])
  assert.ok(contains(p,...point))
  assert.ok(Math.hypot(...doldenLocal(...point).map((v,i)=>v-[1.02,-6.155][i]))<1)
  for(const q of doldenFootprints) {
    assert.ok(data.buildings.some(b=>String(b.p)===String(q)))
    assert.ok(!buildings.some(b=>String(b.p)===String(q.map(project))))
  }
  assert.ok(!buildings.some(b=>contains(b.p,...at(0,0))))
  assert.ok(buildings.some(b=>contains(b.p,...at(-30,0))))
  assert.ok(Math.hypot(DOLDEN.x-centre[0],DOLDEN.z-centre[1])<1000)
})

function area(cell,lod) {
  const g=groundGeometry(cell,lod),p=g.attributes.position,k=g.index
  let total=0
  for(let i=0;i<k.count;i+=3) {
    const a=k.getX(i),b=k.getX(i+1),c=k.getX(i+2)
    total+=Math.abs((p.getX(b)-p.getX(a))*(p.getY(c)-p.getY(a))-
      (p.getY(b)-p.getY(a))*(p.getX(c)-p.getX(a)))/2
  }
  g.dispose()
  return total
}

function checkOpening(cut,size) {
  const cells=[...index.cells.values()].filter(c=>c.cuts.includes(cut))
  for(const lod of [0,1,2]) {
    let removed=0
    for(const c of cells) {
      // Die Bahntröge belegen Teile derselben Abschnitte.
      const other=c.cuts.filter(p=>p!==cut)
      removed+=area({...c,cuts:other},lod)-area(c,lod)
    }
    close(removed,size,.0005)
  }
}

test('Rampe, Treppe und Liftschacht bleiben über Abschnittsgrenzen und alle Detailstufen offen',()=>{
  assert.ok(new Set(doldenCut.map(cell)).size>=3)
  checkOpening(doldenCut,5.65*16.34)
  checkOpening(doldenCoreCut,2.8*4.6)
  for(const [u,v] of [[2.028,-5.4],[4.575,-2.85],[2.165,-2.6],[3.975,-1.006]])
    assert.ok(contains(doldenCoreCut,...at(u,v)))
  for(const p of doldenCut) close(terrain(...p),DOLDEN.y-.24,.005)
  for(let z=-10;z<=10;z+=.5) for(let x=-22.9;x<=16.5;x+=.5)
    close(terrain(...at(x,z)),DOLDEN.y-.24,.005)
})

test('Zufahrt · freie Fahrt von der Stichstrasse zum Rampenkopf mit dem ganzen Sportwagen',()=>{
  const world=new CollisionWorld(),release=[]
  for(const c of index.cells.values())
    if(Math.abs(c.left-DOLDEN.x)<180 && Math.abs(c.top-DOLDEN.z)<180)
      release.push(registerObstacles(c,world))
  const route=[[-7.11,-95.85],[-5.56,-90.48],[.5,-64.93],[5.86,-46.6],
    [6.8,-43],[10.34,-35.8],[11.85,-30.06],[11.66,-27]]
  for(let i=1;i<route.length;i++) {
    const [a,b]=at(...route[i-1]),[u,v]=at(...route[i])
    const length=Math.hypot(u-a,v-b),m=Math.ceil(length/.2),yaw=Math.atan2(u-a,v-b)
    let last=terrain(a,b)
    for(let j=0;j<=m;j++) {
      const x=a+(u-a)*j/m,z=b+(v-b)*j/m
      assert.ok(world.clearBox(x,z,yaw,CAR.halfWidth,CAR.halfLength,CAR.height),[x,z])
      assert.equal(surfaceType({x,z,y:0},cell([x,z])),'asphalt')
      assert.ok(Math.abs(terrain(x,z)-last)<.16*length/m)
      last=terrain(x,z)
    }
  }
  for(const done of release) done()
})

test('Hauszugang, Wohnungen, Balkone und Garage verwenden passende Beläge',()=>{
  for(const [u,v,y,kind] of [[1,-11.8,0,'concrete'],[1,-9,0,'concrete'],
    [0,-2,.24,'concrete'],[-10,2,.24,'shop'],[-10,2,3.04,'shop'],
    [-10,5,8.82,'concrete'],[5,2,8.82,'shop'],[10,-18,-1,'asphalt'],
    [0,2,-3.08,'concrete'],[-20,2,-3.08,'concrete'],[18,-1,0,'grass']]) {
    const [x,z]=at(u,v)
    assert.equal(surfaceType({x,y,z},cell([x,z])),kind,[u,v,y])
  }
})
