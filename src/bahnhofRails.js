import { bahnhof, roads } from './area.js'
import { terrain } from './terrain.js'
import { overhead, equipment } from './bahnhofWire.js'

// Die 25 Linien von bahnhof.rails sind ein Ausschnitt. Bis zur Strassenbrücke
// im Westen und zum Einschnitt Hauptstrasse im Osten ganze Kanten übernehmen.
export const bahnhofRails=roads.filter(road=>{
  if(road.kind!=='rail') return false
  const [[a,d],[b,h]]=road.p.map(bahnhof.local)
  return Math.max(a,b)>-206 && Math.min(a,b)<350 && Math.min(d,h)>26 && Math.max(d,h)<52
})

const {point,frame}=bahnhof
export const railHead=.144
const head=.072,centre=(1.435+head)/2,pitch=.625
// Am Ostende der Insel bleiben 1,44 m bis zur nördlichen Gleisachse.
export const shoulder=1.42
const rust=0x694539,steel=0xbfc2bf,clamp=0x33302e
const mix=(a,b,t)=>a+(b-a)*t

// s wächst nach Osten. Senkrecht zur Achse gemessene Abstände im schrägen
// Querschnitt mit dem Bogenlängenfaktor umrechnen. An jedem Knoten treffen
// die Profilkanten in demselben Schnitt zusammen.
export const tracks=bahnhofRails.map(road=>{
  const [[a,d],[b,h]]=road.p.map(bahnhof.local).sort(([u],[v])=>u-v)
  const slope=(h-d)/(b-a),scale=Math.hypot(1,slope)
  return {a,b,d,h,slope,scale,length:(b-a)*scale,at:s=>d+(s-a)*slope}
}).sort((p,q)=>p.a-q.a)

for(const edge of tracks) {
  const before=tracks.filter(p=>p.b===edge.a&&p.h===edge.d)
  const after=tracks.filter(p=>p.a===edge.b&&p.d===edge.h)
  edge.next=after.length===1?after[0]:undefined
  edge.start=before.length!==1
  edge.end=after.length!==1
  function join(s,v) {
    const factors=tracks.filter(p=>p.a===s&&p.d===v||p.b===s&&p.h===v).map(p=>p.scale)
    return (Math.min(...factors)+Math.max(...factors))/2
  }
  const left=join(edge.a,edge.d),right=join(edge.b,edge.h)
  edge.offset=(s,r)=>edge.at(s)+r*(edge.scale+(left-edge.scale)*Math.max(0,1-s+edge.a)+
    (right-edge.scale)*Math.max(0,1+s-edge.b))
  // Die äusseren Enden gehen in flach gezeichnete Fremdabschnitte über.
  edge.fade=s=>Math.max(0,Math.min(1,before.length?1:(s-edge.a)/4,after.length?1:(edge.b-s)/4))
}

// Zwischen zwei Verzweigungen die Bogenlänge aller Kartenkanten aufsummieren.
// Die Teilung je Strang minimal strecken, damit gemeinsame Langschwellen auf
// beiden Achsen am Weichenkopf dieselbe Phase haben. Die Richtung wechselt
// auch am zusammenhängenden Herzstück nie die Reihenfolge der Schwellen.
for(const first of tracks) {
  if(first.arc!==undefined) continue
  const chain=[]
  let length=0
  for(let p=first;p;p=p.next) {
    p.arc=length
    length+=p.length
    chain.push(p)
    if(p.end||p.next.start) break
  }
  const spacing=pitch*length/(chain.at(-1).b-first.a)
  for(const edge of chain) {
    edge.origin=first.a
    edge.spacing=spacing
  }
}

export function across(s) {
  return tracks.filter(e=>s>=e.a&&s<e.b).sort((p,q)=>p.at(s)-q.at(s))
}

// Ein gemeinsames Bett je Weichenfeld. Weder Schotter noch Schwellen
// doppelt unter der zweiten Achse zeichnen. Kein Neustart an Zellgrenzen.
function groups(edges,s) {
  const sets=[]
  for(const e of edges) {
    const last=sets.at(-1)
    if(last&&e.at(s)-last.at(-1).at(s)<2*shoulder) last.push(e)
    else sets.push([e])
  }
  return sets
}

