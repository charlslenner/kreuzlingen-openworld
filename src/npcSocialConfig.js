// Sekunden Spielzeit und Meter. Die Zeit für eine Antwort beginnt beim
// Handheben. Alle Entscheidungen laufen auf einer eigenen Zufallsfolge.
export const SOCIAL=Object.freeze({
  seed:4031, scan:.36, targetScan:.105, sightScan:.115, eventScan:.15,
  range:5.8, playerRange:6.2, passRange:7.5, height:1.15,
  recognition:.42, nearest:.48, busySpeed:3.55, keepTarget:.34,
  eye:[.24,.45], replyDelay:[.39,.65], replyWindow:3.45, release:.22,
  pairPause:[32,67], playerPause:18, separation:8, retry:7, pause:[5,11],
  warm:30, trusted:16, wary:12, negative:25, approach:2.08, minimum:1.05,
  chance:{stranger:.18,known:.54,answer:.65,talk:.56,walk:.68,join:.52,visitor:.67,
    reject:.48,raise:.67,newTalk:.82,knownTalk:1.65},
  occupiedPressure:.77, shortPressure:.48, nodRange:1, waveRange:3.45,
  dangerTime:1, reach:.72, neighbour:.36, doorWidth:1.65, doorDepth:2.1, busGap:7.1,
  stepHeight:.37, seatedGap:.54, otherGap:1.09, queueGap:1.17, space:.88,
  arrival:.12, gazeIn:.22, gazeOut:.24, reaction:.42, reactDuration:1.08,
  waitLook:1.45, waitCycle:3.6, lookCycle:5, seeAlso:.31, walkStart:.63, parting:1.25,
  brief:[3,8], talk:[8,20], long:[20,45], turn:[1.65,2.45], visit:[4,12],
  joinAfter:1.7, thirdRange:2.22, groupScan:.44, walkTurn:[3.7,6.4],
  walkLimit:215, awayLimit:2, activityMinimum:2.5, margin:6,
  gestures:['open','shrug','point','shake','palms','both','hip','shift','fold'],
  listening:['nod','lean','shift','look'], walking:['open','nod','look','raise'],
  duration:{look:1.15,nod:.82,raise:1.24,wave:1.72,thanks:1.26,bye:1.37,away:1.14,
    shake:1.13,point:1.58,angry:1.32,refuse:1.33,warn:1.24,other:1.56}
})
