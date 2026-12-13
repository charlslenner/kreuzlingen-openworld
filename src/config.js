// All distances in metres. Run npm run geo after increasing data coverage.
export const WORLD = Object.freeze({
  radius: 1000,
  chunk: 64,
  near: 54,
  medium: 110,
  view: 196,
  preload: 30,
  hysteresis: 12,
  shadowStep: 18,
  pixelsPerMetre: 7,
  buildBudgetMs: 3
})

export const coverage = WORLD.radius + WORLD.view + WORLD.preload + WORLD.chunk
