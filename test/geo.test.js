import test from 'node:test'
import assert from 'node:assert/strict'
import { joinBuildings, signedArea, trim, snapSeams, outside } from '../scripts/seams.mjs'
import { markings } from '../src/markings.js'
import { tileRange } from '../scripts/tiles.mjs'

test('Automatic source tile range expands when the world grows',()=>{
  assert.deepEqual(tileRange(),[[8608,5718],[8608,5719],[8609,5718],[8609,5719]])
  assert.ok(tileRange(2500).length>tileRange().length)
})

test('Buffered building is merged into a single footprint across the seam',()=>{
  const rectangle=(l,r,x)=>({tile:[x,0],h:9,p:[[l,.3],[r,.3],[r,.6],[l,.6]]})
  const joined=joinBuildings([rectangle(.9,1.005,0),rectangle(.995,1.1,1)])
  assert.equal(joined.length,1)
  assert.ok(Math.abs(Math.abs(signedArea(joined[0].p))-.06)<1e-9)
})

test('Neighbour tile road segments share endpoints even with quantisation error',()=>{
  const snap=snapSeams()
  const a=trim([.8,.25],[1.003,.25],[0,0]).map(snap)
  const b=trim([.996,.2501],[1.3,.25],[1,0]).map(snap)
  assert.deepEqual(a[1],b[0])
  assert.equal(trim([1,.2],[1,.6],[0,0]),undefined)
  assert.ok(trim([1,.2],[1,.6],[1,0]))
})

test('A cross-border road supplement stops at the Swiss outline',()=>{
  const ring=[[0,0],[2,0],[2,2],[0,2]]
  assert.deepEqual(outside([-1,1],[3,1],[ring]),[[[-1,1],[0,1]],[[2,1],[3,1]]])
})

test('Road paint continues across source and chunk seams without restarting the dash',()=>{
  const paint=[]
  markings([{kind:'secondary',p:[[60,0],[64,0]]},{kind:'secondary',p:[[64,0],[76,0]]}],s=>paint.push(s))
  assert.deepEqual(paint.filter(s=>s.z===0).map(s=>[s.x,s.length]),[[61.5,3],[68.5,3],[75,2]])
})
