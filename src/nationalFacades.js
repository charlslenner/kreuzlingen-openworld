import { elevation, stairway } from './landmarks.js'
import { pane, sheet, roof, sign } from './hauptFacades.js'

const white=0xf6f4ea,stone=0xc2bfb6,metal=0x8b9092,iron=0x353b40,glass=0x65818a
const cream=0xffedbd,green=0x45634c,slate=0x514c48,pink=0xf3b0bf

// Grundrisse ausserhalb des EGID-Bereichs. Anfangspunkt, Eckenzahl und
// Kartenhöhe bilden den Schlüssel. Traufe und First sind Bildschätzungen.
const plots=[
  // 16:31:44–16:32:27, beide Strassenseiten ab der historischen Ecke.
  [349.97,339.62,6,16,'sonnenstoren',20.6,20.8,0xffefb8],
  [300.06,361.62,5,20,'rotband',18.4,18.7,0xdfd6c7],
  [315.24,300.59,4,16,'schindeln',12.24,15.1,0xbda59b],
  [369.72,284.52,9,16,'markthof',12.25,15.1,0xc4aca1],
  [285.38,299.24,4,11,'gartengiebel',7.4,11.6,white],
  // 16:32:38–16:33:34, Marktweg bis zur Südseite der Schützenstrasse.
  [247.6,249.83,8,10,'lagerhalle',6.7,8.26,0xe8cd9f],
  [265.04,272.76,4,5,'laderampe',4.67,4.77,0xc7b899],
  [320.53,229.74,5,15,'betrieb',11.5,11.85,0xd8d3c7],
  [319.21,206.45,10,8,'werksaal',5.9,6.2,0xe5ae8f],
  [288.07,238.49,4,12,'turmhaus',8.25,13.24,0xf2e4d4],
  [284.61,209.63,5,13,'villa26',8.14,12.6,0xf5e9ce],
  [274.96,211.05,11,8,'villaAnbau',5.84,6.11,0xe8dfc8],
  [281.94,179.95,7,13,'gitterhof',8.3,12.7,0xf7edcf],
  [273.05,160.85,4,16,'querblock',13.5,15.8,white],
  // 16:33:42–16:34:50, der Mansardbau besteht aus drei Kartenobjekten.
  [316.18,124.13,11,15,'mansardeSued',8.86,14.85,white],
  [308.23,111.04,7,15,'mansardeWest',8.86,14.85,white],
  [301.51,116.81,4,16,'mansardeAufbau',12.3,14.9,stone],
  [300.14,91.52,8,14,'balkonkopf',12.86,13.18,0xf4f3ee],
  [334.33,87.95,11,14,'balkonfluegel',12.86,13.18,0xeae9e1],
  [303.29,69.75,4,14,'loggia',10.45,13.45,white],
  [298.84,50.55,4,12,'weissgiebel',7.87,12.1,white],
  [285.93,31.95,8,12,'obstgarten',7.83,11.85,0xf7f4ea],
  [287.21,35.14,4,13,'obstgartenAufbau',9.15,11.6,0xf7f4ea],
  // 16:34:58–16:36:01, Palmenstrasse und Annäherung an den Bahnhof.
  [238.65,8.88,4,12,'palmenWest',7.8,12.15,white],
  [264.45,8.71,8,12,'palmenEcke',8.24,12.44,white],
  [263.46,.29,4,13,'palmenEingang',8.24,12.59,white],
  [260.4,-28.58,5,13,'grueneLaeden',7.46,11.77,0xfff5d8],
  [261.88,-16.55,5,9,'schaufenster',3.85,4.8,0xf6ebd1],
  [293.08,-27.69,4,12,'dachzimmer',7.63,11.85,cream],
  [290.19,-48.93,4,12,'gartenvilla',7.92,12.21,white],
  [256.74,-66.68,12,17,'palmenBlock',13.17,15.97,cream],
  [253.21,-98.76,8,15,'rosaGiebel',8.34,13.35,pink],
  [280.95,-120.67,10,26,'glasfront',5.04,5.16,0xd7dae0]
]

