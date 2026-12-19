// Vom Schweizer Zollplatz bis zur Einfahrt in den Kreisel an der Löwenstrasse.
// Positive Querabstände weisen in Richtung Migros nach rechts (Westen).
const points=[
  [578.91,-464.85],[581.08,-439.98],[582.09,-412.27],[587.06,-370.18],
  [591,-337.71],[592.57,-321.27],[597.02,-283.99],[599.86,-265.17],
  [603.62,-241.14],[606.78,-225.53],[609.52,-211.12],[617.18,-174.72],
  [627.5,-127.52],[632.8,-106.34],[633.75,-99.93],[633.44,-95.5],
  [633.07,-94.29],[636.75,-91.96],[638.4,-90.39],[641.3,-86.83],
  [643.03,-81.24],[650.98,-50.07],[654.15,-34.06],[661.73,-1.68],
  [669.63,30.7],[671.48,38.3],[673.75,49.91],[681.33,82.7],
  [694.44,146.71],[703.87,190.31],[706.13,201.52],[711.06,223.52],
  [715.59,246.33],[720.06,265.92],[727.74,303.13],[735.74,336.72]
]
export function hauptAxis(roads,project) {
  const nodes=points.map(project),segments=new Set(),stations=[0]
  for(let i=1;i<nodes.length;i++) {
    const [x,z]=nodes[i-1],[u,v]=nodes[i]
    const road=roads.find(r=>r.p.some(([a,b])=>a===x&&b===z)&&r.p.some(([a,b])=>a===u&&b===v))
    if(!road) throw Error('Anschluss der Hauptstrasse prüfen '+i)
    segments.add(road)
    stations.push(stations.at(-1)+Math.hypot(x-u,z-v))
  }
  function sample(s) {
    let i=1
    while(i<nodes.length-1&&stations[i]<s) i++
    const [x,z]=nodes[i-1],[u,v]=nodes[i],t=(s-stations[i-1])/(stations[i]-stations[i-1])
    return [x+t*(u-x),z+t*(v-z)]
  }
  function centre(s) {
    // Den kurzen Versatz am Bahnhof über die ganze Einmündung ausrunden.
    const r=s>stations[12]&&s<stations[21]?10:3
    const [a,b]=sample(s-r),[x,z]=sample(s),[u,v]=sample(s+r)
    return [(a+2*x+u)/4,(b+2*z+v)/4]
  }
  function at(s,d=0) {
    const [x,z]=centre(s)
    if(!d) return [x,z]
    const [a,b]=centre(s-3),[u,v]=centre(s+3),k=d/Math.hypot(u-a,v-b)
    return [x-k*(v-b),z+k*(u-a)]
  }
  return {at,nodes,segments,stations,length:stations.at(-1)}
}