const sections=[]
export const frogs=[]
function section(a,b,edges) {
  // Die Schnittpunkte der beiden inneren Schienen legen Herzstück,
  // Flügelschienen und Radlenker fest. An Weichenzungen verjüngt sich
  // das Profil und endet, bevor es die Backenschiene berührt.
  const cuts=[a,b]
  for(let i=1;i<edges.length;i++) {
    const p=edges[i-1],q=edges[i]
    const cross=centre*(p.scale+q.scale)
    const station=gap=>a+(gap-(q.at(a)-p.at(a)))/(q.slope-p.slope)
    const frog=station(cross)
    if(a<=frog&&frog<b) frogs.push({s:frog,p,q})
    for(const d of [.051,.18,cross-.105,cross,cross+.105,2*shoulder]) {
      const s=station(d)
      if(a+.0001<s&&s<b-.0001) cuts.push(s)
    }
  }
  cuts.sort((x,y)=>x-y)
  for(let i=1;i<cuts.length;i++) {
    const start=cuts[i-1],end=cuts[i]
    if(end-start<.0001) continue
    const count=Math.ceil((end-start)/2.3)
    for(const set of groups(edges,(start+end)/2)) {
      for(let j=0;j<count;j++) sections.push({
        a:mix(start,end,j/count),b:mix(start,end,(j+1)/count),set
      })
    }
  }
}

const joints=[...new Set(tracks.flatMap(e=>[e.a,e.b]))].sort((a,b)=>a-b)
for(let i=1;i<joints.length;i++) section(joints[i-1],joints[i],across((joints[i-1]+joints[i])/2))

// Bei einem Zusammenschluss folgen die langen Schwellen der Stammachse.
// Der äussere Rand richtet sich nach dem echten zweiten Gleis im Schnitt.
export function* sleepers() {
  for(const {a,b,set} of sections) {
    const edge=set.reduce((p,q)=>Math.abs(p.slope)<=Math.abs(q.slope)?p:q)
    const {arc,spacing,origin}=edge
    const before=arc+(a-edge.a)*edge.scale
    const first=Math.ceil(origin/pitch+before/spacing-.5)
    for(let n=first;;n++) {
      const distance=(n+.5-origin/pitch)*spacing
      const s=edge.a+(distance-arc)/edge.scale
      if(s>=b) break
      const lo=set[0].at(s)-1.25,hi=set.at(-1).at(s)+1.25
      yield {edge,set,s,lo,hi,arc:distance}
    }
  }
}

function ties(rod) {
  const timber=[0x625247,0x715f4c,0x6a5a4c,0x544943]
  let i=0
  for(const {edge,set,s,lo,hi} of sleepers()) {
    const f=edge.fade(s)
    if(f<.36) continue
    const station=d=>s-edge.slope*(d-edge.at(s))
    function board(l,h,y,w,c,lod,depth) {
      rod(station(l),l,y*f,station(h),h,y*f,w,c,lod,depth)
    }
    board(lo,hi,.024,.228,timber[i++%4],1,.076*f)
    if(f<.8) continue
    for(const q of set) for(const sign of [-1,1]) {
      const d=q.offset(s,sign*centre)
      board(d-.139,d+.139,.071,.158,clamp,0,.034)
    }
  }
}

function frogDetails({s,p,q},rod) {
  const v=p.offset(s,centre)
  // Ein durchgehendes Herzstück mit abgewinkelten Flügeln. Die Lücke in
  // den beiden V-förmig angeschnittenen Stegen ist die Spurrille.
  rod(s-1.05,v-(p.slope+q.slope)*.525,.077,s+1.05,v+(p.slope+q.slope)*.525,.077,.36,clamp,1,.066)
  for(const [edge,k] of [[p,1],[q,-1]]) {
    const at=(u,r)=>edge.offset(s+u,r*k)
    for(const side of [-1,1]) {
      const rail=(u,h,d,r,y)=>rod(s+u,at(u,h),y,s+d,at(d,r),y,.063,0x584c43,1,.062)
      rail(0,-.61,side*1.26,-.61,.111)
      rail(side*1.26,-.61,side*1.57,-.526,.111)
      rail(0,.61,side*.78,.61,.106)
      rail(side*.78,.61,side*1.04,.54,.106)
    }
  }
}

