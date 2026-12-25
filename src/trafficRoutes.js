import { CatmullRomCurve3, Vector3 } from 'three'
import { bahnhof, bruecken, emmishofen, haupt, kreisel, loewen, roads, untersee } from './area.js'
import { konstanzerAxis } from './konstanzerStreet.js'
import { rebstockAxis } from './rebstockStreet.js'
import { rings } from './bahnhofStreet.js'
import { frame, length } from './underpass.js'

// Fahrspuren in Szenenmetern aus den bestehenden Strassenachsen. Abstände
// und Geschwindigkeiten sind Spielwerte. Die Geodaten bleiben unverändert.
const tau=Math.PI*2
export const angleDelta=a=>Math.atan2(Math.sin(a),Math.cos(a))
const yaw=(a,b)=>Math.atan2(a.x-b.x,a.z-b.z)
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))

// Eine Längentabelle pro Spur, gemeinsam für alle Fahrzeuge. Die geglättete
// Richtung beschreibt die Sehne zwischen Vorder- und Hinterachse.
export function makeLane(points,limit,start,end) {
  const curve=new CatmullRomCurve3(points.map(([x,z])=>new Vector3(x,0,z)))
  curve.arcLengthDivisions=points.length*10
  const length=curve.getLength(),n=Math.ceil(length/.8),step=length/n
  const samples=curve.getSpacedPoints(n)
  for(let i=0;i<=n;i++) {
    const p=samples[i]
    p.yaw=yaw(samples[Math.max(0,i-2)],samples[Math.min(n,i+2)])
    if(start && i<3) p.yaw+=angleDelta(start.yaw-p.yaw)*(1-i/3)
    if(end && n-i<3) p.yaw+=angleDelta(end.yaw-p.yaw)*(1-(n-i)/3)
  }
  for(let i=0;i<=n;i++) {
    const a=Math.max(0,i-2),b=Math.min(n,i+2)
    const bend=angleDelta(samples[b].yaw-samples[a].yaw)/((b-a)*step)
    samples[i].limit=Math.min(limit,Math.sqrt(3.3/Math.max(.01,Math.abs(bend))))
  }
  for(let i=n-1;i>=0;i--)
    samples[i].limit=Math.min(samples[i].limit,Math.sqrt(samples[i+1].limit**2+5.6*step))
  function at(s,out={}) {
    const f=clamp(s/step,0,n),i=Math.min(n-1,Math.floor(f)),t=f-i
    const a=samples[i],b=samples[i+1]
    out.x=a.x+t*(b.x-a.x)
    out.z=a.z+t*(b.z-a.z)
    out.yaw=a.yaw+t*angleDelta(b.yaw-a.yaw)
    out.limit=a.limit+t*(b.limit-a.limit)
    return out
  }
  return {length,at,first:samples[0],last:samples[n]}
}

// Gegen den Uhrzeigersinn um die Mittelinsel. Die gekrümmte Ein- und
// Ausfahrt schliesst an die Tangenten beider Rechtsfahrspuren an.
function connection(incoming,outgoing,node) {
  const a=incoming.last,b=outgoing.first
  const tangent=(p,d)=>[p.x-d*Math.sin(p.yaw),p.z-d*Math.cos(p.yaw)]
  const {x,z,radius:r}=node
  const points=[[a.x,a.z]]
  function bend(p,q,ratio=.39) {
    const dist=Math.hypot(q.x-p.x,q.z-p.z)
    const [u,v]=tangent(p,dist*ratio),[m,n]=tangent(q,-dist*ratio)
    const count=Math.ceil(dist/2)
    for(let i=1;i<=count;i++) {
      const t=i/count,h=1-t
      points.push([h**3*p.x+3*h*t*(h*u+t*m)+t**3*q.x,h**3*p.z+3*h*t*(h*v+t*n)+t**3*q.z])
    }
  }
  const from=r?Math.atan2(a.z-z,a.x-x):0,to=r?Math.atan2(b.z-z,b.x-x):0
  const sweep=(from-to+tau)%tau
  if(r && sweep>.95) {
    const turn=Math.min(.61,sweep*.41)
    const count=Math.max(1,Math.ceil((sweep-2*turn)*r/2.6))
    let q
    for(let i=0;i<=count;i++) {
      const angle=from-turn-(sweep-2*turn)*i/count
      q={x:x+r*Math.cos(angle),z:z+r*Math.sin(angle),yaw:-angle}
      if(!i) bend(a,q)
      else points.push([q.x,q.z])
    }
    bend(q,b)
  } else bend(a,b,r ? .49 : .39)
  const lane=makeLane(points,r?5.2:4.2,a,b)
  lane.indicator=r || angleDelta(b.yaw-a.yaw)<0 ? 1 : -1
  lane.node=node
  lane.next=outgoing
  return lane
}

function network() {
  const [x,z]=bahnhof.point(bahnhof.ring.s,bahnhof.ring.v)
  const nodes={
    K:{...rings[0],radius:rings[0].axis,name:'CONSTANCIA'},
    R:{x:377.5,z:75.5,radius:11.6,name:'Rebstockplatz'},
    N:{x:loewen.ring[0],z:loewen.ring[1],radius:10.2,name:'Nationalstrasse'},
    L:{...kreisel.fountain,name:'Löwenkreisel'},
    B:{...kreisel.flowers,name:'Bärenkreisel'},
    C:{x,z,radius:11.7,name:'Bahnhof'},
    S:{...rings[1],radius:rings[1].axis,name:'SOCAR'},
    E:{name:'Brückenstrasse'},
    G:{name:'Hauptstrasse'}
  }
  const edges=new Map()
  function road(from,to,lo,hi,limit,point) {
    const count=Math.ceil((hi-lo)/4)
    for(const sign of [-1,1]) {
      const points=Array.from({length:count+1},(_,i)=>point(lo+i*(hi-lo)/count,sign))
      if(sign<0) points.reverse()
      const id=sign>0?from+to:to+from
      const lane=makeLane(points,limit/3.6)
      Object.assign(lane,{id,from:id[0],to:id[1],exits:[]})
      edges.set(id,lane)
    }
  }
  const west=konstanzerAxis(roads),east=rebstockAxis(roads)
  road('K','R',-231,354,45,(s,d)=>s<-9 ?
    [s,west.zAt(s)+d*(s<-207?2.53:2.18)] : east.at(s,d*2.18))
  road('R','N',5,495,45,(s,d)=>untersee.at(s,d*2.16))
  road('L','N',17,445,43,(s,d)=>loewen.at(s,-d*(2.56+.79*clamp(Math.min(s-150,318-s)/32,0,1))))
  road('L','B',17,kreisel.main.length-17,30,(s,d)=>kreisel.main.at(s,-d*3.18))
  road('K','C',-28,244,30,(s,d)=>bahnhof.lane(s,-d*2.14+clamp(-s/30,0,1)*.48))
  road('K','S',7,length-7,45,(s,d)=>frame(s).point(d*1.96))
  road('S','E',7,377,45,(s,d)=>emmishofen.at(s,d*2.18))
  road('G','E',8,396,30,(s,d)=>bruecken.at(s,d*(1.32+.98*clamp((s-378)/8,0,1))))
  road('G','L',62,haupt.length-8,20,(s,d)=>haupt.at(s,d*1.5))
  for(const lane of edges.values()) for(const next of edges.values()) {
    if(next.from!==lane.to) continue
    const node=nodes[lane.to]
    if(!node.radius && next.to===lane.from) continue
    lane.exits.push(connection(lane,next,node))
  }
  return edges
}

let routes
export function trafficRoutes() { return routes??=network() }
