import { elevation, stairway } from './landmarks.js'
import { pane, roof, sheet } from './hauptFacades.js'

const ivory=0xf9f7ec,white=0xf5f6f3,zinc=0x959a9a,stone=0xb7b5ac,slate=0x514946
const dark=0x393c41,gray=0x7a8083,glass=0x57717a,red=0x952e40,umber=0x604e47

// Erster TLM-Punkt vor Drehung, Eckenzahl und Kartenhöhe. Die Bilder
// geben die Ansicht und die Geschosse vor, Traufen und Firste sind geschätzt.
const plots=[
  // 18:49:23–18:49:51. Der weisse Eckbau umfasst Mantel und Mittelteil.
  [456.32,98.52,5,14,'gelbeVilla',8.12,13.61,0xffe5a0],
  [462.63,128.53,16,16,'weisseVilla',10.41,15.8,ivory],
  [457.41,129.85,13,19,'querfirst',10.42,16.44,ivory],
  [436.64,102.17,4,9,'terrasseWest',8.71,8.98,0xe5c495],
  [441.47,101.66,5,10,'terrasseMitte',8.84,9.1,0xe5c495],
  [436.64,102.17,6,9,'terrasseOst',8.64,8.95,0xe5c495],
  [445.71,111.22,6,7,'terrassenvorbau',6.37,6.68,0xf4daac],
  [417.3,102.6,9,7,'gartenhaus',6.87,7.16,0xfcf1cc],
  [404.43,104.09,4,11,'gartenWest',7.51,11.31,ivory],
  [379.92,107.85,5,13,'alleeVilla',8.1,12.53,0xfff5d6],
  // 18:50:05–18:50:43, beide Seiten der Alleestrasse.
  [392.34,159.02,4,11,'schulhaus',10.62,10.96,0xf5efe2],
  [336.45,165.48,9,32,'wohnhochhaus',31.57,32,0xe8e1df],
  [336.14,115.24,16,14,'fensterband',13.51,13.85,white],
  // 18:51:06–18:51:48, bei Palmenweg und Finkernstrasse.
  [219.61,132.69,4,12,'grueneLaedenPalmenweg',7.14,11.53,0xffefc5],
  [219.61,132.69,4,6,'palmenwegAnbau',5.6,5.88,0xffefc5],
  [217.05,162.89,4,13,'roteLaeden',8.11,12.98,0xfff8e9],
  [213.44,163.37,4,14,'palmenwegGiebel',10.45,13.44,0xfff8e9],
  [195.09,135.64,8,17,'markisen',13.46,15.16,0xb3aca0],
  [175.15,163.81,11,15,'eingangshof',14.16,14.47,0xe7e8de],
  [153.16,135.76,7,17,'graueMansarde',10.12,15.82,0xb3adb2],
  [160.27,165.75,9,13,'pfirsich',7.95,13.13,0xffd0b1]
]

export function schuetzenQuartier(buildings,project) {
  const keys=new Map(plots.map(([x,z,n,h,...data])=>[[...project([x,z]),n,h].join(),data]))
  for(const house of buildings) {
    if(house.frontage?.street==='Nationalstrasse') {
      nationalDetails(house)
      continue
    }
    if(house.site||house.frontage||house.v) continue
    const {p,h}=house
    const data=keys.get([...p[0],p.length,h].join())
    if(!data) continue
    const [id,eave,top,color]=data
    const site={street:'Schützenstrasse',id,top,solids:[],labels:[]}
    const faces=p.map((a,i)=>elevation(a,p[(i+1)%p.length]))
    const tasks=[]
    function wall(i,draw) {
      const e=typeof i==='number'?faces[i]:i
      tasks.push((b,lod)=>draw(e.draw(b),e.length,lod))
    }
    function solid(i,u,v,w,d,base,top) {
      site.solids.push({p:faces[i].rect(u,v,w,d),base,top})
    }
    const ctx={id,p,site,faces,wall,solid,eave,top,color}
    if(id==='wohnhochhaus') tower(ctx)
    else if(id==='roteLaeden'||id==='palmenwegGiebel') redShutters(ctx)
    else if(id==='markisen') balconies(ctx)
    else if(['gelbeVilla','weisseVilla','querfirst','graueMansarde','pfirsich'].includes(id)) mansion(ctx)
    else wings(ctx)
    site.extent=p.concat(...site.solids.map(s=>s.p))
    site.draw=function* (b,building,lod) {
      const start=b.positions.length
      b.prism(p,site.base??-.09,eave,color,slate)
      b.plasterFrom(start)
      if(top-eave<.5) b.prism(p,eave,top,zinc,slate)
      yield
      for(const task of tasks) { task(b,lod); yield }
    }
    house.frontage=site
  }
}

