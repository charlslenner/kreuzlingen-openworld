import test from 'node:test'
import assert from 'node:assert/strict'
import { CatmullRomCurve3, Scene, Vector3 } from 'three'
import { buildings, loewen, kreisel, untersee, roads } from '../src/area.js'
import { Player } from '../src/player.js'
import { Car } from '../src/car.js'
import { Scooter } from '../src/scooter.js'
import { ChunkManager } from '../src/chunks.js'
import { CollisionWorld } from '../src/collision.js'
import { createIndex } from '../src/spatial.js'
import { CAR } from '../src/config.js'
import { terrain } from '../src/terrain.js'
import { floorHeight } from '../src/roadSurface.js'
import { NeighbourhoodBatch } from '../src/buildingSurfaces.js'

const {at,segments,arms,exits,ring}=loewen
const index=createIndex()
const houses=buildings.filter(b=>b.frontage?.street==='Löwenstrasse')

test('Löwenstrasse verbindet die bestehenden Endpunkte und ersetzt keine Nachbarstandorte',()=>{
  assert.equal(segments.size,53)
  assert.equal(loewen.circle.length,24)
  for(const r of segments) {
    assert.ok(roads.includes(r))
    assert.ok(!kreisel.segments.has(r)&&!untersee.segments.has(r))
  }
  assert.deepEqual(at(0),[kreisel.fountain.x,kreisel.fountain.z])
  assert.deepEqual(exits[0].point(exits[0].length,0),untersee.surface.at(-1))
  assert.equal(houses.length,36)
  assert.equal(new Set(houses.map(b=>b.frontage.id)).size,36)
  for(const id of ['abschluss','plaza','shell','glasbogen','rosaEcke'])
    assert.equal(buildings.filter(b=>b.frontage?.id===id).length,1,id)
  for(const [street,id] of [['Löwenkreisel–Bärenkreisel','terrasse'],['Unterseestrasse','hochhaus']])
    assert.equal(buildings.filter(b=>b.frontage?.street===street&&b.frontage.id===id).length,1)
  for(const b of houses) {
    assert.equal([...index.cells.values()].filter(c=>c.buildings.includes(b)).length,1)
    const {draw,id,solids}=b.frontage
    for(const s of solids) assert.ok(s.p.flat().every(Number.isFinite)&&s.top>(s.base??0),id)
    let previous=Infinity
    for(const lod of [0,1,2]) {
      const batch=new NeighbourhoodBatch()
      for(const _ of draw(batch,b,lod)) { /* vollständige Detailstufe */ }
      const n=batch.positions.length
      assert.ok(n>0&&n<=previous&&batch.positions.every(Number.isFinite),id)
      previous=n
    }
  }
})

// Vom westlichen Busperron über den Löwenkreisel, beide Fahrspuren und
// den Nationalstrassenkreisel zurück zum östlichen Perron.
function circuit() {
  const main=kreisel.main.at
  const points=[main(51,3.25),main(29,3.25),main(18,3.25),main(13,3.5),
    main(9,5),main(4,8.7),main(-1,9.6),main(-6,7.5),main(-9.4,2),
    main(-8.9,-3.6),at(9,-6.1),at(13,-3.65)]
  const lateral=s=>s<150?2.57:s<180?2.57+(s-150)*.026:s<285?3.35:s<318?3.35-(s-285)*.024:2.56
  for(let s=16;s<=448;s+=3) points.push(at(s,-lateral(s)))
  const end=loewen.length
  for(const [x,z] of [[-11,-4.33],[-7,-7.8],[-2,-10.23],[3,-9.9],[8,-6.63],[10.4,-1.43],
    [9.48,4.27],[5.94,8.68],[.66,10.34],[-5,9.1],[-9,5.86],[-12,3.75]]) points.push(at(end+x,z))
  for(let s=448;s>=16;s-=3) points.push(at(s,lateral(s)))
  points.push(at(13,3.71),at(8,7.22),at(4,9.88),main(12,-4.11),main(17,-3.23),main(30,-3.23),main(51,-3.23))
  const path=new CatmullRomCurve3(points.map(([x,z])=>new Vector3(x,0,z)))
  path.arcLengthDivisions=5000
  return path.getSpacedPoints(Math.ceil(path.getLength()*4))
}

