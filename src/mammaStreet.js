import { elevation } from './landmarks.js'
import { tyreEdge } from './kerbProfile.js'
import { trafficSign } from './loewenStreet.js'

// Bachstrasse ab der Bärenstrasse. s in Richtung Hotel Plaza, d links.
// Der letzte Knoten ist die Naht zum Südarm des bestehenden Kreisels.
const route=[
  [413.32,689.13],[410.54,654.22],[409.59,647.81],[407.4,639.81],
  [398.93,621.51],[384.76,600.52],[364.26,567.21],[359.65,559.27],
  [351.27,544.99],[341.99,526.3],[337.33,515.95],[332.18,502],
  [326.6,486.44],[320.53,467.28]
]
const tau=2*Math.PI, asphalt='#696865', walk='#b8b2a9'
const yellow=0xffcf34, white=0xfbf8eb, kerbstone=0xc8c4b9, steel=0x8b9193, dark=0x34393c

export function mammaAxis(roads,project,loewen) {
  const ring=project([414.17,699.16]),nodes=route.map(project)
  const near=([x,z])=>Math.hypot(x-ring[0],z-ring[1])<11
  const segments=new Set(roads.filter(r=>r.kind==='secondary'&&r.p.every(near)))
  if(segments.size!==23) throw Error('Kreisel an der Bärenstrasse prüfen')
  const same=([x,z],[u,v])=>x===u&&z===v
  function claim(a,b) {
    const r=roads.find(({p:[u,v]})=>same(u,a)&&same(v,b)||same(v,a)&&same(u,b))
    if(!r||loewen.segments.has(r)) throw Error('Kartenanschluss an der Bachstrasse prüfen bei '+a)
    segments.add(r)
  }
  for(let i=1;i<nodes.length;i++) claim(nodes[i-1],nodes[i])
  const plaza=loewen.exits[1]
  if(!same(nodes.at(-1),plaza.point(plaza.length,0))) throw Error('Südarm beim Hotel Plaza prüfen')
  const arms=[
    [[424.01,698.13],[435.75,700.29]],[[412.15,708.85],[410.14,727.38]],
    [[404.27,698.97],[394.16,697.59]]
  ].map(([a,b])=>{
    const end=project(b)
    claim(project(a),end)
    return elevation(ring,end)
  })
  const fust=elevation(nodes[5],project([398.23,589.77]))
  claim(nodes[5],project([398.23,589.77]))
  const tell=elevation(nodes[11],project([306.18,511.41]))
  claim(nodes[11],project([306.18,511.41]))

  const stations=[0],points=[ring,...nodes,loewen.ring]
  const parts=points.slice(1).map((p,i)=>{
    const e=elevation(points[i],p)
    stations.push(stations.at(-1)+e.length)
    return e
  })
  function sample(s) {
    let i=0
    while(i<parts.length-1&&s>stations[i+1]) i++
    return parts[i].point(s-stations[i],0)
  }
  function at(s,d=0) {
    const a=sample(s-4),p=sample(s),b=sample(s+4)
    const dx=b[0]-a[0],dz=b[1]-a[1],scale=d/Math.hypot(dx,dz)
    return [(a[0]+2*p[0]+b[0])/4+dz*scale,(a[1]+2*p[1]+b[1])/4-dx*scale]
  }
  function local([x,z]) {
    let result,best=Infinity
    for(const [i,e] of parts.entries()) {
      const [s,d]=e.local([x,0,z]),dist=Math.hypot(d,Math.max(-s,0,s-e.length))
      if(dist<best) {
        result=[stations[i]+s,d]
        best=dist
      }
    }
    return result
  }
  return {ring,segments,nodes,arms,fust,tell,at,local,plaza,west:loewen.exits[0],length:stations.at(-2)}
}

