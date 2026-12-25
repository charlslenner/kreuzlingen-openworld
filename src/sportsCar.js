import { createCarModel, createCarShadow } from './carModel.js'

export function sportsCar(scene) {
  const drawModel=createCarModel(scene)
  const drawShadow=createCarShadow(scene)
  return {
    draw(car,visible,occupied) {
      drawModel(car,visible,occupied)
      drawShadow(car,visible)
    }
  }
}
