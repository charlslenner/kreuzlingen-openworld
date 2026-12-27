import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera } from 'three'
import { setupInput } from '../src/input.js'
import { Car } from '../src/car.js'
import { Scooter } from '../src/scooter.js'
import { Player } from '../src/player.js'
import { CollisionWorld } from '../src/collision.js'
import { FollowCamera } from '../src/camera.js'
import { CAMERA,CAR,MOVEMENT,SCOOTER } from '../src/config.js'

test('Mausfang trennt Aktivierung, freie Bewegung, Schlagen, Pause und Ziehen bei einem Fehler',async()=>{
  const events={},buttons=new Map()
  const element=id=>{
    if(!buttons.has(id)) buttons.set(id,{
      open:false,showModal(){this.open=true},close(){this.open=false},
      classList:{toggle(){},add(){},remove(){}},style:{},setPointerCapture(){},hasPointerCapture(){return false}
    })
    return buttons.get(id)
  }
  const listen=(name,fn)=>events[name]=fn
  globalThis.window={addEventListener:listen}
  globalThis.document={getElementById:element,addEventListener:listen,exitPointerLock(){
    document.pointerLockElement=null
    events.pointerlockchange()
  }}
  try {
    const canvas=element('game'),menu=element('menu')
    const follow=new FollowCamera(new PerspectiveCamera(),new CollisionWorld())
    follow.reset({position:{x:0,y:0,z:0},yaw:0})
    canvas.requestPointerLock=()=>{document.pointerLockElement=canvas;events.pointerlockchange()}
    const input=setupInput(canvas,follow,()=>{})
    const action=(name,x=0,type='mouse')=>canvas['onpointer'+name]({
      button:0,pointerId:1,pointerType:type,clientX:x,clientY:0,preventDefault(){}
    })
    action('down');action('up')
    assert.equal(document.pointerLockElement,canvas)
    assert.equal(input.punch,false)
    element('invertY').checked=true
    element('sensitivity').value=200
    const pitch=follow.pitch
    events.mousemove({movementX:42,movementY:21})
    assert.ok(Math.abs(follow.yaw+42*CAMERA.mouse*2)<1e-8 && follow.pitch<pitch)
    action('down')
    assert.ok(input.punch)
    document.exitPointerLock()
    assert.ok(menu.open && !input.punch)
    canvas.requestPointerLock=()=>Promise.reject(new Error('Kein Zugriff'))
    element('resume').onclick({pointerType:'mouse'})
    await Promise.resolve()
    action('down');action('move',35);action('up',35)
    assert.ok(!input.punch && follow.yaw<-.5)
    action('down');action('up')
    assert.ok(input.punch)
    events.blur()
    assert.ok(menu.open && !input.punch)
  } finally {
    delete globalThis.document
    delete globalThis.window
  }
})

test('Acht Laufrichtungen bleiben auch bei gedrehter Kamera gleich schnell',()=>{
  const player=new Player(),world=new CollisionWorld(),yaw=.93
  for(const right of [-1,0,1]) for(const forward of [-1,0,1]) {
    if(!right && !forward) continue
    player.reset({x:0,z:16,yaw})
    const input={axes:()=>({right,forward,running:false})}
    for(let i=0;i<60;i++) player.update(1/60,input,yaw,world)
    const r=player.velocity.x*Math.cos(yaw)-player.velocity.z*Math.sin(yaw)
    const f=-player.velocity.z*Math.cos(yaw)-player.velocity.x*Math.sin(yaw)
    assert.ok(Math.abs(player.speed-MOVEMENT.walk)<1e-5)
    assert.ok(Math.abs(r-right*MOVEMENT.walk/Math.hypot(right,forward))<1e-5)
    assert.ok(Math.abs(f-forward*MOVEMENT.walk/Math.hypot(right,forward))<1e-5)
    assert.ok(player.steps>=3)
  }
})

