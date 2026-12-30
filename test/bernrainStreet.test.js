import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { bernrain,project,roads } from '../src/area.js'
import { bernrainStreet } from '../src/bernrainStreet.js'
import { rebstockAxis } from '../src/rebstockStreet.js'
import { NeighbourhoodBatch } from '../src/buildingSurfaces.js'
import { createIndex } from '../src/spatial.js'
import { ChunkManager } from '../src/chunks.js'
import { CollisionWorld } from '../src/collision.js'
import { kerbProfile } from '../src/kerbProfile.js'
import { BODY,HEIGHT } from '../src/player.js'
import { CAR } from '../src/config.js'
import { Car } from '../src/car.js'

const {at,local,nodes,segments}=bernrain
const index=createIndex(),cells=[...index.cells.values()]
const crossings=[12,193,350,567]
const close=(p,q)=>assert.ok(Math.hypot(p[0]-q[0],p[1]-q[1])<1e-6,[p,q].join(' / '))

test('Bernrainstrasse – unveränderter Kreisel, TLM-Kanten und Fahrbahnmarkierungen',()=>{
  const ring=rebstockAxis(roads).circle
  assert.equal(ring.length,23)
  assert.equal(segments.size,32)
  assert.ok(Math.abs(bernrain.length-609.45)<.05)
  for(const r of segments) assert.ok(roads.includes(r)&&!ring.includes(r))
  close(at(0),project([-237.13,336.07]))
  close(at(bernrain.length),project([-440.97,894.44]))
  for(const [s,x,z] of nodes) {
    close(at(s),[x,z])
    for(const d of [-4.3,4.3]) close(local(at(s,d)),[s,d])
  }
  const paint=cells.flatMap(c=>c.paint)
  for(const [i,s] of crossings.entries()) {
    const bars=paint.filter(m=>m.color===0xffd044&&m.width>.42&&Math.hypot(m.x-at(s)[0],m.z-at(s)[1])<4.3)
    for(const k of [-1,1]) assert.equal(bars.filter(m=>Math.sign(local([m.x,m.z])[1])===k).length,i<2?4:3)
  }
  for(const {x,z,color} of paint) if(color===0xe4dfca||color===0xf5f2df) {
    const [s,d]=local([x,z])
    assert.ok(s<6||s>597||Math.abs(d)>4.3,'Doppelte Markierung bei '+[s,d])
  }
  const legends=[...new Set(cells.flatMap(c=>c.legends))]
  for(const s of [171,264,372,496]) {
    const [x,z]=at(s,5.62)
    assert.equal(legends.filter(l=>l.kind==='Weg'&&Math.hypot(x-l.x,z-l.z)<.01).length,1)
  }
  assert.ok(legends.some(l=>l.kind==='STOP'&&Math.abs(local([l.x,l.z])[0]-160.6)<1))
})

test('Drei Detailstufen liefern endliche Puffer und drei beidseitige Signale bleiben eindeutig',()=>{
  const cell={signs:[]},skip=()=>{}
  bernrainStreet(bernrain,()=>cell,skip,skip,skip,project)
  const signals=cell.signs.filter(s=>s.labels[0].name==='Fussgängerstreifen')
  assert.equal(signals.length,3)
  for(const sign of signals) assert.equal(sign.labels.length,2)
  const sizes=[0,1,2].map(lod=>{
    const b=new NeighbourhoodBatch()
    for(const o of cell.streetObjects) o.draw(b,lod)
    assert.equal(b.positions.length,b.colors.length)
    assert.ok(b.positions.every(Number.isFinite)&&b.normals.every(Number.isFinite))
    return b.positions.length
  })
  assert.ok(sizes[0]>sizes[1]&&sizes[1]>sizes[2]&&sizes[2]>0)
})

