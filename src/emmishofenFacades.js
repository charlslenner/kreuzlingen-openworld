import { elevation } from './landmarks.js'
import { historic } from './emmishofenHouses.js'

const white=0xf6f5ef, metal=0x83898a, graphite=0x3a4147, glass=0x75919a
const concrete=0xcac9c1, slate=0x625f5d, clay=0xad593e, smoke=0x414d53
const silver=0xbec5c4, iron=0x454e50
// Erster Punkt in area.json (Ost/Süd), Eckenzahl und Kartenhöhe.
// Die Höhen der verglasten Sockel und die Dachneigungen sind Bildschätzungen.
const plots=[
  [-65.25,-464.3,4,5,'socar',0xb6bab9],
  [116.86,-249.28,4,5,'perron'],
  [90.58,-325.86,5,11,'garten',white],
  [97.79,-309.54,7,5,'laube',0xece7da],
  [103.29,-316.09,5,10,'bahnhofHaus',white,slate],
  [109.39,-313.82,6,10,'anbau',0xe0d8c5],
  [103.29,-316.09,4,10,'westfluegel',0xece7dc],
  [152.36,-284.62,4,32,'pailin',0xbfbfb6],
  [152.36,-284.62,3,13,'fuge',0xc1c0ba],
  [163.18,-305.76,4,13,'bellevue',0xd7d6cf],
  [205.6,-319.96,5,41,'weisserTurm',white],
  [123.9,-313.74,5,13,'riegel',0xf3efdf,slate],
  [246.52,-365.47,12,10,'arkade',white],
  [149.46,-379.81,9,16,'buero',0xcab397],
  [185.83,-448.53,13,12,'linde',0xdcded9],
  [237.32,-417.11,17,13,'garden',0x929a9b],
  [237.32,-417.11,5,34,'lamellenturm',white],
  [232.63,-447.15,4,14,'aufbau',metal],
  [252.91,-496.23,4,21,'glas',0xd3d4cb],
  [202.41,-464.57,8,12,'ocker',0xf1d6a8,slate],
  [198.16,-493.01,19,11,'treppe',0xb9d5dc,slate],
  [230.34,-532.7,4,13,'bandfenster',0xf0e8ce],
  [262.86,-520.16,4,14,'post',0xf3d38d,slate],
  [273.7,-540.49,5,14,'erker',0xeee7d9,clay],
  [279.91,-551.48,6,12,'eckhaus',0xf5eada,clay],
  [290.36,-625.65,15,15,'zollWest',white,0x865a4b],
  [302.14,-585.32,5,14,'zollOst',0xe4e9e9,clay],
  [291.94,-572.24,8,6,'kontrolle',0xe9e6dc],
  [295.04,-578.33,7,7,'sockel',0xe4e9e9],
  [280.82,-583.25,4,5,'zollDach'],
  [280.76,-586.06,6,5,'vordach'],
  [292.74,-591.14,6,5,'durchfahrt'],
  // Überlappende Dachfläche des separaten OSM-Ausschnitts am Kartenanschluss.
  [292.84,-590.19,4,10,'untersicht']
]

function sign(e,u,v,y,w,h,name,background='#eeefeb',ink='#222a2f') {
  const s=e.label(u,v,y,w,h,name,'roadside')
  s.labels[0].paint=ctx=>{
    ctx.fillStyle=background
    ctx.fillRect(0,0,512,96)
    ctx.fillStyle=ink
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    if(name==='150 Parkplätze') {
      ctx.scale(2.15,1)
      ctx.font='bold 39px Arial'
      ctx.fillText('150',119,26)
      ctx.fillText('Parkplätze',119,71,219)
      return
    }
    ctx.font='bold 78px Arial'
    if(name.length===1) ctx.scale(5.35,1)
    ctx.fillText(name,name.length===1?48:256,51,486)
  }
  return s
}