test('Kamerafahrt beeinflusst nur bei manueller Eingabe die durchgehende Bewegung',()=>{
  const player=new Player(),world=new CollisionWorld(),cam=new FollowCamera(new PerspectiveCamera(),world)
  player.reset({x:0,z:0,yaw:0})
  cam.reset(player)
  const axes={forward:1,right:0,running:true}
  const tick=()=>{
    player.update(1/60,{axes:()=>axes},cam.movementYaw(axes),world)
    cam.update(1/60,player)
  }
  for(let i=0;i<80;i++) tick()
  assert.ok(cam.camera.fov>CAMERA.fov+3.8)
  cam.drag(Math.PI/2/CAMERA.drag,0)
  for(let i=0;i<120;i++) tick()
  assert.ok(player.position.x>16 && Math.abs(player.velocity.z)<.001)
  const steps=player.steps
  player.update(1/60,{axes:()=>axes,jump:true},cam.yaw,world)
  for(let i=0;i<30;i++) tick()
  assert.equal(player.steps,steps)
  for(let i=0;i<15;i++) tick()
  assert.ok(player.grounded && player.landing>0)
  assert.ok(Math.abs(player.speed-MOVEMENT.run)<.001)
})

test('Bremslicht, Lastwechsel, begrenzter Schlupf und Rückstellung ohne Drehung im Stand',()=>{
  const car=new Car(),world=new CollisionWorld()
  const drive=(ctrl,n)=>{for(let i=0;i<n;i++) car.update(1/60,ctrl,world)}
  drive({gas:true},185)
  assert.ok(car.bodyPitch>0)
  const before=car.speed
  drive({handbrake:true,steer:1},23)
  assert.ok(car.braking && car.speed<before && car.bodyPitch<0 && car.bodyRoll>0)
  assert.ok(car.slip>.08 && car.slip<=.24 && car.wheels.slice(2).every(w=>w.locked))
  drive({brake:true},160)
  assert.ok(car.speed<0 && !car.braking && car.slip<.001)
  drive({handbrake:true},80)
  assert.equal(car.speed,0)
  const yaw=car.yaw
  drive({handbrake:true,steer:-1},90)
  assert.equal(car.yaw,yaw)
})

for(const bike of [false,true]) test((bike?'Motorrad':'Auto')+' bleibt bei 30, 60 und 120 Hz auf derselben Linie',()=>{
  function track(hz) {
    const world=new CollisionWorld()
    const v=bike?new Scooter(world,{x:0,z:0,yaw:Math.PI},{}):new Car()
    if(bike) v.setState('PARKED','PLAYER_DRIVING')
    else {v.yaw=0;v.position.set(0,0,0)}
    for(let i=0;i<6*hz;i++) {
      const t=i/hz
      const input={gas:t<4.5,brake:t>=5,steer:t<.5?0:t<1.5?1:t<2?-.55:0}
      if(bike) v.update(1/hz,input)
      else v.update(1/hz,input,world)
      if(i===4*hz) assert.ok(v.speed>75/3.6 && v.speed<(bike?SCOOTER.playerTopSpeed:CAR.topSpeed))
    }
    assert.ok(Math.abs(v.steer)<.0001)
    if(bike) assert.ok(Math.abs(v.lean)<.001)
    return v
  }
  const reference=track(120)
  for(const hz of [30,60]) {
    const v=track(hz)
    assert.ok(reference.position.distanceTo(v.position)<.25)
    assert.ok(Math.abs(reference.speed-v.speed)<.03)
  }
})

test('Motorrad kann im Stand einlenken und wartet bei fehlender Kollisionsabdeckung',()=>{
  const bike=new Scooter(new CollisionWorld(),{x:0,z:0,yaw:0},{})
  bike.setState('PARKED','PLAYER_DRIVING')
  bike.update(.3,{steer:-1})
  assert.ok(bike.steer>.6 && !bike.lean && !bike.yaw)
  bike.speed=SCOOTER.playerTopSpeed
  bike.update(.1,{gas:true},{ready:()=>false})
  assert.equal(bike.speed,0)
  assert.equal(bike.position.length(),0)
})
