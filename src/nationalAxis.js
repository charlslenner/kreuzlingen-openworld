import { elevation } from './landmarks.js'

// Ab dem Ende des schon gestalteten Löwenstrassenarms. Die beiden Ketten
// treffen auf den bestehenden, überfahrbaren Minikreisel der Schützenstrasse.
const south=[[312.85,393.09],[305.05,313.68],[301.55,283.21],[301.02,277.6],
  [293.37,205.01],[288.25,155.29]]
const north=[[287.65,146.46],[284.61,118.39],[283.65,111.58],[276.29,39.4],[274.88,24.56],
  [266.23,-56.84],[265.23,-65.66],[264.26,-72.88],[266.11,-80.55],[266.42,-84.58],
  [264.44,-101.41],[263.55,-105.01],[260.62,-110.17],[260.15,-112.98],[259.64,-118.19],
  [259.27,-134.66],[259.99,-138.69],[262.98,-149.21],[266.36,-160.54]]
const ring=[287.74,150.84]

export function nationalAxis(roads,project) {
  const segments=new Set()
  function trace(points) {
    const nodes=points.map(project)
    for(let i=1;i<nodes.length;i++) {
      const a=String(nodes[i-1]),b=String(nodes[i])
      const road=roads.find(r=>r.kind==='minor' && (String(r.p[0])===a&&String(r.p[1])===b ||
        String(r.p[0])===b&&String(r.p[1])===a))
      if(!road) throw Error('Nationalstrasse nach Kartenimport prüfen bei '+points[i])
      segments.add(road)
    }
  }
  trace(south)
  trace(north)
  const centre=project(ring)
  const circle=roads.filter(r=>r.kind==='minor'&&r.p.every(([x,z])=>Math.hypot(x-centre[0],z-centre[1])<5))
  if(circle.length!==16) throw Error('Minikreisel an der Schützenstrasse prüfen')
  for(const r of circle) segments.add(r)

  // Die Querstrassen behalten ihre Achsen und ihren Belag ausserhalb
  // der Einmündung. u folgt der Kartenachse nach Süden, d zeigt nach Osten.
  const nodes=[[316.88,429.58],...south,ring,...north]
  const frame=elevation(project([0,0]),project([0,1]))
  function east(u) {
    let i=1
    while(i<nodes.length-1&&u<nodes[i][1]) i++
    const [a,b]=nodes[i-1],[x,z]=nodes[i]
    return a+(x-a)*(u-b)/(z-b)
  }
  const at=(u,d=0)=>frame.point(u,east(u)+d)
  const local=([x,z])=>{
    const [u,v]=frame.local([x,0,z])
    return [u,v-east(u)]
  }
  return {segments,centre,circle,at,local}
}

// Die vorhandene Reihe östlich der Brache steht teils auf dem künftigen
// Randstein. Nur den schmalen Strassenraum und die Parkfelder neu besetzen.
export function nationalTrees({at,local},trees) {
  const retained=[]
  for(let i=trees.length-1;i>=0;i--) {
    const [u,d]=local(trees[i])
    if(u>399||u< -138||Math.abs(d)>38) continue
    if(Math.abs(d)<6.15 || u>294&&u<365&&d> -10&&d<0 ||
      u>85&&u<143&&d<0&&d> -35 || u>30&&u<85&&d<0&&d> -19 ||
      u< -72&&u> -126&&Math.abs(d)<12 || u>160&&u<211&&d<0&&d> -10 ||
      u>248&&u<294&&d<0&&d> -12 || u>273&&u<288&&d>0&&d<10 ||
      u<19&&u> -54&&d>6&&d<10) trees.splice(i,1)
    else retained.push(trees[i])
  }
  function tree(u,d,height,species='Maple3',avenue=false) {
    const pt=at(u,d)
    if(retained.some(([x,z])=>Math.hypot(x-pt[0],z-pt[1])<4.8)) return
    Object.assign(pt,{height,species,avenue,slender:species==='Pine1'})
    trees.push(pt)
    retained.push(pt)
  }
  for(const [u,d,h] of [[384,-5.9,15],[366,-4.42,17],[355,-4.35,17.8],[340,-6.2,16.4],
    [330,-6.77,17],[319,-5.7,14],[306,-6.9,15.5],[293,-6.35,10.2],[271,-8.2,13.8],
    [253,-6.9,10],[239,6.4,12.7],[215,6.3,14.5],[198,-6.9,16.7],
    [186,-7,16],[178,6.8,14],[168,-7.3,14.6],[161,6.7,13.8],[142,-9.6,10],
    [140,-21,12.7],[133,-5.2,10.5],[120,-5.1,12.5],[96,-5.5,10.8],[88,-23,9.5],
    [13,7.21,14],[-3,7.26,14],[-21,7.6,12],[-46,-7.1,6],[-112,-8.7,11.8]]) tree(u,d,h)
  for(const [u,h] of [[137,6.9],[127,7.5],[117,6.7],[102,7],[92,8],[80,6.9],
    [68,7.7],[58,7.4],[46,7.7],[35,6.9],[-29,7.3]]) tree(u,4.38,h,'Maple1',true)
  for(const [u,d,h] of [[189,10.5,14],[172,13,16],[-53,7.4,12],[-123,11,9]]) tree(u,d,h,'Pine1')
}
