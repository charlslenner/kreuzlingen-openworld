import { CatmullRomCurve3, Vector3 } from 'three'
import tunnels from './tunnels.json' with {type:'json'}
import { WORLD } from './config.js'
import { bahnhof, project, roads, rotation } from './area.js'
import { terrain, datum } from './terrain.js'
import { joinStation, stationOffset } from './bahnhofProfile.js'

// Achsen aus der transportation-Schicht. Die Portale können gegenüber
// der Kartensignatur verschoben sein, damit auch der ganze Strassen- oder
// Gleisquerschnitt oben aufliegt. Höhen und lichte Weiten sind Modellmasse.
export const passages=[], approachRoads=new Set()
const grid=new Map()
const key=(x,z)=>Math.floor(x/12)*1024+Math.floor(z/12)
const same=(a,b)=>String(a)===String(b)
function tunnel(x,end) {
  const line=tunnels.find(t=>t.p[0][0]===x&&(!end||t.p.at(-1)[0]===end))
  if(!line) throw Error('Tunnelanschluss nach Import prüfen bei '+x)
  return line.p
}
function join(...lines) {
  const result=[]
  for(const line of lines) {
    if(result.length&&!same(result.at(-1),line[0])) throw Error('Tunnelnaht '+line[0])
    result.push(...line.slice(result.length?1:0))
  }
  return result
}

