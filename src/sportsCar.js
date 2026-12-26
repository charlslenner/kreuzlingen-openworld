import { createCarModel, createCarShadow } from './carModel.js'

export function sportsCar(scene) {
  const drawModel=createCarModel(scene)
  const drawShadow=createCarShadow(scene)
  return {
    draw(car,visible,distanceSq,time) {
      drawModel(car,visible,distanceSq,time)
      drawShadow(car,visible)
    }
  }
}