// Die Stämme der Kartenreihe vor den Läden stehen teilweise in der Parkbucht.
// Nur diese Gruppe und die durch Einfahrten oder Vorbauten belegten Stellen
// versetzen. Den alten Baumbestand der kleinen Anlage am Kreisel erhalten.
export function mammaTrees({at,local,ring},trees) {
  for(let i=trees.length-1;i>=0;i--) {
    const [x,z]=trees[i]
    if(Math.abs(x-ring[0])>175||Math.abs(z-ring[1])>235) continue
    const [s,d]=local(trees[i])
    if(s>16&&s<39&&d>0&&d<8 || s>52&&s<90&&d<0&&d>-14 ||
      s>122&&s<157&&d<0&&d>-10 || s>158&&s<209&&d>0&&d<9)
      trees.splice(i,1)
  }
  for(const [s,d,h] of [
    [34,5.56,6.8],[53,-9.8,9],[83.5,-5.53,7.2],[97,-6.7,6.2],
    [121,-5.7,8.3],[131,-5.65,8],[140,-5.8,9],[162,5.57,13.8],
    [169,7.05,12.8],[176,7.05,12.2],[183,7.05,11.4],[191,7.05,11.8],
    [198,7.05,10.2],[206,6.85,10.9]
  ]) {
    const pt=at(s,d)
    if(!trees.some(([x,z])=>Math.abs(x-pt[0])<3.5&&Math.hypot(x-pt[0],z-pt[1])<3.5))
      trees.push(Object.assign(pt,{species:s%2?'Maple1':'Maple3',height:h,avenue:true}))
  }
}

