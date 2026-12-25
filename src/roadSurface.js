import { siteOffset } from './siteGround.js'
import { passageOffset } from './passages.js'
import { roadHeight } from './underpass.js'
import { terrain } from './terrain.js'
import { deckOffset } from './bridges.js'

export function floorHeight(x,z,y=0) {
  const deck=deckOffset(x,z)
  return deck>0 && y>=deck-.38 ? deck : passageOffset(x,z,y)||roadHeight(x,z,y)||siteOffset(x,z)
}

export function wheelHeight(vehicle,{x,z},radius) {
  const index=(z>0?2:0)+(x>0?1:0)
  return radius+(vehicle.travel?.[index]??0)
}

// Räder und Kontaktschatten bleiben auch an einer Brückenkante auf
// derselben Ebene. Die untere Strasse kann mehrere Meter tiefer liegen.
export function vehicleGround(x,z,base) {
  const ground=terrain(x,z)
  const height=ground+floorHeight(x,z,base-ground)
  return Math.abs(height-base)>.85 ? base : height
}

// Lokale Neigung entlang der Achsen des Modells, auch bei Schrägfahrt.
export function alignVehicle(vehicle,{wheelbase,halfTrack:w,axleCentre=0,suspension}) {
  const {x,y,z}=vehicle.position
  const base=terrain(x,z)+y
  const c=Math.cos(vehicle.yaw),s=Math.sin(vehicle.yaw)
  const sample=(u,v)=>vehicleGround(x+u*c+v*s,z-u*s+v*c,base)
  const back=axleCentre-wheelbase/2,front=axleCentre+wheelbase/2
  const a=sample(-w,back),b=sample(w,back),l=sample(-w,front),r=sample(w,front)
  vehicle.bank=Math.atan(Math.max(-.12,Math.min(.12,(r+b-a-l)/(4*w))))
  // Beim Motorrad liegen die Aufstandspunkte auf der Mittellinie.
  const rear=suspension?(a+b)/2:sample(0,back)
  const nose=suspension?(l+r)/2:sample(0,front)
  vehicle.pitch=-Math.atan((nose-rear)/wheelbase)
  vehicle.contact=(rear+nose)/2+axleCentre*Math.tan(vehicle.pitch)
  if(!suspension) return
  // Eine starre Ebene durch den Mittelwert aller vier Räder lässt auf
  // verwundenen Zufahrten zwei Reifen abheben. Den Rest federt jedes Rad ab.
  const travel=vehicle.travel??=new Float32Array(4)
  const tilt=w*Math.tan(vehicle.bank)
  const limit=d=>Math.max(-suspension,Math.min(suspension,d))
  travel[0]=limit(a-rear+tilt)
  travel[1]=limit(b-rear-tilt)
  travel[2]=limit(l-nose+tilt)
  travel[3]=limit(r-nose-tilt)
}