function windowWithShutters(f,x,v,y,w,h,lod,shade,closed=false) {
  pane(f,x,v,y,w,h,!lod,white)
  if(!shade) return
  for(const k of [-1,1]) {
    const u=x+k*w*(closed?.26:.81)
    f.face(u,v+.11,y,w*.49,h+.09,shade)
    if(!lod) for(let j=-1;j<=1;j++) f.face(u,v+.13,y+j*.21*h,w*.4,.029,dark)
  }
}

// Steiler unterer Dachteil und flacheres Walmdach darüber.
function mansard(f,w,d,h,top,tile) {
  const ring=(a,y)=>[[-a,a,y],[w+a,a,y],[w+a,-d-a,y],[-a,-d-a,y]]
  const a=ring(.56,h),b=ring(-1.08,h+2.86)
  const left=[Math.min(d*.46,w*.45),-d/2,top],right=[w-left[0],-d/2,top]
  for(let i=0;i<4;i++) {
    const j=(i+1)%4
    sheet(f,[a[i],a[j],b[j],b[i]],tile)
    sheet(f,[b[i],b[j],...(i===0?[right,left]:i===2?[left,right]:[i===1?right:left])],tile)
  }
}

function crossGable(f,x,w,h,top,c,lod,pair=true) {
  const y=h+(top-h)*.57
  f.box(x,-1.38,(y+h)/2,w,2.92,y-h,c)
  sheet(f,[[x-w/2,.08,y],[x+w/2,.08,y],[x,.08,top]],c)
  for(const a of [-1,1]) {
    const u=x+a*(w/2+.29)
    sheet(f,[[u,.54,y],[u,-5.34,y],[x,-5.34,top],[x,.54,top]],slate)
    if(lod<2) {
      f.box(u,-2.4,y,.13,5.96,.14,white)
      if(pair) pane(f,x+a*w*.19,.08,(h+y)/2,Math.min(w*.24,1.38),1.64,!lod,white)
    }
  }
  if(lod===2) return
  if(!pair) pane(f,x,.08,(h+y)/2,1.53,1.59,!lod,white)
  if(c!==zinc) f.oval(x,.092,y+.61,.24,.28,.07,dark)
}

function dormer(f,x,h,width,lod,shade) {
  f.box(x,-.93,h+1.19,width,1.82,1.93,slate)
  f.box(x,-.93,h+2.2,width+.22,2.1,.14,dark)
  if(lod!==2) windowWithShutters(f,x,0,h+1.23,width*.55,1.48,lod,shade)
}

