import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene, Raycaster, Vector3 } from 'three'
import { buildings, schuetzen34, kreisel, bruecken, bahnhof, country } from '../src/area.js'
import { hall } from '../src/bahnhofStreet.js'
import { elevation } from '../src/landmarks.js'
import { createIndex } from '../src/spatial.js'
import { CollisionWorld } from '../src/collision.js'
import { neighbourhood, registerObstacles } from '../src/neighbourhood.js'
import { conform } from '../src/conform.js'
import { terrain, foundation } from '../src/terrain.js'
import { UNUS } from '../src/unusSite.js'
import { floorHeight, alignVehicle, wheelHeight } from '../src/roadSurface.js'
import { groundTile, releaseGround } from '../src/groundTiles.js'
import { CAR, SCOOTER, WORLD } from '../src/config.js'

const index=createIndex()
const custom=buildings.filter(b=>b.frontage||b.site||b===hall||b.solar)
const cell=(buildings=[],streetObjects=[])=>({buildings,streetObjects,paint:[],signs:[],trees:[],lamps:[]})
const down=new Vector3(0,-1,0)
const close=(a,b,where,tol=.001)=>assert.ok(Math.abs(a-b)<tol,where+' '+a+' / '+b)
function build(c,lod=0) {
  const work=neighbourhood(c,lod)
  let result
  do {result=work.next()} while(!result.done)
  const b=result.value,mesh=b.flush(new Scene())
  conform(mesh,b.anchors)
  return mesh
}
function hits(mesh,x,z,h) {
  return new Raycaster(new Vector3(x,h,z),down).intersectObject(mesh)
}

test('Alle individuellen Standorte behalten Sockel, endliche Geometrie und Kollisionsbezug in allen Detailstufen',()=>{
  const world=new CollisionWorld()
  assert.equal(custom.filter(b=>b.site).length,8)
  assert.ok(custom.length>=263)
  let steps=0
  for(const b of custom) {
    const c=cell([b]),remove=registerObstacles(c,world)
    const p=b.frontage?.footprint??b.p,h=foundation(b)
    const id=b.egid??b.frontage?.id??p[0].join()
    const objects=new Set([...world.cells.values()].flat())
    const solid=[...objects].find(o=>o.p===p)
    if(b===schuetzen34) assert.equal(solid,undefined,'Kein geschlossener Block im begehbaren Haus')
    else assert.equal(solid?.anchor,h,id)
    if(!b.frontage?.base) {
      for(let i=0;i<p.length;i++) {
        const [x,z]=p[i],[u,v]=p[(i+1)%p.length]
        const n=Math.ceil(Math.hypot(u-x,v-z)/.5)
        for(let j=0;j<n;j++) assert.ok(terrain(x+(u-x)*j/n,z+(v-z)*j/n)>b.foot,id)
      }
    }
    for(const lod of [0,1,2]) {
      const mesh=build(c,lod),g=mesh.geometry
      for(const attr of Object.values(g.attributes)) {
        assert.equal(attr.count,g.attributes.position.count,id)
        assert.ok(attr.array.every(Number.isFinite),id)
      }
      if(!lod) for(const s of b.frontage?.solids??[]) {
        const obj=[...objects].find(o=>o.p===s.p&&o.top===s.top)
        if(s.local) assert.equal(obj.anchor,undefined,id)
        if(!s.foot) continue
        const [x,z]=s.p.reduce(([x,z],[a,b])=>[x+a/4,z+b/4],[0,0])
        const top=obj.anchor+obj.top
        assert.ok(obj.step && country.inside(x,z),id)
        const hit=hits(mesh,x,z,top+.025)[0]
        close(hit?.point.y,top,id)
        steps++
      }
      g.dispose()
    }
    remove()
    assert.equal(world.cells.size,0,id)
  }
  assert.ok(steps>=137)
})

test('Schützenstrasse 34 – Treppen sind begehbar und Hecken reichen bis ins Gelände',()=>{
  const {point}=schuetzen34.site,c=cell([schuetzen34])
  const world=new CollisionWorld(),remove=registerObstacles(c,world)
  const hedges=[[22.3,-5.85,44.2,.68,.66],[46.28,21.45,.78,6.8,.86],[40.42,14.25,8.55,.86,.88],
    [5.05,25.8,.78,22,1.26],[5.8,40.7,1.36,6.9,1.25],[-1.23,4.75,.72,10.5,.72]]
  for(const lod of [0,1,2]) {
    const mesh=build(c,lod)
    if(!lod) for(const [u,v,du,dv,count] of [[-.15,10.62,-.30,0,3],[44.77,10.53,.30,0,3],[25.72,37.24,0,2.14/6,6]]) {
      const approach=point(u+du*count,v+dv*count)
      let previous=terrain(...approach),y=0
      for(let i=count-1;i>=0;i--) {
        const [x,z]=point(u+du*i,v+dv*i)
        const top=terrain(x,z)+floorHeight(x,z,y)
        assert.ok(top>previous && top-previous<.22,[u,v,i,top-previous].join())
        const rise=count===3?.32:.82
        close(top,UNUS.y+.32-rise*(i+.5)/count,[u,v,i],.002)
        const pos={x,z,y:y-.01}
        assert.ok(world.resolve(pos,y,{y:-.1},true))
        close(pos.y+terrain(pos.x,pos.z),top,[u,v,i])
        close(Math.hypot(pos.x-x,pos.z-z),0,[u,v,i])
        y=pos.y
        previous=top
      }
    }
    for(const [u,v,w,d,rise] of hedges) for(let t=-.48;t<.49;t+=.08) {
      const [x,z]=point(u+(w>d?t*w:0),v+(d>w?t*d:0))
      const y=terrain(x,z)
      const obj=world.nearby({x,z}).find(o=>o.top===rise&&o.anchor===undefined)
      assert.ok(obj && !world.clearBox(x,z,0,.05,.05,.2))
      const bottom=new Raycaster(new Vector3(x,y-.09,z),new Vector3(0,1,0),0,.095).intersectObject(mesh)
      assert.ok(bottom.length,[lod,u,v,t].join())
    }
    mesh.geometry.dispose()
  }
  remove()
})

