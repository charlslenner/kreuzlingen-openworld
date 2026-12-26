import test from 'node:test'
import assert from 'node:assert/strict'
import { Group } from 'three'
import { bahnhof } from '../src/area.js'
import { passages } from '../src/passages.js'
import { terrain } from '../src/terrain.js'
import { NeighbourhoodBatch } from '../src/buildingSurfaces.js'
import { fittings } from '../src/bahnhofDetails.js'
import { bahnhofRails, tracks, across, sleepers, frogs, shoulder, railway } from '../src/bahnhofRails.js'
import { portals, wireSpans } from '../src/bahnhofWire.js'

test('Vier Gleisachsen am Empfangsgebäude, Weichen auf den Ring- und Ausfahrtsseiten',()=>{
  const lines=bahnhofRails.map(r=>String(r.p.map(bahnhof.local)))
  assert.equal(new Set(lines).size,lines.length)
  for(const line of bahnhof.rails) assert.ok(lines.includes(String(line)))
  for(const s of [-48,-30,0,53.4,120,160,167.99]) {
    const d=across(s).map(e=>e.at(s))
    assert.equal(d.length,4)
    assert.ok(d[0]-26.9>shoulder&&d[1]+shoulder<35.15)
    assert.ok(d[2]-shoulder>42.5&&d[3]-d[2]>4)
  }
  for(const s of [-132,235,315]) assert.ok(across(s).length>4)
  for(const edge of tracks) {
    for(const s of [edge.a,(edge.a+edge.b)/2,edge.b]) {
      const gauge=(edge.offset(s,.7535)-edge.offset(s,-.7535)-.072)/edge.scale
      assert.ok(Math.abs(gauge-1.435)<.004,'Spurweite '+[s,gauge])
    }
    for(const next of tracks.filter(e=>e.a===edge.b&&e.d===edge.h))
      for(const d of [-.7535,.7535]) assert.ok(Math.abs(edge.offset(edge.b,d)-next.offset(next.a,d))<1e-7)
  }
  assert.equal(frogs.length,15)
  for(const {p,q,s} of frogs) {
    assert.ok(p!==q&&p.a<s&&s<p.b&&q.a<s&&s<q.b)
    assert.ok(Math.abs(p.offset(s,.7535)-q.offset(s,-.7535))<.001)
  }
})

test('Schwellen bleiben über Knoten fortlaufend, Langschwellen gehören beiden Strängen',()=>{
  const ties=[...sleepers()]
  assert.ok(ties.length>3000)
  for(const edge of tracks) {
    const parts=ties.filter(t=>t.set.includes(edge))
    assert.ok(parts.length>5)
    for(let i=1;i<parts.length;i++) {
      const a=parts[i-1],b=parts[i],gap=(b.s-a.s)*edge.scale
      // Zusätzlich zur Schräglage verschiebt sich an der ersten
      // gemeinsamen Schwelle die Phase um höchstens fünf Zentimeter.
      assert.ok(Math.abs(gap-.625)<.05,'Schwellenabstand '+[a.s,b.s,gap])
      if(a.edge===b.edge) assert.ok(Math.abs(b.arc-a.arc-a.edge.spacing)<1e-6)
    }
    if(edge.next&&!edge.next.start)
      assert.ok(Math.abs(edge.arc+edge.length-edge.next.arc)<1e-8)
  }
  for(const {p,q,s} of frogs) {
    const long=ties.filter(t=>Math.abs(t.s-s)<.75&&t.set.includes(p)&&t.set.includes(q))
    assert.ok(long.length>=2&&long.every(t=>t.hi-t.lo>3.7))
  }
})

test('Eine Portalreihe über 53,4 und 315 m, kein Mast in Rampen oder Gleisachsen',()=>{
  const wires=[...wireSpans(tracks)]
  for(const u of [53.4,315]) assert.equal(portals.filter(p=>Math.abs(p.s-u)<.2).length,1)
  for(const {s,foot,north} of portals) for(const d of [foot,north]) {
    const [x,z]=bahnhof.point(s,d)
    for(const edge of across(s)) assert.ok(Math.abs(edge.at(s)-d)>1.7,'Mast '+[s,d])
    assert.ok(d>27||s< -48||s>215)
    assert.ok(d<35||d>42.5||s< -48||s>168)
    for(const path of passages.filter(p=>['Bahnhof','Gleisquerung West'].includes(p.name)))
      for(const f of path.sections) assert.ok(Math.hypot(x-f.x,z-f.z)>path.w+.5,'Portal '+[s,d])
  }
  for(const edge of tracks) {
    let next=Math.max(edge.a,portals[0].s)
    for(const {a,b,h,k} of wires.filter(w=>w.edge===edge)) {
      assert.ok(Math.abs(a-next)<1e-6&&b>a&&b-a<6.81)
      assert.ok(Math.min(h,k)>6.5&&Math.max(h,k)<=7.021)
      next=b
    }
    assert.ok(Math.abs(next-Math.min(edge.b,portals.at(-1).s))<1e-6)
  }
})

test('Durchgehende Laufflächen im 64-m-Raster und endliche Geometrie über alle Detailstufen',()=>{
  const cells=new Map()
  function owner(x,z) {
    const key=[Math.floor(x/64),Math.floor(z/64)].join()
    if(!cells.has(key)) cells.set(key,{})
    return cells.get(key)
  }
  const {bar,finish}=fittings(owner)
  railway(owner,bar,()=>{})
  finish()
  const samples=[53.4,315]
  for(const e of across(100)) {
    const [x,z]=bahnhof.point(0,e.at(0)),[u,v]=bahnhof.point(165,e.at(165))
    for(const [a,b] of [[x,u],[z,v]]) {
      for(let t=Math.ceil(Math.min(a,b)/64)*64;t<Math.max(a,b);t+=64) {
        const s=(t-a)*165/(b-a)
        samples.push(s-.01,s+.01)
      }
    }
  }
  assert.ok(samples.length>=18)
  let previous=Infinity
  for(const lod of [0,1,2]) {
    let instances=0
    const heads=[]
    for(const cell of cells.values()) {
      const batch=new NeighbourhoodBatch(),scene=new Group()
      for(const part of cell.streetObjects??[]) {
        const p=batch.positions,start=p.length
        part.draw(batch,lod)
        if(!part.absolute) continue
        for(let i=start;i<p.length;i+=9) {
          const v=[i,i+3,i+6].map(j=>[p[j],p[j+1],p[j+2]])
          if(!v.every(([x,y,z])=>y-terrain(x,z)>.12)) continue
          heads.push(v.map(([x,,z])=>bahnhof.local([x,z])))
        }
      }
      batch.flush(scene)
      for(const build of cell.details??[]) build(scene,lod)
      for(const mesh of scene.children) {
        for(const a of Object.values(mesh.geometry.attributes)) assert.ok(a.array.every(Number.isFinite))
        if(mesh.isInstancedMesh) {
          assert.ok(mesh.instanceMatrix.array.every(Number.isFinite))
          instances+=mesh.count
          mesh.dispose()
          mesh.material.dispose()
        }
        mesh.geometry.dispose()
      }
    }
    for(const s of samples) {
      const hit=heads.filter(t=>t.some(([u])=>u<=s)&&t.some(([u])=>u>s))
      for(const edge of across(s)) for(const side of [-.7535,.7535]) {
        const found=hit.filter(t=>t.every(([u,d])=>Math.abs(edge.offset(u,side)-d)<.044))
        assert.equal(found.length,2,'Lauffläche '+[lod,s,edge.at(s),side])
      }
    }
    assert.ok(instances>0&&instances<previous)
    previous=instances
  }
})