function mansion({id,wall,faces,eave:h,top,color}) {
  const yellow=id==='gelbeVilla',whiteVilla=id==='weisseVilla',peach=id==='pfirsich'
  if(id==='querfirst') {
    // Das innere Polygon schliesst den Hohlraum des C-förmigen Mantels.
    // Sichtbar sind nur der Dachquergiebel und der südliche Anbau.
    const frame=faces[12]
    wall(elevation(frame.point(0,.41),frame.point(frame.length,.41)),
      (f,w,lod)=>crossGable(f,w/2,w-.33,h,top,color,lod))
    wall(6,(f,w,lod)=>{
      crossGable(f,w/2,w-.69,h,top-.11,color,lod)
      if(lod===2) return
      for(const x of [w*.29,w*.71]) for(const y of [1.91,5.31,8.63])
        pane(f,x,0,y,1.57,1.89,!lod,white)
    })
    return
  }
  // Nördliche bzw. südliche Traufe, Tiefe, Fensterachsen pro Wand.
  const [front,d,sides,shade]={
    gelbeVilla:[1,13.47,[[0,3],[1,2],[2,2]],0x868a80],
    weisseVilla:[15,12.92,[[0,3],[15,4],[14,3]],0x394656],
    graueMansarde:[2,12.41,[[1,3],[2,3],[4,1],[6,2]],null],
    pfirsich:[8,11.61,[[0,1],[8,4],[4,1]],umber]
  }[id]
  wall(front,(f,w,lod)=>{
    mansard(f,w,d,h,top,whiteVilla?0x684b43:slate)
    if(!whiteVilla) crossGable(f,w/2,w*.45,h,top,peach?zinc:color,lod)
    if(peach&&!lod) for(let k=-8;k<=8;k++) {
      const height=.96*(top-h)*(1-Math.abs(k)/21)
      f.face(w*(.5+k*.024),.099,h+height/2,.035,height,gray)
    }
    if(!yellow) for(const a of [-1,1]) dormer(f,w*(.5+a*.353),h,peach?1.53:2.26,lod,whiteVilla?shade:null)
    f.box(w*.72,-d*.59,top-.83,.64,.72,2.42,stone)
  })
  if(yellow) wall(0,(f,w,lod)=>{
    crossGable(f,w*.5,4.74,h,top-.17,color,lod)
    for(const u of [.25,.75]) dormer(f,w*u,h,1.6,lod)
  })
  if(whiteVilla) wall(0,(f,w,lod)=>{
    for(const u of [.24,.5,.76]) dormer(f,w*u,h,2.68,lod,shade)
  })
  if(id==='graueMansarde') wall(1,(f,w,lod)=>dormer(f,w*.5,h,4.14,lod))
  for(const [i,n] of sides) wall(i,(f,w,lod)=>{
    const base=whiteVilla?3.35:.95
    f.box(w/2,.005,base/2-.075,w,.114,base+.18,whiteVilla?0xdeddd5:stone)
    f.box(w/2,.09,h-.11,w+.47,.75,.29,ivory)
    f.box(w/2,.44,h+.02,w+.55,.15,.13,dark)
    if(whiteVilla) f.box(w/2,.069,base,w,.21,.17,stone)
    if(lod===2) return
    if(!lod) f.pole(.09,.096,h/2,.057,h+.04,dark)
    for(let j=0;j<n;j++) {
      const x=(j+.5)*w/n
      if(whiteVilla) {
        if(i!==0||j!==1) pane(f,x,.063,1.79,1.97,1.69,!lod,ivory)
      } else f.face(x,.078,.5,.92,.43,dark)
      const ys=whiteVilla?[5.34,8.59]:id==='graueMansarde'?[2.37,5.29,8.32]:[2.81,6.16]
      for(const [k,y] of ys.entries()) {
        const plain=peach&&!k&&i===front&&j>0
        const cw=Math.min(w/n*.44,whiteVilla?1.73:yellow&&i===1?2.14:1.46)
        windowWithShutters(f,x,0,y,cw,1.83,lod,plain?null:shade,
          yellow&&i===0&&!j&&!k||peach&&!j&&k||whiteVilla&&i===0&&j===2&&k)
        if(!lod&&(whiteVilla||yellow)) for(const a of [-1,1]) {
          f.face(x+.25*cw*a,.08,y,.029,1.81,white)
          f.face(x,.081,y-.18+.32*a,cw,.029,white)
        }
        if(plain) {
          f.box(x,.071,y+1.16,cw+.36,.19,.48,white)
          for(const a of [-1,1]) f.box(x+a*(cw/2+.04),.076,y+.79,.19,.14,.6,white)
        }
        if(whiteVilla&&!k&&j!==1) sheet(f,[[x-.99,.09,y+1.04],[x+.99,.09,y+1.04],[x,.09,y+1.34]],stone)
      }
    }
  })
}

