// Stützpunkte der vorliegenden swisstopo-Achse in Ost/Süd-Metern.
// Das letzte Teilstück reicht über die Schienen bis zum nächsten Kartenknoten.
const chain=[
  [-237.13,336.07],[-261.72,354.3],[-270.44,361.32],[-277.93,368.72],
  [-284.22,376.09],[-289.7,383.85],[-292.72,393.16],[-302.32,433.17],
  [-310.78,470.33],[-314.46,486.09],[-317.78,500.23],[-320.36,511.54],
  [-327.4,539.83],[-334,569.72],[-335.49,574.98],[-342.44,607.29],
  [-347.53,632.72],[-351.43,657.33],[-351.98,668.59],[-354.48,683.52],
  [-356.88,702.87],[-360.43,724.65],[-362.97,737.57],[-364.84,744.04],
  [-369.76,758.62],[-384.63,797.94],[-390.76,812.55],[-399.24,830.42],
  [-403.11,837.74],[-410.88,850.77],[-422.59,868.72],[-427.26,876.05],[-440.97,894.44]
]

export function bernrainAxis(roads,project) {
  const points=chain.map(project),segments=new Set(),normals=[],nodes=[]
  let length=0
  for(const [i,[x,z]] of points.entries()) {
    if(i) {
      const [u,v]=points[i-1]
      const a=String(points[i-1]),b=String(points[i])
      const road=roads.find(r=>r.kind==='secondary'&&(
        String(r.p[0])===a&&String(r.p[1])===b||String(r.p[0])===b&&String(r.p[1])===a))
      if(!road) throw Error('Bernrainstrasse nach Kartenimport prüfen bei '+chain[i])
      segments.add(road)
      const l=Math.hypot(x-u,z-v)
      normals.push([(v-z)/l,(x-u)/l])
      length+=l
    }
    nodes.push([length,x,z])
  }
  // Versatz positiv rechts bergauf. Gemeinsame Gehrung auch an der
  // engen Kurve zwischen Bächliweg und Akazienweg.
  const joins=nodes.map((_,i)=>{
    const [x,z]=normals[i-1]??normals[0],[u,v]=normals[i]??normals.at(-1)
    const den=1+x*u+z*v
    return [(x+u)/den,(z+v)/den]
  })
  function at(s,d=0) {
    let i=0
    while(i<normals.length-1&&s>nodes[i+1][0]) i++
    const [a,x,z]=nodes[i],[b,u,v]=nodes[i+1],t=(s-a)/(b-a)
    const [dx,dz]=joins[i],[du,dv]=joins[i+1]
    return [x+(u-x)*t+d*(dx+(du-dx)*t),z+(v-z)*t+d*(dz+(dv-dz)*t)]
  }
  function local([x,z]) {
    let best=Infinity,s=0,d=0,inside=false
    for(let i=0;i<normals.length;i++){
      const [a,u,v]=nodes[i],[nx,nz]=normals[i]
      const offset=(x-u)*nx+(z-v)*nz
      const run=(x-u)*nz-(z-v)*nx
      const len=nodes[i+1][0]-a
      const shift=j=>offset*(joins[j][0]*nz-joins[j][1]*nx)
      const start=shift(i),span=len+shift(i+1)-start
      if(span<=0) continue
      const delta=run-start
      // An den Gehrungen den Abschnitt wählen, in dem der Punkt liegt.
      // Die Verlängerung der benachbarten Kurve kann sonst näher sein.
      const inSpan=delta>=-1e-8&&delta<=span+1e-8
      const error=offset*offset+Math.max(0,-delta,delta-span)**2
      if((inSpan&&!inside)||(inSpan===inside&&error<best)) {
        inside=inSpan
        best=error
        s=a+len*delta/span
        d=offset
      }
    }
    return [s,d]
  }
  return {nodes,segments,at,local,length}
}