test('Sportwagen und Motorrad fahren vom Bärenplatz um die Nationalstrasse und zurück',()=>{
  const path=circuit()
  for(const bike of [false,true]) {
    const world=new CollisionWorld(),chunks=new ChunkManager(new Scene(),world,{index})
    const {x,z}=path[0],yaw=Math.atan2(x-path[4].x,z-path[4].z)
    const body=bike?new Scooter(world,{x,z,yaw:yaw+Math.PI},{}):new Car()
    if(bike) body.setState('PARKED','PLAYER_DRIVING')
    else {
      body.position.set(x,0,z)
      body.yaw=yaw
    }
    let i=0
    for(let step=0;step<9000&&i<path.length-3;step++) {
      const p=body.position
      while(i+1<path.length&&p.distanceTo(path[i+1])<p.distanceTo(path[i])) i++
      const target=path[Math.min(i+14,path.length-1)]
      const angle=(body.cameraYaw??body.yaw)-Math.atan2(p.x-target.x,p.z-target.z)
      const input={gas:body.speed<5.6,steer:Math.max(-1,Math.min(1,Math.sin(angle)*3.9))}
      chunks.plan(p,body.velocity)
      if(bike) body.update(1/30,input,chunks)
      else body.update(1/30,input,world,chunks)
      assert.ok(body.speed>0&&p.distanceTo(path[i])<1.25,'Spur '+[bike,i,body.speed,p.distanceTo(path[i]),...loewen.local([p.x,p.z])])
      assert.equal(p.y,0)
      assert.ok(Number.isFinite(body.contact))
      if(!bike) for(const u of [-CAR.halfTrack,CAR.halfTrack]) for(const v of [-CAR.wheelbase/2,CAR.wheelbase/2]) {
        const [a,b]=body.point(u,v)
        const travel=body.travel[(v>0?2:0)+(u>0?1:0)]
        const tyre=body.contact+u*Math.tan(body.bank)-v*Math.tan(body.pitch)+travel
        assert.ok(Math.abs(tyre-terrain(a,b))<.012,'Radauflage '+i)
      }
    }
    assert.ok(i>=path.length-3)
    chunks.dispose()
    assert.equal(world.cells.size,0)
  }
})

test('Freie Zufahrten, flache Querungen und Durchfahrt unter dem Shell-Dach',()=>{
  const world=new CollisionWorld(),chunks=new ChunkManager(new Scene(),world,{index})
  function check(point,s,d,w=1.11,l=2.36) {
    const [x,z]=point(s,d),[u,v]=point(s+.01,d)
    chunks.plan({x,z})
    assert.equal(floorHeight(x,z),0)
    assert.ok(world.clearBox(x,z,Math.atan2(u-x,v-z),w,l,1.86),'Hindernis '+[s,d,...loewen.local([x,z])])
  }
  for(const s of [152,227,250,359,435]) for(let d=-5;d<=5;d+=.2) check(at,s,d,.34,.34)
  for(let i=0;i<arms.length;i++) {
    const e=arms[i]
    for(let s=5;s<Math.min(e.length,23);s+=.3) {
      if(i!==3) check(e.point,s,0)
      else for(const k of [-1,1]) check(e.point,s,k*Math.min(2.72,2.72-(s-15)*.08))
    }
  }
  for(const e of exits) for(let s=10;s<e.length;s+=.25) for(const k of [-1,1]) check(e.point,s,2.34*k)
  for(let s=403;s<422;s+=.2) check(at,s,11.78)
  for(const s of [400,421,106,111]) for(let d=3;d<=(s<150?7.4:11.5);d+=.2) check((d,s)=>at(s,d),d,s)
  for(const [s,d] of [[409,13.9],[415,13.9],[355.5,0],[429,0]]) {
    const [x,z]=at(s,d)
    chunks.plan({x,z})
    assert.ok(!world.clearBox(x,z,0,.31,.31,1.4))
  }
  chunks.plan({x:ring[0],z:ring[1]})
  assert.ok(!world.clearBox(...ring,0,.5,.5,1.4))
  chunks.dispose()
})

test('Zu Fuss auf beiden Seiten an Treppen, Baumgruben und Parkfeldern vorbei',()=>{
  const input={axes:()=>({forward:1,right:0})}
  // Seitliche Abstände wechseln an den Einfahrten, am Pavillon und an der Schutzinsel.
  const walks=[
    [[32,6],[215,6],[221,5.94],[230,6],[238,11.86],[243,12.26],[249,7.1],[256,7.1],
      [260,9.15],[318,9.19],[329,6],[442,6]],
    [[32,-8.56],[72,-8.56],[77,-6.16],[87,-6.16],[94,-8.56],[205,-8.56],
      [209,-6.45],[226,-6.45],[233,-8.52],[247,-8.52],[252,-6.62],[257,-8.49],
      [328,-8.56],[332,-6.52],[347,-6.52],[354,-8.59],[394,-8.59],[400,-6.35],[441,-6.35]]
  ]
  for(const knots of walks) {
    const world=new CollisionWorld(),chunks=new ChunkManager(new Scene(),world,{index})
    const points=[]
    for(let i=1;i<knots.length;i++) {
      const [a,d]=knots[i-1],[b,r]=knots[i]
      for(let s=a;s<b;s+=.25) points.push(at(s,d+(r-d)*(s-a)/(b-a)))
    }
    const player=new Player(),[x,z]=points[0]
    player.reset({x,z,yaw:0})
    let i=0
    for(let frame=0;frame<4400&&i<points.length-3;frame++) {
      const p=player.position,dist=([u,v])=>Math.hypot(u-p.x,v-p.z)
      while(i+1<points.length&&dist(points[i+1])<dist(points[i])) i++
      const [u,v]=points[Math.min(i+3,points.length-1)]
      chunks.plan(p)
      player.update(1/30,input,Math.atan2(p.x-u,p.z-v),world)
      assert.ok(dist(points[i])<.48&&player.speed>1,'Fussweg '+loewen.local([p.x,p.z]))
    }
    assert.ok(i>=points.length-3)
    chunks.dispose()
  }
})