export function mammaStreet(axis,owner,emit,plot) {
  const {ring,at,arms,plaza,fust,tell,length}=axis
  const along=(s,d)=>elevation(at(s,d),at(s+.5,d))
  const facing=(point,s,d,dir=1)=>elevation(point(s,d),point(s,d+dir))
  function add(p,draw,solids=[]) {
    const cell=owner(...p)
    cell.streetObjects??=[]
    cell.streetObjects.push({draw,solids})
  }
  function object(e,w,d,top,draw) {
    add(e.point(0,0),(b,lod)=>draw(e.draw(b),lod),[{p:e.rect(0,0,w,d),top}])
  }
  // Beläge und Vortrittsdreiecke liegen im Geländebild. Die schmalen
  // Striche werden wie an der Löwenstrasse am Geländeraster geschnitten.
  function line([x,z],[u,v],width=.13,color=white) {
    const length=Math.hypot(u-x,v-z)
    emit({x:(x+u)/2,z:(z+v)/2,ux:(u-x)/length,uz:(v-z)/length,length,width,color})
  }
  function band(a,b,l,r,color,roadway=false) {
    const n=Math.ceil((b-a)/2)
    const row=d=>Array.from({length:n+1},(_,i)=>{
      const s=a+(b-a)*i/n
      return at(s,typeof d==='function'?d(s):d)
    })
    plot({p:row(l).concat(row(r).reverse()),color,roadway})
  }
  function edge(a,b,low=false) {
    const stone=tyreEdge(owner,a,b,low?-.009:.018,low?.034:.086,.19)
    add(a,(batch,lod)=>{if(lod<2) batch.wall(...stone,kerbstone)})
  }
  function crossing(point,s,count) {
    for(const k of [-1,1]) for(let i=0;i<count;i++) {
      const d=k*(1.34+i*.95)
      line(point(s-1.78,d),point(s+1.78,d),.5,yellow)
    }
  }
  function yieldLine(point,s,n,side=1) {
    for(let i=0;i<n;i++) {
      const d=side*(.57+i*.78)
      emit({p:[point(s,d-.32),point(s,d+.32),point(s+.71,d)],color:white})
      line(point(s,-d-.21),point(s,-d+.21),.15)
    }
  }
  function signal(point,s,d,dir,kind) {
    object(facing(point,s,d,dir),.23,.23,kind==='bollard'?1.45:3.16,
      (f,lod)=>trafficSign(f,lod,kind,true))
  }
  function island(point,a,b,r,flowers=false) {
    const p=Array.from({length:16},(_,i)=>{
      const t=i*tau/16
      return point((a+b)/2+(b-a)*Math.cos(t)/2,r*Math.sin(t))
    })
    add(point((a+b)/2,0),(batch,lod)=>{
      batch.prism(p,-.03,.108,kerbstone,flowers?0x788d56:0xaca89e)
      if(lod<2) for(let i=0;i<p.length;i++) batch.wall(p[i],p[(i+1)%p.length],.102,.055,.12,kerbstone)
      if(flowers) for(let s=a+.6;s<b-.38;s+=.83) {
        const [x,z]=point(s,0)
        batch.plant(x,.23,z,.58,.26,.52,0x698957)
        if(!lod) batch.plant(x,.43,z,.34,.13,.29,0xf8ebd4,0,'flower')
      }
    },[{p,top:flowers?.53:.13}])
  }
  function post(point,s) {
    object(facing(point,s,0),.24,.24,.96,f=>{
      f.pole(0,0,.5,.115,.94,dark)
      for(const y of [.28,.54,.8]) f.pole(0,0,y,.12,.13,yellow)
    })
  }
  const street={object,add,at,along,facing,owner,plot,band,line}
  roundabout(ring,arms,street,edge)
  for(const [i,point] of [at,...arms.map(e=>e.point)].entries()) {
    const west=i===3
    yieldLine(point,13.49,west?4:6)
    signal(point,14.5,west?4.35:5.91,-1,'ring')
    if(west) continue
    crossing(point,18.3,4)
    island(point,14.15,16.31,.98)
    island(point,20.3,21.96,.63)
    post(point,21)
  }
  // Über die kurze S-Kurve öffnet sich der Strassenraum zur Fust-Fassade.
  const width=s=>s<16?5.25+(16-s)*.39:s<29?5.25-(s-16)*.069:
    s<145?4.35:s<155?4.35-(s-145)*.044:s<166?3.91:s<178?3.91+(s-166)*.037:4.35
  band(9,255,-8.35,8.53,walk)
  band(8,37,5,14,'#bfb9ae')
  band(49,72,5,13,'#96a164')
  band(53,102,-17,-4,'#b6afa5')
  band(76,83,6,22,'#96938e')
  band(83,99,7,25,'#909a5a')
  band(113,133,5,23,'#93908a')
  band(113,126,-19,-6,'#99948e')
  band(145,162,-14,-6,'#96918c')
  band(158,208,4,12,walk)
  band(164,204,4,6.27,'#7c7974')
  band(219,254,7,12,'#849455')
  band(233,260,-17,-5,'#97928c')
  band(8,length+.57,s=>-width(s),width,asphalt,true)
  for(const k of [-1,1]) {
    const gaps=k>0?[[74,83],[113,133],[149,157],[211,223]]:[[44,53],[98,114],[143,157],[164,173],[233,254]]
    for(let s=15;s<253;s+=2) {
      const parking=k===1&&s>=163&&s<203
      const d=t=>parking?6.29:k*(width(t)+.08)
      const low=gaps.some(([a,b])=>s<b&&s+2>a)||[18.3,159].some(t=>Math.abs(s+1-t)<3)
      edge(at(s,d(s)),at(s+2,d(s+2)),low)
    }
    for(const [a,b] of [[55,101],[111,144],[174,214],[218,251]]) {
      if(k===1&&a===174) continue
      for(let s=a;s<b-2;s+=5.2) line(at(s,2.94*k),at(s+2.22,2.94*k),.14,yellow)
    }
  }
  // Weisse Leitlinie nur auf der Geschäftsstrasse. Keine Fortsetzung
  // über den Plaza-Kreisel in die verkehrsberuhigte Nationalstrasse.
  for(const [a,b] of [[22,39],[46,57],[147,149],[170,173],[247,254]])
    for(let s=a;s<b;s+=2) line(at(s,0),at(Math.min(s+2,b),0))
  for(const [a,b] of [[40,46],[58,146],[174,246]])
    for(let s=a;s<b-2.8;s+=6) line(at(s,0),at(s+2.8,0))

  // Zufahrt am Fust mit kurzer eigener Insel und Übergang. Der Anschluss
  // an den nächsten, unveränderten Kartenabschnitt ist jeweils 4.5 m breit.
  for(const e of [fust,tell]) {
    const w=e===fust?4.85:3.45,n=e.length
    const row=k=>[[0,w+2.5],[4.4,w+1.58],[5.2,w+.54],[6.5,w],[Math.min(n-4,13),w],[n,2.25]]
      .map(([s,d])=>e.point(s,k*d))
    plot({p:e.rect(n/2,0,n,2*w+3.9),color:walk,roadway:false})
    plot({p:row(-1).concat(row(1).reverse()),color:asphalt,roadway:true})
  }
  for(const e of [fust,tell]) yieldLine(e.point,4.74,e===fust?6:5)
  crossing(fust.point,10.1,4)
  island(fust.point,6,8.1,.71)
  signal(fust.point,7,0,1,'pass')
  crossing(at,159,3)
  island(at,155.38,157,.69)
  island(at,161,162.6,.69)
  signal(at,156.12,0,1,'bollard')
  signal(at,161.88,0,-1,'pass')
  for(const k of [-1,1]) {
    line(at(149,0),at(155.87,k*.78))
    line(at(155.87,k*.78),at(162.2,k*.78))
    line(at(162.2,k*.78),at(170,0))
  }
  crossing(plaza.point,19.9,4)
  island(plaza.point,15.23,17.86,.9,true)
  island(plaza.point,21.96,25.41,.86,true)
  post(plaza.point,23.21)
  signal(plaza.point,16.52,5.92,-1,'ring')
  directions(plaza.point(0,0),street,[
    [axis.west.point,4.29,'Schaffhausen · Konstanz'],
    [s=>axis.west.point(-s,0),3.72,'Zentrum',true]
  ])
  gardens(street)
}

