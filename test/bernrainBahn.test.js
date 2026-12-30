import test from 'node:test'
import assert from 'node:assert/strict'
import { Group } from 'three'
import { bernrain,project,roads } from '../src/area.js'
import { bernrainBahn,bernrainRail } from '../src/bernrainBahn.js'
import { bahnhofRails } from '../src/bahnhofRails.js'
import { elevation } from '../src/landmarks.js'
import { NeighbourhoodBatch } from '../src/buildingSurfaces.js'
import { registerObstacles } from '../src/neighbourhood.js'
import { CollisionWorld,contains } from '../src/collision.js'
import { CAR,WORLD } from '../src/config.js'
import { terrain } from '../src/terrain.js'
import { conform } from '../src/conform.js'
import { createIndex } from '../src/spatial.js'

const cross=project([-433.501,884.422])
const track=elevation(cross,project([-469.73,870.15]))
const cells=new Map(),plots=[]
function owner(x,z) {
  const key=[Math.floor(x/WORLD.chunk),Math.floor(z/WORLD.chunk)].join()
  if(!cells.has(key)) cells.set(key,{buildings:[],trees:[],lamps:[],signs:[]})
  return cells.get(key)
}
bernrainBahn(bernrain,owner,()=>{},plot=>plots.push(plot),project)
const parts=[...cells.values()].flatMap(cell=>cell.streetObjects)
const solids=parts.flatMap(p=>p.solids)

test('Bernrain – eine Gleiskante, bündige Platten und keine zweite Schienenmarkierung',()=>{
  assert.ok(roads.includes(bernrainRail)&&!bahnhofRails.includes(bernrainRail))
  assert.equal(bernrainRail.kind,'rail')
  const [x,z]=cross
  const [s,d]=bernrain.local(cross)
  assert.ok(Math.abs(s-596.95)<.02&&Math.abs(d)<.002)
  const ends=bernrainRail.p.map(([x,z])=>track.local([x,0,z]))
  assert.ok(ends.every(([,d])=>Math.abs(d)<.001)&&ends[0][0]*ends[1][0]<0)
  assert.equal(plots.filter(p=>p.roadway&&contains(p.p,x,z)).length,1)
  const index=createIndex()
  const bank=[...index.cells.values()].flatMap(cell=>cell.paint)
  const old=bank.filter(p=>{
    if(p.color!==0x414243)return false
    const [u,v]=track.local([p.x,0,p.z])
    return u>-24.43&&u<38.93&&Math.abs(v)<1
  })
  assert.equal(old.length,0)
  const cell=index.cell(Math.floor(x/WORLD.chunk),Math.floor(z/WORLD.chunk))
  assert.equal(cell.emmishofenPlots.filter(p=>p.color===plots[0].color&&contains(p.p,x,z)).length,1)
})

test('Bernrain – offene Schranken, durchgängige Spuren und freies bergseitiges Trottoir',()=>{
  const world=new CollisionWorld()
  const release=[...cells.values()].map(cell=>registerObstacles(cell,world))
  assert.equal(solids.filter(p=>p.top===5.74).length,4)
  assert.equal(solids.filter(p=>p.top===7.855).length,4)
  for(const {p,top,base} of solids) {
    const [x,z]=p.reduce((a,b)=>a.map((m,i)=>m+b[i]/p.length),[0,0])
    assert.ok(p.every(pt=>Math.abs(bernrain.local(pt)[1])>4.3))
    assert.equal(world.clearBox(x,z,0,.04,.04,top,null,base??0),false)
  }
  const [x,z]=bernrain.at(595),[u,v]=bernrain.at(598)
  const yaw=Math.atan2(x-u,z-v)
  for(let s=590;s<605;s+=.19) {
    for(const d of [-2.15,2.15]) assert.ok(world.clearBox(...bernrain.at(s,d),yaw,
      CAR.halfWidth+.1,CAR.halfLength+.1,CAR.height),String([s,d]))
    assert.ok(world.clearBox(...bernrain.at(s,5.99),yaw,.39,.39,1.85))
  }
  for(const remove of release) remove()
  assert.equal(world.cells.size,0)
})

test('Bernrain – Gleishöhe und Drahtfreiheit über die Kachelgrenze in allen Detailstufen',()=>{
  assert.ok(cells.size>=2)
  let previous=Infinity
  for(const lod of [0,1,2]) {
    const samples=[]
    let count=0,lowestWire=Infinity
    for(const cell of cells.values()) {
      const batch=new NeighbourhoodBatch(),scene=new Group(),anchors=[]
      for(const part of cell.streetObjects) {
        const start=batch.positions.length
        part.draw(batch,lod)
        if(part.absolute) anchors.push({start,end:batch.positions.length,y:0})
      }
      const mesh=batch.flush(scene)
      conform(mesh,anchors)
      const attr=mesh.geometry.attributes
      for(const a of Object.values(attr)) assert.ok(a.array.every(Number.isFinite))
      count+=attr.position.count/3
      const p=attr.position.array
      // Schnitt durch die Strassenmitte. Der durchgehende Fahrdraht hat
      // nur an den beiden Masten eigene Eckpunkte.
      for(let i=0;i<p.length;i+=9) {
        const triangle=[i,i+3,i+6].map(j=>track.local([p[j],p[j+1],p[j+2]]))
        for(let j=0;j<3;j++) {
          const [a,l,y]=triangle[j],[b,r,z]=triangle[(j+1)%3]
          if((a<0)===(b<0))continue
          const t=a/(a-b),v=l+t*(r-l)
          if(Math.abs(v)>1)continue
          const h=y+t*(z-y)-terrain(...track.point(0,v))
          if(h>1)lowestWire=Math.min(lowestWire,h)
          else {
            assert.ok(Math.abs(h-.012)<.001)
            samples.push(v)
          }
        }
      }
      mesh.geometry.dispose()
    }
    assert.ok(count>0&&count<previous)
    previous=count
    assert.ok(lowestWire>5.4&&lowestWire<6)
    for(const side of [-1,1]) for(const offset of [.7175,.7895])
      assert.ok(samples.some(d=>Math.abs(d-offset*side)<.001))
  }
})
