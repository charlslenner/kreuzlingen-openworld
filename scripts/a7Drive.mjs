// Fahrt vom westlichen Girsberg-Anschluss über Müllheim bis zum
// östlichen Anschluss. Der Prüfstand setzt das Fahrzeug nur am Start,
// danach wirken ausschliesslich Gas, Bremse und die analoge Lenkung.
// node scripts/a7Drive.mjs [AMG|Audi|Mustang|Motorrad] [30|60|120]
// Für den Vergleich ohne geladene Hindernisse zusätzlich --leer angeben.
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { a7, a7Position } from '../src/a7.js'
import { Car } from '../src/car.js'
import { Scooter } from '../src/scooter.js'
import { A7, CAR, FLEET_SPECS, SCOOTER } from '../src/config.js'
import { CollisionWorld } from '../src/collision.js'
import { ChunkManager } from '../src/chunks.js'
import { alignVehicle } from '../src/roadSurface.js'

const specs={Mustang:CAR,Audi:FLEET_SPECS.find(s=>s.model==='avant'),
  AMG:FLEET_SPECS.find(s=>s.model==='gt'),Motorrad:SCOOTER}
const {frames,step,length,turn,off,on}=a7.route

// Vor der einspurigen Rampe in die Mitte wechseln. Start und Ende
// ebenfalls mittig, direkt auf den beiden Anschlussquerschnitten.
function lane(s) {
  const t=Math.max(0,Math.min(1,s/360,(length-s)/360,Math.max(off-s,s-on)/180))
  return A7.lane*.5*t*t*(3-2*t)
}

// Krümmung aus den benachbarten Richtungen, mit Reserve für den
// Haftungsaufbau und für die Verzögerung vor engeren Kurven. Im Tunnel
// bleibt der Testfahrer unter Last bei höchstens 40 m/s Zieltempo.
function speedPlan(spec) {
  const speed=new Float64Array(frames.length)
  const max=spec.playerTopSpeed??spec.topSpeed
  const brake=.42*(spec.playerBraking??spec.braking)
  for(let i=frames.length-1;i>=0;i--) {
    const a=frames[Math.max(0,i-1)],b=frames[Math.min(frames.length-1,i+1)]
    const k=Math.hypot(a.dx-b.dx,a.dz-b.dz)/Math.hypot(b.x-a.x,b.z-a.z)
    const bend=Math.sqrt(3.3/Math.max(k,.00001))
    const ahead=i===speed.length-1?18:Math.sqrt(speed[i+1]**2+2*brake*step)
    speed[i]=Math.min(max,bend,ahead,frames[i].tunnel>=0?40:Infinity)
  }
  return speed
}

// Der Zielpunkt wandert mit der Geschwindigkeit vor das Fahrzeug.
// Die Querbewegung der Autos beim Einlenken teilweise kompensieren.
function controls(v,p,plan) {
  const {speed,spec}=v
  const bike=spec===SCOOTER
  const yaw=bike?v.cameraYaw:v.yaw
  const ahead=Math.max(5,speed*(bike?.76:.92))
  const goal=a7.at(p.s+ahead,lane(p.s+ahead))
  const end=Math.max(0,p.s+ahead-length)
  const dx=goal.x+end*goal.dx-v.position.x,dz=goal.z+end*goal.dz-v.position.z
  const drift=bike?0:v.lateral*ahead/Math.max(speed,4)
  const cross=dx*Math.cos(yaw)-dz*Math.sin(yaw)-.55*drift
  const curvature=2*cross/(dx*dx+dz*dz)
  const lock=spec.lock/(1+(speed/spec.cornerSpeed)**2)
  const gain=bike?1:1+speed*.005
  const steer=Math.max(-1,Math.min(1,gain*Math.atan(curvature*spec.wheelbase)/lock))
  const target=plan[Math.max(0,Math.min(plan.length-1,Math.floor((p.s+speed*.14)/step)))]
  return {gas:speed<target,brake:speed>target+.6,steer}
}

function run(name,hz) {
  const spec=specs[name],bike=spec===SCOOTER,plan=speedPlan(spec)
  const world=new CollisionWorld()
  const chunks=args.includes('--leer')?null:new ChunkManager(new Scene(),world)
  const at=a7.at(0),yaw=Math.atan2(-at.dx,-at.dz)
  const v=bike?new Scooter(world,{...at,yaw:yaw-Math.PI}):new Car(spec)
  if(bike)v.setState('PARKED','PLAYER_DRIVING')
  else {
    v.position.set(at.x,at.y,at.z)
    v.yaw=yaw
  }
  alignVehicle(v,spec,world)
  let peak=0,maxOffset=0,minEdge=Infinity,atTurn,last=0
  const {position}=v
  try{
    for(let i=0;i<1800*hz;i++){
      const p=a7Position(position.x,position.z)
      assert(p,'Kein A7-Querschnitt bei '+position.toArray())
      assert(p.s>=last-.001&&p.s-last<5,'Sprung in der Fahrstrecke bei '+p.s)
      last=p.s
      if(p.s>=turn)atTurn??=i/hz
      if(p.s>=length-.01) {
        assert(atTurn)
        assert(peak>.98*(spec.playerTopSpeed??spec.topSpeed),'Nenntempo verfehlt bei '+name)
        assert(minEdge>spec.halfWidth,'Fahrbahn verlassen bei '+name)
        console.log(name,hz+' Hz, Müllheim nach '+atTurn.toFixed(2)+' s, zurück nach '+(i/hz).toFixed(2)+
          ' s, Spitze '+(peak*3.6).toFixed(1)+' km/h, Abweichung '+maxOffset.toFixed(2)+
          ' m, kleinster Randabstand der Mitte '+minEdge.toFixed(2)+' m')
        return i/hz
      }
      const q=controls(v,p,plan)
      const before=v.speed
      chunks?.plan(position,v.velocity,bike?v.cameraYaw:v.yaw)
      if(bike)v.update(1/hz,q,chunks)
      else v.update(1/hz,q,world,chunks)
      peak=Math.max(peak,v.speed)
      maxOffset=Math.max(maxOffset,Math.abs(p.d-lane(p.s)))
      minEdge=Math.min(minEdge,p.edge)
      if(v.impact||v.damage||i>hz&&!v.speed||v.surface!=='asphalt')
        throw Error(name+' '+hz+' Hz bei '+JSON.stringify({i,s:p.s,d:p.d,before,speed:v.speed,
          impact:v.impact,surface:v.surface,controls:q,ready:chunks?.ready(position.x,position.z,3)}))
    }
    throw Error('Zeitlimit bei '+position.toArray())
  } finally {
    chunks?.dispose()
    assert.equal(world.cells.size,0,'Verbliebene Kollisionen nach Freigabe')
  }
}

const args=process.argv.slice(2)
const names=Object.keys(specs),rates=[30,60,120]
for(const arg of args)assert(arg==='--leer'||names.includes(arg)||rates.map(String).includes(arg),'Unbekanntes Argument '+arg)
const selected=list=>list.filter(item=>args.includes(String(item)))
const vehicles=selected(names),frequencies=selected(rates)
for(const name of vehicles.length?vehicles:names) {
  const times=(frequencies.length?frequencies:rates).map(hz=>run(name,hz))
  assert(Math.max(...times)-Math.min(...times)<1,'Abweichende Fahrzeiten bei '+name)
}