export function nationalFacades(buildings,project) {
  const keys=new Map(plots.map(([x,z,n,h,...data])=>[[...project([x,z]),n,h].join(),data]))
  for(const house of buildings) {
    const {p,h}=house
    if(house.site||house.frontage||house.v) continue
    const data=keys.get([...p[0],p.length,h].join())
    if(!data) continue
    const [id,eave,top,color]=data
    const site={street:'Nationalstrasse',id,top,solids:[],labels:[]}
    const faces=p.map((q,i)=>elevation(q,p[(i+1)%p.length]))
    const tasks=[]
    const wall=(i,draw)=>{
      const e=typeof i==='number'?faces[i]:i
      tasks.push((b,lod)=>draw(e.draw(b),e.length,lod,b))
    }
    function solid(i,x,v,w,d,base,top) {
      site.solids.push({p:faces[i].rect(x,v,w,d),base,top})
    }
    function stairs(i,x,n,w,rail=false,flare=0,rise=.16) {
      const draw=stairway(site.solids,faces[i],n,j=>[x,j?.59+j*.31:.37,w+flare*j,j?.32:.75,rise*(n-j)])
      wall(i,(f,width,lod)=>draw(f,stone,step=>{
        if(!rail||lod===2) return
        for(const side of [-1,1]) {
          const u=x+side*(w/2-.055)
          f.box(u,step.v,step.top+.43,.049,.048,.89,iron)
          f.box(u,step.v,step.top+.91,.055,step.d,.054,iron)
        }
      }))
    }
    const ctx={id,p,site,faces,wall,solid,stairs,eave,top,color}
    if(id==='sonnenstoren') awnings(ctx)
    else if(id==='lagerhalle') warehouse(ctx)
    else if(id==='laderampe') loading(ctx)
    else if(id.startsWith('mansarde')) mansard(ctx)
    else if(id==='rosaGiebel') training(ctx)
    else if(id==='glasfront') glazing(ctx)
    else if(['rotband','schindeln','markthof','betrieb','werksaal','balkonkopf',
      'balkonfluegel','loggia','palmenBlock','querblock','villaAnbau'].includes(id)) apartments(ctx)
    else houses(ctx)
    site.extent=p.concat(...site.solids.map(s=>s.p))
    site.draw=function* (b,building,lod) {
      const start=b.positions.length,outline=site.footprint??p
      b.prism(outline,site.base??-.06,eave,color,slate)
      b.plasterFrom(start)
      if(top-eave<.5) b.prism(outline,eave,top,metal,slate)
      yield
      for(const task of tasks) {task(b,lod);yield}
    }
    house.frontage=site
  }
}

function awning(f,x,w,y,back,depth,drop,color) {
  const a=x-w/2,b=x+w/2
  sheet(f,[[a,back,y],[b,back,y],[b,back+depth,y-drop],[a,back+depth,y-drop]],color)
  f.face(x,back+depth,y-drop-.065,w,.14,color)
}

function shopfront(f,w,lod,door=1) {
  const n=Math.max(2,Math.round(w/2.85)),pitch=w/n
  f.box(w/2,.03,1.77,w,.15,3.58,stone)
  if(lod===2) {
    f.face(w/2,.12,1.78,w-.3,2.66,glass,true)
    return
  }
  for(let j=0;j<n;j++) {
    const x=pitch*(j+.5),base=j===door?.05:.47
    f.face(x,.12,(3.13+base)/2,pitch-.12,3.13-base,glass,true)
    f.face(x,.14,2.61,pitch-.11,.09,white)
    if(j===door) {
      f.box(x,.16,1.37,.08,.11,2.64,stone)
      if(!lod) for(const k of [-1,1]) f.box(x+k*.19,.21,1.22,.056,.13,.52,white)
    }
    if(!lod&&j!==door) {
      f.face(x,.15,.88,pitch-.26,.08,white)
      for(let k=-2;k<=2;k++) f.face(x+k*.16*pitch,.17,1.09,pitch*.13,.22+.12*Math.cos(k+j),[cream,green,0xd3a577][(j+k+3)%3])
    }
  }
}

