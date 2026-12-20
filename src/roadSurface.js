import { passageOffset } from './passages.js'
import { roadHeight } from './underpass.js'
import { terrain } from './terrain.js'
import { deckOffset } from './bridges.js'

export function floorHeight(x,z,y=0) {
  const deck=deckOffset(x,z)
  return deck>0 && y>=deck-.38 ? deck : passageOffset(x,z,y)||roadHeight(x,z,y)
}

// Lokale Neigung entlang der Achsen des Modells, auch bei Schrägfahrt.
export function alignVehicle(vehicle,{wheelbase,halfTrack:w,axleCentre=0}) {
  const {x,y,z}=vehicle.position
  const base=terrain(x,z)+y
  const level=(u,v)=>{
    const ground=terrain(u,v)
    const height=ground+floorHeight(u,v,base-ground)
    // Neben einer Brückenkante darf ein einzelnes Rad die Karosserie
    // nicht mehrere Meter zur unteren Strasse kippen.
    return Math.abs(height-base)>.85 ? base : height
  }
  const c=Math.cos(vehicle.yaw),s=Math.sin(vehicle.yaw)
  const sample=(u,v)=>level(x+u*c+v*s,z-u*s+v*c)
  const back=axleCentre-wheelbase/2,front=axleCentre+wheelbase/2
  const a=sample(-w,back),b=sample(w,back),l=sample(-w,front),r=sample(w,front)
  vehicle.pitch=-Math.atan((l+r-a-b)/(2*wheelbase))
  vehicle.bank=Math.atan(Math.max(-.12,Math.min(.12,(r+b-a-l)/(4*w))))
  vehicle.contact=(a+b+l+r)/4+axleCentre*Math.tan(vehicle.pitch)
}
