// Sekunden der laufenden Simulation, Wege in Metern. Die Planungsuhr
// hat absichtlich keine Verbindung zu Sonne, Echtzeituhr oder Verkehr.
export const DAY = Object.freeze({
  seed: 70, seconds: 1800, startHour: 6, hours: 16, needsStep: .5,
  periods: [
    {hour:6, name:'Morgen', prefer:['stop','shop']},
    {hour:9, name:'Vormittag', prefer:['shop','window','view']},
    {hour:12, name:'Mittag', prefer:['cafe','bench','shop']},
    {hour:14, name:'Nachmittag', prefer:['park','window','shop','view']},
    {hour:18, name:'Abend', prefer:['park','bench','view']}
  ],
  needs: {fatigue:.0047, recover:.034, thirst:.0022, shopping:.003, curiosity:.005,
    pause:.006, movement:.008, hurry:.025},
  first:[.18,1.85], decide:[5,11], after:[16,35], repeat:[80,145], shopRepeat:[156,246],
  history:6, range:110, maxCustomers:2, minimumScore:.45, noise:1.15,
  walkBudget:[138,213], rushBudget:[62,112], seat:[10,25], short:[3,8], park:[8,16],
  shopping:40, busMinimum:3, busLeave:11, relaxedStart:3.6,
  sidePause:[1.3,3.8], glance:[6,17], glanceRadius:14,
  turnaround:.23, sideChance:.35, routineBonus:2.3, nearbyMin:1.5,
  turn:4.3, accel:2.7, brake:3.7, tolerance:.035, avoidAfter:.42, abandonAfter:5.4,
  retry:.45, detour:.78, step:.115, crossingCheck:1.05, maxResume:32,
  crossSpeed:1.64, hurrySpeed:3.46, busSample:.2, busMargin:.78, approachRange:110,
  parkLook:[.6,1.65], parkBreak:[2,5.2], watchSpeed:2.7
})

export const SHOP=Object.freeze({
  inspect:[1.4,3.7],take:1.36,drink:3.1,discard:1.3,pay:2.5,queueDelay:.4,
  patience:[17,24],block:5.6,minimumTime:18,returnTime:4.6,brief:1.45,
  shift:[2.6,5.7],restChance:.48,secondShelf:.53,browseChance:.17,bagChance:.22,
  coffeeChance:.23,canChance:.47,tableChance:.52,hurry:1.33,speed:1.36,
  maxStep:.072,firstWait:27,lookAtBike:[1.3,2.7],notice:7,binAccess:2.45,
  lean:[3,5],leanChance:.37,waitCycle:3.2,joinRadius:.43,
  thirst:.63, drinkChance:.57, basket:.53,
  aisle:{sample:.085,link:2.36,retry:.47,wait:.58,turn:5.2}
})

// Kombination aus zwei Vorlieben. Index ist die unveränderliche
// personality.index, auch für die beiden zuletzt hinzugekommenen Lenker.
export const habits=Object.freeze([
  'EK','PN','NE','EG','SG','SN','GS','KN','NP','PE',
  'HS','PK','GS','HN','NS','PG','KE','NH','GN','SK',
  'KN','HP','GS','NH','EK','SN','PH','GK','EN','KH',
  'GN','KE','EH','NG','PS'
])
export const profiles=Object.freeze({
  S:{name:'Spaziergang', gait:'normal', pace:1.21, likes:['park','bench','window','view'],stay:1.18},
  E:{name:'Einkauf', gait:'purposeful', pace:1.45, likes:['shop','window','cafe'],stay:1},
  P:{name:'Pendeln', gait:'purposeful', pace:1.54, likes:['stop','bench'],stay:.86},
  G:{name:'Gemütlich',gait:'relaxed',pace:1.02,likes:['bench','park','cafe'],stay:1.45},
  H:{name:'Eilig',gait:'hurried',pace:1.74,likes:['stop','shop'],stay:.57},
  N:{name:'Neugierig',gait:'normal',pace:1.3,likes:['view','window','park'],stay:1.05},
  K:{name:'Stammgast',gait:'careful',pace:1.19,likes:['shop','bench','cafe'],stay:1.14}
})

export const LADY=Object.freeze({
  gaze:[2.4,5.7], scan:.44, rest:[6.5,19], breath:[.92,1.1], shift:[3.6,9.3],
  lookAround:.23, sensor:31, field:1.48, turn:4.6, smoke:8.3
})

export const GAITS=Object.freeze({
  normal:    {stride:1,    swing:1,   lean:0,    head:0},
  relaxed:   {stride:.91,  swing:.74, lean:-.05, head:-.07},
  purposeful:{stride:1.03, swing:1.1, lean:.025,head:.03},
  hurried:   {stride:1.07, swing:1.2, lean:.074,head:-.02},
  careful:   {stride:.84,  swing:.68, lean:.02, head:.18},
  rested:    {stride:.82,  swing:.61, lean:-.02,head:.08},
  drink:     {stride:.94,  swing:.8,  lean:0,   head:.03},
  bag:       {stride:.91,  swing:.77, lean:.01, head:.05}
})