function redShutters({id,site,wall,eave,top,color}) {
  if(id==='palmenwegGiebel') {
    // Die zweite Kartengeometrie ist der Aufbau im Dach des Hauptbaus.
    site.base=8.21
    wall(3,(f,w,lod)=>crossGable(f,w*.5,w,8.03,top,color,lod,false))
    return
  }
  wall(0,(f,w,lod)=>{
    const a=w*.253,b=w-a,y=top-1.27
    for(const [z,rim,peak] of [[.01,.47,-1.16],[-13.31,-13.71,-12.35]]) {
      sheet(f,[[0,z,eave],[w,z,eave],[b,z,y],[a,z,y]],color)
      sheet(f,[[a,rim,y],[b,rim,y],[w*.5,peak,top]],0x804b3d)
    }
    for(const [x,u] of [[-.48,a],[w+.48,b]]) {
      sheet(f,[[x,.47,eave],[x,-13.71,eave],[u,-13.71,y],[u,.47,y]],slate)
      sheet(f,[[u,.47,y],[u,-13.71,y],[w/2,-12.35,top],[w/2,-1.16,top]],slate)
    }
    if(lod!==2) for(const x of [w*.35,w*.65])
      windowWithShutters(f,x,.02,9.54,1.38,1.74,lod,red)
  })
  for(const i of [0,1,2,3]) wall(i,(f,w,lod)=>{
    f.box(w/2,.036,.42,w,.14,.97,stone)
    f.box(w/2,.14,eave-.09,w+.26,.61,.2,white)
    if(lod===2) return
    const n=i%2?3:2
    for(let k=0;k<n;k++) for(const j of [0,1]) {
      const x=w*(k+.5)/n
      windowWithShutters(f,x,0,2.48+j*3.39,1.42,1.71,lod,red,i===0&&k===1||i===3&&k===0&&j)
    }
    if(!lod) f.pole(.09,.113,eave/2,.054,eave,dark)
  })
}

// Die 32-m-Silhouette und die versetzten Balkonstapel bleiben auch
// im Fernmodell bestehen. Nur die Teilung der Fenster fällt dort weg.
function tower({faces,wall,solid,eave}) {
  const pink=0xd3999e,blush=0xe1b1b4
  for(const i of [0,2,5,7,8,4]) {
    const w=faces[i].length
    const balcony=i===0||i===2||i===5||i===7
    const x=i===0||i===5?w*.236:w*.764,bw=w*.45
    wall(i,(f,w,lod)=>{
      f.box(w*.5,.027,1.46,w,.147,3.03,gray)
      f.box(w*.5,.04,eave-.26,w+.25,.32,.46,pink)
      if(lod===2) return
      if(balcony) f.face(w*.5,.11,1.57,w-.18,2.45,glass,true)
      else for(let k=0;k<4;k++) pane(f,w*(.2+k*.2),.1,1.46,w*.18,2.44,false,white)
    })
    for(let j=0;j<10;j++) {
      const y=2.85+j*2.86
      if(balcony) solid(i,x,.87,bw,1.76,y-.15,y+1.14)
      wall(i,(f,w,lod)=>{
        const u=balcony?w-x:w*.5,span=balcony?w*.482:w*.67
        f.face(u,.037,y+.52,span,1.26,j%3?blush:pink)
        f.face(u,.027,y+1.91,span,1.51,glass,true)
        if(balcony) {
          f.box(x,.82,y,bw,1.84,.24,stone)
          f.box(x,1.69,y+.51,bw,.147,1.06,i===2?pink:blush)
          if(lod!==2) {
              if(!lod) f.face(x,1.77,y+1.06,bw,.062,gray)
            f.face(x,.019,y+1.33,bw-.1,2.46,glass,true)
              for(const a of [-1,1]) {
                const end=x+a*(bw-.13)*.5
                if(!lod) f.box(end,.87,y+.54,.13,1.68,.97,blush)
                else sheet(f,[[end,.03,y+.055],[end,1.71,y+.055],[end,1.71,y+1.025],[end,.03,y+1.025]],blush)
              }
          }
        }
        if(lod===2) return
        const n=balcony?4:6
        for(let k=0;k<n;k++) {
          const a=u+span*((k+.5)/n-.5)
          f.face(a-.5*span/n,.052,y+1.89,.085,1.57,white)
          const blind=(j*3+k+i)%5
          if(blind<3) {
            const h=blind===2?.61:1.34
            f.face(a,.064,y+2.66-h/2,span/n-.086,h,0xc1bfbe)
          }
        }
      })
    }
  }
}