function awnings({faces,wall,solid,site,eave,color}) {
  const w=faces[4].length
  sign(site,faces[4],w-7.2,.22,1.65,4.64,.72,'SANDCHUCHI','#e6e7d9','#254445')
  solid(4,w/2,.85,w,1.74,3.55,eave)
  solid(4,w*.31,2,w*.62,1.04,2.68,3.62)
  wall(4,(f,w,lod)=>{
    shopfront(f,w,lod,9)
    for(let j=0;j<5;j++) {
      awning(f,w*(j+.5)/8,w/8-.02,3.61,1.39,1.13,.79,0xf0ce89)
      if(!lod) for(let k=0;k<16;k++) f.face(w*(j+(k+.5)/16)/8,2.53,2.69,.21,.093,0xf8dd9b)
    }
    for(const x of [.09,w-.09]) f.box(x,.84,(3.62+eave)/2,.18,1.72,eave-3.62,color)
  })
  // Balkonbrüstungen in Pastelltönen, einzelne satinierte Glasfelder.
  for(let j=0;j<6;j++) wall(4,(f,w,lod)=>{
    const y=3.64+2.82*j,pitch=w/6,trim=[0xf9d6c0,0xfae5af,0xf9e6bd][j%3]
    f.box(w/2,.81,y,w,1.83,.21,stone)
    f.box(w/2,1.62,y+.54,w-.2,.13,.91,trim)
    f.box(w/2,1.63,y+1.03,w,.11,.075,metal)
    f.box(w/2,.79,y+2.71,w,1.73,.14,white)
    if(lod===2) return
    for(let k=0;k<6;k++) {
      const x=(k+.5)*pitch
      if(k) f.box(k*pitch,.78,y+1.44,.13,1.64,2.7,color)
      for(const u of [x-1.28,x+1.28])
        pane(f,u,0,y+1.48,1.85,1.88,false,white,((j+k)%4===1)?.82:0)
      if(k%2===1) {
        f.face(x,1.697,y+.56,1.97,.82,metal)
        for(const a of [-1,1]) f.face(x+a*.49,1.71,y+.56,.91,.73,0xd7dde5)
      }
      const d=(j*5+k*3)%7
      if(d<3) awning(f,x-1.03,3.41,y+2.58,1.28,.75+.23*d,1.09-.32*d,d===1?0xffebb5:0xefbd76)
      if(!lod&&d===4) {
        f.box(x,1.56,y+1.1,1.38,.32,.26,0xbc7653)
        f.foliage(x,1.56,y+1.31,.8,.16,.22,green)
      }
    }
  })
  for(const i of [3,5]) wall(i,(f,w,lod)=>{
    if(lod===2) return
    for(let j=0;j<6;j++) pane(f,i===3?w*.33:6.1,0,5+j*2.82,1.13,1.35,!lod,white)
  })
}

function warehouse({wall,site,faces,eave,top,color}) {
  const w=faces[2].length
  wall(2,(f,w,lod)=>{
    // Flacher Hallengiebel und Trapezblech. Die Werbefläche ist eine
    // grafische Annäherung aus Farbflächen, ohne Bilddaten oder Logo.
    sheet(f,[[0,0,eave],[w,0,eave],[w/2,0,top]],color)
    sheet(f,[[0,-71.15,eave],[w,-71.15,eave],[w/2,-71.15,top]],color)
    for(const x of [-.12,w+.12]) sheet(f,[[x,.19,eave],[x,-71.34,eave],[w/2,-71.34,top],[w/2,.19,top]],0xc7ad87)
    f.box(w/2,.086,3.98,6.35,.16,3.66,metal)
    f.face(w/2,.18,3.98,6.21,3.52,0x51879c)
    if(lod===2) return
    for(let i=.08;i<w;i+=lod?.36:.193) {
      const h=eave+(top-eave)*(1-Math.abs(2*i/w-1))
      f.face(i,.02,h/2,.032,h,0xc4ab86)
    }
    sheet(f,[[4.5,.19,2.23],[6.71,.19,2.23],[9.44,.19,5.73],[7.63,.19,5.73]],0xa64641)
    sheet(f,[[4.5,.21,5.73],[4.5,.21,4.37],[10.63,.21,5.18],[10.63,.21,5.73]],0xcae0dc)
    for(const x of [4.31,w-4.31]) f.box(x,.106,3.94,.065,.075,4.65,metal)
  })
  sign(site,faces[2],w*.51,.24,4.13,3.4,.58,'Energiezukunft','#474253')
  wall(3,(f,w,lod)=>{
    if(!lod) for(let x=.1;x<w;x+=.32) f.face(x,.03,eave/2,.051,eave,0xbfa582)
    f.face(30,.052,2.03,6.7,4.05,0x73675c)
    if(lod===2) return
    for(let y=.24;y<4;y+=.31) f.face(30,.063,y,6.69,.047,0x463e36)
  })
}

