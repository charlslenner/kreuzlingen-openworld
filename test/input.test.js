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
    press('KeyG')
    assert.ok(input.greet && !input.interact && !input.punch)
    input.greet=false
    press('KeyG',true)
    assert.ok(!input.greet)
    touch('greet',6)
    assert.ok(input.greet && !input.punch)
    element('greet').onpointercancel({pointerId:6})
    assert.ok(!input.greet && !element('greet').hasPointerCapture(6))
    touch('greet',7)
    press('KeyH')
    assert.equal(input.horn,false)
    press('KeyW')
    touch('jump',1)
    assert.ok(input.jump)
    touch('punch',4)
    assert.ok(input.punch)
    input.setMode(true)
    press('KeyG')
    assert.ok(!input.greet && !element('greet').hasPointerCapture(7))
    press('KeyW',true)
    press('KeyH')
    assert.equal(input.horn,true)
    input.horn=false
    press('KeyH',true)
    assert.equal(input.horn,false)
    assert.equal(input.jump,false)
    assert.equal(input.punch,false)
    assert.equal(input.drive().gas,false)
    touch('gas',2)
    touch('left',3)
    assert.deepEqual(input.drive(),{gas:true,brake:false,steer:-1,handbrake:false})
    input.setMode(false)
    assert.equal(element('gas').pointer,null)
    assert.equal(element('left').pointer,null)
    assert.deepEqual(input.axes(),{forward:0,right:0,running:false})
    input.setMode(true)
    assert.deepEqual(input.drive(),{gas:false,brake:false,steer:0,handbrake:false})
    press('KeyS')
    assert.ok(input.drive().brake)
    touch('horn',5)
    assert.ok(input.horn)
    events.blur()
    assert.equal(input.drive().brake,false)
    assert.equal(input.horn,false)
    assert.equal(element('horn').pointer,null)
    input.setMode(true,true)
    press('KeyH')
    assert.ok(input.horn)
    input.setMode(true,false,true)
    press('KeyH')
    assert.ok(!input.horn && element('vehicleControls').hidden)
  } finally {
    delete globalThis.window
    delete globalThis.document
  }
})

test('Canvas distinguishes a desktop click from a drag, cancelled pointer or touch gesture',()=>{
  const elements=new Map()
  globalThis.document={getElementById(id){
    if(!elements.has(id)) elements.set(id,{
      classList:{add(){},remove(){}},setPointerCapture(){},hasPointerCapture(){return false}
    })
    return elements.get(id)
  },addEventListener(){}}
  globalThis.window={addEventListener(){}}
  try {
    let drag=0
    const canvas=document.getElementById('game')
    const input=setupInput(canvas,{beginLook(){},endLook(){},drag(dx){drag+=dx}},()=>{})
    const event=(clientX,pointerType='mouse')=>({button:0,pointerId:1,pointerType,clientX,clientY:0,preventDefault(){}})
    canvas.onpointerdown(event(0))
    canvas.onpointerup(event(3))
    assert.ok(input.punch)
    input.punch=false
    canvas.onpointerdown(event(0))
    canvas.onpointermove(event(20))
    canvas.onpointerup(event(20))
    assert.equal(drag,20)
    assert.equal(input.punch,false)
    canvas.onpointerdown(event(0))
    canvas.onpointercancel(event(0))
    assert.equal(input.punch,false)
    canvas.onpointerdown(event(0,'touch'))
    canvas.onpointerup(event(0,'touch'))
    assert.equal(input.punch,false)
  } finally {
    delete globalThis.window
    delete globalThis.document
  }
})

test('Durchgehende Daumenflächen wechseln Richtungen und Pedale bei fünf gleichzeitigen Eingaben',()=>{
  const els=new Map(),events={}
  const element=id=>{
    if(!els.has(id)) els.set(id,{
      style:{},classList:{add(){},remove(){},toggle(){}},
      getBoundingClientRect(){
        const left=id==='stick'?0:id==='gas'?620:540,width=id==='stick'?200:70
        return {left,width,right:left+width,top:200,bottom:280,height:80}
      },
      setPointerCapture(id){this.id=id},hasPointerCapture(id){return id===this.id},
      releasePointerCapture(){this.id=null}
    })
    return els.get(id)
  }
  globalThis.document={getElementById:element,addEventListener(){}}
  globalThis.window={addEventListener:(k,f)=>events[k]=f}
  try {
    let looking=false
    const input=setupInput(element('game'),{beginLook(){looking=true},endLook(){looking=false},drag(){}},()=>{})
    const touch=(id,type,pointerId,clientX)=>element(id)['onpointer'+type]({
      pointerType:'touch',pointerId,clientX,clientY:240,button:0,preventDefault(){}})
    input.setMode(true)
    touch('left','down',1,32)
    touch('gas','down',2,655)
    touch('handbrake','down',3,580)
    touch('game','down',4,335)
    touch('horn','down',5,48)
    assert.ok(input.horn && looking)
    assert.deepEqual(input.drive(),{gas:true,brake:false,handbrake:true,steer:-1})
    touch('horn','cancel',5,48)
    assert.ok(!input.horn && looking)
    touch('left','move',1,99)
    assert.equal(input.drive().steer,0)
    touch('left','move',1,114)
    assert.ok(input.drive().steer>0 && input.drive().steer<.15)
    touch('gas','move',2,580)
    touch('left','move',1,175)
    input.setMode(true)
    assert.deepEqual(input.drive(),{gas:false,brake:true,handbrake:true,steer:1})
    assert.ok(looking)
    touch('gas','move',2,655)
    touch('left','cancel',1,165)
    assert.deepEqual(input.drive(),{gas:true,brake:false,handbrake:true,steer:0})
    touch('gas','cancel',2,655)
    assert.ok(!input.drive().gas)
    events.blur()
    assert.ok(!input.drive().handbrake && !looking)
  } finally {delete globalThis.window;delete globalThis.document}
})

