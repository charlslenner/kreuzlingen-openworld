import { elevation } from './landmarks.js'
import { fountainJets, flowerRing, pollards, shelterGlass } from './kreiselDetails.js'

const white=0xfaf8ec,yellow=0xffcc35,iron=0x414748,stone=0xc3bdae,zinc=0x969e9e
const tau=Math.PI*2
const circle=({x,z},r,n=64)=>Array.from({length:n},(_,j)=>[x+r*Math.cos(j*tau/n),z+r*Math.sin(j*tau/n)])
const along=(arm,s,d=0)=>elevation(arm.at(s,d),arm.at(s+.5,d))

// Im Park die vorhandenen Stammpositionen für die geschnittenen Reihen nutzen.
// Auf den Fahrbahnen die generalisierten Kartenbäume durch Baumgruben ersetzen.
export function kreiselTrees(k,trees) {
  const {main,fountain,flowers}=k
  const frame=elevation(main.at(0),main.at(main.length))
  const trimmed=[]
  const lanes=[main,k.south,k.bear,k.school,k.west,k.park].flatMap(arm=>
    Array.from({length:Math.floor(arm.length/2)},(_,i)=>[...arm.at(i*2),arm===main?6.6:5.3]))
  for(let i=trees.length-1;i>=0;i--) {
    const [x,z]=trees[i]
    if(Math.abs(x-fountain.x)>180||Math.abs(z-fountain.z)>180) continue
    const [s,d]=frame.local([x,0,z])
    const clip=s>22&&s<94&&d>13&&d<33
    if(clip) trimmed.push(trees[i])
    if(clip||[fountain,flowers].some(r=>Math.hypot(x-r.x,z-r.z)<14.6)||
      lanes.some(([u,v,w])=>Math.abs(x-u)<w&&Math.hypot(x-u,z-v)<w)) trees.splice(i,1)
  }
  for(const s of [30,42,54,66,79,92])
    trees.push(Object.assign(main.at(s),{height:8+s%3,species:'Maple3',avenue:true}))
  for(const [arm,side,start,end] of [[k.bear,-1,16,43],[k.west,1,29,48],[k.school,-1,20,40],
    [k.south,1,23,50],[main,-1,83,97]]) {
    for(let s=start;s<end;s+=6) {
      const pt=arm.at(s,arm===main?-15:arm===k.bear?-9:side*7.6)
      if(!trees.some(([x,z])=>Math.hypot(x-pt[0],z-pt[1])<3)) {
        if(arm===k.south||arm===k.west) trees.push(Object.assign(pt,{height:8+s%5,species:'Maple1'}))
        else trimmed.push(Object.assign(pt,{height:8+s%4}))
      }
    }
  }
  return trimmed
}

