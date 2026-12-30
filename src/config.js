import { HURACAN_PARKING,VROD_PARKING } from './berneggParking.js'

// All distances in metres. Run npm run geo after increasing data coverage.
export const WORLD = Object.freeze({
  radius: 1000, // Spielgrenze und Gebäudeimport
  detailRadius: 200, // Bodenmaske und lokale Orientierung an der Station
  blend: 24,
  npcRange: 32,
  chunk: 64,
  terrainSteps: Object.freeze([2,2,4]),
  treeView: 184,
  treeDetail: 68,
  treeShadow: 234,
  trainNear: 32,
  trainMedium: 94,
  near: 60,
  medium: 110,
  buildingMedium: 180,
  hazeStart: 195,
  buildingView: 400,
  skylineStep: 8,
  view: 196,
  preload: 30,
  drivePreload: 1.55,
  driveDetail: .42,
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

// Nur die verbundene A7 erweitert die Spielfläche. Die Stadt behält
// ihren bisherigen Radius, Puffer und die Abstände für ihre Detailstufen.
export const A7=Object.freeze({
  sample:4, lane:3.55, inside:4.22, outside:5.8, tunnel:4.12, ramp:3.7,
  clearance:5.25, view:420, preload:120, leadSeconds:1.35, scenery:360, field:128,
  planStep:12, buildBudgetMs:1.5, batchVertices:2400,
  cityLimit:1360, grid:16, horizon:9000
})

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
  runStride: 3.28,
  plantWalk: .31,
  plantRun: .185,
  stopStep: .23,
  glanceRadius: 9
})

export const SWIM = Object.freeze({
  draft: 1.38, // Abstand von der Wasserlinie zum virtuellen Standpunkt
  rim: .93, // Länge des Übergangs am Beckenrand
  wade: .62, // Ab hier gehen Schritte in Schwimmzüge über
  depth: 1.03,
  speed: 1.55,
  fast: 2.42,
  stroke: 2.08,
  drag: 6.8
})

// Spielwerte in Metern und Sekunden. Die Rotorfläche und der nach hinten
// versetzte Heckrotor müssen auch beim Drehen zwischen Gebäuden frei bleiben.
export const FLIGHT=Object.freeze({
  speed:38, reverse:11, climb:13, sink:9, ceiling:145, turn:1.64,
  spool:1.2, spinDown:2.4, rotorSpeed:45, radius:6, rotorRadius:4.2, halfWidth:1.14,
  halfLength:2, jumpHeight:10, returnSpeed:48, returnClimb:16, returnSink:12,
  freefall:1.15, deploy:.72, glide:9, fastGlide:14, brake:2.1,
  descent:4.15, canopyTurn:1.94
})

export const CAMERA = Object.freeze({
  helicopter:11.6, helicopterPitch:.41, parachute:9.5, parachutePitch:.50,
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
  driveAhead: .038,
  cruiseSpeed: 100/3.6,
  fastSpeed: 300/3.6,
  fastFov: 8,
  fastDistance: 1.55,
  maxAhead: 1.85,
  maxClimb: .36,
  orbitFov: 115,
  trail: .44,
  rollDistance: 1.05,
  focusRate: 22,
  driftFollow: .78,
  speedDistance: .79,
  brakeDistance: .19,
  reverseDelay: .23,
  reverseThreshold: .58,
  bikeLean: .14,
  impactSpring: 20,
  follow: 5.2,
  followVehicle: 4.15,
  followStraight: 5.6,
  returnRate: 5.8,
  maxTurn: 4.1
})

export const FIGHT_CAMERA=Object.freeze({
  focus: .36,
  portraitFocus: .47,
  portraitReturn: 9.2,
  height: 1.12,
  lift: .23,
  shoulder: .54,
  narrow: 1.47,
  switchGain: .42,
  checkInterval: .12
})

// driveFront und brakeFront sind die Kraftanteile an der Vorderachse.
// topSpeed ist die Nenngeschwindigkeit auf Asphalt für die Übersetzung,
// aero ein auf die Stirnfläche bezogener Spielwert für den Luftwiderstand.
const carDefaults = Object.freeze({
  reverseAcceleration: 5,
  returnRate: 31,
  initialLock: .35,
  suspension: .09,
  exitSpeed: .45,
  parking: Object.freeze({x:-1.68,z:19.9,yaw:-2.94})
})

