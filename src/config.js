// All distances in metres. Run npm run geo after increasing data coverage.
export const WORLD = Object.freeze({
  radius: 1000,
  detailRadius: 200,
  blend: 24,
  npcRange: 32,
  chunk: 64,
  terrainSteps: Object.freeze([2,2,4]),
  treeView: 184,
  treeDetail: 68,
  treeShadow: 76,
  foliageShadowStart: 26,
  foliageShadowEnd: 40,
  near: 60,
  medium: 110,
  buildingMedium: 180,
  buildingView: 400,
  skylineStep: 8,
  view: 196,
  preload: 30,
  hysteresis: 12,
  shadowStep: 18,
  pixelsPerMetre: 7,
  buildBudgetMs: 3
})

export const coverage = WORLD.radius + WORLD.view + WORLD.preload + WORLD.chunk

// Lokale Modellmasse nach den drei Ansichten, keine Vermessung.
export const STATION = Object.freeze({
  pumps: Object.freeze([-10.92,-3.58,4.45]),
  row: 8.65,
  islandWidth: 1.38,
  islandLength: 4.6,
  pylon: Object.freeze({x:11.53,z:26.88,yaw:-.12}),
  container: Object.freeze({x:12.28,z:25.27})
})

export const MOVEMENT = Object.freeze({
  walk: 12/3.6,
  run: 30/3.6,
  lookDelay: .85
})

export const CAR = Object.freeze({
  topSpeed: 100/3.6,
  reverseSpeed: 22/3.6,
  halfWidth: 1.06,
  halfLength: 2.31,
  height: 1.36,
  wheelbase: 2.74,
  halfTrack: .92,
  tyreRadius: .35,
  suspension: .09,
  exitSpeed: .45,
  parking: Object.freeze({x:-1.68,z:19.9,yaw:-2.94})
})

export const SCOOTER = Object.freeze({
  topSpeed: 34/3.6,
  playerTopSpeed: 50/3.6,
  playerAcceleration: 2.8,
  playerBraking: 6.2,
  wheelbase: 1.27,
  halfTrack: .22,
  height: 1.38,
  walkSpeed: 1.38,
  acceleration: 1.65,
  braking: 3,
  halfWidth: .39,
  halfLength: 1,
  tyreRadius: .237,
  view: 105,
  firstDeparture: 7,
  homeWait: [120,300],
  shopWait: [15,30]
})

export const BUS = Object.freeze({
  wheelbase: 7.16,
  halfTrack: 1.15,
  tyreRadius: .51,
  suspension: .16,
  axleCentre: -.08,
  halfWidth: 1.55,
  halfLength: 6.1
})

export const COMBAT = Object.freeze({
  health: 100,
  damage: 20,
  cooldown: .6,
  impact: .18,
  range: 1.25,
  respawn: 180
})

export const EMPLOYEE = Object.freeze({
  walkSpeed: 1.05,
  radius: .25,
  wait: [4, 9]
})
