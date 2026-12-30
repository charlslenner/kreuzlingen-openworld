// Sekunden laufender Spielzeit, Distanzen in Metern. Die Obergrenzen gelten
// pro Person. Die kleine Liste der IDs umfasst auch verdrängte Ereignisse.
export const MEMORY=Object.freeze({
  events:32, ids:48, contacts:10, vehicles:12, places:6,
  radius:4.8, floor:1.6, areaTime:135, positiveGap:14, repeatWindow:18,
  short:[5,30], medium:[60,300], long:[300,1800], severe:2700
})

// life ist der Ausgangswert für die Person selbst, witness derjenige für
// einen Zeugen. Bei Störungen gibt erst repeat dem Erlebnis mehr Gewicht.
// effect ist die Wertung von -1 bis +1, area die örtliche Gefahrenstärke.
export const experiences=Object.freeze({
  noise:     {name:'Geräusch',life:9,effect:0},
  close:     {name:'Enge Begegnung',life:13,effect:0,gap:4},
  horn:      {name:'Hupe',life:17,repeat:110,effect:-.025,repeated:-.16,driving:true},
  block:     {name:'Weg versperrt',life:24,repeat:150,effect:-.06,repeated:-.22,area:.31},
  pressure:  {name:'Bedrängen',life:28,repeat:205,effect:-.1,repeated:-.27,area:.44},
  near:      {name:'Beinaheunfall',life:214,witness:94,effect:-.56,area:.78,driving:true},
  collision: {name:'Angefahren',life:1080,witness:194,effect:-.85,area:1,driving:true},
  attack:    {name:'Angriff',life:1190,witness:216,effect:-.9,area:1},
  takeover:  {name:'Fahrzeugübernahme',life:1250,witness:178,effect:-.75,area:.45},
  ownVehicle:{name:'Eigenes Fahrzeug',life:705,effect:0,gap:12},
  exit:      {name:'Ausstieg',life:480,effect:0,gap:6},
  encounter: {name:'Begegnung',life:940,effect:0},
  contact:   {name:'Bekanntschaft',life:516,effect:0,gap:30},
  greeting:  {name:'Gruss erwidert',life:420,effect:.045,gap:75},
  social:    {name:'Persönliche Begegnung',life:1220,effect:.14},
  friction:  {name:'Unfreundliche Begegnung',life:350,effect:-.19},
  peace:     {name:'Friedlicher Besuch',life:735,effect:.13,gap:20},
  neighbour: {name:'Gemeinsame Pause',life:795,effect:.16,gap:30},
  space:     {name:'Platz gemacht',life:583,effect:.12,gap:16},
  yield:     {name:'Vortritt erhalten',life:615,effect:.15,gap:15,driving:true}
})

export const RELATIONSHIPS=Object.freeze({
  // Ein Sichtkontakt am Anfang desselben Gesprächs zählt nur einmal.
  sightGap:55, greetingTrust:10, known:30, like:15, familiar:34,
  familiarTrust:16, friendTrust:42, friendSympathy:47
})

// Ein kurzer Hinweis löst ausschliesslich eine Körperreaktion aus.
// Vorrang und Unterbrechung liegen beim gemeinsamen Begegnungssystem.
export const SOCIAL_EVENTS=Object.freeze({
  life:{danger:4.7,thanks:4.2,attention:1.6},
  interval:.32, vehicleGap:29, attentionGap:8, driverGap:18,
  vehicleRange:15, vehicleSpeed:21, driverRange:6, driverSpeed:.18,
  aircraftRange:30, aircraftHeight:23, aircraftSpeed:35, fallRange:8,
  stareRange:3.7, stareTime:2.4, giveWayRange:1.28, giveWayTime:2.9,
  minCuriosity:.38, pointCuriosity:.61, driverTrust:5
})