test('Thai Express – Beton, Fussweg und Parkfelder haben keine zweite Fahrfläche',()=>{
  const thai=custom.find(b=>b.egid==='665390'),mesh=build(cell([thai]))
  const f=elevation(thai.p[0],thai.p[2])
  const tiles=new Map()
  const ctx=new Proxy({}, {get(o,k) {
    if(k==='createImageData') return (w,h)=>({data:new Uint8ClampedArray(w*h*4)})
    if(k==='createPattern') return ()=>({setTransform(){}})
    if(k==='createRadialGradient') return ()=>({addColorStop(){}})
    return o[k]??(()=>{})
  }})
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  globalThis.Path2D=class {}
  globalThis.DOMMatrix=class {scale(){return this}}
  try {
    for(let u=1;u<=19;u+=.75) for(const v of [3.2,4.88,5.98,7.5]) {
      const [x,z]=f.point(u,v),y=terrain(x,z)+floorHeight(x,z)
      const c=index.cell(Math.floor(x/WORLD.chunk),Math.floor(z/WORLD.chunk))
      if(!tiles.has(c)) {
        const tile=groundTile(c)
        tile.updateMatrixWorld()
        tiles.set(c,tile)
      }
      close(hits(tiles.get(c),x,z,y+1)[0]?.point.y,y,[u,v])
      assert.ok(!hits(mesh,x,z,y+.8).some(h=>h.point.y>y+.002 && h.face.normal.y>.9),[u,v].join())
    }
    for(const [x,z,yaw,model] of [[340.2,51.4,-Math.PI/2,SCOOTER],[338.62,52.69,-1.1,CAR],[345,51,0,CAR]]) {
      const vehicle={position:{x,y:0,z},yaw}
      alignVehicle(vehicle,model)
      for(const u of model===SCOOTER?[0]:[-model.halfTrack,model.halfTrack]) for(const v of [-model.wheelbase/2,model.wheelbase/2]) {
        const a=x+u*Math.cos(yaw)+v*Math.sin(yaw),b=z-u*Math.sin(yaw)+v*Math.cos(yaw)
        const dz=wheelHeight(vehicle,{x:u,z:v},model.tyreRadius)-model.tyreRadius
        close(vehicle.contact+u*Math.tan(vehicle.bank)-v*Math.tan(vehicle.pitch)+dz,terrain(a,b),[x,z])
      }
    }
  } finally {
    delete globalThis.document
    delete globalThis.DOMMatrix
    delete globalThis.Path2D
    for(const tile of tiles.values()) releaseGround(tile)
    mesh.geometry.dispose()
  }
})

test('Dreispitz, Bärenplatz, Bahnhof und Brückenstrasse – Strahl trifft die berechnete Standhöhe',()=>{
  const park=elevation(kreisel.main.at(0),kreisel.main.at(kreisel.main.length))
  const objects=[...index.cells.values()].flatMap(c=>c.streetObjects??[])
  const points=[]
  for(let i=0;i<20;i++) {
    points.push([park.point(26.5+i*3,22.6),.64],[kreisel.platform.point(31+i*2.4,.85),.16],
      [bruecken.at(151+i*1.5,-4.7)],[bahnhof.point(283.33+i*.5,-8.8)])
  }
  const meshes=new Map()
  for(const [q,rise] of points) {
    const [x,z]=q,offset=rise??floorHeight(x,z),y=terrain(x,z)+offset
    assert.ok(offset>0,q.join())
    const nearby=objects.filter(o=>o.solids?.some(s=>s.step&&s.top===rise&&s.p.some(p=>Math.hypot(p[0]-x,p[1]-z)<70)))
    const subset=rise?nearby:[...index.cells.values()].filter(c=>Math.abs(c.left+32-x)<80&&Math.abs(c.top+32-z)<80)
      .flatMap(c=>c.streetObjects??[])
    const key=rise??[Math.floor(x/32),Math.floor(z/32)].join()
    if(!meshes.has(key)) meshes.set(key,build(cell([],subset)))
    const hitsHere=hits(meshes.get(key),x,z,y+.02)
    assert.ok(hitsHere.some(h=>Math.abs(h.point.y-y)<.001),[q,offset,hitsHere.map(h=>h.point.y-y)].join())
  }
  for(const mesh of meshes.values()) mesh.geometry.dispose()
})
