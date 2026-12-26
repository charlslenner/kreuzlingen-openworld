import baseMap from '../src/area.json' with {type:'json'}
import { inside } from './seams.mjs'
import { widths } from '../src/markings.js'
import { roads, gradingBuildings as buildings, parking, bays, haupt, bruecken, bahnhof, emmishofen, kreisel, untersee, project } from '../src/area.js'
import { frame, length } from '../src/underpass.js'

const clamp=t=>Math.max(0,Math.min(1,t))
const smooth=t=>clamp(t)**2*(3-2*clamp(t))
const mix=(a,b,t)=>a+(b-a)*t

// Drei gleitende Mittel ergeben annähernd einen Gaussfilter. Randwerte
// ausserhalb der Landesfläche haben kein Gewicht, auch an der Zollstelle.
function blur(h,size,r) {
  let src=h,dst=new Float32Array(h.length)
  for(let pass=0;pass<3;pass++) for(const stride of [1,size]) {
    for(let row=0;row<size;row++) {
      const start=stride===1?row*size:row
      let sum=0,n=0
      for(let i=-r;i<size;i++) {
        const k=start+i*stride
        const a=i>r?src[k-(r+1)*stride]:NaN,b=i+r<size?src[k+r*stride]:NaN
        if(Number.isFinite(a)) { sum-=a;n-- }
        if(Number.isFinite(b)) { sum+=b;n++ }
        if(i>=0) dst[k]=Number.isFinite(src[k])?sum/n:NaN
      }
    }
    ;[src,dst]=[dst,src]
  }
}

