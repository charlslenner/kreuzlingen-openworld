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
  mass: 1410,
  topSpeed: 100/3.6,
  reverseSpeed: 22/3.6,
  halfWidth: 1.075,
  halfLength: 2.25,
  height: 1.205,
  wheelbase: 2.58,
  halfTrack: .834,
  tyreRadius: .331,
  seatX: -.373,
  seatY: .427,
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
  mass: 263,
  reverseSpeed: 5/3.6,
  pushAcceleration: 2.35,
  pushDelay: .34,
  pushStride: 1.17,
  suspension: .075,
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

// Modellmasse, Massen und Fahrwerte sind Spielparameter. Die Farbtöne,
// Kontrollschilder und Karosserien sind frei gestaltet.
const classes={
  city:   [1.74,3.58,1.52,2.36,.279,.55, .035, .63,8.1,12.7, 'Kleinwagen'],
  hatch:  [1.82,4.08,1.46,2.57,.304,.50, .005, .59,8.7,13.4, 'Schrägheck'],
  saloon: [1.91,4.67,1.44,2.80,.323,.49, .085, .54,9.4,13.7, 'Limousine'],
  estate: [1.93,4.76,1.54,2.83,.319,.53, .015, .54,8.9,13.2, 'Kombi'],
  suv:    [1.96,4.37,1.73,2.66,.352,.68, .035, .57,8.2,12.6, 'Kompakt-SUV'],
  van:    [2.04,4.84,2.12,2.97,.348,.81,-.46, .52,7.1,11.5, 'Lieferwagen']
}
export const FLEET_SPECS=Object.freeze([
  ['city',0xb62632,1020,5.4,81,315204], ['city',0xe7e5dc,970,5.9,84,82473],
  ['hatch',0x234a74,1210,6.8,91,217526], ['hatch',0xb9c3c9,1280,6.3,89,53192],
  ['saloon',0x414953,1540,7.4,97,127483], ['saloon',0xd4c2a1,1480,7.7,98,62037],
  ['estate',0x24564a,1620,6.1,93,214057], ['estate',0x959da9,1570,6.4,95,274512],
  ['suv',0x38516a,1710,5.8,90,190638], ['van',0xecece7,2130,4.1,78,268349]
].map(([kind,color,mass,acceleration,limit,plate],i)=>{
  const [width,length,height,wheelbase,tyreRadius,seatY,seatZ,lock,cornerSpeed,braking,label]=classes[kind]
  return Object.freeze({...CAR,kind,color,mass,acceleration,plate,label,variant:i%2,
    halfWidth:width/2,halfLength:length/2,height,wheelbase,tyreRadius,halfTrack:width/2-.162,
    seatY,seatZ,seatX:-width*.209,lock,cornerSpeed,braking,topSpeed:limit/3.6,
    reverseSpeed:(kind==='van'?14:18)/3.6,steering:kind==='van'?9:12,handbrake:braking*.71})
}))
export const TRAFFIC_DETAIL=Object.freeze({near:46,medium:105,view:188,takeoverSpeed:1.35})

// Gemeinsame Parameter für Sportwagen, Verkehr und Motorrad.
export const DYNAMICS = Object.freeze({
  frequency: 120,
  step: .068,
  wheelStep: .165,
  margin: .035,
  headOn: .96,
  wallFriction: .145,
  wallBounce: .065,
  pairBounce: .105,
  pairFriction: .17,
  suspensionRate: 19,
  gravity: 12.5,
  sideGrip: 5,
  bikeSideGrip: 8,
  spinFriction: 6,
  recoilDecay: 14,
  recovery: .35,
  easyStep: .12,
  mediumStep: .20,
  maxStep: .30
})