function balconies({wall,p,faces,eave,top,solid,color}) {
  wall(elevation(p[1],p[6]),(f,w,lod)=>roof(f,w,10.75,eave,top,'villa',color,lod))
  for(const i of [0,1,3,5,6,7]) wall(i,(f,w,lod)=>{
    const side=i===0||i===6,n=side?1:Math.max(2,Math.floor(w/3.22))
    f.box(w/2,.026,.57,w,.15,1.23,stone)
    f.box(w/2,.089,eave-.08,w+.37,.56,.14,white)
    if(lod===2) return
    for(let j=0;j<4;j++) for(let k=0;k<n;k++) {
      const x=w*(k+.5)/n
      pane(f,x,0,2.42+j*3.01,side?1.32:1.98,side?1.01:1.83,!lod,white)
    }
  })
  for(const i of [1,5]) for(let j=0;j<4;j++) {
    const w=faces[i].length-.31,x=faces[i].length/2,y=.86+j*3.01
    const shade=i===5&&j<3
    solid(i,x,.84,w,1.71,y-.11,y+1.03)
    if(shade) solid(i,x,1.26,w,2.56,y+2.03,y+2.91)
    wall(i,(f,_,lod)=>{
      f.box(x,.81,y,w,1.76,.2,stone)
      f.box(x,1.64,y+.52,w,.14,.95,0xe1edf1)
      if(lod===2) return
      f.box(x,1.64,y+1.08,w,.09,.057,dark)
      for(const k of [-1,1]) {
        f.box(x+k*(w-.09)/2,.84,y+.52,.088,1.66,.93,white)
        f.face(x+k*w*.18,1.72,y+.56,.041,.99,dark)
      }
      if(!shade) return
      const n=lod?1:24
      for(let k=0;k<n;k++) {
        const a=x-w/2+w*k/n,b=a+w/n
        const c=k%2?(j===1?0xb57650:0x8e8070):ivory
        sheet(f,[[a,.11,y+2.91],[a,2.54,y+2.22],[b,2.54,y+2.22],[b,.11,y+2.91]],c)
        f.face((a+b)/2,2.54,y+2.14,w/n,.17,c)
      }
    })
  }
}

