import { bahnhof,kreisel } from './area.js'
import { elevation } from './landmarks.js'
import { E_SCOOTER } from './config.js'
import { Scooter,VEHICLE_STATE } from './scooter.js'
import { resetDamage } from './vehicleDamage.js'

// Reihen auf den Vorplätzen. Querungen, Treppen und beide Haltekanten
// frei lassen. Der Abstand gibt in jeder Lücke Platz zum Aufsteigen.
function row(frame,u,v) {
  const [x,z]=frame.point(u,v),[a,b]=frame.point(u,v-1)
  const yaw=Math.atan2(a-x,b-z)
  return [-1,0,1].map(i=>{
    const [x,z]=frame.point(u+i*E_SCOOTER.spacing,v)
    return {x,z,yaw}
  })
}
const {main}=kreisel
const stands=[
  ...row(bahnhof.frame,145.35,8.31),
  ...row(elevation(main.at(0),main.at(main.length)),36.8,13.94)
]

class ElectricScooter extends Scooter {
  constructor(world,stand) {
    super(world,stand,null,E_SCOOTER)
    this.stand=stand
  }

  reset() {
    this.stop()
    resetDamage(this)
    this.state=VEHICLE_STATE.PARKED
    this.lean=this.steer=this.riderBlend=this.roll=this.frontOffset=0
    this.yaw=this.stand.yaw
    this.position.set(this.stand.x,0,this.stand.z)
    this.indexedAt.x=Infinity
    this.spring=null
    this.syncFootprint()
  }
}

export function createElectricScooters(world) {
  return stands.map(stand=>new ElectricScooter(world,stand))
}