// Bestehende Zufahrten bis zum Anschlussknoten verfolgen. Sie werden
// ausschliesslich vom Trog gezeichnet, einschliesslich der Markierungen.
const connections=new Map()
for(const r of roads) for(const p of r.p) {
  const key=String(p)
  if(!connections.has(key)) connections.set(key,[])
  connections.get(key).push(r)
}
function approach(a,b,kind) {
  const end=project(b),path=[a]
  let point=project(a)
  while(!same(point,end)) {
    const next=(connections.get(String(point))??[]).filter(r=>r.kind===kind&&!approachRoads.has(r))
      .map(r=>({r,q:r.p.find(q=>!same(q,point))}))
      .sort((a,b)=>gap(a.q,end)-gap(b.q,end))[0]
    if(!next||gap(next.q,end)>=gap(point,end)) throw Error('Zufahrt nach Import prüfen bei '+point)
    approachRoads.add(next.r)
    point=next.q
    path.push({point})
  }
  return path
}
const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
function ramp(t,k=.12) {
  if(t>=1) return 1
  return (t<k?t*t/(2*k):t>1-k?1-k-(1-t)**2/(2*k):t-k/2)/(1-k)
}
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
function passage(name,line,from,to,w,level,kind='minor',inset=0,outset=0) {
  const west=approach(line[0],from,kind).reverse()
  const east=to?approach(line.at(-1),to,kind):[]
  const path=[...west.slice(0,-1),...line,...east.slice(1)]
  // Vor der Rampe am Bahnhof bleibt die geteilte Kreiselzufahrt oben.
  if(kind==='secondary') {
    const a=west[0].point,b=project(line[0]),t=16/gap(a,b)
    path[0]={point:a.map((v,i)=>v+(b[i]-v)*t)}
  }
  const points=path.map(q=>{
    const [x,z]=q.point??project(q)
    return new Vector3(x,0,z)
  })
  let first=west.length-1
  // Die generalisierte Achse streift die Querparkfelder. Die offene
  // Ausfahrt am Perron um eine Trottoirbreite von den Parkfeldern abrücken.
  if(line[0][0]===117.72) {
    const [x,z]=project([135.76,-269.39])
    for(const p of points) {
      const d=Math.hypot(p.x-x,p.z-z)
      const gap=3.9*ease((25-d)/12)
      p.x+=gap*Math.cos(rotation)
      p.z+=gap*Math.sin(rotation)
    }
    // Die in der Karte gerade Verbindung zum Kreisel folgt im Foto
    // erst dem Baumsaum und schwenkt dann in die enge Gegenkurve.
    const [u,v]=bahnhof.point(-16.7,20.94)
    const [a,b]=bahnhof.point(-22.28,19.22)
    points[1].set(a,0,b)
    points.splice(1,0,new Vector3(u,0,v))
    first++
  }
  const axis=new CatmullRomCurve3(points)
  axis.arcLengthDivisions=(points.length-1)*40
  const distances=axis.getLengths(),length=axis.getLength()
  const station=i=>distances[Math.round(i*axis.arcLengthDivisions/(points.length-1))]
  const entry=station(first)+inset
  const exit=to?station(first+line.length-1)+outset:length
  const start=terrain(points[0].x,points[0].z),end=to?terrain(...project(to)):0
  const rail=kind==='rail'
  function frame(s) {
    const t=s/length,{x,z}=axis.getPointAt(t),{x:dx,z:dz}=axis.getTangentAt(t)
    const point=(d=0)=>[x-d*dz,z+d*dx]
    // Girsberg steigt südwärts an. Den Neigungswechsel im ersten
    // Röhrenstück über 120 m ausrunden, ohne Knick an der Naht zur A7.
    const u=s-entry
    const rise=u<240?0:u<360?(u-240)**2/240:u-300
    const y=level-datum+(to?0:.032*u+.023*rise)
    // Die kürzere Ausrundung am Westportal hält die Steigung unter 14 %.
    const blend=ramp(Math.min(s/entry,to?(length-s)/(length-exit):1),
      name==='Gleisquerung West'&&s<entry?.075:.12)
    const height=(d=0)=>{
      const base=to?start+(end-start)*s/length:start
      // Nur direkt am Anschluss die Restquerneigung des Rasters übernehmen.
      const edge=ease(Math.min(s,length-s)/5)
      const h=edge===1?base:base*edge+terrain(...point(d))*(1-edge)
      return h+blend*(y-h)
    }
    return {s,x,z,dx,dz,point,height}
  }
  const sections=[frame(0)]
  for(const stop of [entry,exit,length]) {
    const first=sections.at(-1).s,n=Math.ceil((stop-first)/1.7)
    for(let i=1;i<=n;i++) sections.push(frame(i===n?stop:first+(stop-first)*i/n))
  }
  const route={name,frame,length,entry,exit,sections,w,kind,rail,spans:[]}
  joinStation(route,approachRoads)
  passages.push(route)
  for(let i=1;i<sections.length;i++) {
    const a=sections[i-1],b=sections[i]
    const covered=a.s>=entry&&b.s<=exit
    const opening=route.branches?.find(q=>a.s>=q.start&&b.s<=q.stop)
    const span={a,b,covered,w,portal:b.s===entry,openSide:opening?.side}
    route.spans.push(span)
    // In der engen Kehre ist der Trog kein ebenes Viereck. Die beiden
    // Dreiecke der sichtbaren Fläche auch für den Standpunkt verwenden.
    const faces=route.station?stationFloor(span):[span]
    for(let u=Math.floor((a.x-8)/12);u<=Math.floor((a.x+8)/12);u++)
      for(let v=Math.floor((a.z-8)/12);v<=Math.floor((a.z+8)/12);v++) {
        const id=u*1024+v
        if(!grid.has(id)) grid.set(id,[])
        // Die gemeinsame Kante von Trog und Deck gehört oben zur Brücke.
        if(route.station&&covered&&a.s===entry) grid.get(id).unshift(...faces)
        else grid.get(id).push(...faces)
      }
  }
  return route
}

function stationFloor({a,b,w,covered}) {
  const edge=(f,d)=>{
    const [x,z]=f.point(d)
    return {x,z,y:f.height(d)}
  }
  const l=edge(a,-w),r=edge(a,w),u=edge(b,w),v=edge(b,-w)
  return [[l,r,u],[l,u,v]].map(([p,q,r])=>{
    const det=(q.z-p.z)*(r.x-p.x)-(q.x-p.x)*(r.z-p.z)
    if(det<=0) throw Error('Umgeschlagener Trogquerschnitt bei '+a.s)
    return {p,q,r,det,covered}
  })
}

