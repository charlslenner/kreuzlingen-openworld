import { bahnhof, crossings, haupt, kreisel, loewen, places, roads, untersee } from './area.js'
import { konstanzerAxis } from './konstanzerStreet.js'
import { rebstockAxis } from './rebstockStreet.js'

// Entfernungen entlang der vorhandenen Strassenachsen. Nur ein Paar direkt
// gegenüberliegender Randpunkte bildet eine Querung. Dazwischen gibt es
// weder freiwillige Pausen noch Startpositionen.
const west=konstanzerAxis(roads),east=rebstockAxis(roads)
const konst=(s,d)=>s< -9?[s,west.zAt(s)+d]:east.at(s,d)
const [left,right]=crossings.map(p=>p[0])
const [south,north]=places.filter(p=>p.kind==='bus').map(p=>p.pt[0])

function path(at,knots,y=0) {
  const nodes=[]
  function add(s,d,stop) {
    const [x,z]=at(s,d)
    nodes.push({x,z,y,stop:stop==='bus'?true:stop,busStop:stop==='bus'})
  }
  for(let i=0;i<knots.length;i++) {
    const [s,d,stop]=knots[i]
    if(i) {
      const [a,b]=knots[i-1]
      if(a===s) nodes.at(-1).cross=true
      else {
        const count=Math.ceil(Math.abs(s-a)/3)
        for(let j=1;j<count;j++) add(a+(s-a)*j/count,b+(d-b)*j/count)
      }
    }
    add(s,d,stop)
  }
  return nodes
}

// Eine zusätzliche Ausbuchtung um die Masten an den Haltestellen und
// Wegweisern. Die Längsmasse der übrigen Abschnitte sind Spielpositionen.
export const footpaths=[
  path(konst,[[-48,5.1],[left,5.1],[left,-4.96],[1,-5.19],
    [16,-5.19],[north-1.8,-4.83,'bus'],[22,-4.83],[25,-5.21],[61,-5.21]]),
  path(konst,[[-83,-4.88],[left,-4.88],[left,5.32],[south-1.65,5.32,'bus'],[67,5.32]]),
  path(konst,[[-75,-4.9],[-221.8,-4.9],[-221.8,5.14],[-78,5.14]]),
  path(konst,[[52,5.2],[right,5.2],[right,-5.1],[175,-5.12],[177,-5.64],
    [179,-5.64],[180.9,-5.07],[288,-5.07],[337,-5.07,true]]),
  path(konst,[[187,5.17],[308,5.17],[328,5.17],[346,5.17]]),
  path(bahnhof.lane,[[75,5.34],[130,5.34,true],[228,5.34]]),
  path(bahnhof.point,[[22,-8.14],[106,-8.14]]),
  path(kreisel.main.at,[[21,-7.5],[88,-7.5]]),
  path(kreisel.platform.point,[[32,1.08],[46,1.08,'bus'],[64,1.08,'bus'],[78,1.08]],.16),
  path(haupt.at,[[466,6.36],[585,6.36]]),
  path(loewen.at,[[36,6],[210,6]]),
  path(untersee.at,[[48,-5.36],[151,-5.36],[151,5.36],[324,5.36],[324,-5.36],[204,-5.36]])
]