function loading({site,p,wall}) {
  // 16:32:50, das kleine Kartenpolygon liegt über dem offenen Vorplatz.
  site.base=4.44
  wall(1,(f,w,lod,b)=>{
    b.triangles(p.map(([x,z])=>[x,site.base,z]),[0,1,2,0,2,3],stone)
    for(const x of [.22,w/2,w-.22]) {
      f.box(x,-2.42,4.39,.17,4.9,.19,metal)
      if(!lod) f.box(x,-3.81,4.25,.21,1.98,.19,metal)
    }
  })
}

function apartments({id,p,faces,wall,solid,stairs,eave,top,color}) {
  // Hauptkante, weitere sichtbare Seiten, Geschosse, Dachkante und Tiefe.
  const [front,sides,floors,cap,d]={
    rotband:[0,[1,2,3,4],6],
    schindeln:[3,[2,1],4,3,14.54],
    markthof:[3,[4,6,2],4,[3,1],11.5],
    betrieb:[3,[2],3],werksaal:[8,[9,3],1],villaAnbau:[2,[3,9],2],
    balkonkopf:[6,[5],4],balkonfluegel:[6,[8,10],4],
    loggia:[2,[1,0,3],3,1,10.67],
    palmenBlock:[2,[0,4,5,6,7,9,11],4,[0,5],11.53],
    querblock:[0,[1,3],4,1,10.54]
  }[id]
  if(cap!==undefined) wall(Array.isArray(cap)?elevation(p[cap[0]],p[cap[1]]):cap,
    (f,w,lod)=>roof(f,w,d,eave,top,'villa',color,lod))
  if(id==='palmenBlock') {
    for(const i of [5,11]) wall(i,(f,w,lod)=>roof(f,w,11.56,eave,top-.17,'villa',color,lod))
    const x=faces[0].length/2
    // Vor dem Laden fällt das Gelände gut 25 cm unter den Haussockel.
    stairs(0,x,5,4.96,false,.38,.13)
    solid(0,x,.86,6.64,1.77,2.76,3.56)
    wall(0,(f,w,lod)=>{
      f.box(x,.09,1.96,6.62,.19,2.7,stone)
      for(let i=-1;i<=1;i++) {
        const u=x+i*2.12
        f.face(u,.21,1.86,2.03,2.44,glass,true)
        if(!i) {
          f.face(x,.23,1.86,.068,2.48,stone)
          f.box(x-.17,.28,1.67,.058,.13,.51,white)
        } else if(!lod) {
          f.face(u,.223,1.83,1.42,1.62,0xd8d5c3)
          f.face(u,.24,2.32,1.16,.17,0x946e53)
        }
      }
      awning(f,x,6.64,3.55,.02,1.73,.58,white)
      if(!lod) for(let i=-15;i<=15;i++) f.face(x+i*.21,1.78,2.89,.078,.15,metal)
    })
  }
  const red=id==='rotband',office=id==='betrieb',hall=id==='werksaal',block=id==='palmenBlock'
  const balcony=['schindeln','loggia','palmenBlock','balkonkopf'].includes(id)
  const h=eave/floors
  for(const i of [front,...sides]) wall(i,(f,w,lod)=>{
    const n=Math.max(2,Math.round(w/(block?3.46:office?2.18:3.2))),pitch=w/n
    f.box(w/2,.026,.36,w,.12,.76,0xaaa69d)
    f.box(w/2,.11,eave-.16,w+.12,.39,.18,red?0xce604c:slate)
    for(let j=0;j<floors;j++) {
      const y=h*j
      if(red) f.box(w/2,.09,y+.7,w,.27,1.35,j%3?0xd36451:0xf6da7b)
      if(lod===2||block&&i===0&&!j) continue
      for(let k=0;k<n;k++) {
        const x=(k+.5)*pitch
        if(i===front&&!j&&k===Math.floor(n/2)&&!hall) {
          f.box(x,.098,1.35,2.06,.24,2.8,metal)
          f.face(x,.24,1.31,1.73,2.62,iron,true)
          f.box(x,.76,2.69,2.51,1.57,.17,office?white:iron)
          if(!lod) {
            f.face(x,.26,1.54,1.52,1.82,glass,true)
            f.box(x+.63,.32,1.32,.057,.11,.56,white)
          }
          continue
        }
        const tall=hall||office
        const cw=pitch*(red?.86:tall?.74:block?.39:.56),cy=y+h*.61
        pane(f,x,0,cy,cw,tall?2.26:1.5,!lod&&i===front,white,(j*3+k)%5===1?.83:0)
        if(block) for(const a of [-1,1]) f.face(x+a*cw*.8,.104,cy,.51,1.54,green)
        if(office&&!lod) for(let r=-4;r<=4;r++) f.face(x,.12,cy+r*.23,cw,.048,metal)
      }
    }
  })
  const w=faces[front].length
  if(!hall) {
    const n=Math.max(2,Math.round(w/(block?3.46:office?2.18:3.2)))
    solid(front,(Math.floor(n/2)+.5)*w/n,.76,2.51,1.57,2.605,2.775)
  }
  if(balcony) for(const x of w>=15?[.24*w,.77*w]:[.48*w]) {
    const width=Math.min(6.64,w*.39),depth=id==='loggia'?1.89:1.44
    for(let j=1;j<floors;j++) {
      const y=j*h
      solid(front,x,depth/2,width,depth,y-.11,y+1.13)
      wall(front,(f,w,lod)=>{
        f.box(x,depth/2,y,width,depth,.2,stone)
        f.box(x,depth-.05,y+.59,width,.12,.94,block?0x95af88:white)
        f.box(x,depth-.04,y+1.1,width,.09,.066,iron)
        for(const k of [-1,1]) f.box(x+k*(width-.08)/2,depth/2,y+.55,.08,depth,.94,metal)
        if(lod===2) return
        for(let k=-2;k<=2;k++) f.box(x+k*width*.21,depth+.02,y+.57,.064,.075,1.06,metal)
        if(!lod&&j%2) f.foliage(x,depth-.16,y+1.13,.93,.24,.27,green)
      })
    }
  }
}

