import test from 'node:test'
import assert from 'node:assert/strict'
import { CatmullRomCurve3, Vector3 } from 'three'
import { kreisel, buildings, roads, project } from '../src/area.js'
import { dreispitzFootprints, dreispitzWorld, dreispitzLocal } from '../src/dreispitzSite.js'
import { dreispitzColliders } from '../src/dreispitzCollision.js'
import { createIndex } from '../src/spatial.js'
import { elevation } from '../src/landmarks.js'
import { registerObstacles } from '../src/neighbourhood.js'
import { CollisionWorld, contains } from '../src/collision.js'
import { Car } from '../src/car.js'
import { terrain, foundation } from '../src/terrain.js'

const {park,school,south,approach,lane,drive,sand,segments}=kreisel.dreispitz
const index=createIndex(),world=new CollisionWorld()
for(const cell of index.cells.values()) registerObstacles(cell,world)

test('Dreispitz – Kartenanschlüsse und individuelle Häuser bleiben eindeutig',()=>{
  for(const segment of segments) assert.ok(roads.includes(segment)&&!kreisel.segments.has(segment))
  assert.deepEqual(park.points.at(-1),school.points.at(-2))
  assert.deepEqual(south.points.at(-2),drive.points[0])
  assert.ok(school.points.some(p=>String(p)===String(approach.points[0])))
  assert.ok(park.points.some(p=>String(p)===String(sand.points[0])))
  for(const id of ['ceha','parkhaus','gartenhaus','villa','schulhaus','post','bandSued','parkhof','kern']) {
    const matches=buildings.filter(h=>h.frontage?.id===id&&['Dreispitz','Löwenkreisel–Bärenkreisel'].includes(h.frontage.street))
    assert.equal(matches.length,1,id)
    const h=matches[0]
    assert.equal([...index.cells.values()].filter(c=>c.buildings.includes(h)).length,1)
    for(const s of h.frontage.solids) if(s.fraction===1) {
      const n=h.frontage.solids.filter(o=>o.foot===s.foot).length
      const rise=(foundation(h)+s.top-terrain(...s.foot))/n
      assert.ok(rise>0&&rise<.22,id+' '+rise)
    }
  }
})

test('Das begehbare Dreispitz ersetzt den alten Baukörper und folgt der Front an der Pestalozzistrasse',()=>{
  const p=dreispitzFootprints[0].map(project)
  assert.deepEqual(p[0],project([935.11,345.97]))
  assert.deepEqual(dreispitzWorld(0,0),p[0])
  const [u,v]=dreispitzLocal(...p[9])
  assert.ok(Math.abs(u-37.77)<.01&&Math.abs(v)<1e-6)
  for(const [i,x,z] of [[2,22.7,-46.1],[3,22.7,-56.2],[4,47.7,-56.2]]) {
    const [a,b]=dreispitzLocal(...p[i])
    assert.ok(Math.hypot(a-x,b-z)<.25)
  }
  for(const cell of index.cells.values()) {
    assert.ok(!cell.buildings.some(b=>b.frontage?.id==='zentrum'||String(b.p[0])===String(p[0])))
  }
  // Die Kartenabschnitte dürfen vor dem Laden des eigenen Modells weder
  // den Saal noch die Treppen mit dem alten Mobiliar versperren.
  const obstacles=([x,z])=>world.nearby({x,z}).filter(o=>contains(o.p,x,z))
  for(const [x,z] of [[15,-15],[34,-22],[35,-51]]) assert.equal(obstacles(dreispitzWorld(x,z)).length,0)
  for(const s of [140,144,171,176]) assert.equal(obstacles(school.at(s,-7.41)).length,0)
  assert.equal(obstacles(school.at(174,-6.46)).length,0)
  for(const s of [113.4,116.7,120]) assert.ok(obstacles(school.at(s,-6.56)).some(o=>o.top===9.3))
})

function clear(arm,l,r,d,w=1.06,h=2.31) {
  const name=Object.keys(kreisel.dreispitz).find(key=>kreisel.dreispitz[key]===arm)??'Parking'
  for(let i=l;i<=r;i+=.25) {
    const [x,z]=arm.at(i,d),[u,v]=arm.at(i+.05,d)
    assert.ok(world.clearBox(x,z,Math.atan2(u-x,v-z),w,h,1.82),[name,i,d].join())
  }
}

test('Fahrspuren, Seitenstrassen, Trottoirs und Gassen zwischen den Parkreihen sind frei',t=>{
  const hall=dreispitzColliders(world)
  t.after(()=>hall.dispose())
  for(const side of [-1,1]) {
    clear(park,13,202,side*1.97)
    clear(school,13,191,side*2.02)
    clear(south,13,87,side*2.38)
  }
  clear(sand,0,24,0)
  clear(approach,0,24,0)
  clear(drive,0,42,0)
  clear(lane,3.5,72,0)
  clear(park,24,190,5.1,.32,.32)
  for(const s of [82.4,90]) clear({at:d=>park.at(s,d)},6.4,11.3,0,.34,.34)
  clear(park,122,190,-5.1,.32,.32)
  clear(school,24,184,4.91,.32,.32)
  clear(school,24,184,-4.91,.32,.32)
  clear(south,24,88,-6.1,.32,.32)
  const lot=elevation(lane.points[1],lane.points[5])
  for(const x of [14,30,46]) clear({at:d=>lot.point(x,d)},3,32,0)
  for(let j=0;j<7;j++) clear({at:x=>lot.point(x,10.31+2.62*j)},59,64.65,0)
})

function route(back) {
  const axis=elevation(school.at(0),school.at(35))
  const circle=angle=>axis.point(9.45*Math.cos(angle),9.45*Math.sin(angle))
  const ring=back?[circle(-1.25),circle(-.78),circle(-.39)]:
    Array.from({length:11},(_,i)=>circle(.51+i*.38))
  const side=back?-1:1
  const along=(arm,d,list)=>list.map(s=>arm.at(s,d*side))
  const a=along(park,-2,[10,16,21,30,60,90,120,152,171,180,186,191,196,199])
  const b=along(school,2.05,[187,181,142,100,80,58,40,24])
  b.push(...along(school,2.58,[19,16,13]))
  const c=along(south,-2.53,[14,20,27,34,44,52,74,85])
  const points=back?[...c.reverse(),...ring,...b.reverse(),...a.reverse()]:[...a,...b,...ring,...c]
  const curve=new CatmullRomCurve3(points.map(([x,z])=>new Vector3(x,0,z)))
  return curve.getSpacedPoints(Math.ceil(curve.getLength()*4))
}

test('Sportwagen fährt vom Löwenplatz über die Parkspitze und den Bärenplatz bis zum Parkhof und zurück',()=>{
  for(const back of [false,true]) {
    const car=new Car(),p=car.position,path=route(back)
    p.copy(path[0])
    car.yaw=Math.atan2(p.x-path[4].x,p.z-path[4].z)
    let i=0
    for(let step=0;step<4200&&i<path.length-3;step++) {
      while(i+1<path.length&&p.distanceTo(path[i+1])<p.distanceTo(path[i])) i++
      const t=path[Math.min(i+14,path.length-1)]
      const turn=car.yaw-Math.atan2(p.x-t.x,p.z-t.z)
      car.update(1/30,{gas:car.speed<4.68,steer:Math.max(-1,Math.min(1,Math.sin(turn)*3.9))},world)
      assert.ok(car.speed>0&&p.distanceTo(path[i])<1.28,[back,i,p.x,p.z,car.speed].join())
    }
    assert.ok(i>=path.length-3)
  }
})