function wings({id,site,wall,faces,eave,top,color,solid}) {
  const [sides,floors,depth,shade]={
    terrasseWest:[[1],3],terrasseMitte:[[2],3],terrasseOst:[[2],3],terrassenvorbau:[[3,4],2],
    gartenhaus:[[3,2,4],2],gartenWest:[[1,0,2],2,9.37,0x71816b],
    alleeVilla:[[2,0,3],2,9.81,0x54624a],schulhaus:[[3,0,2],3],
    fensterband:[[6,3,9],3],grueneLaedenPalmenweg:[[1,0,2],2,10.53,0x527454],
    palmenwegAnbau:[[2,1],2],eingangshof:[[10,1,2,9,7],4]
  }[id]
  const front=sides[0],office=id==='fensterband',school=id==='schulhaus'
  const entrance=id==='eingangshof',terrace=id.startsWith('terrasse')||id==='gartenhaus'
  if(depth) wall(front,(f,w,lod)=>roof(f,w,depth,eave,top,'villa',color,lod))
  const pitch=eave/floors
  for(const i of sides) wall(i,(f,w,lod)=>{
    const n=Math.max(1,Math.round(w/(shade?3.98:office?3.69:school?2.52:3.36)))
    f.box(w/2,.014,.34,w,.129,.83,stone)
    f.box(w/2,.09,eave-.08,w+.14,.43,.17,shade?slate:white)
    if(office&&i===front) {
      f.box(w/2,.92,eave-.04,w,2.07,.15,0xafc5cc)
      if(!lod) for(let k=0;k<=12;k++) f.box(w*k/12,.92,eave-.16,.061,2.22,.16,zinc)
    }
    if(lod===2) return
    for(let k=0;k<n;k++) {
      const x=w*(k+.5)/n
      if(office||school) f.box(w*k/n+.091,.054,eave/2,.18,.22,eave,white)
      for(let j=0;j<floors;j++) {
        if(entrance&&i===front&&!j) continue
        const y=pitch*(j+.56)
        if(shade) windowWithShutters(f,x,0,y,Math.min(1.47,w/n*.42),1.66,lod,shade)
        else if(office||school) {
          const cw=w/n-.52
          pane(f,x,0,y,cw,office?2.57:1.9,!lod&&(office||i===front),white)
          if(office) for(const a of [-1,1]) f.face(x+a*cw*.25,.11,y,.068,2.57,white)
          if((j+k)%5===1) f.face(x,.12,y+(office?.65:.32),cw,1.26,0xb0afad)
        } else {
          const cw=terrace?w/n*.77:1.32
          pane(f,x,0,y,cw,terrace?2.14:1.52,!lod,white)
          if(entrance&&(j+k)%3===1) f.face(x,.11,y,cw,1.52,0xb8bdbb)
        }
      }
    }
  })
  if(terrace) {
    const w=faces[front].length
    for(let j=1;j<floors;j++) {
      const y=j*pitch
      solid(front,w/2,.64,w,1.32,y-.09,y+1.06)
      wall(front,(f,w,lod)=>{
        f.box(w/2,.63,y,w,1.38,.18,stone)
        f.box(w/2,1.25,y+.51,w,.125,.95,0xc0cdc9)
        if(!lod) {
          f.box(w/2,1.25,y+1.03,w,.069,.066,gray)
          for(let k=0;k<3;k++) f.foliage(w*(k+.5)/3,1.17,y+1.16,.78,.23,.24,0x627745)
        }
      })
    }
  }
  if(entrance) {
    const x=faces[front].length*.5
    const steps=stairway(site.solids,faces[front],3,j=>[x,j?.48+.29*j:.31,2.27,j?.303:.64,.124*(3-j)])
    solid(front,x,.56,2.68,1.21,2.85,3.1)
    wall(front,(f,w,lod)=>{
      steps(f,stone)
      f.box(x,.56,2.97,2.68,1.21,.25,white)
      f.face(x,.036,1.62,2.26,2.47,glass,true)
      for(const k of [-1,1]) f.box(x+k*1.15,.053,1.44,.23,.29,2.93,white)
      if(lod===2) return
      f.face(x,.054,1.61,.073,2.44,white)
      f.box(x-.18,.094,1.5,.062,.14,.41,white)
    })
  }
}