// Löse alle Achsen und Grundstücke auf einem gemeinsamen Gitter. Ein
// Knoten in einer Einmündung erhält die Bedingungen beider Fahrtrichtungen.
// So gibt es weder eine Reihenfolge der Beläge noch eine Naht am Chunk.
export function grade(grid,size,datum,raw,bridges) {
  const half=(size-1)/2,N=grid.length
  const index=(i,j)=>(j+half)*size+i+half
  const h=grid.slice()
  blur(h,size,6)
  const strength=new Float32Array(N),target=new Float32Array(N)
  const hard=new Float32Array(N),level=new Float32Array(N)
  const street=new Float32Array(N),cap=new Float32Array(N).fill(.32)
  function visit(l,t,r,b,fn) {
    for(let j=Math.max(-half,Math.ceil(t/2));j<=Math.min(half,b/2);j++)
      for(let i=Math.max(-half,Math.ceil(l/2));i<=Math.min(half,r/2);i++) {
        const k=index(i,j)
        if(Number.isFinite(h[k])) fn(k,i*2,j*2)
      }
  }
  function around(x,z,r,fn) { visit(x-r,z-r,x+r,z+r,fn) }
  function pin(k,y,w) {
    if(w<=hard[k]||!Number.isFinite(y)) return
    hard[k]=w;level[k]=y
  }
  const lots=[]
  function pad(p,weight) {
    const xs=p.map(q=>q[0]),zs=p.map(q=>q[1]),cells=[]
    let sum=0,total=0
    visit(Math.min(...xs)-5,Math.min(...zs)-5,Math.max(...xs)+5,Math.max(...zs)+5,(k,x,z)=>{
      let d2=25
      if(inside(p,[x,z])) d2=0
      else for(let i=0,j=p.length-1;i<p.length;j=i++) {
        const [a,b]=p[j],dx=p[i][0]-a,dz=p[i][1]-b
        const t=clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1))
        d2=Math.min(d2,(x-a-t*dx)**2+(z-b-t*dz)**2)
      }
      const w=1-smooth((Math.sqrt(d2)-1)/4)
      if(!w) return
      sum+=w*h[k];total+=w
      cells.push(k,w)
    })
    if(weight>=1) {
      const lot=[]
      for(let i=0;i<cells.length;i+=2) if(cells[i+1]>.76) lot.push(cells[i])
      if(lot.length) lots.push(new Int32Array(lot))
    }
    for(let i=0;i<cells.length;i+=2) {
      const k=cells[i],w=cells[i+1]*weight
      target[k]+=w*sum/total
      strength[k]+=w
    }
  }
  // Die Fundamentgewichte gehören zum geprüften Geländestand. Beim
  // späteren Fassadenausbau wurden am Dreispitz zwei Grundrisse verbunden
  // und an der Löwenstrasse unter anderem das Tankstellendach geöffnet.
  // Diese Modelländerungen dürfen den umliegenden Hang nicht neu formen.
  for(const {p,h:height,frontage,site} of buildings) {
    if(frontage?.street==='Dreispitz' || frontage?.street==='Löwenstrasse') {
      if(frontage.street==='Dreispitz' && frontage.id==='villa') {
        const starts=new Set([String(p[0]),String(p.at(-1))])
        const parts=baseMap.buildings.filter(b=>b.h===height && starts.has(String(project(b.p[0]))))
        if(parts.length!==2) throw Error('Grundrisse von Erker und Villa an der Schulstrasse prüfen')
        for(const part of parts) pad(part.p.map(project),1)
      } else pad(p,1)
      continue
    }
    if(frontage?.base>0) continue
    pad(frontage?.footprint??p,site||frontage?.street?1.6:1)
    if(site?.groundCut) {
      const [a,b,,d]=site.groundCut
      const w=Math.hypot(b[0]-a[0],b[1]-a[1]),l=Math.hypot(d[0]-a[0],d[1]-a[1])
      const y=p.map(q=>raw(...q)).sort((a,b)=>a-b)[Math.floor(p.length/2)]
      around(...a,24,(k,x,z)=>{
        const u=((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/w
        const v=((x-a[0])*(d[0]-a[0])+(z-a[1])*(d[1]-a[1]))/l
        pin(k,y,1-smooth((Math.max(-u,u-w,-v,v-l)-2.8)/6))
      })
    }
  }
  for(const p of parking) pad(p,.7)
  for(const {p:[a,b],count} of bays) {
    const dx=b[0]-a[0],dz=b[1]-a[1],d=4.8*Math.sign(count)/Math.hypot(dx,dz)
    const end=([x,z])=>[x-d*dz,z+dx*d]
    pad([a,b,end(b),end(a)],.7)
  }

  // Lokale Ebenen mit definierter Höhenlage. Die Rampen der bestehenden
  // Bahnunterführung bleiben relativ zu ihrer durchgehenden Deckfläche.
  around(0,8,46,(k,x,z)=>pin(k,datum,1-smooth(Math.max(Math.abs(x)-19,Math.abs(z-8)-24)/12)))
  const deck=raw(...frame(143).point())
  const profile=[0,30,50,80,120,160,200,230,250,270,290].map(s=>{
    const f=frame(s)
    return [s,s===120||s===160?deck:raw(f.x,f.z)-f.y]
  })
  function base(s) {
    const i=profile.findIndex(([t])=>t>s)
    if(i<1) return profile[i===0?0:profile.length-1][1]
    const [a,y]=profile[i-1],[b,v]=profile[i]
    return mix(y,v,(s-a)/(b-a))
  }
  const nearest=new Map()
  for(let s=0;s<=length;s+=.25) {
    const f=frame(s),y=(base(s-6)+2*base(s)+base(s+6))/4
    around(f.x,f.z,17,(k,x,z)=>{
      const d=Math.hypot(x-f.x,z-f.z)
      if(d<(nearest.get(k)?.d??16)) nearest.set(k,{d,y})
    })
  }
  for(const [k,{d,y}] of nearest) pin(k,y,1-smooth((d-6.8)/9))

  // Am Einschnitt der Hauptstrasse gilt oben die gemessene Strasse
  // beidseits der Bahn. Gleise und Strassentunnel erhalten eigene Profile.
  const low=raw(...haupt.at(322)),high=raw(...haupt.at(381))
  const mainAxis=new Map()
  for(let s=305;s<=398;s+=.5) {
    const [x,z]=haupt.at(s)
    around(x,z,21,(k,u,v)=>{
      const d=Math.hypot(x-u,z-v)
      if(d<(mainAxis.get(k)?.d??20)) mainAxis.set(k,{d,s})
    })
  }
  for(const [k,{s,d}] of mainAxis) pin(k,mix(low,high,(s-322)/59),1-smooth((d-10)/10))
  // Das längere Strassentunnelstück hat zwei offene Zufahrten.
  // Am Westportal die überbaute Böschung bis über die Decke führen.
  const [u,v]=project([529,-105])
  around(u,v,48,(k,x,z)=>{
    pin(k,409.15,1-smooth((Math.hypot(x-u,z-v)-22)/25))
  })
  // Das Bahntrassee verläuft unter der Hauptstrasse in einem eigenen Trog.
  for(const q of [[580,-112],[607,-114],[652,-119]]) {
    const [u,v]=project(q)
    around(u,v,32,(k,x,z)=>pin(k,409.45,1-smooth((Math.hypot(x-u,z-v)-14)/17)))
  }
  const platform=kreisel.platform
  const south=raw(...platform.point(85,0)),north=raw(...platform.point(25,0))
  around(...platform.point(55,0),54,(k,x,z)=>{
    const [a,b]=platform.local([x,0,z])
    pin(k,mix(north,south,(a-25)/60),1-smooth((Math.max(Math.abs(a-55)-29,Math.abs(b)-6))/9))
  })
  for(const {x,z,radius:r} of [kreisel.fountain,kreisel.flowers]) {
    let y=0
    for(let i=0;i<32;i++) y+=raw(x+r*Math.cos(i*Math.PI/16),z+r*Math.sin(i*Math.PI/16))/32
    around(x,z,24,(k,u,v)=>pin(k,y,1-smooth((Math.hypot(u-x,v-z)-10)/13)))
  }
  const upper=new Set()
  for(const {kind,p} of bridges) {
    const a=project(p[0]),b=project(p.at(-1))
    const n=Math.hypot(a[0]-b[0],a[1]-b[1])
    if(n<35 && p[0][0]!==-533.43) continue
    for(let i=1;i<p.length;i++) upper.add(String([project(p[i-1]),project(p[i])]))
    for(const [x,z] of [a,b]) {
      const y=p[0][1]>800 && p[0][0]<-500 ? raw(...project([-565.13,822.4])) : raw(x,z)
      around(x,z,15,(k,u,v)=>pin(k,y,1-smooth((Math.hypot(u-x,v-z)-(kind==='secondary'?6:3))/8)))
    }
  }

  // Jedes 2-m-Quadrat hat bis zu zwei unabhängige Querbedingungen.
  // Die Differenzen der gegenüberliegenden Kanten ergeben den Gradienten
  // der mittleren Ebene. Auf dem Trottoir gilt dieselbe Querrichtung.
  const xx=new Float32Array(N),xz=new Float32Array(N),zz=new Float32Array(N)
  const constraints=[]
  const [mx,mz]=project([-524,-441])
  const lowerRoads=new Set(roads.filter(({kind,p})=>kind==='minor'&&p.some(([x,z])=>
    Math.hypot(x-mx,z-mz)<22)))
  const valley=raw(...project([-521,-445]))
  for(const road of roads) {
    const {kind,p:[[x,z],[u,v]]}=road
    if(upper.has(String(road.p))) continue
    const n=Math.hypot(u-x,v-z),dx=(u-x)/n,dz=(v-z)/n
    if(!n) continue
    const main=haupt.segments.has(road),wide=main||bruecken.segments.has(road)||
      emmishofen.segments.has(road)||bahnhof.segments.has(road)||untersee.segments.has(road)
    const car=widths[kind]>=4,rail=kind==='rail'
    const w=main?11:wide?8:widths[kind]/2+(car?3.5:2.7)
    const r=w+7
    const lower=(kind==='motorway'||lowerRoads.has(road))&&Math.hypot(x-mx,z-mz)<92
    visit(Math.min(x,u)-r,Math.min(z,v)-r,Math.max(x,u)+r,Math.max(z,v)+r,(k,a,b)=>{
      const t=clamp(((a+1-x)*dx+(b+1-z)*dz)/n)*n
      const d=Math.hypot(a+1-x-dx*t,b+1-z-dz*t)
      if(lower && d<w+6) {
        const f=1-smooth((Math.hypot(a-mx,b-mz)-38)/42)
        pin(k,valley,(1-smooth((d-w+.25)/6))*f)
      }
      const weight=1-smooth((d-w)/3)
      if(d<w+1.3 && Number.isFinite(h[k+1]+h[k+size]+h[k+size+1])) constraints.push(k,dx,dz,car?.013:.018,rail?.046:car?.082:.089)
      if(!weight) return
      const q=weight*(wide?4:car?2:rail?1:.65)
      xx[k]+=dz*dz*q;xz[k]-=dx*dz*q;zz[k]+=dx*dx*q
      for(const i of [k,k+1,k+size,k+size+1]) {
        street[i]=Math.max(street[i],weight)
        cap[i]=Math.min(cap[i],mix(.32,car||rail?.088:.112,weight))
      }
    })
  }
  // Flache Auflager und kurze ebene Übergänge am Brückenkopf.
  const abutment=raw(...project([-550.83,-456.44]))
  for(const {kind,p} of bridges) {
    const [a,b]=[p[0],p.at(-1)]
    if(Math.hypot(a[0]+525,a[1]+440)>55) continue
    for(const q of [a,b]) {
      const [x,z]=project(q)
      const radius=kind==='secondary'?8.5:kind==='minor'?5:4.7
      around(x,z,radius,(k,u,v)=>{
        if(Math.hypot(x-u,z-v)<radius) { hard[k]=1;level[k]=abutment }
      })
    }
  }
  // Am südwestlichen Viadukt verläuft die Nebenstrasse unter
  // beiden Überbauten, unmittelbar neben dem höher gelegenen Auflager.
  const [cx,cz]=project([-574,816])
  const [hx,hz]=project([-565.13,822.4])
  const upperLevel=raw(hx,hz),lowerLevel=raw(cx,cz)+1.7
  const lowerPath=[[-535.38,818.13],[-542.66,817.49],[-550.79,814.45],[-562.18,809.47],
    [-568.19,811.21],[-572.94,815.34],[-580.03,823.13],[-602.51,846.13]].map(project)
  const lowerProfile=new Map()
  for(let i=1;i<lowerPath.length;i++) {
    const [x,z]=lowerPath[i-1],[u,v]=lowerPath[i],dx=u-x,dz=v-z
    around(cx,cz,48,(k,a,b)=>{
      const t=clamp(((a-x)*dx+(b-z)*dz)/(dx*dx+dz*dz))
      const d=Math.hypot(a-x-t*dx,b-z-t*dz)
      const radius=Math.hypot(x+t*dx-cx,z+t*dz-cz)
      if(d<(lowerProfile.get(k)?.d??9)) lowerProfile.set(k,{d,radius})
    })
  }
  for(const [k,{d,radius}] of lowerProfile) {
    const f=1-smooth(Math.max((d-5.7)/3,(radius-26)/14))
    if(f<=0) continue
    const y=lowerLevel+.064*Math.max(0,radius-7)
    hard[k]=f;level[k]=y
  }
  around(hx,hz,13,(k,x,z)=>{
    if(Math.hypot(x-hx,z-hz)<4.3 && (lowerProfile.get(k)?.d??9)>5.5) {
      hard[k]=1;level[k]=upperLevel
    }
  })
  const normal=[],active=[]
  for(let k=size+1;k<N-size-1;k++) {
    if(!Number.isFinite(h[k])) continue
    const w=strength[k]
    if(w) target[k]/=w
    strength[k]=Math.min(w,1)*.28*(1-street[k])**2
    if(hard[k]) h[k]=mix(h[k],level[k],hard[k])
    if(!Number.isFinite(h[k+1]+h[k-1]+h[k+size]+h[k-size])) continue
    active.push(k)
    const norm=xx[k]+zz[k]
    if(norm && Number.isFinite(h[k+size+1])) {
      const scale=.32/Math.max(1,norm)
      xx[k]*=scale;xz[k]*=scale;zz[k]*=scale
      normal.push(k)
    }
  }
  const all=new Int32Array(active),axes=new Int32Array(normal),delta=new Float32Array(N)
  // Gemeinsamer Ausgleich in Metern. Begrenzte Längsneigung und ein
  // schwacher Laplace-Term runden Kuppen, Senken und Richtungswechsel aus.
  const reference=h.slice()
  for(let pass=0;pass<70;pass++) {
    for(const k of all) {
      const d=h[k+1]+h[k-1]+h[k-size]+h[k+size]-4*h[k]
      delta[k]=.106*d+.002*(reference[k]-h[k])+strength[k]*(target[k]-h[k])
    }
    for(const k of axes) {
      const a=h[k],b=h[k+1],c=h[k+size],d=h[k+size+1]
      const dx=(b+d-a-c)*.25,dz=(c+d-a-b)*.25
      const u=xx[k]*dx+xz[k]*dz,v=xz[k]*dx+zz[k]*dz
      delta[k]+=u+v;delta[k+1]+=v-u;delta[k+size]+=u-v;delta[k+size+1]-=u+v
    }
    for(const k of all) {
      let y=h[k]+delta[k]
      if(hard[k]) y=mix(y,level[k],hard[k]**3)
      h[k]=y
    }
    for(const k of all) {
      const d=2*cap[k]
      for(const j of [k+1,k+size]) {
        const diff=h[j]-h[k]
        if(Math.abs(diff)<=d) continue
        const correction=(diff-Math.sign(diff)*d)*.48
        h[k]+=correction*(1-hard[k])
        h[j]-=correction*(1-hard[j])
      }
    }
  }
  // Projiziere die Neigungen beider Dreiecke jedes Querprofils.
  // Kurze Segmente, Kurvenaussenseiten und Einmündungen teilen die
  // Eckpunkte. Die Anschlussflächen bleiben fest.
  const limits=new Float32Array(constraints)
  function limit(a,b,c,dx,dz,bound) {
    const slope=(h[b]-h[a])*dx+(h[c]-h[a])*dz
    if(!Number.isFinite(slope)||Math.abs(slope)<=2*bound) return
    const t=(slope-Math.sign(slope)*2*bound)*1.36/(1+(dx+dz)**2)
    h[a]+=t*(dx+dz)*(1-hard[a])
    h[b]-=t*dx*(1-hard[b])
    h[c]-=t*dz*(1-hard[c])
  }
  function projectSlopes() {
    for(let i=0;i<limits.length;i+=5) {
      const k=limits[i],dx=limits[i+1],dz=limits[i+2],cross=limits[i+3],grade=limits[i+4]
      const a=k+1,b=k+size,c=b+1
      limit(k,a,b,dx,dz,grade);limit(c,b,a,dx,dz,grade)
      limit(k,a,b,-dz,dx,cross);limit(c,b,a,-dz,dx,cross)
    }
  }
  const previous=h.slice()
  for(let pass=0;pass<182;pass++) {
    // Gemeinsame Plateaus statt einer Höhenstufe an jeder Grundstückskante.
    for(const lot of lots) {
      let sum=0
      for(const k of lot) sum+=h[k]
      const mean=sum/lot.length
      for(const k of lot) h[k]+=(mean-h[k])*(1-hard[k])*(.17-.14*street[k])
    }
    for(const k of all) delta[k]=.12*(h[k+1]+h[k-1]+h[k-size]+h[k+size]-4*h[k])
    for(const k of all) {
      const fit=strength[k]*.18*(target[k]-h[k])
      const momentum=pass<150?.52:0
      const y=h[k]
      h[k]+=(fit*.4+delta[k]*(1-.72*street[k])+momentum*(y-previous[k]))*(1-hard[k])
      previous[k]=y
    }
    projectSlopes()
  }
  // Unabhängig von der Zielhöhe der angrenzenden Parzelle die
  // übrigen Überschreitungen weiter abbauen.
  previous.set(h)
  for(let pass=0;pass<260;pass++) {
    if(pass<225) for(const k of axes) {
      const y=h[k]
      h[k]+=.72*(y-previous[k])
      previous[k]=y
    }
    projectSlopes()
  }
  // Die letzten Durchgänge runden die Böschungskanten aus.
  for(let pass=0;pass<3;pass++) {
    for(const k of all) delta[k]=.16*(h[k+1]+h[k-1]+h[k-size]+h[k+size]-4*h[k])
    for(const k of all) h[k]+=delta[k]*(1-hard[k])
  }
  // Keine Geländeinsel darf durch das flache Deck am Widerlager ragen.
  for(const {kind,p} of bridges) {
    if(Math.hypot(p[0][0]+525,p[0][1]+440)>55) continue
    const r=widths[kind]/2+4
    for(let i=1;i<p.length;i++) {
      const [x,z]=project(p[i-1]),[u,v]=project(p[i]),dx=u-x,dz=v-z
      visit(Math.min(x,u)-r,Math.min(z,v)-r,Math.max(x,u)+r,Math.max(z,v)+r,(k,a,b)=>{
        const t=clamp(((a-x)*dx+(b-z)*dz)/(dx*dx+dz*dz))
        if(Math.hypot(a-x-t*dx,b-z-t*dz)<r) h[k]=Math.min(h[k],abutment)
      })
    }
  }
  return h
}
