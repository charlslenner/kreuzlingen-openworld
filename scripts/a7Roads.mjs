import fs from 'node:fs'
import { origin, tile, fromGrid } from './tiles.mjs'
import { trim, snapSeams } from './seams.mjs'

// Die Kacheln folgen der A7 vom Autobahnzoll bis zu den Rampen in Müllheim.
const tiles=[[8608,5718],[8608,5719],[8608,5720],[8607,5720],[8607,5721],[8606,5720],[8606,5721],
  [8605,5721],[8604,5721],[8603,5721],[8603,5722],[8602,5721],[8602,5722],
  [8601,5722],[8601,5723]]
const motorway=[],snap=snapSeams()
const same=(a,b)=>String(a)===String(b)
for(const [x,y] of tiles) {
  const layer=(await tile(x,y)).layers.transportation
  for(let i=0;i<layer.length;i++) {
    const f=layer.feature(i)
    const {brunnel,ramp}=f.properties
    if(f.properties.class!=='motorway') continue
    for(const raw of f.loadGeometry()) {
      const points=raw.map(q=>[x+q.x/layer.extent,y+q.y/layer.extent])
      let line
      for(let k=1;k<points.length;k++) {
        const piece=trim(points[k-1],points[k],[x,y])
        if(!piece) continue
        const [a,b]=piece.map(snap).map(fromGrid)
        if(same(a,b)) continue
        if(!line||!same(line.p.at(-1),a)) {
          line={brunnel,ramp,p:[a]}
          motorway.push(line)
        }
        line.p.push(b)
      }
    }
  }
}
// Die Teilstücke sind in Fahrtrichtung digitalisiert. Begrenzen der Suche
// auf einzelne Äste verhindert unbemerkte Routenwechsel bei Kartenupdates.
function trace(start,end,ramp=0) {
  const p=[start],tunnels=[],bridges=[]
  while(!same(p.at(-1),end)) {
    const choices=motorway.filter(r=>r.ramp===ramp&&r.p.some((q,i)=>i+1<r.p.length&&same(q,p.at(-1))))
    const road=choices.length===1?choices[0]:choices.find(c=>same(c.p.at(-1),end))
    if(!road||p.length>3000) throw Error('A7-Verbindung prüfen bei '+p.at(-1))
    const first=p.length-1
    const offset=road.p.findIndex(q=>same(q,p.at(-1)))
    for(const q of road.p.slice(offset+1)) {
      p.push(q)
      if(same(q,end)) break
    }
    if(road.brunnel==='tunnel'||road.brunnel==='bridge') {
      const spans=road.brunnel==='tunnel'?tunnels:bridges
      if(spans.at(-1)?.[1]===first) spans.at(-1)[1]=p.length-1
      else spans.push([first,p.length-1])
    }
  }
  return {p,tunnels,bridges}
}
function chain(...points) {
  const p=[points[0]]
  for(const end of points.slice(1)) p.push(...trace(p.at(-1),end).p.slice(1))
  return p
}

// Vor dem Girsberg bleibt der vorhandene Strassenbau massgeblich. Die
// Fahrwege am Euregiokreisel verbinden dort die einzelnen Kartensegmente.
const zollWest=chain([-414.77,-722.26],[-505.31,-512.9],[-511.97,-467.34])
const zollEast=chain([-500.55,-461.57],[-466.65,-477.98],[-465.55,-483.23],
  [-477.43,-509.9],[-470.68,-514.87],[-422.87,-650.55])

// Ausfahrt Müllheim, Abbieger unter dem Brückenpaar und Einfahrt
// Kreuzlingen. Die kurzen Querstriche der Kartensignatur laufen teils
// gegen die Fahrtrichtung. An den Verknüpfungen überspringen wir sie.
const exit=[-12199.61,6861.7],entry=[-12166.31,6851.78],turn=[-12460.52,6973.92]
const west=trace([-517.17,-465.62],exit)
const east=trace(entry,[-498.85,-457.58])
const off=trace([-12217.26,6867.28],turn,1)
const on=trace([-12458.74,6981.93],[-12193.28,6875.66],1)
const outbound=[...zollWest,...west.p,...off.p]
const inbound=[turn,...on.p,...east.p,...zollEast]
const shift=(spans,n)=>spans.map(pair=>pair.map(i=>i+n))
const spans=key=>({outbound:shift(west[key],zollWest.length),inbound:shift(east[key],1+on.p.length)})

// Ab hier liegen die Autobahnäste ausserhalb der spielbaren Route.
function branches(paths,ramp) {
  return paths.map(([id,start,end])=>{
    const {p,bridges}=trace(start,end,ramp)
    return {id,p,bridges}
  })
}
const scenery=branches([
  ['mainWest',exit,[-12817.71,7156.03]],
  ['mainEast',[-12809.03,7166.32],entry],
  ['a23West',[-12307.53,7096.81],[-12797.09,7137.52]],
  ['a23East',[-12640.17,7113.48],[-12319.73,7112.75]]
],0)

// Kreuzlingen Süd. Zwei gegenläufige Rampen überqueren beide Fahrbahnen
// der A7. Der östliche Zubringer wird ab der Zusammenführung zweispurig.
const south=branches([
  ['offWest',[-1575.96,1934.31],[-1311.14,1854.17]],
  ['onWest',[-1310.46,1848.52],[-1597.15,2072.67]],
  ['offEast',[-1555.12,1928.63],[-1458.74,1854.16]],
  ['onEast',[-1371.16,1838.99],[-1514.62,1769.75]],
  ['feeder',[-999.61,1974.82],[-1310.4,1851.34]]
],1)

const data={source:'© swisstopo, ch.swisstopo.base.vt',origin,tiles,outbound,inbound,
  tunnels:spans('tunnels'),bridges:spans('bridges'),
  ramps:{outbound:outbound.findIndex(p=>same(p,exit)),inbound:inbound.findIndex(p=>same(p,entry))},
  scenery,south}
for(const [key,anchor] of [['outbound',[-856.42,-15.3]],['inbound',[-850.09,-2.58]]]) {
  const p=data[key],t=data.tunnels[key]
  const length=p.slice(1).reduce((s,[x,z],i)=>s+Math.hypot(x-p[i][0],z-p[i][1]),0)
  if(!p.some(q=>same(q,anchor))||Math.abs(length-15775)>30||t.length!==4||
    data.bridges[key].length!==1) throw Error('Fahrbahn prüfen: '+key)
  console.log(key,p.length,'Punkte,',Math.round(length),'m, Tunnel',t,'Brücken',data.bridges[key])
}
fs.writeFileSync('src/a7Roads.json',JSON.stringify(data)+'\n')