passage('Strassentunnel Hauptstrasse',tunnel(501.97),[425.28,-138.32],[749.52,-133.04],4.28,402.85,'secondary',12,-1)
const north=passage('Nordgleis Hauptstrasse',tunnel(620.01),[497.19,-131.87],[712.81,-152.72],1.84,403.07,'rail')
const south=passage('Südgleis Hauptstrasse',tunnel(620.5),[496.07,-127.43],[713.97,-136.67],1.84,403.12,'rail')
passage('Bahnhof',join(tunnel(288.67),tunnel(292.24,295.84),tunnel(295.84,298.08),tunnel(298.08)),
  [271.5,-256.71],[316.92,-116.24],2.08,400.49,'minor',-1,.15)
passage('Gleisquerung West',tunnel(117.72),[134.85,-219.53],[151.61,-300.28],2.18,400.2,'minor',3.5,10)
passage('Unterführung Nordwest',tunnel(-390.91),[-415,-842.81],[-339.85,-816.73],1.7,396.25,'minor',0,1)
for(const [first,other,from,reverse] of [
  [-884.24,-889.21,[-856.42,-15.3],false],[-888.24,-1437.18,[-850.09,-2.58],true]
]) {
  const head=tunnel(first),tail=tunnel(other)
  const line=join((reverse?head.slice().reverse():head).slice(0,2),
    (reverse?tail.slice().reverse():tail).slice(1).filter(q=>Math.hypot(...q)<WORLD.radius+120))
  passage('Autobahntunnel '+(reverse?'Ost':'West'),line,from,null,3.78,412.05,'motorway',8)
}

connections.clear()