function roundabout(ring,arms,street,edge) {
  const {at,add,plot}=street
  const [x,z]=ring
  const circle=(r,n=48)=>Array.from({length:n},(_,j)=>[x+r*Math.cos(j*tau/n),z+r*Math.sin(j*tau/n)])
  plot({p:circle(17),color:walk,roadway:false})
  const rim=circle(13.5,80)
  plot({p:rim,color:asphalt,roadway:true})
  for(const [i,e] of arms.entries()) {
    const t=e.length,w=i===2?2.25:4.3
    const row=k=>[[8,w+3.5],[12,w+2.46],[13,w+1.4],[14,w+.96],[16,w+.79],[t-1,w],[t,w]]
      .map(([s,d])=>e.point(s,k*d))
    plot({p:e.rect((t+9)/2,0,t-9,2*w+5.74),color:walk,roadway:false})
    plot({p:row(-1).concat(row(1).reverse()),color:asphalt,roadway:true})
    for(const k of [-1,1]) {
      const a=row(k)
      for(let j=2;j<a.length-1;j++) edge(a[j],a[j+1],j===4&&i!==2)
    }
  }
  const mouths=[at(12),...arms.map(e=>e.point(12,0))]
  for(let i=0;i<rim.length;i++) {
    const a=rim[i],b=rim[(i+1)%rim.length]
    if(mouths.every(([u,v],j)=>[a,b].every(([x,z])=>Math.hypot(x-u,z-v)>(j===3?4.78:6.62)))) edge(a,b)
  }
  const bed=circle(4.97,32)
  add(ring,(b,lod)=>{
    b.prism(circle(6.42),-.025,.025,kerbstone,0xada99e)
    b.prism(circle(5.24),.022,.14,kerbstone,kerbstone)
    b.prism(bed,.13,.18,kerbstone,0x849348)
    for(let j=0;j<14;j++) {
      const a=j*tau/14,r=3.95
      b.plant(x+r*Math.cos(a),.37,z+r*Math.sin(a),1.19,.4+.17*Math.sin(j),1.02,j%2?0x678339:0x78934e,a)
      if(!lod) b.plant(x+r*Math.cos(a+.06),.68,z+r*Math.sin(a+.06),.59,.16,.34,j%3?0xf5dd75:0xf5f3dc,a,'flower')
    }
    b.plant(x,.57,z,3.1,.74,3.1,0x648436)
  },[{p:bed,top:1.26}])
  // Gekreuzte Wegweiser mit den Zielen der beiden Hauptachsen (162753).
  directions(ring,street,[
    [at,4.29,'Schaffhausen · Konstanz'],[at,3.72,'Bahnhof',true],
    [arms[0].point,4.29,'St. Gallen · Romanshorn'],[arms[0].point,3.72,'Münsterlingen'],
    [arms[1].point,4.29,'Frauenfeld · Gossau'],[arms[1].point,3.72,'Wil · Weinfelden'],
    [arms[1].point,3.15,'Zentralfriedhof',true]
  ])
}

function directions(ring,{owner,object},rows) {
  object(elevation(ring,rows[0][0](1,0)),.23,.23,4.63,f=>{
    f.pole(0,0,2.31,.091,4.62,steel)
    f.pole(0,0,.54,.18,1.08,dark)
  })
  for(const [dir,y,name,light] of rows) {
    const e=elevation(ring,dir(1,0)),w=light?1.76:2.58
    const label=e.label(.13+w/2,0,y,w,light?.33:.47,name,'wegweiser')
    const paint=k=>ctx=>{
      ctx.fillStyle=light?'#fffef4':'#165a97'
      ctx.fillRect(0,0,512,96)
      ctx.fillStyle=ctx.strokeStyle=light?'#252829':'#fff'
      ctx.lineWidth=4
      ctx.strokeRect(3,3,506,90)
      ctx.textAlign='center'
      ctx.font='bold 58px Arial'
      ctx.fillText(name,256-k*27,67,412)
      ctx.beginPath()
      ctx.moveTo(256+k*189,18)
      ctx.lineTo(256+k*226,48)
      ctx.lineTo(256+k*189,78)
      ctx.lineWidth=12
      ctx.stroke()
    }
    const front=label.labels[0]
    front.paint=paint(-1)
    label.labels.push({...front,yaw:front.yaw+Math.PI,decal:true,paint:paint(1)})
    owner(...ring).signs.push(label)
  }
}

