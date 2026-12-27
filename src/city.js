import { resolveTrafficContacts, updateCoasting } from './vehicleContacts.js'
import { VEHICLE_STATE } from './scooter.js'
import { parkVisit, returningDrivers } from './park.js'

// Fahrende Personen und Fahrzeuge behalten ihre Identität unabhängig vom
// Grafikaufbau. Pro Schritt gibt es genau eine Steuerung pro Fahrzeug.
export function stepTraffic(dt,session,chunks,visible) {
  const {traffic,people,world,vehicles,vehicle,bike,car,fleet,garage=[]}=session
  for(const v of vehicles) if(v?.damage) v.damage.time+=dt
  traffic.parking=parkVisit
  returningDrivers(session)
  traffic.update(dt,session,people.obstacles,chunks,visible)
  if(vehicle!==car) updateCoasting(car,dt,world,chunks)
  for(const other of garage) if(other!==vehicle) updateCoasting(other,dt,world,chunks)
  for(const other of fleet) if(!other.ai && other!==vehicle) updateCoasting(other,dt,world,chunks)
  const pushed=bike?.state===VEHICLE_STATE.PARKED && updateCoasting(bike,dt,world,chunks)
  for(const kick of session.kicks??[]) if(kick!==vehicle) kick.pushed=updateCoasting(kick,dt,world,chunks)
  resolveTrafficContacts(vehicles,world,chunks,session.transition?vehicle:null)
  if(vehicle!==car) car.syncFootprint(world)
  for(const other of garage) if(other!==vehicle) other.syncFootprint(world)
  for(const other of fleet) if(other!==vehicle) other.syncFootprint(world)
  if(bike?.state===VEHICLE_STATE.PARKED && (pushed || bike.impact || bike.collisionTime)) bike.syncFootprint()
  for(const kick of session.kicks??[]) if(kick!==vehicle && (kick.pushed || kick.impact || kick.collisionTime)) kick.syncFootprint()
  if(vehicle && !session.passenger) session.syncRider()
  people.update(dt,session,visible,chunks)
}