function houses({id,p,site,wall,stairs,faces,eave,top,color}) {
  if(id==='obstgartenAufbau') {
    site.base=8.16
    wall(2,(f,w,lod)=>roof(f,w,10,eave,top,'giebel',color,lod))
    return
  }
  if(id==='schaufenster') {
    wall(1,(f,w,lod)=>{
      shopfront(f,w,lod)
      f.box(w/2,0,eave+.42,w,.14,.84,white)
      f.box(w/2,.04,top,w,.18,.082,iron)
    })
    wall(0,(f,w,lod)=>shopfront(f,w,lod))
    return
  }
  // Giebelseite bzw. Längstraufe, Dachtiefe, Läden, sichtbare Wände.
  const [cap,d,shade,sides,hip]={
    gartengiebel:[0,13.18,0xb45239,[0,1,3]],
    turmhaus:[1,12.52,0x999b8d,[0,1,3],true],
    villa26:[0,9.72,0x847e69,[0,2,4],true],
    gitterhof:[0,11.8,0x55554f,[0,1,6],true],
    weissgiebel:[1,13.35,0x3a473f,[1,2,3]],
    obstgarten:[5,11.34,0x445341,[4,5]],
    palmenWest:[1,9.1,iron,[0,1]],
    palmenEcke:[1,17.96,0x848780,[0,1,2,3,4]],
    palmenEingang:[0,6.24,0x848780,[0]],
    grueneLaeden:[elevation(p[1],p[3]),12.67,green,[0,4]],
    dachzimmer:[2,11.55,green,[1,2,3],true],
    gartenvilla:[1,13.72,0x627b5b,[1,2,3],true]
  }[id]
  wall(cap,(f,w,lod)=>roof(f,w,d,eave,id==='turmhaus'?12.2:top,hip?'villa':'giebel',color,lod))
  const pub=id==='palmenEingang',entry=pub||id==='villa26'||id==='weissgiebel'
  if(entry) stairs(sides[0],faces[sides[0]].length/2,8,2.09,true)
  if(pub) sign(site,faces[0],faces[0].length/2,.18,4.33,3.13,.47,'RESTAURANT','#eeeade','#374740')
  for(const i of sides) wall(i,(f,w,lod)=>{
    const n=w<5?1:w<9?3:Math.max(2,Math.floor(w/3.61))
    const pitch=w/n
    f.box(w/2,.024,.62,w,.132,1.29,0xb2aea6)
    f.box(w/2,.074,eave-.11,w,.28,.18,white)
    if(lod===2) return
    if(pub||id==='palmenEcke'||id==='villa26') f.box(w/2,.01,4.68,w,.25,.11,stone)
    for(let j=0;j<2;j++) for(let k=0;k<n;k++) {
      const x=(k+.5)*pitch,y=2.98+3.18*j
      if(!j&&i===sides[0]&&entry&&Math.abs(x-w/2)<2.42) continue
      const width=Math.min(1.39,pitch*.41)
      pane(f,x,.02,y,width,1.69,!lod,white)
      for(const a of [-1,1]) {
        const u=x+a*width*.81
        f.face(u,.12,y,width*.46,1.79,shade)
        if(!lod) for(let k=-2;k<=2;k++) f.face(u,.134,y+k*.3,width*.4,.026,iron)
      }
    }
    if(i===sides[0]&&entry) {
      f.box(w/2,.074,2.54,1.93,.18,2.66,stone)
      f.face(w/2,.18,2.52,1.64,2.48,iron,true)
      f.box(w/2+.62,.223,2.44,.061,.09,.38,white)
    }
  })
  if(id==='turmhaus') wall(0,(f,w,lod)=>{
    const x=2.41
    f.box(x,-1.26,8.46,2.57,2.58,4.15,color)
    if(lod<2) pane(f,x,.05,9.28,1.34,1.59,!lod,white)
    const rim=[[x-1.56,.32],[x+1.56,.32],[x+1.56,-2.85],[x-1.56,-2.85]]
    for(let i=0;i<4;i++) sheet(f,[[...rim[i],10.5],[...rim[(i+1)%4],10.5],[x,-1.27,13.24]],slate)
  })
}

