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
  treeShadow: 234,
  near: 60,
  medium: 110,
  buildingMedium: 180,
  buildingView: 400,
  skylineStep: 8,
  view: 196,
  preload: 30,
  hysteresis: 12,
  shadows: Object.freeze({
    Near: Object.freeze({extent:58,size:1536,step:16,blend:18}),
    Mid: Object.freeze({extent:240,size:2048,step:29,blend:36}),
    Far: Object.freeze({extent:576,size:1280,step:86}),
    Moving: Object.freeze({extent:31,size:1024,step:0,blend:12}),
    Traffic: Object.freeze({extent:228,size:768,step:0})
  }),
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
  acceleration: 31,
  braking: 26,
  changeDirection: 28,
  turn: 20,
  airControl: 5,
  gravity: 16.5,
  jumpSpeed: 6.25,
  lookDelay: .85,
  walkStride: 1.92,
  runStride: 3.28
})

export const CAMERA = Object.freeze({
  walk: 3.95,
  shop: 2.95,
  bike: 4.85,
  car: 6.35,
  pitch: .085,
  minPitch: -.36,
  maxPitch: 1.16,
  drag: .005,
  mouse: .00255,
  fov: 58,
  portraitFov: 73,
  sprintFov: 4,
  driveFov: 7,
  follow: 5.2,
  followVehicle: 6.4,
  returnRate: 5.8,
  maxTurn: 4.1
})

export const CAR = Object.freeze({
  topSpeed: 100/3.6,
  reverseSpeed: 22/3.6,
  halfWidth: 1.075,
  halfLength: 2.25,
  height: 1.205,
  wheelbase: 2.58,
  halfTrack: .834,
  tyreRadius: .331,
  seatZ: .19,
  acceleration: 9.1,
  braking: 14.5,
  reverseAcceleration: 5,
  handbrake: 10.7,
  steering: 13,
  returnRate: 17,
  lock: .531,
  cornerSpeed: 9.5,
  suspension: .09,
  exitSpeed: .45,
  parking: Object.freeze({x:-1.68,z:19.9,yaw:-2.94})
})

export const SCOOTER = Object.freeze({
  topSpeed: 34/3.6,
  playerTopSpeed: 90/3.6,
  playerAcceleration: 8.4,
  playerBraking: 12.8,
  steering: 17,
  returnRate: 19,
  lock: .69,
  cornerSpeed: 5.9,
  maxLean: .57,
  wheelbase: 1.42,
  halfTrack: .2,
  height: 1.235,
  riderHeight: 1.73,
  walkSpeed: 1.38,
  acceleration: 1.65,
  braking: 3,
  halfWidth: .415,
  halfLength: 1.055,
  tyreRadius: .315,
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
