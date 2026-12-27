import assert from 'node:assert/strict'
import test from 'node:test'
import { CatmullRomCurve3, Scene, Vector3 } from 'three'
import roads from '../src/a7Roads.json' with {type:'json'}
import { a7 } from '../src/a7.js'
import { project } from '../src/area.js'
import { Car } from '../src/car.js'
import { ChunkManager } from '../src/chunks.js'
import { CollisionWorld } from '../src/collision.js'
import { CAR, FLEET_SPECS, SCOOTER } from '../src/config.js'
import { passages } from '../src/passages.js'
import { Scooter } from '../src/scooter.js'

const overlap=63
function testDrive(back) {
  const tunnel=passages.find(p=>p.name==='Autobahntunnel '+(back?'Ost':'West'))
  const route=back?roads.inbound.slice().reverse():roads.outbound
  const first=route.findIndex(q=>String(project(q))===String(tunnel.sections[0].point()))
  assert.ok(first>0)
  // Am Kreisel die rückwärts führenden Querstriche der Kartensignatur
  // überspringen und die Ein- und Ausfahrt als durchgehende Kurve fahren.
  const skip=back?[-500.55,-497.72,-477.43,-474.98]:[-483.54,-511.97]
  const points=route.slice(0,first).filter(([x])=>!skip.includes(x)).map(project)
  for(let i=0;i<tunnel.sections.length;i+=4) points.push(tunnel.sections[i].point())
  for(let i=3;i<=overlap;i+=5) {
    const {x,z}=a7.at(back?a7.length-i:i)
    points.push([x,z])
  }
  if(back) points.reverse()
  const curve=new CatmullRomCurve3(points.map(([x,z])=>new Vector3(x,0,z)))
  curve.arcLengthDivisions=points.length*32
  return curve.getSpacedPoints(Math.ceil(curve.getLength()*4))
}

test('A7 – vom Autobahnzoll über den Euregiokreisel durch beide Nordportale und zurück',t=>{
  const world=new CollisionWorld(),chunks=new ChunkManager(new Scene(),world)
  t.after(()=>chunks.dispose())
  const [cx,cz]=project([-493,-489])
  const cars=['avant','gt'].map(model=>FLEET_SPECS.find(s=>s.model===model))
  for(const back of [false,true]) {
    const path=testDrive(back)
    for(const spec of [CAR,SCOOTER,...cars]) {
      const bike=spec===SCOOTER
      const {x,z}=path[0],y=back?a7.at(a7.length-overlap).y:0
      const yaw=Math.atan2(x-path[4].x,z-path[4].z)
      const body=bike?new Scooter(world,{x,y,z,yaw:yaw+Math.PI},{}):new Car(spec)
      if(bike) assert.ok(body.setState('PARKED','PLAYER_DRIVING'))
      else {
        body.position.set(x,y,z)
        body.yaw=yaw
      }
      let i=0,peak=0
      const label=(bike?'Motorrad':spec.label??'Mustang')+' Richtung '+(back?'Zoll':'Müllheim')
      const info=()=>label+' bei '+(i/4).toFixed(1)+' m, '+body.position.toArray()
      for(let step=0;step<9000&&i<path.length-4;step++) {
        const p=body.position,gap=q=>Math.hypot(q.x-p.x,q.z-p.z)
        while(i+1<path.length&&gap(path[i+1])<gap(path[i])) i++
        peak=Math.max(peak,gap(path[i]))
        if(!(peak<1)) assert.fail('Spur '+info()+' '+peak)
        const near=Math.hypot(p.x-cx,p.z-cz)
        const speed=near<48?5:near<110?9:near<380?14:20
        const q=path[Math.min(i+Math.max(16,Math.round(body.speed*2)),path.length-1)]
        const delta=(body.cameraYaw??body.yaw)-Math.atan2(p.x-q.x,p.z-q.z)
        const input={gas:body.speed<speed,brake:body.speed>speed+1,steer:Math.max(-1,Math.min(1,Math.sin(delta)*3.45))}
        chunks.plan(p,body.velocity)
        if(bike) body.update(1/30,input,chunks)
        else body.update(1/30,input,world,chunks)
        if(!(body.speed>0)||body.impact||body.scrape) assert.fail('Kontakt '+info())
        if(body.surface!=='asphalt') assert.fail(body.surface+' '+info())
      }
      assert.ok(i>=path.length-4,'Ziel '+info())
      t.diagnostic(label+', maximaler Abstand zur Testspur '+peak.toFixed(2)+' m')
    }
  }
})
