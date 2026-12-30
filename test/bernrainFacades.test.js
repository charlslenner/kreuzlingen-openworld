import test from 'node:test'
import assert from 'node:assert/strict'
import { Color } from 'three'
import { bernrain,buildings,project } from '../src/area.js'
import { NeighbourhoodBatch } from '../src/buildingSurfaces.js'
import { drawBuildings,registerObstacles } from '../src/neighbourhood.js'
import { CollisionWorld } from '../src/collision.js'
import { elevation } from '../src/landmarks.js'
import { streetAt } from '../src/orientation.js'
import { createIndex } from '../src/spatial.js'
import { foundation,terrain } from '../src/terrain.js'
import { WORLD } from '../src/config.js'

const street='Bernrainstrasse',index=createIndex(),cells=[...index.cells.values()]
const tlm=buildings.filter(b=>b.frontage?.street===street&&!b.frontage.id.startsWith('stStefan'))
const gml=buildings.filter(b=>b.finish?.street===street)
const houses=new Map([...tlm,...gml].map(b=>[(b.frontage??b.finish).id,b]))

test('Bernrain – 28 Kartengrundrisse und zehn vermessene Häuser in drei Detailstufen',()=>{
  assert.equal(tlm.length,28)
  assert.equal(gml.length,10)
  assert.equal(houses.size,38)
  assert.deepEqual(Object.fromEntries(gml.map(b=>[b.egid,b.finish.id])),{
    190240770:'redingBernrain',665713:'baechliweg',665718:'seeschauSued',190202336:'schulhausRot',
    400070319:'scheune',665720:'holzhaus',665722:'boeschung',665672:'gartenNord',
    665673:'gartenMitte',665674:'gartenSuedBernrain'
  })
  for(const [id,x,z] of [['gruss',-238.5,346.95],['esprit',-269.86,369.35],
    ['pfarrei',-328.14,395.55],['seeschau',-258.36,599.01],['emmishofen',-377.59,530.88],
    ['schmitten',-382.66,667.26],['hornacker',-360.67,768.87],['hanghaus',-379.68,839.64]])
    assert.deepEqual(houses.get(id).p[0],project([x,z]),id)
  for(const [id,b] of houses) {
    assert.equal(cells.filter(c=>c.buildings.includes(b)).length,1,id)
    assert.ok(!b.site&&(b.finish?b.surveyLevel!==undefined&&!b.frontage:!b.v),id)
    let count=Infinity
    for(const lod of [0,1,2]) {
      const batch=new NeighbourhoodBatch()
      batch.anchors=[]
      for(const _ of drawBuildings(batch,{buildings:[b]},lod)) {}
      const {positions,normals,colors}=batch
      assert.ok(positions.length>0&&positions.length<=count,id)
      assert.ok([positions,normals,colors].every(a=>a.length===positions.length&&a.every(Number.isFinite)),id)
      assert.ok(positions.some((y,i)=>i%3===1&&Math.abs(y-(b.frontage?.top??b.h))<.01),id)
      count=positions.length
    }
  }
})

test('Bernrain – rotes Scheunentor, geschlossener Klinikflügel und Balkone mit Durchgang',()=>{
  const world=new CollisionWorld(),barn=houses.get('scheune'),clinic=houses.get('seeschau'),wood=houses.get('holzhaus')
  const release=registerObstacles({buildings:[barn,clinic,wood],trees:[],lamps:[],signs:[]},world)
  const wall=elevation(barn.p[2],barn.p[3])
  const gate=wall.point(wall.length*.59,.06)
  assert.ok(!world.clearBox(...gate,0,.15,.15,1.85))
  assert.ok(world.clearBox(...wall.point(wall.length*.59,1),0,.15,.15,1.85))
  const batch=new NeighbourhoodBatch()
  barn.finish.draw(batch,barn,0)
  const p=batch.positions,red=new Color(0x853e37).toArray()
  for(const side of [-1,1]) {
    const [u,v]=wall.point(wall.length*.59+side*1.67,.13)
    assert.ok(p.some((x,i)=>i%3===0&&Math.hypot(x-u,p[i+1]-3.43,p[i+2]-v)<.001&&
      red.every((value,j)=>batch.colors[i+j]===value)))
  }
  const middle=({p})=>p[0].map((v,i)=>(v+p[2][i])/2)
  const wings=clinic.frontage.solids.filter(s=>s.top>12)
  assert.equal(wings.length,2)
  for(const wing of wings) assert.ok(!world.clearBox(...middle(wing),0,.1,.1,1.85))
  const balconies=[...wood.finish.solids,...clinic.frontage.solids.filter(s=>s.base>3)]
  assert.equal(balconies.length,3)
  for(const slab of balconies) {
    const pt=middle(slab),house=wood.finish.solids.includes(slab)?wood:clinic
    const y=foundation(house)-terrain(...pt)+slab.base
    assert.ok(world.clearBox(...pt,0,.08,.08,1.85,null,y-2))
    assert.ok(!world.clearBox(...pt,0,.08,.08,1.85,null,y-1))
  }
  release()
  assert.equal(world.cells.size,0)
})

test('Bernrain – Fassadenschriften und Strassenname bis zum Gleis',()=>{
  const labels=cells.flatMap(c=>c.signs).flatMap(s=>s.labels)
  for(const name of ['ZUM ENGLISCHEN GRUSS','REDING','esprit','KLINIK SEESCHAU','Schoko'])
    assert.equal(labels.filter(l=>l.name===name&&!l.vertical&&l.decal&&typeof l.paint==='function').length,1,name)
  assert.equal(labels.filter(l=>l.name==='KLINIK SEESCHAU'&&l.vertical).length,3)
  for(const [s] of bernrain.nodes.slice(0,-1)) for(const d of [-2.15,2.15]) {
    const [x,z]=bernrain.at(s+1,d)
    assert.equal(streetAt(index.cell(Math.floor(x/WORLD.chunk),Math.floor(z/WORLD.chunk)),x,z),street)
  }
})
