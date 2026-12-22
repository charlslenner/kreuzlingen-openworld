import { elevation } from './landmarks.js'

// Achsen aus area.json. Die Reihenfolge der Ringknoten entspricht der
// Fahrtrichtung. Der Radius beschreibt die Fahrspur, nicht die Insel.
const loewen=[
  [735.74,336.72],[734.55,337.55],[732.98,339.59],[731.82,342.03],[731.88,344.44],
  [732.32,346.44],[733.18,348.83],[734.44,350.81],[736.5,352.78],[738.94,353.93],
  [741.37,354.28],[743.38,354.23],[745.79,353.78],[747.38,352.94],[748.97,351.7],
  [750.54,349.65],[751.29,347.23],[751.23,344.41],[750.35,341.22],[749.1,339.24],
  [747.44,337.26],[745,336.11],[742.96,335.35],[739.34,335.43],[736.94,336.29]
]
const baeren=[
  [780.7,437.41],[777.52,439.49],[775.96,441.54],[775.19,443.57],[774.88,447.59],
  [775.77,451.19],[777.42,453.16],[778.66,454.34],[779.89,455.12],[782.32,455.87],
  [783.93,455.83],[786.35,455.78],[788.75,454.92],[789.94,454.09],[791.9,451.64],
  [793.44,447.99],[793.35,443.97],[792.08,441.18],[790.01,438.82],[787.15,437.27],[783.92,436.94]
]

function path(points) {
  const parts=[],stations=[0]
  for(let i=1;i<points.length;i++) {
    const part=elevation(points[i-1],points[i])
    parts.push(part)
    stations.push(stations.at(-1)+part.length)
  }
  function sample(s) {
    let i=0
    while(i<parts.length-1&&s>stations[i+1]) i++
    return parts[i].point(s-stations[i],0)
  }
  function at(s,d=0) {
    const a=sample(s-2),b=sample(s+2),[x,z]=sample(s)
    const p=[(a[0]+2*x+b[0])/4,(a[1]+2*z+b[1])/4]
    return elevation(p,[p[0]+b[0]-a[0],p[1]+b[1]-a[1]]).point(0,d)
  }
  return {at,length:stations.at(-1),points}
}

export function kreiselAxis(roads,project,haupt) {
  const segments=new Set()
  function trace(points,target=segments) {
    const nodes=points.map(project)
    for(let i=1;i<nodes.length;i++) {
      const [x,z]=nodes[i-1],[u,v]=nodes[i]
      const road=roads.find(({p:[a,b]})=>
        a[0]===x&&a[1]===z&&b[0]===u&&b[1]===v||a[0]===u&&a[1]===v&&b[0]===x&&b[1]===z)
      if(!road) throw Error('Kreiselanschluss prüfen bei '+points[i])
      target.add(road)
    }
    return nodes
  }
  function ring(outline) {
    const nodes=trace([...outline,outline[0]]).slice(1)
    const centre=[0,1].map(i=>{
      const values=outline.map(pt=>pt[i])
      return (Math.max(...values)+Math.min(...values))/2
    })
    const [x,z]=project(centre)
    const radius=nodes.reduce((sum,[u,v])=>sum+Math.hypot(x-u,z-v),0)/nodes.length
    return {x,z,radius,nodes}
  }
  const fountain=ring(loewen),flowers=ring(baeren)
  const link=trace([loewen[11],[744.64,356.62],[747.67,365.8],[773.1,421.91],[779.87,436.23]])
  trace([[781.99,441],baeren[0]])
  const start=[fountain.x,fountain.z],end=[flowers.x,flowers.z]
  const main=path([start,...link,project(baeren[0]),end])
  // Der parallele Weg im Park folgt dem Kartenverlauf hinter der Haltekante.
  const walk=path(trace([loewen[14],[755.11,355.98],[757.58,358.34],[758.85,361.13],
    [767.31,379.03],[774.54,395.75],[785.54,419.22],[786.44,423.22],
    [786.5,426.03],[785.76,428.86],[783.01,432.54],[779.87,436.23]]))
  trace([[747.67,365.8],[754.05,362.84],[758.85,361.13]])
  const arm=(centre,...points)=>path([centre,...trace(points)])
  // Durchgehend gerade Haltekanten parallel zum mittleren Achsensegment.
  const axis=elevation(main.at(30),main.at(76))
  const platform=elevation(axis.point(-30,9.7),axis.point(70,9.7))
  const frame=elevation(start,end)
  function location(x,z) {
    if(Math.abs(x-fountain.x)>190||Math.abs(z-fountain.z)>190) return
    const [s,d]=frame.local([x,0,z])
    if(s>=14&&s<=97&&d>=-6&&d<14) return 'Bärenplatz'
    if(d>=14&&d<170&&s>11+.24*d&&s<102-.26*d) return 'Dreispitz'
  }
  const park=arm(start,loewen[17],[755.27,344.73],[809.51,336.29])
  const school=arm(end,baeren[17],[816.63,421.34])
  const south=arm(end,baeren[13],[792.03,457.26],[795.36,462.01],[806.11,474.23],[817.22,484.04])
  // Die drei bestehenden Kreiselarme nur verlängern. Die Buskurven
  // verwenden weiter ihre ursprünglichen Bezugspunkte und Längen.
  const extra=new Set()
  const extend=(base,...points)=>path([...base.points,...trace(points,extra).slice(1)])
  const branch=(...points)=>path(trace(points,extra))
  const tip=[938,331.03],sand=[861.36,329.11],east=[967.74,308.26]
  const dreispitz={
    segments:extra,
    park:extend(park,[809.51,336.29],sand,[868.98,327.34],[918.77,318.19],
      [923.2,318.09],[926.86,319.22],[930.95,321.94],[934.25,325.49],tip),
    school:extend(school,[816.63,421.34],[828.52,411.84],[850.75,396.07],[890.81,366.24],tip,east),
    south:extend(south,[817.22,484.04],[836.08,498.49],[843.45,503.55],[874.18,525.78]),
    sand:branch(sand,[859.36,311.87],[857.58,304.28]),
    approach:branch([828.52,411.84],[835.23,423.75],[836.12,427.34],[836.57,429.34],[835.06,434.2]),
    drive:branch([843.45,503.55],[851.3,493.73],[857.97,485.54],[870.15,471.21],[875.29,466.67],[879.64,462.96],[889.59,457.11],[891.97,455.05]),
    lane:branch([795.36,462.01],[805.69,455.35],[811.5,462.46],[817.69,469.15],[823.87,475.05],[841.94,489.92],[836.08,498.49])
  }
  // Generalisierte Wege im Park liegen unter den modellierten Kieswegen.
  branch([868.98,327.34],[869.86,330.93],[869.1,332.96],[867.93,334.59],[886.25,360.72],[890.81,366.24])
  branch([805.69,455.35],[807.67,453.7])
  branch([841.94,489.92],[843.5,487.47])
  return {segments,fountain,flowers,main,walk,platform,location,park,school,south,dreispitz,
    north:{at:(s,d=0)=>haupt.at(haupt.length+fountain.radius-s,d),length:19},
    west:arm(start,loewen[4],[729.45,344.09],[692.86,348.52]),
    bear:arm(end,baeren[5],[768.26,458.19],[765.91,461.06],[763.59,465.53],[760.91,472.02],[758.64,478.9])}
}