function canopy(site,p,at) {
  const {id,solids,labels}=site
  const e=elevation(p[0],p[1])
  const platform=id==='perron',lining=id==='untersicht',zoll=id==='zollDach'
  const base=lining?4.65:platform?4.38:4.82
  const width=zoll?6.52:e.length
  const roof=zoll?e.rect(width/2,-6.12,width,12.24):p
  site.footprint=roof
  site.base=base
  site.top=lining?4.81:platform?5.06:5.47
  const posts=[]
  const cross=zoll?elevation(at(610,8.3),at(610,-7.8)):null
  if(platform) {
    for(let u=4;u<e.length;u+=10) posts.push([e,u,-4])
    solids.push({p,top:.28,local:true})
  }
  if(zoll) {
    posts.push([cross,1.43,0],[cross,14.9,0],[e,1.24,-10.6])
    labels.push(sign(cross,4.84,.49,5.07,5.72,.92,'ZOLL'))
    solids.push({p:cross.rect(8,0,16,.92),base:4.55,top:5.58})
  }
  for(const [wall,u,v] of posts) solids.push({p:wall.rect(u,v,.32,.38),top:base})
  return function* (b,house,lod) {
    b.prism(roof,base,site.top,platform?graphite:concrete,metal)
    const f=e.draw(b)
    if(platform) {
      f.box(e.length/2,-4,base,e.length,8,.14,0x605d56)
      const start=b.positions.length
      const count=Math.ceil(e.length/2),n=e.length/count
      for(let i=0;i<count;i++) {
        f.box((i+.5)*n,-4,.13,n,7.9,.3,concrete)
        f.box((i+.5)*n,-.7,.289,n,.19,.032,white)
      }
      b.groundFrom(start)
    }
    if(zoll) {
      const truss=cross.draw(b)
      truss.box(8,0,5.08,16.1,.92,1.06,white)
      truss.box(8,0,5.54,16.2,.98,.11,metal)
      if(!lod) for(const u of [1.11,8.54,13.5]) {
        truss.box(u,.64,5.49,.12,.59,.12,metal)
        truss.box(u,.95,5.33,.51,.27,.25,graphite)
        truss.face(u,1.1,5.33,.44,.18,white)
      }
      f.box(width/2,-6.12,4.81,width,12.24,.13,white)
      for(let i=0;i<4;i++) f.box(width/2,-12.24,4.96+.135*i,width,.17,.044,metal)
      if(!lod) for(let i=1;i<12;i++) f.box(width/2,-i,4.738,width,.069,.038,silver)
    }
    for(const [wall,u,v] of posts) {
      const g=wall.draw(b)
      g.box(u,v,base/2,.32,.38,base,platform?graphite:metal)
      if(lod<2) {
        g.box(u,v,base-.16,.26,platform?7.9:1.6,.34,metal)
        if(platform) g.box(u,v,2.39,1.94,.29,.5,0x1f446f)
      }
    }
    yield
  }
}

function shop(f,w,h,near,light=false) {
  f.face(w/2,.025,h/2,w,h,graphite)
  const n=Math.max(1,Math.round(w/2.44))
  for(let i=0;i<n;i++) {
    const x=w*(i+.5)/n
    f.face(x,.05,h*.49,w/n-.13,h-.34,light?glass:[0x59747a,0x516b73,0x69838a,0x627578][i%4],true)
    if(!near) continue
    if(i%5!==1) {
      f.face(x,.078,.46,w/n-.15,.55,i%3?0x3c5358:0x667778)
      f.face(x,.085,h*.64,w/n-.16,.089,0x96a6a3)
      f.face(x-w/n*.34,.083,h*.41,.11,h*.38,0x7c9190)
      if(i%3===0&&w>4) {
        f.face(x,.094,h*.46,w/n*.36,.96,0xc0c0b4)
        f.face(x,.1,h*.48,w/n*.31,.48,0x908871)
      }
    }
    f.box(x-w/(2*n),.113,h/2,.084,.15,h,graphite)
    f.face(x,.082,h*.78,w/n,.084,graphite)
    if(i%5===1) {
      f.face(x,.076,h*.41,.095,h*.78,metal)
      f.box(x+.15,.142,1.29,.04,.065,.58,concrete)
    }
  }
  f.box(w/2,.15,h-.04,w,.4,.21,graphite)
  f.box(w/2,.105,.1,w,.23,.2,metal)
}