// Nur die in der Queransicht neu erkennbaren Details. Die beiden
// Nationalstrassen-Modelle behalten Grundriss, Stockwerke und Kollision.
function nationalDetails({p,frontage}) {
  const {draw,id}=frontage
  if(id!=='mansardeSued'&&id!=='querblock') return
  const office=id==='mansardeSued'
  const e=office?elevation(p[2],p[3]):elevation(p[3],p[0])
  frontage.draw=function* (b,building,lod) {
    yield* draw(b,building,lod)
    const f=e.draw(b),pitch=e.length/(office?5:11)
    if(office) for(let k=0;k<5;k++) {
      const x=(k+.5)*pitch,y=11.96,top=y+1.74
      sheet(f,[[x-pitch/2,.19,y],[x+pitch/2,.19,y],[x,.19,top]],ivory)
      for(const a of [-1,1]) {
        const u=x+a*pitch*.5
        sheet(f,[[u,.35,y],[u,-3.82,y],[x,-3.82,top],[x,.35,top]],slate)
      }
      if(lod!==2) f.box(k*pitch+.1,.15,5.9,.15,.33,11.79,white)
    }
    else for(const k of [2.5,7.5]) {
      const x=pitch*k
      f.face(x,.018,6.91,pitch-.14,12.76,0x626970)
      if(lod!==2) for(const a of [-1,1]) f.box(x+a*(pitch/2-.08),.041,6.91,.098,.17,12.75,dark)
    }
    yield
  }
}