function mansard({id,p,site,wall,faces,eave,top}) {
  if(id==='mansardeAufbau') {
    // Das kleine Polygon liegt ganz im Westflügel. Nur den Dachaufbau
    // zeigen, darunter bleiben Wände und Sockel des grossen Teils sichtbar.
    site.base=10.17
    wall(2,(f,w,lod)=>roof(f,w,6.4,eave,top,'villa',stone,lod))
    return
  }
  const south=id==='mansardeSued'
  // Der Westflügel steckt mit den ersten 6.4 m im Südflügel. An der
  // abgewinkelten Ecke jede Fenstergruppe an der tatsächlichen Wand halten.
  const front=south?[faces[2],faces[3],faces[4],faces[0]]:
    [elevation(faces[3].point(6.44,0),p[4]),faces[4],faces[6],faces[0]]
  for(const edge of front) wall(edge,(f,w,lod)=>{
    const n=Math.max(1,Math.round(w/4.77)),pitch=w/n
    f.box(w/2,.035,.47,w,.17,.97,stone)
    f.box(w/2,.15,eave-.16,w+.36,.6,.29,white)
    f.box(w/2,.29,eave,w+.56,.47,.12,iron)
    for(let j=0;j<n;j++) {
      const x=(j+.5)*pitch
      f.box(x,-.84,eave+1.51,pitch-.61,1.9,2.96,white)
      f.box(x,-.78,eave+3.01,pitch-.47,2.3,.15,slate)
      if(lod===2) continue
      for(const y of [2.68,6.5,eave+1.64]) {
        const attic=y>eave,h=attic?2.31:2.56,v=attic?.14:0
        f.face(x,v+.044,y,3.22,h+.18,0xe8e6d9)
        f.box(x,v+.13,y-h/2-.09,3.34,.23,.11,stone)
        for(const i of [-1,0,1]) {
          f.face(x+1.06*i,v+.061,y,.87,h,0x51707a,true)
          f.face(x+1.06*i,v+.08,y+h*.24,.88,.075,white)
          if(!lod) f.face(x+1.06*i,v+.09,y+h*.42,.89,.27,metal)
        }
      }
    }
  })
  // Die beiden ungefähr rechtwinkligen Mansarddächer greifen ineinander.
  wall(south?faces[2]:faces[3],(f,w)=>{
    const depth=south?13.69:14.52
    const corners=(over,y)=>[[-over,over,y],[w+over,over,y],[w+over,-depth-over,y],[-over,-depth-over,y]]
    const a=corners(.55,eave),b=corners(-1.41,eave+3.22)
    for(let i=0;i<4;i++) {
      const j=(i+1)%4
      sheet(f,[a[i],a[j],b[j],b[i]],0x946c52)
      sheet(f,[b[i],b[j],[w/2,-depth/2,top]],slate)
    }
  })
}