test('Querungen und Verzweigungen sind offen, Inselköpfe und Randsteine werden wieder freigegeben',()=>{
  const world=new CollisionWorld(),chunks=new ChunkManager(new Scene(),world,{index})
  const plan=([x,z])=>chunks.plan({x,z})
  for(const s of crossings) {
    plan(at(s))
    for(let d=-4.55;d<6.5;d+=.125) {
      const p=at(s,d)
      assert.ok(world.clearBox(...p,0,BODY,BODY,HEIGHT),'Querung bei '+[s,d])
      assert.equal(kerbProfile(world,...p,.32),0)
    }
    for(const dir of [-1,1]) {
      const head=at(s+dir*2.08)
      assert.ok(!world.clearBox(...head,0,.09,.09,HEIGHT))
      assert.ok(world.wheelRise(...head,0,.32)>.1)
    }
  }
  let count=0
  for(const r of roads.filter(r=>r.kind==='minor')) {
    const [a,b]=r.p.slice().sort((p,q)=>Math.abs(local(p)[1])-Math.abs(local(q)[1]))
    const [s,d]=local(a)
    if(Math.abs(d)>.001||s<20||s>590) continue
    count++
    plan(a)
    const len=Math.hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len
    // Am Kirchplatz beginnt die kurze Zufahrt neben der Insel auf der
    // bergwärtigen Fahrspur. Keine Fahrt quer über den erhöhten Kopf.
    for(let t=3.3;t<=Math.min(9,len);t+=.25) {
      const x=a[0]+dx*t,z=a[1]+dz*t
      assert.ok(world.clearBox(x,z,Math.atan2(dx,dz),CAR.halfWidth,CAR.halfLength,CAR.height),'Zufahrt bei '+[s,t])
      for(const q of [-.82,.82]) assert.equal(kerbProfile(world,x+dz*q,z-dx*q,.32),0,'Randstein bei '+[s,t])
    }
  }
  assert.equal(count,14)
  for(const k of [-1,1]) {
    plan(at(117))
    assert.ok(kerbProfile(world,...at(117,k*4.3),.32)>.05)
  }
  plan(at(350))
  assert.ok(!world.clearBox(...at(352.5),0,.12,.12,HEIGHT))
  plan(at(0))
  assert.ok(world.clearBox(...at(352.5),0,.12,.12,HEIGHT))
  chunks.dispose()
  assert.equal(world.cells.size,0)
  assert.equal(world.kerbs.size,0)
})

test('Beide Trottoirs bleiben neben den Häusern und der gemeinsame Veloweg bis zur Bahn frei',()=>{
  const world=new CollisionWorld(),chunks=new ChunkManager(new Scene(),world,{index})
  for(let s=6;s<592;s+=.25) {
    const [x,z]=at(s)
    chunks.plan({x,z})
    for(const k of [-1,1]) {
      if(k<0&&s>=497) continue
      const clear=d=>world.clearBox(...at(s,k*d),0,BODY,BODY,HEIGHT)
      assert.ok([4.72,5.05,5.37,5.68].some(clear),'Trottoir bei '+[s,k])
    }
  }
  chunks.dispose()
  assert.equal(world.cells.size,0)
})

test('Klinik Seeschau – die Zufahrt vor dem Giebel und beide Fussweganschlüsse bleiben frei',()=>{
  const world=new CollisionWorld(),chunks=new ChunkManager(new Scene(),world,{index})
  const junction=[-308.34,544.64],end=[-313.42,570.47],bend=[-314.53,574.92]
  function check(kind,points) {
    const drive=kind==='minor'
    for(let i=1;i<points.length;i++) {
      const a=project(points[i-1]),b=project(points[i])
      assert.ok(roads.some(r=>r.kind===kind&&r.p.some(p=>String(p)===String(a))&&r.p.some(p=>String(p)===String(b))))
      const dx=b[0]-a[0],dz=b[1]-a[1],n=Math.ceil(Math.hypot(dx,dz)*4)
      for(let j=0;j<=n;j++) {
        const x=a[0]+dx*j/n,z=a[1]+dz*j/n
        chunks.plan({x,z})
        assert.ok(world.clearBox(x,z,Math.atan2(dx,dz),drive?CAR.halfWidth+.05:BODY,
          drive?CAR.halfLength+.05:BODY,drive?CAR.height:HEIGHT),'Klinik bei '+local([x,z]))
      }
    }
  }
  check('minor',[[-327.4,539.83],junction,end])
  check('footway',[end,bend,[-305.83,585.58]])
  check('footway',[[-334,569.72],[-328.32,571.2],[-319.4,573.42],bend])
  chunks.dispose()
  assert.equal(world.cells.size,0)
})

test('Sportwagen fährt bergauf und bergab an allen vier Inseln vorbei',()=>{
  const world=new CollisionWorld(),chunks=new ChunkManager(new Scene(),world,{index})
  for(const dir of [1,-1]) {
    const car=new Car(),p=car.position
    const point=s=>at(s,dir*2.36)
    const [x,z]=point(dir>0?2:604)
    p.set(x,0,z)
    const angle=([u,v])=>Math.atan2(p.x-u,p.z-v)
    car.yaw=angle(point(dir>0?4:602))
    let reached=false
    for(let i=0;i<3000;i++) {
      const [s,d]=local([p.x,p.z])
      if(dir>0?s>=604:s<=3) { reached=true;break }
      assert.ok(d*dir>1.6&&d*dir<3,'Fahrspur bei '+[s,d])
      const yaw=angle(point(s+dir*6))
      chunks.plan(p,car.velocity)
      car.update(1/30,{gas:car.speed<40/3.6,steer:Math.max(-1,Math.min(1,3*Math.sin(car.yaw-yaw)))},world,chunks)
      assert.equal(car.impact,0,'Kontakt bei '+[s,d])
    }
    assert.ok(reached,'Fahrt endete bei '+local([p.x,p.z]))
  }
  chunks.dispose()
  assert.equal(world.cells.size,0)
})
