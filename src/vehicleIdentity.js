// Einmal am echten Fahrzeug festmachen. Ein späterer Umbau der Reihenfolge
// im Verkehrs- oder Sichtraster hat keine Auswirkung auf frühere Ereignisse.
const ids=new WeakMap()

export function vehicleId(session,vehicle) {
  if(!vehicle) return null
  let id=ids.get(vehicle)
  if(id) return id
  if(vehicle===session.car) id='Mustang'
  else if(vehicle===session.huracan) id='Huracán'
  else if(vehicle===session.vrod) id='V-Rod'
  else if(vehicle===session.bike) id='Sportmotorrad'
  else if(vehicle===session.helicopter) id='MH-6M'
  else if(vehicle.spec?.plate) id='TG '+vehicle.spec.plate
  else if(session.kicks?.includes(vehicle)) id='E-Scooter '+(session.kicks.indexOf(vehicle)+1)
  else if(session.buses?.includes(vehicle)) id=['Postauto 923','Linienbus blau','Linienbus rot'][session.buses.indexOf(vehicle)]
  if(id) ids.set(vehicle,id)
  return id??null
}

// session.driving gilt bereits auf dem Weg zur Tür, auch als Fahrgast.
// Für die Verantwortung zählt die tatsächliche Steuerung im Ereignisbild.
export function driverId(session,vehicle) {
  if(!vehicle || session.buses?.includes(vehicle)) return null
  if(vehicle===session.bike && vehicle.state==='NPC_DRIVING') {
    const rider=session.scooterNPC?.health
    return rider?.tripState?.includes('MOUNT')?null:rider?.personality.index??null
  }
  if(vehicle.driver) return vehicle.driver.exit?null:vehicle.driver.health.personality.index
  if(vehicle!==session.vehicle || session.transition || session.passenger || session.player?.crash) return null
  if(vehicle.spec?.riderHeight && vehicle.state!=='PLAYER_DRIVING') return null
  if(vehicle.state==='BOARDING' || vehicle.state==='PARKED' || vehicle.state==='ABANDONED') return null
  return 'player'
}