test('MH-6M und Schirm trennen Höhenregler, Flugrichtung, Kamera und Aktionen',()=>{
  const elements=new Map(),events={}
  const get=id=>{
    if(!elements.has(id)) elements.set(id,{
      style:{},classList:{add(){},remove(){},toggle(){}},
      getBoundingClientRect(){
        const left=id==='stick'?0:600,width=id==='stick'?100:60
        return {left,width,right:left+width,top:200,bottom:300,height:100}
      },
      setPointerCapture(n){this.id=n},hasPointerCapture(n){return n===this.id},
      releasePointerCapture(){this.id=null}
    })
    return elements.get(id)
  }
  globalThis.document={getElementById:get,addEventListener(){}}
  globalThis.window={addEventListener:(k,f)=>events[k]=f}
  try {
    let looking=false
    const input=setupInput(get('game'),{beginLook(){looking=true},endLook(){looking=false},drag(){}},()=>{})
    const press=code=>events.keydown({code,preventDefault(){}})
    const touch=(id,type,pointerId,clientX,clientY)=>get(id)['onpointer'+type]({
      pointerType:'touch',pointerId,clientX,clientY,button:0,preventDefault(){}})
    const heli={grounded:true,speed:0,altitude:0}
    const session={helicopter:heli,player:{},entry:()=>heli,buses:[],exitPoint:()=>heli.grounded||heli.altitude>=10}
    input.display(session)
    assert.equal(get('interactText').textContent,'MH-6M fliegen')
    press('KeyW')
    press('Space')
    input.setMode(true,false,false,'pilot')
    input.display(session)
    const neutral={forward:0,turn:0,lift:0}
    assert.deepEqual(input.flight(),neutral)
    assert.ok(get('vehicleControls').hidden && !get('flightLift').hidden && !get('flightInfo').hidden)
    assert.equal(get('interactText').textContent,'Aussteigen')
    assert.match(get('flightKeys').textContent,/Leertaste halten/)
    assert.match(get('flightTouch').textContent,/Steigen/)
    Object.assign(heli,{grounded:false,altitude:9.8,speed:10})
    input.display(session)
    assert.ok(get('interact').disabled)
    assert.match(get('flightHint').textContent,/10 m/)
    assert.equal(get('altitude').textContent,'9')
    assert.equal(get('flightSpeed').textContent,'36')
    touch('stick','down',1,50,205)
    touch('climb','down',2,630,223)
    touch('game','down',3,325,120)
    assert.ok(looking)
    assert.deepEqual(input.flight(),{forward:1,turn:0,lift:1})
    touch('climb','move',2,630,272)
    touch('stick','move',1,95,250)
    assert.deepEqual(input.flight(),{forward:0,turn:1,lift:-1})
    touch('stick','move',1,50,290)
    touch('climb','cancel',2,630,272)
    assert.deepEqual(input.flight(),{forward:-1,turn:0,lift:0})
    touch('stick','cancel',1,50,290)
    press('KeyD')
    press('KeyW')
    press('Space')
    assert.deepEqual(input.flight(),{forward:1,turn:1,lift:1})
    events.keyup({code:'Space'})
    press('ShiftRight')
    assert.deepEqual(input.flight(),{forward:1,turn:1,lift:-1})
    heli.altitude=35
    input.display(session)
    assert.ok(!get('interact').disabled && get('flightHint').hidden)
    assert.equal(get('interactText').textContent,'Abspringen')
    press('KeyE')
    assert.ok(input.interact)
    input.setMode(false,false,false,'parachute')
    assert.ok(!looking && !input.interact && !input.jump && get('game').id===null)
    assert.deepEqual(input.flight(),neutral)
    heli.state='return'
    session.player={parachute:{open:0,altitude:23},speed:5}
    input.display(session)
    assert.ok(get('flightLift').hidden && !get('interact').hidden)
    assert.equal(get('interactText').textContent,'Schirm öffnen')
    assert.match(get('flightHint').textContent,/Rückflug/)
    press('Space')
    press('KeyS')
    press('KeyA')
    assert.ok(!input.jump)
    assert.deepEqual(input.flight(),{forward:-1,turn:-1,lift:0})
    session.player.parachute.open=.1
    input.display(session)
    assert.ok(get('interact').hidden)
    assert.equal(get('flightState').textContent,'Fallschirm')
    events.blur()
    assert.deepEqual(input.flight(),neutral)
    input.setMode(false)
    assert.ok(get('flightInfo').hidden)
    press('Space')
    assert.ok(input.jump)
  } finally {delete globalThis.window;delete globalThis.document}
})