function training({p,faces,wall,stairs,site,eave,top}) {
  // Zwei rechtwinklige Firste und die vorspringende Eingangsecke.
  const w=faces[0].length,x=w-1.39
  stairs(0,x,7,1.81)
  sign(site,faces[0],x,.53,2.86,1.02,.26,'KIESER','#273544')
  const gable=(i,d,y)=>wall(i,(f,w,lod)=>{
    for(const z of [0,-d]) sheet(f,[[0,z,eave],[w,z,eave],[w/2,z,y]],pink)
    for(const u of [-.38,w+.38]) {
      sheet(f,[[u,.49,eave],[u,-d-.5,eave],[w/2,-d-.5,y],[w/2,.49,y]],0x755a4e)
      f.box(u,-d/2,eave,.16,d+1.01,.18,iron)
    }
    if(lod<2) pane(f,w/2,0,eave+1.46,2.04,1.42,!lod,white)
  })
  gable(1,21.43,top)
  gable(4,20.4,12.87)
  for(const i of [0,1,3,4,5,7]) wall(i,(f,width,lod)=>{
    const n=i===0?6:Math.max(2,Math.round(width/3.62))
    f.box(width/2,.03,.55,width,.13,1.13,0xbabac1)
    f.box(width/2,.07,4.68,width,.19,.11,white)
    f.box(width/2,.07,eave,width,.39,.2,white)
    if(lod===2) return
    for(let j=0;j<n;j++) {
      const u=(j+.5)*width/n
      if(!(i===0&&j===n-1)) {
        pane(f,u,.015,2.99,1.63,2.26,!lod,white)
        f.face(u,.124,.53,1.17,.54,iron)
        if(!lod) for(let k=-2;k<=2;k++) f.face(u+k*.19,.14,.53,.037,.54,metal)
      }
      pane(f,u,.015,6.05,1.64,2.37,!lod,white)
    }
    if(!lod&&i===0) for(const u of [1.07,width-3.07]) f.pole(u,.16,eave/2,.063,eave,metal)
  })
  wall(0,(f,w,lod)=>{
    f.box(x,.17,2.64,2.44,.57,3.47,pink)
    f.face(x,.47,2.48,1.69,2.81,white)
    f.face(x,.49,2.48,1.47,2.65,iron,true)
    f.box(x+.59,.56,2.19,.063,.13,.46,metal)
    sheet(f,[[x-1.39,.47,4.33],[x+1.39,.47,4.33],[x,.47,5.26]],pink)
    for(const a of [-1,1]) {
      const u=x+a*1.46
      sheet(f,[[u,.68,4.28],[u,0,4.28],[x,0,5.25],[x,.68,5.25]],slate)
      f.box(x+a*.73,.68,4.76,1.8,.13,.16,white,a*.58)
      f.box(x+a,1.23,.56,.18,2.43,1.14,stone)
    }
  })
  for(const a of [-1,1]) site.solids.push({p:faces[0].rect(x+a,1.23,.18,2.43),top:1.14})
  site.solids.push({p:faces[0].rect(x,.21,2.44,.47),top:4.35})
}