export function quartierGardens({at,along,band,object}) {
  const lawn='#879651',stonework='#aca79d',asphalt='#89857d'
  // Beläge im Geländeraster. An der Nationalstrasse bleibt der
  // vorhandene Kiesplatz einschliesslich seiner Parklinien bestehen.
  for(const [east,west,a,b,c] of [
    [460,363,-5,-19,lawn],[463,363,5,24,'#788a49'],
    [351,297,-5,-12,lawn],[343,299,5,22,lawn],
    [341,310,12.8,20.8,asphalt],[317,311,4.9,20.8,asphalt],
    [439,434,-4.9,-13,stonework],[412,407,-4.9,-19,stonework],
    [381,376,-4.9,-18,asphalt],[351,346,-4.9,-17,asphalt],
    [323,319,-4.9,-9,stonework],[277,238,5,10,lawn],
    [274,251,-5,-7.6,'#b4a376'],[251,226,-5,-22,'#bbaa8e'],
    [238,227,-4.9,-23,asphalt],[226,205,-5,-13,lawn],
    [238,223,4.9,18,asphalt],[223,190,5,11,lawn],
    [195,147,-5,-13,lawn],[195,191,-4.9,-13,asphalt],
    [167,163,-4.9,-13,stonework],[160,147,-4.9,-9,stonework],
    [187,147,4.9,11,stonework],[169,161,5,12,lawn]
  ]) band(east,west,a,b,c)

  // Jedes Stück folgt dem Boden an seinen eigenen Eckpunkten.
  // Die Kollision nutzt denselben Abschnitt und dieselbe lokale Höhe.
  function edge(start,end,style,h) {
    const e=elevation(at(...start),at(...end))
    const n=Math.ceil(e.length/3.2),w=e.length/n
    const hedge=style==='hecke',picket=style==='weiss',lattice=style==='raute'
    const thickness=hedge?.72:picket?.24:.105
    for(let i=0;i<n;i++) {
      const u=(i+.5)*w
      object(elevation(e.point(u,0),e.point(u+1,0)),w,thickness,h,(f,lod)=>{
        if(hedge) {
          f.hedge(0,0,h*.46,w+.006,.72,h*.997,0x556a36)
          if(!lod) for(const k of [-1,1]) f.foliage(k*w*.23,0,h*.86,w*.31,h*.18,.45,0x607a38)
          return
        }
        const c=picket?white:lattice?umber:gray
        const post=picket?.235:.069
        if(lod===2&&!picket) {
          sheet(f,[[-w/2,0,h-.13],[w/2,0,h-.13],[w/2,0,h-.05],[-w/2,0,h-.05]],c)
          return
        }
        f.box(-w/2,0,h*.49,post,post,h+.05,picket?stone:c)
        f.box(0,0,h-.09,w,.071,.06,c)
        f.box(0,0,.113,w,picket?.205:.068,picket?.27:.046,picket?stone:c)
        if(lod===2) return
        if(picket) f.box(-w/2,0,h,.29,.29,.07,ivory)
        const count=Math.ceil(w/(picket?lod?.43:.188:lattice?.38:.66))
        const radius=picket?.041:lattice?.029:.012
        for(let k=0;k<count;k++) {
          const x=w*(k/count-.5),y=x+w/count
          const plank=(a,b)=>sheet(f,[[a-radius,0,.13],[a+radius,0,.13],[b+radius,0,h-.063],[b-radius,0,h-.063]],c)
          if(picket) plank((x+y)/2,(x+y)/2)
          else { plank(x,y);plank(y,x) }
        }
      })
    }
  }
  function row(x,end,d,style,h) { edge([x,d],[end,d],style,h) }
  for(const [a,b,d] of [[460,439,-5.46],[434,422,-5.46],[462,438,5.35],[310,297.48,-6.46]])
    row(a,b,d,'weiss',1.05)
  edge([460,-5.46],[461.55,-7.08],'weiss',1.05)
  edge([461.55,-7.08],[459.1,-23.87],'weiss',1.05)
  edge([462,5.35],[464.53,7.38],'weiss',1.05)
  edge([464.53,7.38],[466.59,21.8],'weiss',1.05)
  for(const [a,b,d] of [[438,364,5.15],[422,412,-5.51],[407,381,-5.49],[376,363,-5.51],
    [343,317,5.53],[311,307.3,8.23],[277.43,267,5.64],[219,204,5.38]])
    row(a,b,d,'draht',.99)
  row(191,167,-5.57,'raute',.82)
  for(const [a,b,d,h] of [[460,443,6.04,.75],[438,425,6.41,1.42],[411,395,6.38,1.41],
    [431,424,-6.19,1.21],[406,394,-6.16,1.56],[379,365,-6.16,1.68],
    [350,346,5.58,.71],[344,335,6.52,.82],[344,323,-5.61,1.64],
    [319,310,-5.63,1.58],[225,217,-6,.86],[217,207,-5.89,1.61],
    [191,179,-6.39,.76],[164,161,6,.69]]) row(a,b,d,'hecke',h)

  // Gelb blühende Büsche der Eckvilla, Ziersträucher und Sichtschutz.
  for(const [x,d,h,color] of [[458,-7.15,1.72,0xe4bc25],[455.7,-7.47,2.68,0x748c3b],
    [453.5,-7.41,1.19,0xd9ac23],[451,-7.67,1.45,0x718339],[444,-7.83,1.89,0x5b7b34],
    [427,-7.41,2.1,0x819535],[414,-6.9,1.68,0x7a893c],[400,8,2.3,0x426038],
    [383.87,-12.32,1.17,0x526d34],[386,-7.49,1.68,0x5d7838],
    [367,7.91,1.77,0x54713b],[341,7.7,1.24,0x6b7840],[323,8.21,1.06,0x677541],
    [266,6.78,1.49,0x4c6235],[216,6.41,1.02,0x46652e],[212,6.2,.91,0x60763c],
    [193,-7.14,1.72,0x537538],[173,-7.13,1.74,0x7c3f3e],[163,8.39,1.46,0x5c713c]])
    object(along(x,d),1.47,1.24,h,f=>{
      f.foliage(0,0,h*.46,.98,h*.61,.93,color)
      f.foliage(.54,.2,h*.31,.64,h*.42,.63,0x708336)
    })
  // Vor dem geschützten Querblock zwei getrennte Lamellenwände.
  for(const x of [259.8,248.2]) object(along(x,6.47),7.14,1.76,2.13,(f,lod)=>{
    f.box(0,0,1.01,7.06,1.67,2.11,0x626666)
    f.box(0,0,2.09,7.32,1.85,.14,dark)
    if(lod!==2) for(let y=.22;y<2;y+=.147) f.box(0,-.84,y,7.1,.09,.069,0xa4a59d)
  })
}