export function kreiselStreet(k,owner,emit,plot) {
  const {main,west,park,bear,school,south,north,fountain,flowers}=k
  const end=main.length
  function add(pt,draw,solids=[]) {
    const cell=owner(...pt)
    cell.streetObjects??=[]
    cell.streetObjects.push({draw,solids})
  }
  function detail(pt,make,data) {
    const cell=owner(...pt)
    cell.details??=[]
    cell.details.push((mesh,lod)=>make(mesh,lod,data))
  }
  function object(e,w,d,top,draw,base=0) {
    add(e.point(0,0),(b,lod)=>draw(e.draw(b),lod),[{p:e.rect(0,0,w,d),top,base}])
  }
  function band(arm,a,b,l,r,color,roadway=false) {
    const n=Math.ceil(b-a)
    function row(d) {
      return Array.from({length:n+1},(_,i)=>{
        const s=a+(b-a)*i/n
        return arm.at(s,typeof d==='function'?d(s):d)
      })
    }
    plot({p:row(l).concat(row(r).reverse()),color,roadway})
  }
  function line([x,z],[u,v],width=.12,color=white,y=-.004) {
    const length=Math.hypot(u-x,v-z)
    emit({x:(x+u)/2,z:(z+v)/2,ux:(u-x)/length,uz:(v-z)/length,length,width,color,y})
  }
  function stripe(arm,a,b,d,width,color) { line(arm.at(a,d),arm.at(b,d),width,color) }
  function kerb(arm,a,b,d,gaps=[]) {
    for(let s=a;s<b;s++) {
      const p=arm.at(s,d),q=arm.at(Math.min(s+1,b),d)
      const low=gaps.some(t=>Math.abs(s+.5-t)<2.6)
      add(p,(batch,lod)=>{
        if(lod<2) batch.wall(p,q,low?-.01:.018,low?.034:.086,.19,s%3?stone:0xaca99f)
      })
    }
  }
  function crossing(arm,s,n,split=false) {
    for(const side of [-1,1]) for(let i=0;i<n;i++)
      stripe(arm,s-1.85,s+1.85,side*((split?1.49:.47)+i*.94),.49,yellow)
  }
  function yieldLine(arm,s,side,w) {
    for(let i=0;i<6;i++) {
      const d=side*(.47+(w-.7)*i/5)
      const p=[arm.at(s,d-.33),arm.at(s,d+.33),arm.at(s+.72*side,d)].map(([x,z])=>[x,-.002,z])
      add(arm.at(s,d),b=>b.triangles(p,[0,1,2],white,side>0))
    }
    for(let i=0;i<4;i++) line(arm.at(s,-side*(.25+i)),arm.at(s,-side*(.77+i)),.18)
  }
  function splitter(arm,a,b,w,green=false) {
    const p=[]
    for(const side of [-1,1]) {
      for(let j=0;j<=12;j++) {
        const t=side===1?1-j/12:j/12
        p.push(arm.at(a+(b-a)*t,side*w*(.14+.86*Math.sin(Math.PI*t)**.56)))
      }
    }
    add(arm.at((a+b)/2), (batch,lod)=>{
      batch.prism(p,-.016,.103,0x837f79,green?0x83944b:0x978d81)
      if(lod<2) for(let j=0;j<p.length;j++) batch.wall(p[j],p[(j+1)%p.length],.091,.066,.16,stone)
    },[{p,top:.125}])
  }

  // Unebenheiten des Kartenpolygons nicht in den runden Pflasterring übernehmen.
  for(const ring of [fountain,flowers]) {
    const {x,z,radius}=ring,water=ring===fountain,r=radius-4.34
    plot({p:circle(ring,radius+6.7),color:'#b8b3aa',roadway:false})
    plot({p:circle(ring,radius+3.14),color:'#686764',roadway:true})
    const core=circle(ring,water?r-1.5:r-1.22,48)
    const arms=water?[north,park,west,main]:[bear,south,school,main]
    const entries=arms.map(arm=>arm.at(!water&&arm===main?end-12:12))
    const rim=circle(ring,radius+3.15,96)
    add([x,z],(b,lod)=>{
      b.prism(circle(ring,r+.57),-.02,.005,stone,water?white:stone)
      b.prism(circle(ring,r+.41),.005,.012,iron,0x9b9991)
      b.prism(circle(ring,r),.012,.019,stone,0x807d76)
      if(water) {
        b.prism(core,.016,.135,0x5b5349,0xa4a199)
        b.prism(circle(ring,r-1.68),.135,.15,stone,0x817e76)
        b.prism(circle(ring,1.66),.15,.19,zinc,0x89b4c0)
        b.prism(circle(ring,.6),.19,.22,white,0xd8edef)
      } else {
        b.prism(core,.015,.16,stone,0x83a83d)
        b.prism(circle(ring,3.21),.16,.42,0x5d802b,0x56822e)
        for(let i=0;i<36;i++) {
          const a=i*tau/36
          b.bush(x+2.56*Math.cos(a),.56,z+2.56*Math.sin(a),.84,.39,.83,i%2?0x668636:0x4d7c31)
        }
      }
      if(lod===2) return
      for(const [j,a] of rim.entries()) {
        const bpt=rim[(j+1)%rim.length]
        if(entries.every(([u,v])=>Math.hypot(a[0]-u,a[1]-v)>6.6&&Math.hypot(bpt[0]-u,bpt[1]-v)>6.6))
          b.wall(a,bpt,.026,.092,.18,stone)
      }
      const pt=(i,r,y)=>[x+r*Math.cos(i*tau/96),y,z+r*Math.sin(i*tau/96)]
      for(let i=0;i<96;i++) {
        for(const d of [0,.2]) {
          const j=i+d*2.5
          b.triangles([pt(j,r+d,.026),pt(j+.93,r+d,.026),pt(j+.93,r+d+.18,.026),pt(j,r+d+.18,.026)],
            [0,2,1,0,3,2],i%3?0xc2beb4:0xaba9a6)
        }
        if(water&&i%8===0) b.triangles([pt(i,r-.06,.031),pt(i+2.6,r-.06,.031),
          pt(i+1.4,r-1.43,.031),pt(i-.8,r-1.43,.031)],[0,2,1,0,3,2],white)
      }
    },[{p:core,top:water?.22:.91}])
    detail([x,z],water?fountainJets:flowerRing,ring)
  }

  // Gleiche Anschlüsse wie im Strassengraph. Die Trottoirs liegen unter
  // sämtlichen Einmündungen, auch an den Abschnittsgrenzen.
  band(main,7,end-8,-12.1,10.3,'#b1ada5')
  band(main,5,47,-18,-9,'#bdb6a9')
  band(k.walk,4,k.walk.length-4,-1.5,1.5,'#c3bca9')
  band(main,22,92,12,13.9,'#c1b89e')
  band(school,13,42,-27,-5,'#85847e')
  band(south,11,48,-24,8,'#b6b0a6')
  band(west,9,35,-10,10,'#b5afa5')
  band(park,10,53,-9,9,'#b5b0a7')
  band(north,9,31,-12,12,'#b3afa5')
  const road='#696865'
  for(const arm of [west,park,bear,south,school]) {
    const broad=arm===west||arm===park,w=broad?5:4.62,t=arm.length
    const width=s=>w+Math.max(0,16-s)*.23-(broad?0:Math.max(0,s-t+9)*((w-2.25)/9))
    band(arm,8,t,-w-2.6,w+2.6,'#b6b1a9')
    band(arm,8,t,s=>-width(s),width,road,true)
    const split=arm===west||arm===bear||arm===south
    const cross=arm===west?20:arm===south?28:arm===bear?17:19
    for(const side of [-1,1]) kerb(arm,16,Math.floor(t-9),side*w,[cross])
    yieldLine(arm,12.95,1,4.6)
    crossing(arm,cross,4,split)
    if(split) {
      const stop=arm===south?34:arm===west?29:24
      if(arm===south) splitter(arm,16.6,cross-2.35,.81,true)
      else splitter(arm,14,cross-2.35,.93,arm!==west)
      splitter(arm,cross+2.35,stop,.78,arm!==west)
      for(let s=stop+1;s<t-4;s+=6) stripe(arm,s,s+2.5,0)
    } else for(let s=23;s<t-4;s+=6) stripe(arm,s,s+2.6,0)
  }
  band(north,8,14,-4.55,4.55,road,true)
  yieldLine(north,13.1,1,4.14)
  crossing(north,19,3)
  band(main,8,end-8,-5.48,5.48,road,true)
  yieldLine(main,13.1,1,4.94)
  yieldLine(main,end-13.1,-1,4.94)
  for(const s of [21,88]) crossing(main,s,4,true)
  for(const side of [-1,1]) kerb(main,14,97,5.5*side,[21,88,side<0?83:0])
  for(const [a,b] of [[14,18.65],[90.4,96.6]]) splitter(main,a,b,.86)
  for(let s=23.4;s<85.6;s+=2) {
    const t=Math.min(85.6,s+2)
    const p=[main.at(s,-1),main.at(t,-1),main.at(t,1),main.at(s,1)]
    add(main.at(s), (b,lod)=>{
      b.prism(p,-.02,.078,stone,0x9a9081)
      for(const side of [-1,1]) b.wall(main.at(s,side),main.at(t,side),.065,.11,.19,stone)
      if(!lod) for(let j=s;j<t;j+=.42) b.wall(main.at(j,-.9),main.at(j,.9),.08,.01,.022,0x766e62)
    },[{p,top:.12}])
  }
  for(const s of [26,30,42,54,66,79,84]) {
    const e=along(main,s)
    object(e,2.98,1.61,.48,(f,lod)=>{
      f.box(0,0,.18,3,1.63,.19,0x526c32)
      for(let i=-2;i<=2;i++) f.foliage(i*.56,0,.33,.59,.28+.04*Math.sin(s*i),.78,i%2?0x75893b:0x547a39)
    })
  }
  for(const s of [32,74]) stripe(main,s,s+4,4.77,.12,yellow)
  for(let s=46;s<73;s+=3) {
    line(main.at(s,5.31),main.at(s+1.5,4.44),.116,yellow)
    line(main.at(s+1.5,4.44),main.at(s+3,5.31),.116,yellow)
  }
  for(const s of [39,61]) {
    line(main.at(s,-5.36),main.at(s,5.33),.56,0x8694a2,-.008)
  }
  // Die Stämme entlang des Trottoirs stehen vor der ersten Parkreihe.
  for(const d of [-10,-21]) for(let s=17;s<39;s+=2.65) {
    stripe(school,s,s+2.38,d,.098)
    line(school.at(s,d),school.at(s,d-5),.11)
  }
  signs(k,object,owner)
  gardens(k,object,add,detail,owner)
}

