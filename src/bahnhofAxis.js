import { elevation } from './landmarks.js'

// Längsachse ab der bestehenden Apollo-Zufahrt, positive Querabstände zur Bahn.
// Die leichte Verschwenkung vor dem Empfangsgebäude lässt Platz fürs Trottoir.
export function bahnhofFrame(project) {
  return elevation(project([139.36,-197.93]),project([372.26,-129.52]))
}

export function bahnhofAxis(roads,project,trees) {
  const frame=bahnhofFrame(project)
  const local=([x,z])=>frame.local([x,0,z])
  const point=frame.point
  const shift=s=>-1.9*Math.max(0,Math.min(1,(s-82)/28,(163-s)/26))
  const lane=(s,v=0)=>point(s,shift(s)+v)
  const segments=new Set()
  function trace(nodes,kind='secondary') {
    const points=nodes.map(project)
    for(let i=1;i<points.length;i++) {
      const key=String([points[i-1],points[i]])
      const segment=roads.find(r=>r.kind===kind&&String(r.p)===key)
      if(!segment) throw Error('Anschluss Bahnhofstrasse prüfen bei '+nodes[i])
      segments.add(segment)
    }
    return points
  }
  const west=trace([[389.16,-131.1],[377.91,-129.24],[375.09,-129.18],[372.26,-129.52],
    [322.76,-144.1],[266.36,-160.54],[209.15,-177.36],[157.61,-192.7],[151.94,-194.19]])
  const east=trace([[411.98,-138.43],[416.8,-138.94],[420.43,-139.02],[425.28,-138.32]])
  const south=trace([[428.26,-113.07],[418.91,-116.48],[412.78,-120.36],
    [409.08,-123.5],[407.02,-125.46]],'minor')
  const centre=project([400.79,-134.39])
  const [s,v]=local(centre)
  const nodes=[south.at(-1)]
  do {
    const next=roads.find(r=>r.kind==='secondary'&&!segments.has(r)&&String(r.p[0])===String(nodes.at(-1))&&
      Math.abs(Math.hypot(r.p[1][0]-centre[0],r.p[1][1]-centre[1])-11.7)<1.5)
    if(!next) throw Error('Bahnhofskreisel nach Kartenimport prüfen')
    segments.add(next)
    nodes.push(next.p[1])
  } while(String(nodes.at(-1))!==String(nodes[0]))
  const ring={s,v,nodes,at:(a,r=11.7)=>point(s+r*Math.cos(a),v+r*Math.sin(a))}
  const rails=roads.filter(r=>r.kind==='rail').map(r=>r.p.map(local)).filter(([[a],[b]])=>
    Math.max(a,b)>53.4&&Math.min(a,b)<315).filter(line=>line.every(([,d])=>d>26&&d<52))
  const guards=[]
  for(let i=trees.length-1;i>=0;i--) {
    const [u,d]=local(trees[i])
    if(u>13&&u<311&&d>(u>241?-11:-7)&&d<27) trees.splice(i,1)
  }
  for(const u of [21,36,51,64,90,106,121,143,159,179,200,218,234]) {
    const pt=lane(u,-5.5)
    guards.push(pt)
    trees.push(Object.assign(pt,{species:u%2?'Maple3':'Maple1',height:7+u%4,avenue:true}))
  }
  for(const u of [19,30,42,54,66,225,232,240,248])
    trees.push(Object.assign(point(u,u>200?6.9:6.1),{height:7+u%3,species:'Maple1',avenue:true}))
  for(const u of [293,301,309]) trees.push(Object.assign(point(u,-6.8),{height:11+u%3,species:'Maple3'}))
  return {frame,point,local,lane,segments,west,east,south,ring,rails,guards}
}
