import {test} from 'node:test'
import assert from 'node:assert/strict'
import clipping from 'polygon-clipping'
import {Ray,Vector3} from 'three'
import {box,signedArea} from '../scripts/seams.mjs'
import {WORLD} from '../src/config.js'
import {buildings,gradingBuildings,project,shop,canopy,country,roads,trees} from '../src/area.js'
import district from '../src/district.json' with {type:'json'}
import {doldenFootprints,doldenCut,doldenPaving} from '../src/doldenSite.js'
import {haldenFootprints,haldenCuts} from '../src/haldenSite.js'
import {unusFootprints,unusCuts} from '../src/unusSite.js'
import {egelseeFootprints,egelseeCuts} from '../src/egelseeSite.js'
import {hall,roadsideTrees} from '../src/bahnhofStreet.js'
import {widths} from '../src/markings.js'
import {foundation} from '../src/terrain.js'
import {drawBuildings} from '../src/neighbourhood.js'
import {NeighbourhoodBatch} from '../src/buildingSurfaces.js'

const surveyed=buildings.filter(b=>b.surveyLevel!==undefined)
const shape=p=>({p,bounds:box(p)})

test('Beide CityGML-Kacheln reichen bis zum Spielrand und lassen alle individuellen Modelle stehen',()=>{
  assert.equal(district.radius,WORLD.radius)
  assert.equal(surveyed.length,1076)
  assert.equal(district.replaced.length,1249)
  assert.equal(new Set(district.replaced.map(String)).size,district.replaced.length)
  const retained=new Set(buildings)
  const removed=new Set(district.replaced.map(p=>String(p.map(project))))
  for(const b of gradingBuildings) {
    assert.equal(retained.has(b),!removed.has(String(b.p)))
    if(b.site||b.frontage||b.v||b.seam||b===hall) assert.ok(retained.has(b))
  }
  const rings=new Set()
  let triangles=0,west=0,east=0
  for(const [i,b] of surveyed.entries()) {
    const m=district.models[i]
    assert.deepEqual(b.p,m.p.map(project))
    const [l,t,r,d]=box(m.p),radius=Math.hypot((l+r)/2,(t+d)/2)
    assert.ok(radius<=WORLD.radius)
    rings.add(Math.floor(radius/100))
    if(l< -900) west++
    if(r>900) east++
    assert.equal(country.clipBuilding(b)[0],b)
    assert.ok(!b.site && !b.frontage && b.eave>0)
    assert.equal(b.facades.length,b.p.length)
    assert.equal(b.h,Math.max(...b.v.map(q=>q[1])))
    assert.ok(b.facades.every(Number.isFinite))
    assert.ok(b.v.every(q=>q.every(Number.isFinite)))
    for(const indices of [b.wall,b.roof]) {
      assert.ok(indices.length && indices.length%3===0 && indices.every(k=>b.v[k]))
      triangles+=indices.length/3
    }
  }
  assert.equal(triangles,58064)
  for(let i=2;i<=9;i++) assert.ok(rings.has(i))
  assert.ok(west && east)
})

test('Keine neue Wand schneidet eine Fahrbahn, einen Weg oder einen geschützten Grundriss',()=>{
  const protectedAreas=[shop.p,canopy.p,doldenCut,...doldenPaving.map(a=>a.p),...haldenCuts,...egelseeCuts,...unusCuts,
    ...doldenFootprints.concat(haldenFootprints,egelseeFootprints,unusFootprints).map(p=>p.map(project)),
    ...buildings.filter(b=>b.surveyLevel===undefined).map(b=>b.p)].map(shape)
  for(const {kind,p:[[x,z],[u,v]]} of roads) {
    const angle=Math.atan2(v-z,u-x)
    const a=Math.sin(angle)*widths[kind]/2,b=-Math.cos(angle)*widths[kind]/2
    protectedAreas.push(shape([[x+a,z+b],[u+a,v+b],[u-a,v-b],[x-a,z-b]]))
  }
  for(const [x,z] of trees.concat(roadsideTrees))
    protectedAreas.push(shape([[x-.22,z-.22],[x+.22,z-.22],[x+.22,z+.22],[x-.22,z+.22]]))
  for(const {p,egid} of surveyed) {
    const [l,t,r,d]=box(p)
    for(const other of protectedAreas) {
      const [x,z,u,v]=other.bounds
      if(x>=r||z>=d||u<=l||v<=t) continue
      const overlap=clipping.intersection([p],[other.p]).reduce((s,[q])=>s+Math.abs(signedArea(q)),0)
      assert.ok(overlap<=.01,egid+' bei '+p[0]+' überlappt um '+overlap+' m²')
    }
  }
})

