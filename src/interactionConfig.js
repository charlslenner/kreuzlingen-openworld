// Meter, Sekunden und Bogenmass. Die Belegung läuft nur in Spielzeit.
export const INTERACTION = Object.freeze({
  cell: 4, search: 2.6, radius: 1.72, stickiness: .24, refresh: .09,
  walk: 1.42, turn: 4.6, step: .24, align: .32, sit: 1.12, rise: 1.04,
  lean: .84, recline: 1.58, sitUp: 1.46, hold: .35,
  lease: 5, approachLimit: 11, stopSpeed: 3.8, maxRise: .34,
  min: 9, max: 32, chance: .44, gap: .55,
  vehicleSide: .137, vehicleReach: 1.05,
  quickStop: Object.freeze({min:3,max:7,chance:.6}),
  exitWait:1.5, sideStep:.64, wallLimit:64, stride:.415, edgeStand:.26,
  // Aussenhaut am hinteren Kotflügel (69 % der halben Fahrzeuglänge).
  // Reihenfolge wie bei den Türankern, zuletzt der Huracán.
  panel: Object.freeze([.805,.81,.785,.85,.835,.88,.895,.899,.88,.905,.95,.974,.98,.99]),
})

export const INTERACTION_LABELS = Object.freeze({
  sit: 'Hinsetzen', lean: 'Anlehnen', shoulder: 'Anlehnen', rail: 'Abstützen',
  bed: 'Hinlegen', lounger: 'Entspannen', edge: 'Hinsetzen'
})

// Die Ortsdaten bestimmen Chance und Sitzdauer. Ein zeitlich begrenzter
// Halt (Arbeit, Einkauf, Parkieren) muss auch für den Rückweg reichen.
export const NPC_INTERACTIONS = Object.freeze({
  search: 3.2, shopSearch: 1.9, driverSearch: 4.75,
  scan: 1.25, cooldown: 32, spread: 43, retry: 9,
  separation: 1.34, busBonus: 1.55, restBonus: 1.25,
  workLimit: 4.5, parkingLimit: 7, shoppingLimit: 7,
  riskScan: .075, busScan: .26, busRange: 25, rejoinLimit: 2.4, impactBlend: .22,
  displacement: .15, crowd: .45, emergency: .84
})