function surface({a,b,set},batch,lod) {
  const first=set[0],last=set.at(-1)
  const corner=(s,v,y)=>{
    const [x,z]=point(s,v)
    return [x,terrain(x,z)+y,z]
  }
  function strip(lo,hi,l,r,c) {
    batch.triangles([lo,hi,l,r],[0,1,2,2,1,3],c)
  }
  const start=batch.positions.length
  const tones=[0x857e79,0x797574,0x817970,0x7b7771]
  const seed=Math.floor(1000*a+243*first.d)
  const ballast=(edge,s,d,y)=>corner(s,edge.at(s)+d,y*edge.fade(s))
  const left=(s,d,h)=>ballast(first,s,d,h)
  const right=(s,d,h)=>ballast(last,s,d,h)
  strip(left(a,-1.21,.031),left(b,-1.21,.031),right(a,1.21,.031),right(b,1.21,.031),tones[seed&3])
  for(const [edge,k] of [[first,-1],[last,1]]) {
    const base=s=>ballast(edge,s,k*shoulder,.008)
    const top=s=>ballast(edge,s,k*1.21,.031)
    if(k<0) strip(base(a),base(b),top(a),top(b),0x91877d)
    else strip(top(a),top(b),base(a),base(b),0x908278)
  }

  if(lod<2) batch.ballastFrom(start)

  for(const [i,edge] of set.entries()) for(const k of [-1,1]) {
    const other=set[i+k]
    // Der Kopf bleibt an beiden Seiten des Herzstücks schmal. Die
    // Innenkante misst im Normalprofil 717,5 mm ab der Gleismitte.
    const gap=s=>other?Math.abs(other.at(s)-edge.at(s)):Infinity
    const crossing=other?centre*(edge.scale+other.scale):0
    const g=gap((a+b)/2)
    if(g<.051) continue
    const profile=s=>{
      const f=edge.fade(s)
      const width=.5*Math.min(head,head*Math.max(.1,(gap(s)-.05)/.13),Math.abs(gap(s)-crossing))
      const rail=edge.offset(s,k*mix(.72,centre,f)),w=mix(.068,width,f)
      const y=mix(.012,railHead,f)
      return [corner(s,rail-w,y),corner(s,rail+w,y),corner(s,rail-w*.66,.048*f),corner(s,rail+w*.66,.048*f)]
    }
    const [l,r,m,n]=profile(a),[u,v,p,q]=profile(b)
    strip(l,u,r,v,lod===2?0x645c57:steel)
    if(lod<2) {
      strip(m,p,l,u,rust)
      strip(r,v,n,q,rust)
    }
  }
}

function maintenance(owner) {
  // Schmale Kieswege zwischen den beiden Gleispaaren. Die Gabelungen
  // und die ganze Fläche des Inselperrons bleiben ausgespart.
  for(const [from,to,index] of [[-55,210,0],[-56,193,2]]) {
    for(let a=from;a<to;a+=3) {
      const b=Math.min(a+3,to)
      const centreAt=s=>{
        const pair=across(s).slice(index,index+2)
        return (pair[0].at(s)+pair[1].at(s))/2
      }
      const l=centreAt(a),r=centreAt(b)
      const cell=owner(...point(a,l))
      cell.streetObjects??=[]
      cell.streetObjects.push({draw(batch,lod){
        const f=frame.draw(batch)
        const w=.96
        const start=batch.positions.length
        f.surface([[a,l-w,.006],[b,r-w,.006],[b,r+w,.006],[a,l+w,.006]],[0,1,2,0,2,3],0x9f9c96)
        if(lod<2) batch.ballastFrom(start)
        if(!lod&&Math.sin(a*.79)<-.12) {
          for(let i=0;i<3;i++) f.foliage(a+.55+i*.42,l+.53*Math.cos(a+i),.092,.16,.111,.13,
            i?0x7b8746:0x90834e,'grass')
        }
      }})
    }
  }
}

export function railway(owner,bar,plot) {
  // Kies bis an die Perronstirnen und in die Zwickel der Weichen.
  // Die Restflächen folgen als Belag dem vorhandenen Gelände und seinen
  // Ausschnitten. Keine zweite, geschlossene Platte über den Zugängen.
  const border=[[-206,30.3,51],[-180,27.6,51],[-35,27,50.8],[-24,26.6,50.7],
    [200,26.6,50.5],[251,26.6,50],[256,29.1,49.6],[287,31,47.3],
    [321,31,44.7],[362,31,44]]
  for(let i=1;i<border.length;i++) {
    const [a,l,r]=border[i-1],[b,u,v]=border[i]
    plot({p:[point(a,l),point(b,u),point(b,v),point(a,r)],color:'#96918a',roadway:true})
  }
  // Die gemeinsame Instanzroutine addiert die Geländehöhe am Mittelpunkt.
  // Hier die beiden Endhöhen unabhängig abtasten, sonst reissen Drähte
  // und Schwellen an der Gefällestrecke östlich des Bahnhofs auseinander.
  function rod(s,d,y,t,h,z,...args) {
    const p=point(s,d),q=point(t,h),centre=terrain(...point((s+t)/2,(d+h)/2))
    bar(p,y+terrain(...p)-centre,q,z+terrain(...q)-centre,...args)
  }
  const cells=new Map()
  for(const part of sections) {
    const {a,b,set}=part,s=(a+b)/2
    const cell=owner(...point(s,set[0].at(s)))
    if(!cells.has(cell)) cells.set(cell,[])
    cells.get(cell).push(part)
  }
  for(const [cell,parts] of cells) {
    cell.streetObjects??=[]
    cell.streetObjects.push({absolute:true,draw(batch,lod){
      for(const part of parts) surface(part,batch,lod)
    }})
  }
  maintenance(owner)
  ties(rod)
  for(const frog of frogs) frogDetails(frog,rod)
  overhead(owner,rod,tracks,across)
  equipment(owner,rod,across)
}
