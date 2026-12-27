// Gleiche Eingabefolge auf freiem Asphalt. Keine Grafik und keine KI.
// Für einen Versionsvergleich dieses Skript auch im alten Stand ausführen.
import { writeFileSync } from 'node:fs'
import { PerspectiveCamera } from 'three'
import { Car } from '../src/car.js'
import { Scooter } from '../src/scooter.js'
import { CAR,FLEET_SPECS,SCOOTER } from '../src/config.js'
import { CollisionWorld } from '../src/collision.js'
import { FollowCamera } from '../src/camera.js'

const degrees=180/Math.PI
const speeds=[12,30,50,60,90,100,140,180,220,270,290,320]
const gas={gas:true},brake={brake:true},right={steer:1}
const drift={handbrake:true,steer:1},left={steer:-1},coast={}
function rig(spec,hz,kmh=0) {
  const world=new CollisionWorld(),bike=spec===SCOOTER
  const v=bike?new Scooter(world,{x:0,z:0,yaw:Math.PI}):new Car(spec)
  if(bike) v.setState('PARKED','PLAYER_DRIVING')
  else { v.position.set(0,0,0); v.yaw=0 }
  v.speed=kmh/3.6
  const yaw=v.yaw
  function tick(input,dt=1/hz) {
    if(bike) v.update(dt,input)
    else v.update(dt,input,world)
  }
  function run(time,input=coast,follow) {
    // Kurze Restschritte erlauben auch bei 30 Hz exakt 1,25 und 0,65 s.
    for(let i=0;i<hz*time-1e-8;i++) {
      const dt=Math.min(1/hz,time-i/hz)
      tick(input,dt)
      follow?.update(dt,v,false,true)
    }
  }
  return {v,run,tick,world,angle:()=>(yaw-v.yaw)*degrees}
}

function steering(spec,hz,kmh,duration,throttle=false) {
  const {v,run,angle}=rig(spec,hz,kmh)
  run(duration,{steer:1,gas:throttle})
  const release=angle()
  run(1-duration,throttle?gas:coast)
  return {release,end:angle(),cm:v.position.x*100}
}

function stop(spec,hz,kmh) {
  const {v,tick,run}=rig(spec,hz,kmh)
  run(.1,brake)
  const drop=kmh-v.speed*3.6
  for(let i=0;i<10*hz && v.speed>0;i++) tick(brake)
  if(v.speed!==0 || Math.abs(v.lateral)>.1)
    throw new Error('Stillstand verfehlt bei '+kmh+' km/h, '+(spec.label??(spec===CAR?'Mustang':'Motorrad')))
  const distance=-v.position.z,offset=v.position.x
  let delay=0
  while(v.speed>=0 && delay<2) { tick(brake); delay+=1/hz }
  run(1,brake)
  return {drop,distance,offset,delay,reverse:v.speed*3.6}
}

function curves(spec,hz,kmh) {
  const {v,run,angle}=rig(spec,hz,kmh)
  run(.6,right)
  const turn=angle(),lean=(v.lean??0)*degrees
  run(.2,left)
  const counter=angle()-turn
  run(.4,left)
  const change=angle()
  run(.6)
  return {turn,lean,counter,change,settled:angle(),leanEnd:(v.lean??0)*degrees}
}

// Wie weit dreht die Nase ein und wie weit weicht dabei die tatsächliche
// Fahrt vom Wagen ab? Eine Sekunde Vollgas und Vollanschlag ohne Handbremse.
function poweredTurn(spec,hz,kmh) {
  const {v,tick,angle}=rig(spec,hz,kmh)
  const input={gas:true,steer:1}
  let maxSlipAngle=0
  for(let i=0;i<hz;i++) {
    tick(input)
    maxSlipAngle=Math.max(maxSlipAngle,Math.abs(Math.atan2(v.lateral,v.speed))*degrees)
  }
  return {maxSlipAngle,turn:angle(),kmhEnd:Math.hypot(v.speed,v.lateral)*3.6}
}

function handbrake(spec,hz,kmh,correct) {
  const {v,run,angle}=rig(spec,hz,kmh)
  run(.3,drift)
  const release=angle(),slip=Math.atan2(-v.lateral,v.speed)*degrees
  run(.2,correct?left:coast)
  const after=angle()
  run(1.1)
  return {release,slip,after,end:angle(),spin:v.spin,lateral:v.lateral}
}

function model(spec,hz) {
  const {v,tick}=rig(spec,hz)
  const top=(spec.playerTopSpeed??spec.topSpeed)*3.6
  const times={}
  const marks=speeds.filter(s=>s<top-.2)
  // Der Auslauf nähert sich dem Nenntempo. Auf einer geraden Prüfbahn
  // alle 24 m auf den flachen Anfang zurücksetzen, ohne Antrieb oder Gang zurückzusetzen.
  let metres=0
  for(let n=1;n<=hz*35;n++) {
    if(Math.abs(v.position.z)>24) v.position.z=0
    const z=v.position.z
    tick(gas)
    metres+=Math.abs(v.position.z-z)
    if(n===hz*.5) times.start=v.speed*3.6
    for(const s of marks) if(v.speed*3.6>=s) times[s]??=n/hz
    if(!times.nearTop && v.speed*3.6>=.98*top) {
      times.nearTop=n/hz
      times.nearMetres=metres
    }
  }
  times.terminal=v.speed*3.6
  if(Math.abs(times.terminal-top)>.4) throw new Error('Nenntempo verfehlt, '+times.terminal+' statt '+top)
  const parking=rig(spec,hz,6)
  for(let i=0;i<hz;i++) { parking.v.speed=6/3.6; parking.tick(right) }
  const diameter=2*parking.v.speed/Math.abs(parking.v.yawRate)
  const checks={}
  for(const s of new Set([...marks,Math.round(top)])) {
    const straight=rig(spec,hz,s)
    straight.run(1)
    checks[s]={straight:straight.v.position.x,coast:straight.v.speed*3.6,
      tap:steering(spec,hz,s,.1),press:steering(spec,hz,s,.2),
      gas:steering(spec,hz,s,.2,true),brake:stop(spec,hz,s),curve:curves(spec,hz,s)}
    if(spec!==SCOOTER) {
      checks[s].poweredTurn=poweredTurn(spec,hz,s)
      checks[s].drift=handbrake(spec,hz,s,false)
      checks[s].correct=handbrake(spec,hz,s,true)
    }
  }
  return {times,diameter,checks}
}

function camera(hz) {
  const {v,run,angle,world}=rig(CAR,hz)
  const follow=new FollowCamera(new PerspectiveCamera(),world)
  follow.reset(v)
  follow.switchMode(true)
  run(1.25,gas,follow)
  run(.65,right,follow)
  const heading=angle(),view=-follow.yaw*degrees
  run(1,coast,follow)
  return {heading,view,lag:heading-view,after:angle()+follow.yaw*degrees}
}

const results={}
for(const hz of [30,60,120]) {
  const rows=results[hz]={camera:camera(hz)}
  for(const spec of [CAR,SCOOTER,...FLEET_SPECS]) {
    const name=spec===CAR?'car':spec===SCOOTER?'bike':spec.model??spec.kind+spec.variant
    rows[name]=model(spec,hz)
  }
}
const report=JSON.stringify(results,(_,v)=>typeof v==='number'?Number(v.toFixed(5)):v,2)
if(process.argv[2]) writeFileSync(process.argv[2],report+'\n')
else console.log(report)