export const CAR = Object.freeze({
  ...carDefaults,
  mass: 1477,
  topSpeed: 220/3.6,
  aero: .406,
  driveFront: 0,
  brakeFront: .64,
  reverseSpeed: 22/3.6,
  halfWidth: 1,
  halfLength: 2.335,
  height: 1.385,
  wheelbase: 2.554,
  halfTrack: .735,
  tyreRadius: .318,
  seatX: -.371,
  seatY: .424,
  seatZ: .215,
  rearDrive: Object.freeze({
    peakRpm: 3200, idleDrop: .26, redlineDrop: .38, gripUse: .98,
    pull: Object.freeze([1,.965,.93,.895,.86])
  }),
  acceleration: 11.3,
  braking: 14,
  handbrake: 10.2,
  steering: 21,
  returnRate: 22,
  initialLock: .37,
  progression: .39,
  driftGrip: .12,
  bodyDamping: .63,
  lock: .507,
  cornerSpeed: 9.65,
  suspensionRate: 18,
  centreHeight: .474,
  frontWeight: .561,
  lateralGrip: 14.8
})

export const SCOOTER = Object.freeze({
  mass: 263,
  reverseSpeed: 5/3.6,
  pushAcceleration: 2.35,
  pushDelay: .34,
  pushStride: 1.17,
  suspension: .075,
  suspensionRate: 23,
  forkDive: .0039,
  crashSpeed: 13.5,
  crashDuration: 1.8,
  raiseDuration: 1.02,
  fallenHalfWidth: .635,
  fallenHeight: .8,
  slideFriction: 7.6,
  topSpeed: 34/3.6,
  playerTopSpeed: 290/3.6,
  playerAcceleration: 10.4,
  aero: .123,
  driveFront: 0,
  brakeFront: .73,
  playerBraking: 12.8,
  steering: 25,
  returnRate: 33,
  initialLock: .265,
  progression: .42,
  lateralGrip: 12.4,
  leanRate: 9.4,
  uprightRate: 12.6,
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

// Private Fahrzeuge im Schloss. Die Spielwerte beziehen sich auf die
// selbst modellierten Karosserien und sind keine Herstellerangaben.
export const HURACAN=Object.freeze({
  ...carDefaults,parking:HURACAN_PARKING,model:'huracan',label:'Huracán Performante',
  kind:'car',engine:'huracan',plate:640407,color:0x393a41,variant:1,
  halfWidth:1.088,halfLength:2.275,height:1.235,wheelbase:2.62,halfTrack:.82,tyreRadius:.342,
  seatX:-.389,seatY:.29,seatZ:.095,mass:1510,centreHeight:.432,frontWeight:.432,
  driveFront:.31,brakeFront:.61,topSpeed:320/3.6,reverseSpeed:20/3.6,aero:.326,
  acceleration:11.5,braking:14.7,handbrake:10.3,steering:22,lock:.545,cornerSpeed:10.8,
  lateralGrip:16.3,progression:.4,driftGrip:.18,bodyDamping:.72,suspensionRate:21
})

export const VROD=Object.freeze({
  ...SCOOTER,parking:VROD_PARKING,model:'vrod',label:'V-Rod Custom',engine:'vrod',
  halfWidth:.415,halfLength:1.165,height:1.065,riderHeight:1.64,wheelbase:1.66,tyreRadius:.335,
  mass:367,playerTopSpeed:210/3.6,playerAcceleration:8.3,playerBraking:11.4,aero:.23,
  brakeFront:.67,lock:.61,cornerSpeed:5.5,lateralGrip:10.8,maxLean:.48,leanRate:8.3,
  uprightRate:11.1,forkDive:.0032,
  rider:Object.freeze({
    seatZ:-.37,seatY:.645,column:.398,pitch:.46,
    grip:Object.freeze({x:.318,y:1.004,z:.217}),
    peg:Object.freeze({x:.255,y:.274,z:.17})
  })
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

// Zurufe in Hörweite. Abstände in Metern, Zeiten in Sekunden.
export const NPC_VOICE = Object.freeze({
  triggers: Object.freeze({hit:true,pass:true,horn:true,crowd:true}),
  silent: Object.freeze([]), // Bei Bedarf Personen-IDs aus personality.js ausnehmen.
  passSpeed: 12/3.6,
  passGap: .95, // Von der Fahrzeugseite bis zur Körpermitte
  hornDistance: 5,
  crowdDistance: .72,
  crowdTime: .85,
  cooldown: 5,
  personCooldown: 16,
  radius: 38,
  volume: .9
})

export const COMBAT = Object.freeze({
  health: 100,
  damage: 20,
  cooldown: .6,
  bufferWindow: .079,
  impact: .18,
  range: 1.25,
  stanceDistance: 1.015,
  cushion: .75,
  shortStep: .095,
  step: .18,
  longStep: .235,
  stepStart: .025,
  kickCooldown: .74,
  legClearance: .34,
  fistRadius: .294,
  kneeRadius: .229,
  footRadius: .224,
  respawn: 180,
  guardHold: .92,
  guardFade: .42,
  orient: .71,
  breakAway: 1.08,
  counterReach: .73,
  recoverStanding: 2.5,
  slowRate: .62,
  slowHold: .07,
  slowRelease: .08,
  slowSync: .56
})

// Zielhilfe der Spielfigur. Winkel in Grad, Wege in m, Zeiten in s.
// Der Suchradius beschreibt die Auswahl, die Trefferbahn bleibt am Modell.
export const MELEE_TARGET = Object.freeze({
  enabled:true, debug:false,
  searchRadius:2.7, autoAimAngle:30, attackRange:2,
  closeRange:.95, punchRange:1.4, targetMemory:.8,
  attackerAngle:100, attackerRange:1.7,
  angleCost:.55, attackerBonus:.58, memoryBonus:.43, // m pro Radiant bzw. m
  maxStepDistance:.7, stepSpeed:3.3, stepGrace:.15,
  // Ausfallschritt der weiten Attacke bis zum Aufsetzen des Standfusses.
  maxLunge:.9, lungeSpeed:4.2, plantDistance:1.1, punchPlant:1.12,
  maxRise:.26, maxDrift:.16, maxSide:.31, maxHeight:.53,
  kneeMin:.56, kneeMax:.74, maxPlantSpeed:.32, lateralHook:.7
})

// Werte pro Person streuen um die Grundwerte. Verfolgung in Metern ab
// dem ersten Treffer, Zeit seit dem letzten Kontakt in Sekunden.
export const MELEE = Object.freeze({
  fearful:    {fear:82, temper:24, courage:20, aggression:10, reaction:.23, stamina:22,
               pursue:0, contact:0, blind:0, speed:0, turn:7, withdraw:100},
  cautious:   {fear:50, temper:43, courage:48, aggression:31, reaction:.59, stamina:39,
               pursue:2, contact:2.8, blind:.72, speed:1.5, turn:5.4, withdraw:40},
  confident:  {fear:33, temper:62, courage:69, aggression:58, reaction:.48, stamina:66,
               pursue:6, contact:6, blind:1.45, speed:2.95, turn:6.6, withdraw:40},
  aggressive: {fear:15, temper:84, courage:87, aggression:85, reaction:.36, stamina:87,
               pursue:15, contact:12, blind:2.35, speed:3.85, turn:7.7, withdraw:0},
  objective:20, calm:.86, blocked:1.4, flee:6,
  observe:.12, think:.17, reactToSwing:.145, evade:.32, evadeSpeed:1.78, sidestep:1.24,
  approach:1.65, turning:.14, step:.126, stepSpeed:1.36,
  radius:.25, spacing:.55, maxRise:.19, stride:.068,
  pathCell:.32, pathNodes:112, repath:.38, returnSpeed:1.7,
  positions:6, separation:.55, respite:.47, recover:.36, pairGap:.82, crowdRadius:3.4,
  comboRest:.31, recoverCombo:.095, recoverSingle:.21,
  fistRadius:.213, kneeReach:.42, kickReach:.91,
  kneeDistance:.63, kickDistance:.99, hookDistance:.78,
  preferred:.82, retreat:.37, guardRise:.19, guardDrop:.36, shuffleStride:.88
})

// Nur Nahkampf. Weg in m, Zeiten in s, seitlicher Anteil des Impulses.
// Reihenfolge wie attacks in strike.js.
export const IMPACT = Object.freeze({
  profiles: [
    {power:1,    distance:.166, duration:.32, lateral:.035}, // links
    {power:1.04, distance:.188, duration:.34, lateral:.04},  // rechts
    {power:1.10, distance:.236, duration:.39, lateral:.61},  // Haken links
    {power:1.12, distance:.244, duration:.40, lateral:.63},  // Haken rechts
    {power:.86,  distance:.112, duration:.26, lateral:.025}, // kurz
    {power:1.16, distance:.27,  duration:.42, lateral:.035}, // Schritt
    {power:1.09, distance:.124, duration:.29, lateral:.02},  // Knie
    {power:1.27, distance:.31,  duration:.46, lateral:.015}  // Frontkick
  ],
  series: 1.38,
  carry: .46,
  maxDistance: .36,
  takeLoad: .04,
  supportDelay: .055,
  recover: .43,
  release: .82,
  fallStart: .105,
  ground: .59,
  settle: .78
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
  van:    [2.04,4.84,2.12,2.97,.348,.81,-.46, .52,7.1,11.5, 'Lieferwagen'],
  avant:  [2.14,5.12,1.56,2.948,.364,.492,-.074,.53,9.6,13.9,'Audi S6 Avant'],
  gt:     [2.14,4.84,1.32,2.64,.349,.357,.445,.52,10.5,14.4,'Mercedes-AMG GT Black Series']
}
export const FLEET_SPECS=Object.freeze([
  // Klasse, Farbe, kg, m/s², km/h, TG, Luftwiderstand, Antrieb vorn, Bremse vorn
  ['city',0xb62632,1020,5.4,150,315204,.411,1,.67], ['city',0xe7e5dc,970,5.9,165,82473,.366,1,.67],
  ['hatch',0x234a74,1210,6.8,190,217526,.416,1,.65], ['hatch',0xb9c3c9,1280,6.3,175,53192,.468,1,.65],
  ['saloon',0x414953,1540,7.4,200,127483,.515,0,.62], ['saloon',0xd4c2a1,1480,7.7,220,62037,.430,0,.62],
  ['estate',0x24564a,1620,6.1,185,214057,.453,1,.65], ['estate',0x959da9,1570,6.4,205,274512,.382,1,.65],
  ['suv',0x38516a,1710,5.8,185,190638,.391,.55,.66], ['van',0xecece7,2130,4.1,145,268349,.367,1,.69],
  ['estate',0x074cde,2050,8.8,270,670931,.385,.40,.63,'avant',.825,-.417],
  ['car',0xb4b9c2,1650,10.8,320,813752,.334,0,.61,'gt',.816,-.382]
].map(([kind,color,mass,acceleration,nominal,plate,aero,driveFront,brakeFront,model,track,seat],i)=>{
  const [width,length,height,wheelbase,tyreRadius,seatY,seatZ,lock,cornerSpeed,braking,label]=classes[model??kind]
  return Object.freeze({...carDefaults,kind,model,color,mass,acceleration,plate,label,variant:i%2,
    halfWidth:width/2,halfLength:length/2,height,wheelbase,tyreRadius,halfTrack:track??width/2-.162,
    seatY,seatZ,seatX:seat??-width*.209,lock,cornerSpeed,braking,topSpeed:nominal/3.6,
    aero,driveFront,brakeFront,
    suspensionRate:kind==='van'?15:kind==='suv'?16:kind==='hatch'?20:18,
    centreHeight:height*.365,frontWeight:kind==='van'?.578:kind==='city'?.57:.535,
    lateralGrip:braking+1.18,
    progression:kind==='city'?.32:kind==='hatch'?.36:kind==='van'?.48:.42,
    driftGrip:kind==='hatch'?.13:kind==='city'?.16:kind==='suv'?.23:kind==='van'?.30:.19,
    bodyDamping:kind==='suv'?.58:kind==='van'?.63:kind==='saloon'?.74:.66,
    reverseSpeed:(kind==='van'?14:18)/3.6,steering:kind==='van'?16:kind==='city'?23:20,handbrake:braking*.71})
}))
export const TRAFFIC_DETAIL=Object.freeze({
  near:46,medium:105,view:188,takeoverSpeed:1.35,
  carModel:36,fittings:19,margin:6
})
// Vorausschau und Zeitlücken in s, Beschleunigungen in m/s², Versatz in m.
export const TRAFFIC_AI=Object.freeze({
  forecast:2.3, comfortBrake:3.6, emergencyBrake:5.8, maxOffset:.48,
  sideAcceleration:2.35, minGap:.92, maxGap:1.4
})
// Türbewegungen und Sitzwechsel in Sekunden, kurze Wege in m/s.
export const BOARDING=Object.freeze({
  entry:1.54,exit:1.45,release:.86,cross:.38,highSeat:.13,approach:3.25,stepAway:2.17
})
export const PEOPLE_DETAIL=Object.freeze({near:15,medium:35,far:70,margin:2,mediumHz:22,farHz:10})

// Gemeinsame Parameter für Sportwagen, Verkehr und Motorrad.
export const DYNAMICS = Object.freeze({
  engineCutoff: 43,
  wheelDrag: 1.65,
  wheelPull: .095,
  tapLock: .66,
  tapDuration: .16,
  counterRate: 1.72,
  tractionCut: .265,
  tractionRise: 28,
  tractionReturn: 7,
  frequency: 120,
  step: .068,
  wheelStep: .165,
  margin: .035,
  headOn: .991,
  wallFriction: .114,
  wallBounce: .094,
  pairBounce: .105,
  pairFriction: .17,
  suspensionRate: 19,
  gravity: 12.5,
  sideGrip: 4.2,
  bikeSideGrip: 6.4,
  spinFriction: 4.7,
  recoilDecay: 9,
  tyreStiffness: 204,
  handbrakeRelease: 7.5,
  handbrakeApply: 24,
  handbrakeYaw: 2.3,
  tyreRecovery: 8,
  tyreSlideGrip: .84,
  bikeTurnRate: 17,
  steerExponent: 2,
  speedLockGain: 1.12,
  steeringResponse: 10.9,
  steeringReturn: 10.8,
  steeringRatio: 1.24,
  steeringStart: .07,
  steeringLow: 2.7,
  steeringHigh: 7.8,
  assistDuration: .32,
  turnAssist: 3.5,
  centreAssist: 10,
  counterAssist: 18,
  brakeAssist: 6,
  throttleRise: .25,
  brakeRise: .09,
  reverseDelay: .10,
  reverseRise: .20,
  pitchGain: .0037,
  rollGain: .0091,
  steerDeadZone: .085,
  recovery: .35,
  easyStep: .12,
  mediumStep: .20,
  maxStep: .30
})

// Kippgrenze über Spurweite und Schwerpunkthöhe, Impulse in m/s.
export const ROLLOVER=Object.freeze({
  sideImpact: 14.5, trip: 8.5, landing: 5.8, minStep: .14,
  maxRate: 8.3, slideDrag: 7.4, bounce: .19, angularLoss: .69,
  settleTime: .32, maxPitch: .38, exitGap: .58
})

// Ganggrenzen bis zur Nenndrehzahl in km/h, intern m/s. Der höchste Gang
// bietet oberhalb des Nennwerts noch Reserve für den Auslauf des Motors.
const gearbox=(idle,redline,nominal,...gears)=>Object.freeze({
  idle,redline,nominal:nominal/3.6,
  limits:Object.freeze([...gears,nominal*1.12].map(kmh=>kmh/3.6))
})
export const GEARS=Object.freeze({
  car:gearbox(740,6000,220,58,99,143,191),
  bike:gearbox(1420,11900,290,77,127,174,219,262),
  huracan:gearbox(930,8500,320,72,112,156,201,249,294),
  vrod:gearbox(1100,8900,210,66,108,153,186),
  city:gearbox(990,5830,150,38,66,97,132),
  hatch:gearbox(860,6280,190,48,83,123,165),
  saloon:gearbox(740,5710,200,49,88,129,174),
  estate:gearbox(795,4680,185,44,79,119,161),
  suv:gearbox(825,4970,185,43,80,120,161),
  van:gearbox(680,3710,145,36,63,94,126),
  bus:Object.freeze({idle:630,redline:2140,limits:Object.freeze([4.2,7.3,10.8,14])})
})

export const engineProfile=spec=>spec.engine??(spec.riderHeight?'bike':spec.kind??'car')

export const SURFACES=Object.freeze({
  asphalt: {grip:1,drag:1},
  concrete:{grip:.985,drag:1.04},
  pavement:{grip:.925,drag:1.19},
  paving:  {grip:.87,drag:1.33,unevenness:.003},
  gravel:  {grip:.72,drag:2.15,unevenness:.007},
  grass:   {grip:.61,drag:3.35,unevenness:.012}
})

// Die Masse kommen vom Standmodell. Fahrwerte und Abstände sind Spielwerte.
export const E_SCOOTER=Object.freeze({
  electric:true,
  mass:96, halfWidth:.29, halfLength:.60, height:1.23, riderHeight:1.97,
  wheelbase:.866, tyreRadius:.125, deck:.151, grip:.175, handleHeight:1.18, rake:.188,
  suspension:.027, suspensionRate:36, forkDive:.0021,
  topSpeed:20/3.6, acceleration:3.35, braking:5.1,
  reverseSpeed:3/3.6, pushAcceleration:1.55, pushDelay:.4, pushStride:1.12,
  throttleRise:.52, brakeRise:.19,
  lock:.74, cornerSpeed:3.1, steering:19, returnRate:26,
  initialLock:.48, progression:.28, lateralGrip:5.6,
  maxLean:.35, leanRate:9.5, uprightRate:13.5,
  near:18, view:65, spacing:1.55
})