function windows(f,w,from,to,levels,pitch,near,trim=white,wide=false) {
  const n=Math.max(1,Math.round(w/pitch)),dx=w/n,dy=(to-from)/levels
  const width=dx*(wide?.9:.52),height=dy*.56
  for(let i=0;i<n;i++) for(let j=0;j<levels;j++) {
    const x=(i+.5)*dx,y=from+(j+.53)*dy
    f.face(x,.033,y,width+.18,height+.19,trim)
    f.face(x,.055,y,width,height,(i+j*3)%4?0x637780:0x546268,true)
    if(!near) continue
    f.box(x,.127,y-height*.5,width+.19,.265,.11,trim)
    f.face(x,.07,y,.071,height,trim)
    if((i+j*3)%5===1) f.face(x,.086,y+height*.28,width,height*.44,concrete)
  }
}

function loggia(f,u,w,y,h,depth,near,back=0x5d6264,rail=smoke) {
  f.face(u,.042,y+h*.5,w,h,back)
  f.face(u,.066,y+h*.46,w*.69,h*.85,0x506469,true)
  f.box(u,depth/2,y,w,depth,.205,concrete)
  f.box(u,depth/2,y+h-.09,w,depth,.18,white)
  f.box(u,depth,y+.56,w,.075,.94,rail)
  f.box(u,depth,y+1.07,w,.102,.08,graphite)
  for(const side of [-1,1]) f.box(u+side*(w*.5-.1),depth*.5,y+h*.5,.2,depth,h,concrete)
  if(near) {
    for(let i=-2;i<=2;i++) f.face(u+w*i/5,depth+.05,y+.57,.049,.97,metal)
    for(const side of [-1,1]) f.face(u+side*w*.16,.09,y+h*.49,.08,h*.86,white)
    f.box(u,depth-.1,y-.094,w,.17,.086,metal)
  }
}

function apartments(e,b,id,h,lod) {
  const f=e.draw(b),w=e.length,near=!lod
  const pailin=id==='pailin',lime=id==='linde'
  const n=pailin?9:lime?4:3,dy=(h-3.6)/n
  if(lod<2) shop(f,w,3.6,near,lime)
  if(pailin) {
    f.box(.45,1.07,h/2,.9,2.16,h,0xb5b5ad)
    f.box(w*.51,1,h/2,.46,2,h,0xb9bbb3)
    f.box(w*.255,1.04,h*.735,w*.51,2,h*.53,0xc9cac2)
    for(let k=0;k<n;k++) {
      const y=3.6+dy*k
      loggia(f,w*.755,w*.49,y,dy,2.21,near)
      if(k<4) loggia(f,w*.242,w*.367,y,dy,2.16,near,0x868e7b)
      else for(const u of [w*.244,w*.415])
        f.face(u,2.09,y+dy*.54,.93,1.29,graphite,true)
      if(k<4) f.face(w*.466,.1,y+dy*.5,.71,1.4,graphite,true)
    }
  } else {
    const count=Math.max(1,Math.round(w/(lime?7.5:6)))
    for(let j=0;j<n;j++) for(let i=0;i<count;i++) {
      const u=(i+.5)*w/count
      loggia(f,u,w/count,3.6+dy*j,dy,lime?1.52:1.84,near,
        lime?0xe5f082:i%2?0xaca98b:0xb88d5b,lime?0xe2e2dd:smoke)
    }
    if(lime) f.box(w/2,.94,3.26,w,2.01,.32,graphite)
  }
}

function lamellas(e,b,lod) {
  const f=e.draw(b),w=e.length
  if(lod<2) shop(f,w,4.24,!lod)
  f.face(w/2,.07,6.29,w,4.12,smoke,true)
  f.box(w/2,.53,4.14,w+.05,1.19,.47,metal)
  f.box(w/2,.48,8.5,w+.14,1.21,.18,silver)
  const n=lod===2?5:11
  for(let i=0;i<n;i++) f.box(w/2,.91,4.62+3.69*i/(n-1),w+.15,.48,lod===2?.35:.155,i%2?0x99a09c:0xa6acab)
  if(lod===2) return
  const count=Math.ceil(w/2.58)
  for(let j=0;j<count;j++) {
    const u=j*w/count
    f.box(u,.83,6.36,.091,.18,4.47,iron)
    f.box(u,1.01,8.64,.105,2.2,.17,metal)
    if(j%2===0) f.box(u,.78,2,.18,.18,4,graphite)
  }
  f.box(w/2,1.99,8.64,w+.18,.13,.17,metal)
}