function signs(k,object,owner) {
  const {main,west,bear,south,north,school,park}=k
  // Blickrichtung der Signale zu den einfahrenden Fahrzeugen.
  function facing(arm,s,d,dir=1) {
    return elevation(arm.at(s,d),arm.at(s,d-dir))
  }
  for(const arm of [north,west,park,bear,south,school,main]) {
    const e=facing(arm,14.5,arm===north?5.34:6.22)
    roundabout(e)
  }
  roundabout(facing(main,main.length-14.6,-6.19,-1))
  function roundabout(e) {
    object(e,.15,.15,3.25,(f,lod)=>{
      f.pole(0,-.068,1.49,.058,2.98,zinc)
      if(lod===2) return
      for(const [r,d,c] of [[.52,0,0xd62621],[.387,.012,white]]) {
        const p=[[-r,d,2.88+r*.55],[r,d,2.88+r*.55],[0,d,2.88-r*1.14]]
        f.surface(p,[0,1,2],c)
        if(!d) f.surface(p,[2,1,0],zinc)
      }
      const pt=(a,r,d=.018)=>[Math.cos(a)*r,d,1.94+Math.sin(a)*r]
      for(let i=0;i<18;i++) {
        const a=i*tau/18,b=a+tau/18
        const p=[pt(a,.394),pt(b,.394),pt(0,0)]
        f.surface(p,[0,2,1],0x165698)
        f.surface(p,[0,1,2],zinc)
        if(i%6<4) f.surface([pt(a,.216,.03),pt(a,.28,.03),pt(b,.28,.03),pt(b,.216,.03)],[0,2,1,0,3,2],white)
        if(i%6===4) f.surface([pt(a,.14,.03),pt(a,.34,.03),pt(b+.14,.235,.03)],[0,2,1],white)
      }
    })
  }
  function directions(e,rows,mast=true) {
    if(mast) object(e,.18,.18,4.68,(f,lod)=>{
      f.pole(0,0,2.33,.071,4.66,zinc)
      f.pole(0,0,.24,.129,.49,iron)
    })
    rows.forEach(([name,side,light],i)=>{
      const label=e.label(-side*1.09,.09,(mast?4.24:2.95)-.43*i,2.03,.38,name,'wegweiser')
      const paint=dir=>ctx=>{
        ctx.fillStyle=light?'#f9f6e9':'#18528a'
        ctx.fillRect(0,0,512,96)
        ctx.strokeStyle=ctx.fillStyle=light?'#272c31':'white'
        ctx.lineWidth=4
        ctx.strokeRect(4,4,504,88)
        ctx.textAlign='center'
        ctx.font='bold 61px Arial'
        ctx.fillText(name,256-dir*24,69,395)
        ctx.beginPath()
        ctx.moveTo(256+dir*180,18)
        ctx.lineTo(256+dir*232,48)
        ctx.lineTo(256+dir*180,78)
        ctx.lineWidth=12
        ctx.stroke()
      }
      const face=label.labels[0]
      face.paint=paint(side)
      label.labels.push({...face,yaw:face.yaw+Math.PI,paint:paint(-side),decal:true})
      owner(...e.point(0,0)).signs.push(label)
    })
  }
  directions(facing(west,16,0),[['Zentrum',1,true],['Romanshorn',-1],['St. Gallen',-1]])
  directions(facing(main,16,0,-1),[['Romanshorn',1],['St. Gallen',1],['Bärenplatz',1,true]])
  directions(facing(main,main.length,0,-1),[['St. Gallen',1],['Romanshorn',1],['Zentrum',-1,true]])
  directions(facing(school,0,0,-1),[['Romanshorn',-1],['Zentrum',1,true]],false)
  for(const [arm,s,d] of [[north,15,-6],[north,17,-6],[north,16,5.5],[north,18,5.4],
    [west,16,5.7],[west,17,5.7],[park,16,-5.95],[park,22,-5.65],[main,25,-6.34],[main,28,-6.34]]) {
    object(along(arm,s,d),.15,.15,.94,f=>{
      f.pole(0,0,.46,.074,.93,iron)
      f.pole(0,0,.76,.078,.15,white)
      f.pole(0,0,.76,.081,.081,0xd33531)
    })
  }
  for(const [arm,s,d] of [[main,17,7.5],[main,37,-6.22],[main,47,6.6],[main,73,6.54],[main,82,-6.3],
    [school,17,-6.4],[south,19,6.33],[west,26,6.42],[park,26,6.33]]) {
    object(along(arm,s,d),.18,.18,8.6,(f,lod)=>{
      f.pole(0,0,4.1,.077,8.2,zinc)
      if(lod===2) return
      for(const j of [-1,1]) {
        f.box(j*.56,0,8.26,1.24,.14,.116,iron,-j*.21)
        f.box(j*1.04,0,8.36,.73,.29,.119,iron)
        f.box(j*1.04,0,8.29,.65,.26,.042,white)
      }
    })
  }
  for(const s of [23,34,45]) {
    const e=facing(north,s,0,-1)
    for(const j of [-1,1]) object(along(north,s,j*6.57),.12,.12,6.91,
      f=>f.pole(0,0,3.46,.053,6.93,iron))
    object(e,13.18,.05,6.95,(f,lod)=>{
      f.box(0,0,6.83,13.17,.038,.042,iron)
      for(let i=-2;i<=2;i++) {
        f.box(i*1.68,0,6.04,1.54,.044,1.56,[0x5485b7,0x6497ce,0x599ac2,0x94a944,0xeabe52][2-i])
        if(!lod) for(const d of [-.03,.03]) f.box(i*1.68,d,5.54,.96,.014,.031,white)
      }
    },5.23)
  }
}

