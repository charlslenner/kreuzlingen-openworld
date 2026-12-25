import test from 'node:test'
import assert from 'node:assert/strict'
import { CollisionWorld } from '../src/collision.js'
import { Car } from '../src/car.js'
import { Scooter } from '../src/scooter.js'
import { FLEET_SPECS } from '../src/config.js'
import { Traffic } from '../src/traffic.js'
import { hearHorn } from '../src/attention.js'
import { GameAudio } from '../src/audio.js'

test('Nur Lenker in Sichtweite reagieren, hinter ihnen führt die Hupe zum Spiegelblick',()=>{
  const world=new CollisionWorld(),car=new Car(FLEET_SPECS[9]),vehicle=new Car()
  car.position.set(0,0,0)
  car.yaw=0
  car.ai=true
  car.driver={}
  car.syncFootprint(world)
  const hear=(x,y,z)=>{
    vehicle.position.set(x,y,z)
    return hearHorn(world,car,vehicle,3)
  }
  const front=hear(3,0,-9),rear=hear(0,0,7)
  assert.ok(front.slow && front.look<0 && front.age<0)
  assert.ok(!rear.slow && Math.abs(rear.look)>.2)
  assert.ok(!hear(3,0,-20) && !hear(3,5,-9))
  world.box(0,-5,8,.3,3)
  assert.ok(!hear(3,0,-9))
  car.driver=null
  assert.ok(!hear(0,0,7))
})

test('Ein kurzes Hupsignal bremst die KI nur vorübergehend und verzögert',()=>{
  for(const hz of [30,60,120]) {
    const world=new CollisionWorld(),car=new Car(FLEET_SPECS[0]),vehicle=new Car()
    const traffic=new Traffic([car],world),nav=traffic.drivers[0]
    const session={vehicle,car:vehicle,subject:vehicle,buses:[],input:{horn:true}}
    const [x,z]=car.point(-6,-9)
    car.driver={}
    vehicle.position.set(x,car.position.y,z)
    const step=()=>traffic.update(1/hz,session)
    step()
    const signal=nav.signal
    assert.ok(vehicle.horn>0 && signal && !session.input.horn)
    assert.equal(car.look,0)
    for(let i=1;i<hz/2;i++) step()
    assert.ok(car.look>.3 && car.speed>0 && car.speed<7)
    assert.equal(vehicle.horn,0)
    session.input.horn=true
    step()
    assert.ok(vehicle.horn>0)
    assert.equal(nav.signal,signal)
    for(let i=0;i<4*hz;i++) step()
    assert.equal(nav.signal,null)
    assert.ok(Math.abs(car.look)<.001 && car.speed>7)
  }
})

test('Ein- und Ausstieg, Fahrgäste und die Sperrzeit erzeugen keine weiteren Töne',()=>{
  const world=new CollisionWorld(),traffic=new Traffic([],world)
  const bike=new Scooter(world,{x:0,z:0,yaw:0})
  bike.setState('PARKED','PLAYER_DRIVING')
  const session={vehicle:bike,input:{},transition:{}}
  const honk=()=>{
    session.input.horn=true
    traffic.playerHorn(1/60,session)
    assert.equal(session.input.horn,false)
    return bike.horn>0
  }
  assert.ok(!honk())
  session.transition=null
  session.passenger=true
  assert.ok(!honk())
  session.passenger=false
  assert.ok(honk())
  traffic.playerHorn(.2,session)
  assert.ok(!honk())
  traffic.playerHorn(.2,session)
  assert.ok(honk())
  session.transition={exiting:true}
  assert.ok(!honk())
})

test('Hupe klingt nur einmal je Impuls und unterscheidet Auto, Lieferwagen und Motorrad',()=>{
  const audio=new GameAudio({getElementById:()=>({})})
  audio.ctx={state:'running',currentTime:0}
  audio.paused=false
  const tones=[]
  audio.shot=(output,duration,volume,from,to)=>tones.push(to)
  audio.vehicle=()=>{}
  const car=new Car(),bike=new Scooter(new CollisionWorld(),{x:0,z:0,yaw:0})
  bike.position.copy(car.position)
  const van=new Car(FLEET_SPECS[9])
  const s={vehicles:[car,van,bike],buses:[],vehicle:car,bike}
  for(const body of [car,van,bike,car]) {
    body.horn=.16
    for(let i=0;i<25;i++) {
      audio.motors(s,car.position,0,1/60,false)
      body.horn=Math.max(0,body.horn-1/60)
      audio.ctx.currentTime+=1/60
    }
  }
  assert.equal(tones.length,8)
  assert.ok(tones[2]<tones[0] && tones[0]<tones[4])
  assert.equal(tones[0],tones[6])
})