function modern(site,p,color,at) {
  const {id,solids,labels}=site
  const edge=i=>elevation(p[i],p[(i+1)%p.length])
  const garden=id==='garden',arcade=id==='arkade'
  let footprint=p,fronts=[]
  if(garden) {
    // Gerundete Ecke zur Brückenstrasse, danach Anschluss an die lange Flucht.
    const arc=Array.from({length:10},(_,i)=>{
      const a=i*Math.PI/18
      return at(405-10*Math.cos(a),20-10*Math.sin(a))
    })
    const path=[p[5],...arc,p[6],p[7]]
    footprint=[...p.slice(0,6),...arc,...p.slice(6)]
    fronts=[edge(4),...path.slice(1).map((q,i)=>elevation(path[i],q))]
    site.extent=site.footprint=footprint
    for(const e of fronts) solids.push({p:e.rect(e.length/2,.54,e.length,1.08),base:3.9,top:8.74})
  }
  if(arcade) {
    // Rücksprung der Ladenfront. Nur die Obergeschosse reichen bis zur Kartenkante.
    const e=edge(10)
    footprint=p.slice()
    footprint[10]=e.point(0,-1.56)
    footprint[11]=e.point(e.length,-1.56)
    site.footprint=footprint
    solids.push({p,base:3.73,top:site.top})
  }
  const board=id==='pailin'?elevation(at(273,14),at(273,10)):null
  if(board) {
    const e=edge(3)
    for(const [i,c] of [...'PAILIN'].entries()) labels.push(sign(e,.46,2.16,10.18-i*1.12,.81,1.04,c,'#b5b5ad'))
    solids.push({p:e.rect(.45,1.09,.9,2.2),top:site.top})
    labels.push(sign(board,3.54,.07,1.95,1.31,1.46,'P','#21599a','#ffffff'),
      sign(board,1.41,.07,1.95,2.94,1.46,'150 Parkplätze'))
    for(const s of labels.slice(-2)) s.local=true
    for(const u of [.38,3.84]) solids.push({p:board.rect(u,0,.09,.09),top:2.47,local:true})
  }
  if(id==='buero') for(let i=0;i<p.length;i++) {
    const e=edge(i)
    for(let u=.22;u<e.length;u+=3.54) solids.push({p:e.rect(u,.29,.38,.63),top:3.7})
  }
  if(id==='bandfenster'||id==='glas') for(let i=0;i<p.length;i++) {
    const e=edge(i)
    solids.push({p:e.rect(e.length/2,.78,e.length,1.67),base:3.24,top:3.46})
  }
  if(['pailin','bellevue','linde'].includes(id)) {
    for(const i of id==='linde'?[1,3,4]:[3]) {
      const e=edge(i)
      solids.push({p:e.rect(e.length/2,1,e.length,2),base:3.34,top:site.top})
    }
  }
  return function* (b,house,lod) {
    const h=site.top-.26,near=lod===0
    if(board&&lod<2) {
      const start=b.positions.length
      const f=board.draw(b)
      for(const u of [.38,3.84]) f.pole(u,0,1.18,.045,2.36,metal)
      b.groundFrom(start)
    }
    const start=b.positions.length
    b.prism(footprint,-.047,arcade?3.73:h,color,metal)
    if(arcade) {
      b.prism(p,3.73,h,color,metal)
      edge(10).draw(b).box(24,-.79,3.735,48,1.6,.108,0x949693)
    }
    b.plasterFrom(start)
    b.prism(arcade?p:footprint,h,h+.26,garden?metal:concrete,slate)
    if(garden) {
      for(const e of fronts) {
        lamellas(e,b,lod)
        yield
      }
    }
    for(let i=0;i<p.length;i++) {
      const e=arcade?elevation(footprint[i],footprint[(i+1)%p.length]):edge(i)
      const f=e.draw(b),w=e.length
      if(w<2.3 || garden&&[4,5,6].includes(i)) continue
      if((id==='pailin'||id==='bellevue')&&i===3 || id==='linde'&&[1,3,4].includes(i))
        apartments(e,b,id,h,lod)
      else if(garden&&i===3) {
        // Schmalseite am Parkplatz der Dufourstrasse.
        if(lod<2) shop(f,w,3.64,near)
        f.face(w/2,.05,5.96,w,4.55,smoke,true)
        const n=Math.ceil(w/1.88)
        for(let j=0;j<=n;j++) f.box(w*j/n,.18,5.97,.27,.4,4.87,silver)
        f.box(w/2,.16,3.73,w,.56,.37,metal)
        f.box(w/2,.19,8.32,w,.43,.22,silver)
      } else if(id==='lamellenturm') {
        f.face(w/2,.02,h*.61,w,h*.78,0x58656c)
        for(let u=.51;u<w;u+=1.68) {
          f.box(u,.28,h*.61,.82,.55,h*.78,white)
          if(lod<2) for(let k=0;k<7;k++) f.box(u+.81,.14,9+3.45*k,.86,.3,1.25,k%3?concrete:metal)
        }
      } else if(id==='weisserTurm') {
        if(i===1) for(let k=0;k<12;k++) loggia(f,w/2,w,3+k*3.12,3.12,1.41,near,0x646e75,white)
        else {
          windows(f,w,3,h,12,3.54,near,metal)
          f.box(w*.43,.16,h/2,.75,.33,h,white)
        }
      } else if(arcade&&[9,10,11].includes(i)) {
        if(lod<2) shop(f,w,3.71,near)
        const upper=edge(i)
        windows(upper.draw(b),upper.length,3.96,h,2,3.57,near,metal)
      } else if(id==='buero') {
        f.box(w/2,.075,3.64,w,.19,.33,0xa18b72)
        if(lod<2) {
          shop(f,w,3.45,near)
          windows(f,w,3.91,h,3,3.54,near,0xb39d81)
          for(let u=.22;u<w;u+=3.54) f.box(u,.29,1.85,.38,.63,3.7,0xcab498)
        }
      } else if(id==='bandfenster'||id==='glas') {
        if(lod<2) shop(f,w,3.56,near,true)
        const n=id==='glas'?5:3
        windows(f,w,3.7,h,n,3.09,near,silver,true)
        for(let i=0;i<n;i++) f.box(w/2,.25,3.56+i*(h-3.7)/n,w,.58,.62,color)
        f.box(w/2,.78,3.35,w,1.67,.21,graphite)
      } else if(id==='kontrolle') {
        f.box(w/2,.41,h-.08,w,.95,.33,metal)
        if(lod<2) {
          f.box(w/2,.1,.23,w,.2,.46,metal)
          const n=Math.max(1,Math.round(w/3.6))
          for(let j=0;j<n;j++) {
            const u=(j+.5)*w/n
            f.box(u,.08,1.95,1.92,.16,1.68,metal)
            f.face(u,.18,1.95,1.75,1.48,j%2?glass:0xd8d8cc,j%2===1)
            f.box(u,.16,1.11,2,.34,.11,concrete)
          }
        }
      } else if(lod<2) {
        if(id==='socar'||id==='laube'||id==='sockel'||id==='linde') shop(f,w,3.23,near)
        if(h>6) windows(f,w,id==='linde'?3.44:.4,h,Math.round(h/3.5),3.32,near,concrete)
      }
      yield
    }
  }
}

export function emmishofenFacades(buildings,project,{at}) {
  const byCorner=new Map(plots.map(([x,z,n,h,...style])=>[[...project([x,z]),n,h].join(),style]))
  for(const house of buildings) {
    if(house.site||house.frontage||house.v) continue
    const {p,h}=house
    const spec=byCorner.get([...p[0],p.length,h].join())
    if(!spec) continue
    const [id,color,tile]=spec
    const top=({garden:8.68,linde:15.9,buero:12.8,kontrolle:3.84,sockel:4.1})[id]??h
    const site={street:'Emmishofen',id,solids:[],labels:[],top}
    site.draw=!color?canopy(site,p,at):tile?historic(site,p,color,tile,top):modern(site,p,color,at)
    house.frontage=site
  }
}
