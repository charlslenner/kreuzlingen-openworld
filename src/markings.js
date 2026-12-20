// Continue dashes through degree-two nodes, including clipped source-tile
// endpoints. Split long paint strips for chunk ownership, never at a dash
// restart. Their colour and widths are illustrative like the road surface.
export const widths={motorway:7.6,service:3.6,primary:10,secondary:8.6,minor:4.5,footway:1.8,path:1.4,track:2.7,rail:3}

// Snap the SWISSIMAGE reference point to the generalised carriageway.
export function zebra([x,z],roads,emit) {
  let best=4,centre
  for(const {kind,p:[[a,b],[u,v]]} of roads) {
    if(!(widths[kind]>=4)) continue
    const len=Math.hypot(u-a,v-b),ux=(u-a)/len,uz=(v-b)/len
    const along=Math.min(len,Math.max(0,(x-a)*ux+(z-b)*uz))
    const cx=a+along*ux,cz=b+along*uz,d=Math.hypot(cx-x,cz-z)
    if(d>=best) continue
    best=d
    centre={cx,cz,ux,uz,width:widths[kind]}
  }
  if(!centre) return
  const {cx,cz,ux,uz,width}=centre
  const stripes=Math.floor(width/.9)
  for(let i=0;i<stripes;i++) {
    const offset=(i-(stripes-1)/2)*.9
    if(stripes>6 && !offset) continue
    emit({x:cx+offset*uz,z:cz-offset*ux,ux,uz,length:3.6,width:.49,color:0xffda3f,y:.003})
  }
}

export function markings(roads,emit) {
  const links=new Map(), seen=new Set()
  const key=(kind,pt)=>kind+','+pt
  for(const road of roads) {
    if(!['primary','secondary','rail'].includes(road.kind)) continue
    for(const pt of road.p) {
      const id=key(road.kind,pt)
      if(!links.has(id)) links.set(id,[])
      links.get(id).push(road)
    }
  }
  function trace(road,from) {
    let phase=0
    while(road && !seen.has(road)) {
      seen.add(road)
      const {p,kind}=road
      const end=String(p[0])===String(from) ? p[1] : p[0]
      const [x,z]=from, dx=end[0]-x, dz=end[1]-z
      const length=Math.hypot(dx,dz)
      const ux=dx/length, uz=dz/length
      const rail=kind==='rail'
      const offset=rail ? .72 : widths[kind]/2-.44
      function strip(start,stop,side,width,color) {
        if(stop-start<.001) return
        const t=(start+stop)/2
        emit({x:x+t*ux+side*uz,z:z+t*uz-side*ux,ux,uz,length:stop-start,width,color},road)
      }
      for(const side of [-offset,offset]) {
        for(let t=0;t<length;t+=12)
          strip(t,Math.min(t+12,length),side,.14,rail?0x414243:0xe4dfca)
      }
      if(!rail) for(let t=-phase;t<length;t+=7)
        strip(Math.max(0,t),Math.min(t+3,length),0,.18,0xf5f2df)
      phase=(phase+length)%7
      const next=links.get(key(kind,end))
      from=end
      road=next.length===2 ? next.find(r=>!seen.has(r)) : null
    }
  }
  for(const junctions of [true,false]) for(const list of links.values()) {
    if(junctions && list.length===2) continue
    for(const road of list) {
      const from=road.p.find(pt=>links.get(key(road.kind,pt))===list)
      trace(road,from)
    }
  }
}