function gardens(k,object,add,detail,owner) {
  const {main,bear}=k
  const groups=new Map()
  for(const pt of k.trimmed) {
    const cell=owner(...pt)
    if(!groups.has(cell)) groups.set(cell,[])
    groups.get(cell).push(pt)
    const [x,z]=pt,h=pt.height?pt.height*.54:3.26
    add(pt,(b,lod)=>{
      b.pole(x,h/2,z,.31,h,0x877358)
      if(lod<2) for(const side of [-1,1]) b.box(x+side*.35,h-.41,z,.26,1.58,.26,0x75614d,0,-side*.59)
    },[{p:elevation(pt,[x+1,z]).rect(0,0,.59,.59),top:h}])
  }
  for(const pts of groups.values()) detail(pts[0],pollards,pts)
  const bench=(f,x,d)=>{
    f.box(x,d,.49,2.52,.58,.09,0xa87749)
    f.box(x,d-.27,.82,2.54,.08,.29,0xab7950)
    for(const j of [-1,1]) {
      f.box(x+j*.96,d,.23,.09,.48,.46,iron)
      f.box(x+j*.96,d-.27,.7,.08,.09,.55,iron)
    }
  }
  for(const s of [28,37,46,76,84]) {
    object(elevation(main.at(s,14.41),main.at(s-1,14.41)),2.53,.66,.98,f=>bench(f,0,0))
  }
  for(const [a,b,d,h] of [[17,29,8.7,.72],[32,47,15.9,.82],[73,87,15.8,.84],
    [32,45,-12.1,.68],[80,84,-11.8,2.8],[90,98,-12.9,3.9]]) {
    for(let s=a;s<b;s+=3) {
      const w=Math.min(3,b-s)
      object(along(main,s+w/2,d),w,1.18,h,(f,lod)=>{
        f.box(0,0,h*.42,w,1.15,h*.86,0x497035)
        if(lod<2) for(let j=-2;j<=2;j++) f.foliage(w*j/5,0,h*.81,.55,.34*h,.69,j%2?0x598135:0x698e39)
      })
    }
  }
  // Sichtachsen der Grundstückszufahrt und der beiden Querungen offen lassen.
  for(const [arm,a,b,d,h] of [[main,47,54,-9.1,.62],[main,57,61,-9.1,.62],[main,63,69,-9.8,.81],
    [main,72,80,-9.8,.81],[main,85,97,-10.5,.54],[bear,15,40,-7.25,.87]]) {
    for(let s=a;s<b;s+=2) {
      const w=Math.min(2,b-s),gate=a===85
      object(along(arm,s+w/2,d),w,.39,gate?2.11:h,(f,lod)=>{
        f.box(0,0,h*.48,w+.055,.38,h,0xaba396)
        f.box(0,0,h,w+.082,.46,.087,stone)
        if(!gate) return
        for(const y of [.76,1.87]) f.box(0,0,y,w,.07,.07,iron)
        if(lod<2) for(let i=0;i<12;i++) f.box(i*w/12-w/2,0,1.31,.038,.04,1.55,iron)
      })
    }
  }
  for(const s of [80.1,84.9,91,96.8]) object(along(main,s,-10.5),.83,.83,2.98,(f,lod)=>{
    f.box(0,0,1.16,.73,.74,2.34,0xb7ae98)
    if(!lod) for(let j=1;j<10;j++) f.box(0,0,j*.223,.751,.762,.026,0x91887c)
    f.box(0,0,2.37,.98,.95,.17,stone)
    f.pole(0,0,2.55,.26,.22,zinc)
    f.foliage(0,0,2.78,.29,.31,.29,0x87837a)
  })
  const e=elevation(main.at(59,8.24),main.at(58,8.24))
  detail(e.point(0,0),shelterGlass,e)
  add(e.point(0,0),(b,lod)=>{
    const f=e.draw(b)
    for(const d of [-1.42,1.42]) {
      f.box(0,d,2.94,18.54,.126,.16,zinc)
      f.box(0,d,3.39,18.54,.084,.092,iron)
      if(lod<2) for(let j=0;j<30;j++) f.box((j-14.5)*.61,d,3.17,.77,.067,.068,zinc,j%2?.63:-.63)
    }
    for(let j=-3;j<=3;j++) {
      f.box(j*3,-1.42,1.49,.111,.128,3,zinc)
      f.box(j*3,0,2.84,.112,2.98,.13,iron)
      if(Math.abs(j)===3) f.box(j*3,1.42,1.49,.114,.123,2.96,zinc)
    }
    if(lod===2) return
    for(const y of [.69,1.31,1.49,2.23]) f.box(0,-1.42,y,18,.09,.044,white)
    for(const x of [-6,-3,3,6]) bench(f,x,-.95)
    f.box(0,-1.32,1.56,1.41,.11,1.68,iron)
    f.face(0,-1.24,1.56,1.31,1.58,white)
    f.face(0,-1.22,2.25,1.29,.14,yellow)
    if(!lod) for(let i=0;i<15;i++) f.face(0,-1.2,2.09-i*.085,1.18,.025,zinc)
  },[{p:e.rect(0,0,18.52,3),base:2.77,top:3.45},{p:e.rect(0,-1.42,18,.11),top:2.9},
    ...[-9,9].map(x=>({p:e.rect(x,0,.12,2.94),top:2.9})),
    ...[-6,-3,3,6].map(x=>({p:e.rect(x,-.95,2.52,.58),top:1}))])
  const stop=elevation(main.at(69.5,6.84),main.at(68.5,6.84))
  object(stop,.18,.18,3.43,f=>{
    f.pole(0,0,1.71,.065,3.42,zinc)
    f.box(0,0,2.9,.79,.13,.82,0x235ba3)
    f.box(0,0,3.28,.8,.14,.14,yellow)
    f.face(0,.08,2.9,.48,.32,white)
    f.face(0,.09,2.95,.4,.13,iron)
    for(const j of [-1,1]) f.box(j*.157,.08,2.72,.064,.046,.102,iron)
    f.box(0,0,1.56,.56,.13,.89,white)
    for(let j=0;j<9;j++) f.face(0,.08,1.89-j*.08,.44,.019,zinc)
  })
}