test('Wände reichen bis zum Sockelfuss und gemeinsame Dachkanten bleiben auf gleicher Höhe',()=>{
  const joints=new Map()
  let count=0
  for(const b of surveyed) {
    const h=foundation(b)
    const batch=new NeighbourhoodBatch()
    batch.anchors=[]
    for(const _ of drawBuildings(batch,{buildings:[b]},1)) {}
    assert.equal(batch.anchors.length,1)
    assert.equal(batch.anchors[0].y,h)
    assert.equal(batch.anchors[0].building,false)
    let low=Infinity,high=-Infinity
    for(let i=1;i<batch.positions.length;i+=3) {
      const y=batch.positions[i]+h
      low=Math.min(low,y)
      high=Math.max(high,y)
    }
    assert.ok(Math.abs(low-b.foot)<.001 && Math.abs(high-h-b.h)<.001,String(b.egid))
    for(const k of new Set(b.roof)) {
      const [x,y,z]=b.v[k],key=x+','+z
      const level=y+b.surveyLevel
      if(!joints.has(key)) joints.set(key,[])
      for(const q of joints.get(key)) if(q.b!==b && Math.abs(level-q.level)<.015) {
        assert.ok(Math.abs(h+y-q.y)<.016,key)
        count++
      }
      joints.get(key).push({level,y:h+y,b})
    }
  }
  assert.equal(count,805)
})

test('Fenster, Türglas und Vordächer treffen auf die sichtbare Wand, auch an gestuften Fassaden',()=>{
  const ray=new Ray(),hit=new Vector3()
  let panes=0,awnings=0,bernrain=0
  for(const b of surveyed) {
    const batch=new NeighbourhoodBatch()
    batch.anchors=[]
    let points
    batch.triangles=(vertices,indices)=>{
      if(indices===b.wall) points=vertices.map(q=>new Vector3(...q))
    }
    function check(x,y,z,angle,width,height,offset) {
      const ox=Math.sin(angle),oz=Math.cos(angle)
      ray.direction.set(-ox,0,-oz)
      for(const d of [-width/2,0,width/2]) for(const dy of height?[-height/2,0,height/2]:[0]) {
        ray.origin.set(x+d*oz,y+dy,z-d*ox)
        let backed=false
        for(let i=0;i<b.wall.length;i+=3) {
          const a=points[b.wall[i]],c=points[b.wall[i+1]],f=points[b.wall[i+2]]
          if(ray.intersectTriangle(a,c,f,false,hit) && Math.abs(ray.origin.distanceTo(hit)-offset)<.06) {
            backed=true
            break
          }
        }
        assert.ok(backed,'Fehlende Wand bei '+[x,y,z])
      }
    }
    batch.glass=(x,y,z,w,h,color,angle)=>{
      panes++
      if(b.finish?.street==='Bernrainstrasse') bernrain++
      check(x,y,z,angle,w,h,w===1.16?.1:.08)
    }
    batch.box=(x,y,z,w,h,depth,color,angle)=>{
      if(w!==2.2 || h!==.13 || depth!==.83) return
      awnings++
      check(x,y,z,angle+Math.PI,1.6,0,.32)
    }
    for(const _ of drawBuildings(batch,{buildings:[b]},0)) {}
  }
  // Die zehn individuell gegliederten Fassaden ersetzen 294 generische
  // Scheiben und 27 Standardvordächer. Auch deren neues Glas wird geprüft.
  assert.equal(bernrain,275)
  assert.equal(panes-bernrain,32432-294)
  assert.equal(awnings,1833-27)
})
