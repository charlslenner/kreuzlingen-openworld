import { CAR, FLEET_SPECS, SCOOTER } from './config.js'
import { project } from './area.js'
import roads from './a7Roads.json' with {type:'json'}
import { a7Course, a7Station } from './a7Course.js'

const zoll=project(roads.outbound[2]),muellheim=project(roads.outbound.at(-1))
const near=({x,z},[u,v])=>(x-u)**2+(z-v)**2<140**2
const fastest=Math.max(CAR.topSpeed,SCOOTER.playerTopSpeed,...FLEET_SPECS.map(s=>s.topSpeed))

// Der Prüfstand und das Spiel übergeben dieselben Simulationssekunden.
// Ein Tracker pro Fahrzeug oder Fahrer. Keine Gegner oder Rennen erzeugen.
export class A7Progress {
  constructor() { this.reset() }

  reset() {
    this.results={outbound:null,inbound:null}
    this.cancel()
  }

  cancel() {
    this.vehicle=null
    this.course=null
    this.distance=this.elapsed=this.next=0
    this.splits=null
  }

  get running() { return !!this.course }
  get progress() { return this.course?this.distance/this.course.length:0 }
  get direction() { return this.course?.direction??null }

  update(dt,vehicle) {
    if(this.vehicle && vehicle!==this.vehicle) this.cancel()
    if(!vehicle||dt===0) return
    const p=vehicle.position
    // Nur kurz vor einer Startlinie oder im laufenden Abschnitt projizieren.
    if(!this.running&&!near(p,zoll)&&!near(p,muellheim)) {
      this.vehicle=null
      return
    }
    if(!(dt>0 && dt<=.25)) return this.cancel()
    const here=a7Station(p)
    if(!here || !Number.isFinite(here.s)) return this.cancel()
    const previous=this.s,ds=here.s-previous
    const limit=fastest*dt*1.2+.18
    const connected=this.vehicle && Math.abs(ds)<=limit*1.5 &&
      (p.x-this.x)**2+(p.z-this.z)**2<=limit*limit
    this.vehicle=vehicle
    this.s=here.s
    this.x=p.x
    this.z=p.z
    if(!connected) {
      if(this.running) this.cancel()
      return
    }
    const yaw=vehicle.cameraYaw??vehicle.yaw
    const forward=ds>0 && -Math.sin(yaw)*here.dx-Math.cos(yaw)*here.dz>.25
    if(this.running) {
      const track=this.course,metres=this.s-track.from
      // Kleine Rollbewegungen bei einem Halt sind zulässig. Zurückfahren
      // bringt keine doppelte Distanz und keine zweite Zwischenzeit.
      if(metres<this.distance-8) return this.cancel()
      const gate=track.checkpoints[this.next]
      if(this.s>=gate.s) {
        if(!forward||previous>gate.s) return this.cancel()
        const rest=dt*(this.s-gate.s)/ds
        const time=this.elapsed+dt-rest
        this.splits.push(time)
        this.next++
        if(gate===track.finish) {
          this.results[track.direction]={seconds:time,splits:this.splits}
          if(track.direction==='outbound') this.begin(a7Course('inbound'),rest)
          else this.cancel()
          return
        }
      }
      this.elapsed+=dt
      if(forward) this.distance=Math.max(this.distance,metres)
    } else if(forward) {
      const track=a7Course(near(p,zoll)?'outbound':'inbound')
      if(previous<=track.from && this.s>=track.from) this.begin(track,dt*(this.s-track.from)/ds)
    }
  }

  begin(track,seconds) {
    this.course=track
    this.next=1
    this.distance=this.s-track.from
    this.splits=[0]
    this.elapsed=seconds
  }
}