// Nur die zwei Gleise an der Hauptstrasse teilen sich einen Einschnitt.
// Die ursprünglichen Querschnitte bleiben bis über die Schienen eben.
// Dazwischen benutzen Schotter und Bodenabfrage dieselben Dreiecke.
export const railBed={shoulder:1.25,cuts:[],triangles:[],portals:[]}
function connectTracks(first,second) {
  const a=first.sections,b=second.sections.slice()
  if(gap(a[0].point(),b[0].point())>gap(a[0].point(),b.at(-1).point())) b.reverse()
  const inward=(f,g)=>Math.sign(f.dx*(g.z-f.z)-f.dz*(g.x-f.x))
  first.inner=inward(a[0],b[0])
  second.inner=inward(b[0],a[0])
  const breaks=(track,list)=>list.filter(f=>f.s===0||f.s===track.entry||f.s===track.exit||f.s===track.length)
  const left=breaks(first,a),right=breaks(second,b)
  function edge(track,list,start,end) {
    const d=track.inner*railBed.shoulder
    return list.slice(list.indexOf(start),list.indexOf(end)+1).map(f=>{
      const [x,z]=f.point(d)
      return {x,z,y:f.height(d),outer:f.point(-track.inner*(track.w+.045)),
        t:(f.s-start.s)/(end.s-start.s),f,w:track.w}
    })
  }
  function triangle(p,q,r,covered) {
    const det=(q.z-p.z)*(r.x-p.x)-(q.x-p.x)*(r.z-p.z)
    if(Math.abs(det)<1e-9) return // Deckungsgleiche Schnitte an einem Rasterknoten
    const face=det>0?{p,q,r,det,covered}:{p:q,q:p,r,det:-det,covered}
    railBed.triangles.push(face)
    for(let i=Math.floor(Math.min(p.x,q.x,r.x)/12);i<=Math.floor(Math.max(p.x,q.x,r.x)/12);i++)
      for(let j=Math.floor(Math.min(p.z,q.z,r.z)/12);j<=Math.floor(Math.max(p.z,q.z,r.z)/12);j++) {
        const id=i*1024+j
        if(!grid.has(id)) grid.set(id,[])
        grid.get(id).unshift(face)
      }
  }
  // Die Gleise laufen am östlichen Ende auseinander. Die breite Naht
  // an jeder Kante des 2-m-Höhennetzes teilen (inklusive Diagonalen).
  function endStrip(p,q,a,b) {
    const stops=[1]
    for(const [u,v] of [[p.x,q.x],[p.z,q.z],[p.x+p.z,q.x+q.z]]) {
      for(let h=2*Math.floor(Math.min(u,v)/2)+2;h<Math.max(u,v);h+=2) stops.push((h-u)/(v-u))
    }
    let outer=p,inner=a
    for(const t of stops.sort((x,y)=>x-y)) {
      const x=p.x+(q.x-p.x)*t,z=p.z+(q.z-p.z)*t
      const edge={x,z,y:terrain(x,z)}
      const back={x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,y:a.y+(b.y-a.y)*t}
      triangle(outer,edge,back,false)
      triangle(outer,back,inner,false)
      outer=edge
      inner=back
    }
  }
  // Die Überdeckung zuletzt eintragen, damit genau auf der gemeinsamen
  // Portalkante die obere Ebene für einen Stand auf dem Deck Vorrang hat.
  for(const k of [0,2,1]) {
    const l=edge(first,a,left[k],left[k+1]),r=edge(second,b,right[k],right[k+1])
    const covered=k===1
    if(covered) {
      railBed.portals.push([l[0],r[0]],[l.at(-1),r.at(-1)])
    } else {
      const point=({x,z})=>[x,z]
      railBed.cuts.push([...l.map(v=>v.outer),point(l.at(-1)),point(r.at(-1)),
        ...r.map(v=>v.outer).reverse(),point(r[0]),point(l[0])])
      if(k===0) endStrip(l[0],r[0],l[1],r[1])
      else endStrip(l.at(-1),r.at(-1),l.at(-2),r.at(-2))
    }
    // Bogenlängen je Rampe und Überdeckung getrennt normieren. Immer
    // nur die nächste Station einer Seite vorrücken, ohne neue Nähte.
    const start=k===0?1:0,trim=k===2?2:1
    const lastL=l.length-trim,lastR=r.length-trim
    let i=start,j=start
    while(i<lastL||j<lastR) {
      const p=l[i],q=r[j]
      const advanceLeft=j===lastR||i<lastL&&l[i+1].t<=r[j+1].t
      triangle(p,q,advanceLeft?l[++i]:r[++j],covered)
    }
  }
}
connectTracks(north,south)

export function passageOffset(x,z,y) {
  const branch=stationOffset(x,z,y)
  if(branch!==undefined) return branch
  const list=grid.get(key(x,z))
  if(!list) return 0
  for(const span of list) {
    if(span.det!==undefined) {
      const {p,q,r,det,covered}=span
      const u=((z-p.z)*(r.x-p.x)-(x-p.x)*(r.z-p.z))/det
      const v=((q.z-p.z)*(x-p.x)-(q.x-p.x)*(z-p.z))/det
      if(u< -1e-7||v< -1e-7||u+v>1+1e-7) continue
      if(covered&&y>=-.38) return 0
      return p.y+(q.y-p.y)*u+(r.y-p.y)*v-terrain(x,z)
    }
    const {a,b,covered,w,portal}=span
    const u=(x-a.x)*a.dx+(z-a.z)*a.dz,v=(b.x-x)*b.dx+(b.z-z)*b.dz
    if(u< -1e-7||v< -1e-7) continue
    const t=u/(u+v)
    const d=(1-t)*((z-a.z)*a.dx-(x-a.x)*a.dz)+t*((z-b.z)*b.dx-(x-b.x)*b.dz)
    if(Math.abs(d)>w+.06) continue
    if((covered||portal&&v<1e-7)&&y>=-.38) return 0
    return a.height(d)*(1-t)+b.height(d)*t-terrain(x,z)
  }
  return 0
}
