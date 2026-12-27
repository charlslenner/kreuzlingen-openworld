import { BERNEGG, world } from './berneggSite.js'

// Beide Fronten zeigen zum Rolltor. Beim Auto ist die Vorwärtsachse
// lokal −Z, beim Motorrad +Z. Die mittlere Einfahrt bleibt frei.
function bay(u,v,yaw) {
  const [x,z]=world(u,v)
  return Object.freeze({x,z,yaw})
}

export const HURACAN_PARKING=bay(-7.46,-4.42,BERNEGG.yaw-Math.PI)
// Die Maschine weist leicht zur Mitte des Vorplatzes. So bleibt die
// Fahrertür im mittleren Feld frei und die Gerade führt am Kübel vorbei.
export const VROD_PARKING=bay(-12.88,-4.99,BERNEGG.yaw+.15)
