import { Car } from './car.js'
import { FLEET_SPECS } from './config.js'

export function createFleet() {
  return FLEET_SPECS.map(spec=>new Car(spec))
}
