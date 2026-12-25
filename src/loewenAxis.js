import { elevation } from './landmarks.js'

// Knoten der swissTLM-Achse. s ab Löwenkreisel, d positiv links zur Shell.
const route=[
  [692.86,348.52],[669.12,350.65],[650.61,352.27],[609.93,354.37],
  [572.86,355.19],[503.51,354.72],[479.31,354.45],[458.37,355.71],
  [442.71,358.47],[428.3,363.21],[412.71,369.18],[405.93,372.55],
  [394.38,378.83],[365.79,398.76],[337.94,415.85],[321.61,425.06],
  [318.44,427.54],[316.88,429.58],[312.17,435.71]
]
export function loewenAxis(roads,project,kreisel) {
  const segments=new Set()
  const nodes=route.map(project)
  const same=([x,z],[u,v])=>x===u&&z===v
  function claim(a,b) {
    const road=roads.find(({p:[u,v]})=>same(a,u)&&same(b,v)||same(a,v)&&same(b,u))
    if(!road) throw Error('Löwenstrasse nach Kartenimport prüfen bei '+a)
    segments.add(road)
  }
  for(let i=1;i<nodes.length;i++) claim(nodes[i-1],nodes[i])
  const ring=project([308.39,445.49])
  const circle=roads.filter(r=>r.kind==='secondary'&&r.p.every(([x,z])=>Math.hypot(x-ring[0],z-ring[1])<11.6))
  if(circle.length!==24) throw Error('Nationalstrassenkreisel prüfen')
  for(const r of circle) segments.add(r)
  // Einmündungen bis zum jeweils nächsten Kartenknoten.
  const arms=[
    [1,668.98,362.71],[2,649.23,326.57],[4,569,417.58],
    [5,490.05,420.93],[5,515.3,323.11],[11,422.83,407.55],
    [12,389.52,359.65],[12,396.65,390.44],[17,312.85,393.09]
  ].map(([i,x,z])=>{
    const end=project([x,z])
    claim(nodes[i],end)
    return elevation(nodes[i],end)
  })
  const exits=[[[297.9,446.48],[280.13,445.26]],[[313.8,454.57],[320.53,467.28]]]
    .map(([a,b])=>{
      claim(project(a),project(b))
      return elevation(ring,project(b))
    })
  const points=[[kreisel.fountain.x,kreisel.fountain.z],...kreisel.west.points.slice(1,-1),...nodes,ring]
  const parts=[],stations=[0]
  for(let i=1;i<points.length;i++){
    const e=elevation(points[i-1],points[i])
    parts.push(e)
    stations.push(stations.at(-1)+e.length)
  }
  const length=stations.at(-1)
  function sample(s) {
    let i=0
    while(i<parts.length-1&&s>stations[i+1]) i++
    return parts[i].point(s-stations[i],0)
  }
  function at(s,d=0) {
    const a=sample(s-5),b=sample(s+5),[x,z]=sample(s)
    const p=[(a[0]+2*x+b[0])/4,(a[1]+2*z+b[1])/4]
    return elevation(p,[p[0]+b[0]-a[0],p[1]+b[1]-a[1]]).point(0,d)
  }
  function local([x,z]) {
    let best=Infinity,result
    for(const [i,e] of parts.entries()) {
      const [s,d]=e.local([x,0,z])
      const dist=Math.hypot(d,Math.max(-s,s-e.length,0))
      if(dist<best) {
        best=dist
        result=[s+stations[i],d]
      }
    }
    return result
  }
  return {segments,nodes,stations,at,local,length,ring,circle,arms,exits}
}
