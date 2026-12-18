import { CatmullRomCurve3, Vector3 } from 'three'

// Nur der oberirdische Ast. Die beiden Strassenklassen sind im Datensatz
// entgegengesetzt orientiert. Positive Querabstände liegen Richtung Zoll rechts.
export function emmishofenAxis(roads,project) {
  const nodes=[project([-77.85,-413.78])],segments=new Set()
  const first=String(project([-74.6,-412.65]))
  const links=roads.filter(r=>r.kind==='secondary'||r.kind==='primary')
  for(const [kind,end] of [['secondary',[94.14,-274.1]],['primary',[286.94,-579.76]]]) {
    const target=String(project(end))
    while(String(nodes.at(-1))!==target) {
      const current=String(nodes.at(-1))
      const candidates=links.filter(r=>r.kind===kind && !segments.has(r) &&
        r.p.some(p=>String(p)===current) &&
        (segments.size || r.p.some(p=>String(p)===first)))
      if(candidates.length!==1) throw Error('Kartenanschluss SOCAR – Zoll prüfen')
      const [road]=candidates
      segments.add(road)
      nodes.push(road.p.find(p=>String(p)!==current))
    }
  }
  const curve=new CatmullRomCurve3(nodes.map(([x,z])=>new Vector3(x,0,z)))
  curve.arcLengthDivisions=1400
  const length=curve.getLength()
  function frame(s) {
    const t=Math.max(0,Math.min(1,s/length))
    const {x,z}=curve.getPointAt(t),{x:dx,z:dz}=curve.getTangentAt(t)
    return {dx,dz,point:(d=0)=>[x-d*dz+(s-t*length)*dx,z+d*dx+(s-t*length)*dz]}
  }
  const at=(s,d)=>frame(s).point(d)
  return {nodes,segments,frame,at,length}
}

