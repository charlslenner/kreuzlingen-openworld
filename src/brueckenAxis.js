// Kartenpunkte in Ost/Süd. Die fünf Meter zwischen den Einmündungen
// bleiben ausschliesslich Teil der Konstanzerstrasse.
const east=[
  [582.09,-412.27],[527.78,-407.45],[485.16,-402.49],[411.96,-394.84],
  [389.44,-392.34],[300.96,-383.15],[292.5,-382.56],[286.91,-380.43],
  [282.47,-380.73],[274.01,-380.14],[257.52,-378.57],[247.46,-377.55],
  [240.19,-378.19],[218.88,-375.71],[208.85,-373.88],[199.19,-372.87],
  [195.15,-373.18],[191.9,-374.31],[181.31,-379.3]
]
const west=[[178.99,-374.83],[132.11,-398.72],[40.77,-445.73],[38.72,-447.3]]

export function brueckenAxis(roads,project) {
  const nodes=east.concat(west).map(project),segments=new Set()
  const stations=[0],join=east.length
  for(let i=1;i<nodes.length;i++) {
    const [x,z]=nodes[i-1],[u,v]=nodes[i]
    stations.push(stations[i-1]+Math.hypot(u-x,v-z))
    if(i===join) continue
    const road=roads.find(r=>r.kind==='minor'&&r.p.some(([a,b])=>a===x&&b===z)
      &&r.p.some(([a,b])=>a===u&&b===v))
    if(!road) throw Error('Kartenanschluss Brückenstrasse prüfen '+i)
    segments.add(road)
  }
  const end=stations[join-1],start=stations[join],length=stations.at(-1)
  // Die Knoten der beiden Arme unabhängig glätten. Für die Durchfahrt
  // wird im Bereich des Versatzes zwischen den Tangenten interpoliert.
  function sample(s,first,last) {
    let i=first
    while(i<last-1&&s>stations[i+1]) i++
    const t=(s-stations[i])/(stations[i+1]-stations[i])
    const [x,z]=nodes[i],[u,v]=nodes[i+1]
    return [x+t*(u-x),z+t*(v-z)]
  }
  function centre(s) {
    if(s>end-5&&s<start+5) {
      const t=(s-end+5)/(start-end+10),q=t*t*(3-2*t)
      const [x,z]=sample(s,0,join-1),[u,v]=sample(s,join,nodes.length-1)
      return [x+q*(u-x),z+q*(v-z)]
    }
    const first=s<=end?0:join,last=s<=end?join-1:nodes.length-1
    const [x,z]=sample(s,first,last),[u,v]=sample(s-3,first,last),[a,b]=sample(s+3,first,last)
    return [(2*x+u+a)/4,(2*z+v+b)/4]
  }
  function frame(s) {
    const [x,z]=centre(s),[a,b]=centre(s-1.5),[u,v]=centre(s+1.5)
    const len=Math.hypot(u-a,v-b),dx=(u-a)/len,dz=(v-b)/len
    return {dx,dz,point:(d=0)=>[x-d*dz,z+d*dx]}
  }
  return {nodes,segments,length,end,start,frame,at:(s,d)=>frame(s).point(d)}
}
