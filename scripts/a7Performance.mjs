// CPU- und Puffermessung der A7. Die Kamerafahrten erzwingen dieselbe
// Bewegung bei jedem Lauf und messen weder Bildrate noch Fahrphysik.
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { a7 } from '../src/a7.js'
import { MotorwayLayer } from '../src/a7Layer.js'
import { CollisionWorld } from '../src/collision.js'
import { A7 } from '../src/config.js'

const MiB=1024*1024
const round=n=>Math.round(n*100)/100
const percentile=(values,p)=>values.sort((a,b)=>a-b)[Math.floor((values.length-1)*p)]
const scene=new Scene(),world=new CollisionWorld()
const layer=new MotorwayLayer(scene,world)
const memory=()=>scene.children.reduce((bytes,{geometry:g})=>bytes+(g.index?.array.byteLength??0)
  +Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,0),0)/MiB
function run(kmh,from,metres) {
  const velocity=kmh/3.6
  const times=[],sizes=[],road=[],field=[]
  let maxQueue=0,visits=0,peakCells=0,missing=0
  const steps=Math.ceil(metres*60/velocity)
  for(let i=0;i<=steps;i++) {
    const p=a7.at(from+metres*i/steps,1.4)
    const start=performance.now()
    const pending=layer.queue.length>0
    layer.plan(p.x,p.z,{x:p.dx*velocity,z:p.dz*velocity})
    maxQueue=Math.max(maxQueue,i?layer.queue.length:0)
    assert.ok(layer.ready(p.x,p.z,3))
    const stop=start+A7.buildBudgetMs
    while(layer.queue.length) {
      const before=performance.now()
      const entry=layer.queue[0]
      layer.step()
      const end=performance.now()
      if(i) {
        const samples=entry.cell?road:field
        samples.push(end-before)
        if(end>stop) break
      }
    }
    if(i) {
      const cost=performance.now()-start
      if(pending||p.x===layer.x&&p.z===layer.z) times.push(cost)
      if(layer.queue.some(e=>e.cell&&Math.hypot(e.cx-p.x,e.cz-p.z)<128)) missing++
      peakCells=Math.max(peakCells,layer.active.size)
      if(p.x!==layer.x||p.z!==layer.z) continue
      if(0===visits++%4) sizes.push(memory())
    }
  }
  layer.dispose()
  assert.equal(scene.children.length,0)
  assert.equal(world.cells.size,0)
  assert.equal(missing,0)
  return {kmh,from,metres,visits,peakCells,maxQueue,steps:road.length+field.length,
    cpuMs:round(times.reduce((a,b)=>a+b,0)),planAndBuildP95:round(percentile(times,.95)),
    roadStepP95:round(percentile(road,.95)),fieldStepP95:round(percentile(field,.95)),
    buffersMiB:round(sizes.reduce((a,b)=>a+b,0)/sizes.length),peakMiB:round(Math.max(...sizes))}
}
const results=[]
for(const kmh of [220,270,290,320]) for(const start of [30,2620,12220,23500])
  results.push(run(kmh,start,1400))
console.log(JSON.stringify(results,null,2))