function gardens({object,at,along,facing,plot,band,line}) {
  const hedge=(a,b,d,h,w)=>{
    for(let s=a;s<b;s+=2.5) {
      const span=Math.min(2.5,b-s)
      object(along(s+span/2,d),span,w,h,(f,lod)=>{
        f.hedge(0,0,h*.43,span+.04,w,h*.91,0x526f36)
        if(lod<2) for(const k of [-1,0,1])
          f.foliage(k*span*.31,0,h*.78,span*.24,h*.32,w*.58,k?0x749045:0x67863d)
      })
    }
  }
  hedge(25,43,-8.66,1.41,1.17)
  hedge(54,68,8.1,.77,.74)
  hedge(84,94,7.46,1.13,.79)
  hedge(116,127,-7.81,1.01,.95)
  hedge(161,167,-7.65,.82,.96)
  hedge(195,221,-7.27,.72,.67)
  hedge(224,243,7.83,1.59,.97)
  hedge(247,256,8.61,1.37,1.18)
  band(22,36,4.96,5.99,'#809948')
  for(const s of [23,25,27,29,31,33,35]) object(along(s,5.48),1.86,.9,.33,(f,lod)=>{
    f.foliage(0,0,.13,1.15,.26,.52,0x728742,'cover')
    if(!lod) f.foliage(.34,0,.31,.29,.12,.18,0xecdfbe,'flower')
  })
  // Sitzplatz um die flache Brunnenschale in der Grünanlage gegenüber.
  const basin=along(16,-14.1)
  plot({p:basin.rect(0,0,7.5,7.4),color:'#a19980',roadway:false})
  object(basin,2.73,2.73,.82,(f,lod)=>{
    f.pole(0,0,.28,.41,.61,0x8d8982)
    f.pole(0,0,.64,1.37,.22,0xb7b5ab)
    if(lod<2) f.pole(0,0,.755,1.24,.012,0x6d8993)
  })
  for(const k of [-1,1]) object(along(16,-14.1+k*2.8),2.65,.63,.95,(f,lod)=>{
    for(const j of [-1,1]) f.box(j*.95,0,.22,.14,.62,.47,dark)
    f.box(0,0,.48,2.65,.62,.094,0x866340)
    f.box(0,.3*k,.73,2.65,.08,.47,0x987352)
  })
  for(const [s,d] of [[19,-6.64],[45,5.38],[68,-5.14],[99,-5.38],[129,5.11],
    [168,-5.37],[194,-5.07],[220,-5.19],[241,-5.52]]) {
    object(facing(at,s,d,-Math.sign(d)),.17,.17,7.49,(f,lod)=>{
      f.pole(0,0,3.26,.078,6.58,steel)
      if(lod===2) return
      for(let i=0;i<4;i++) {
        const a=(i+.5)*Math.PI/8
        f.box(1-Math.cos(a),0,6.5+Math.sin(a),.097,.095,.42,steel,a)
      }
      f.box(1.35,0,7.5,.95,.28,.15,dark)
      f.box(1.42,0,7.41,.73,.24,.045,white)
    })
  }
  // Velobügel vor der zurückgesetzten Ladenfront, neben dem freien Gehweg.
  object(along(71.8,-5.49),5.7,.96,.8,(f,lod)=>{
    for(const j of [-1,1]) f.box(0,j*.39,.061,5.74,.09,.12,steel)
    if(lod===2) return
    for(let i=0;i<7;i++) {
      const u=i*.91-2.73
      for(const j of [-1,1]) f.box(u,j*.39,.42,.054,.054,.79,dark)
      f.box(u,0,.81,.056,.82,.055,dark)
    }
  })
  for(const [start,n,d,depth,color] of [[77.5,2,8,5,yellow],[115.5,6,9,5,white],[118,3,-10,-5,white]]) {
    for(let i=0;i<=n;i++) {
      const s=start+i*2.59
      line(at(s,d),at(s,d+depth),.12,color)
      if(i<n) line(at(s,d),at(s+2.59,d),.12,color)
    }
  }
  for(let i=0;i<=6;i++) {
    const s=165+i*6.31
    line(at(s,4.37),at(s,i%6?4.94:6.1),.11)
    if(i<6) line(at(s,4.37),at(s+6.31,4.37),.11)
  }
}
