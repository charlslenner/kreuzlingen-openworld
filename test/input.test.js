import test from 'node:test'
import assert from 'node:assert/strict'
import { setupInput } from '../src/input.js'

test('Switching controls cancels captures, pedal state, jump and held keys',()=>{
  const elements=new Map()
  const element=id=>{
    if(!elements.has(id)) elements.set(id,{
      hidden:false,
      style:{},
      classList:{add(){},remove(){},toggle(){}},
      setPointerCapture(n){this.pointer=n},
      hasPointerCapture(n){return this.pointer===n},
      releasePointerCapture(){this.pointer=null}
    })
    return elements.get(id)
  }
  const events={}
  globalThis.window={addEventListener:(name,fn)=>{events[name]=fn}}
  globalThis.document={getElementById:element,addEventListener(){}}
  try {
    const input=setupInput(element('game'),{endLook(){}},()=>{})
    const press=(code,repeat=false)=>events.keydown({code,repeat,preventDefault(){}})
    const touch=(id,pointerId)=>element(id).onpointerdown({pointerId,button:0,preventDefault(){}})
    press('KeyW')
    touch('jump',1)
    assert.ok(input.jump)
    input.setMode(true)
    press('KeyW',true)
    assert.equal(input.jump,false)
    assert.equal(input.drive().gas,false)
    touch('gas',2)
    touch('left',3)
    assert.deepEqual(input.drive(),{gas:true,brake:false,steer:-1})
    input.setMode(false)
    assert.equal(element('gas').pointer,null)
    assert.equal(element('left').pointer,null)
    assert.deepEqual(input.axes(),{forward:0,right:0,running:false})
    input.setMode(true)
    assert.deepEqual(input.drive(),{gas:false,brake:false,steer:0})
    press('KeyS')
    assert.ok(input.drive().brake)
    events.blur()
    assert.equal(input.drive().brake,false)
  } finally {
    delete globalThis.window
    delete globalThis.document
  }
})