function glazing({p,faces,site,wall,solid,top}) {
  // Die Kartenhöhe von 26 m gehört zum zurückliegenden Hochhaus. Der
  // Strassenflügel bleibt eingeschossig. Die Anlieferung ist unterfahrbar.
  const gate=faces[7],width=gate.length
  const end=gate.point(12.3,0),inner=gate.point(12.3,-6.4),back=gate.point(0,-6.4)
  site.footprint=[...p.slice(0,8),back,inner,end,p[8],p[9]]
  const tower=[gate.point(0,-14),p[4],p[5],p[6],p[7]]
  site.solids.push({p:tower,base:top,top:26})
  solid(7,6.15,-3.2,12.3,6.4,3.94,top)
  wall(7,(f,w,lod,b)=>{
    b.prism(tower,top,26,0xe5e7e9,slate)
    f.box(6.15,-3.16,4.55,12.42,6.48,1.2,white)
    f.box(6.15,.02,5.13,12.51,.21,.12,iron)
    f.face(6.15,-6.37,1.71,8.41,3.42,iron)
    if(lod===2) return
    for(let x=.1;x<12.3;x+=1.35) f.face(x,.085,4.54,.03,1.1,metal)
    for(let x=2;x<12;x+=2) {
      f.box(x,-3.14,3.95,.29,1.45,.1,0xf9f3d8)
      for(let j=0;j<11;j++) f.face(x,-6.34,.22+j*.29,1.98,.19,0x62696e)
    }
    for(const x of [1.54,5.4,9.26]) pane(f,x,-6.3,1.57,2.97,2.52,false,metal)
  })
  for(let i=0;i<tower.length;i++) wall(elevation(tower[i],tower[(i+1)%tower.length]),(f,w,lod)=>{
    if(lod===2) return
    const n=Math.max(1,Math.floor(w/3.18))
    for(let j=0;j<7;j++) for(let k=0;k<n;k++)
      pane(f,(k+.5)*w/n,0,6.74+j*2.89,1.83,1.62,false,white)
  })
  for(const face of [faces[8],faces[9],faces[0],elevation(end,p[8]),elevation(inner,end)]) wall(face,(f,w,lod)=>{
    const n=Math.round(w/6.1),pitch=w/n
    f.box(w/2,.025,2.59,w,.13,4.98,iron)
    for(let i=0;i<n;i++) {
      const x=pitch*(i+.5)
      f.face(x,.11,4.22,pitch-.23,1.53,0xd8dce5)
      f.face(x,.11,.54,pitch-.23,.73,0xd1d5dd)
      f.face(x,.11,2.16,pitch-.23,2.38,0x5e727d,true)
      if(lod===2) continue
      f.box(i*pitch+.055,.14,2.59,.19,.19,5.09,iron)
      for(let k=1;k<5;k++) {
        const u=pitch*(i+k/5)
        f.face(u,.132,2.53,.048,4.87,iron)
        if(!lod) for(const v of [.25,.5,.75]) f.face(u-v*pitch/5,.14,2.16,.026,2.37,metal)
      }
      f.face(x,.137,2.43,pitch-.2,.046,metal)
    }
  })
}
