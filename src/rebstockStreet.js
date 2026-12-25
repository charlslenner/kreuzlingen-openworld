import { tyreEdge } from './kerbProfile.js'
import { elevation } from './landmarks.js'
import { widths } from './markings.js'
import { canopyCores,rebstockGardens } from './rebstockGardens.js'

const white=0xf9f5e6, yellow=0xffd044, steel=0x788184, charcoal=0x303a40
const kerb=widths.secondary/2
const ring=[377.5,75.5]

// Der gemeinsame Abschnitt mit der Bahnhofseite wird bei x=-9 getrennt.
// Ab dort den verbundenen swisstopo-Segmenten bis zum ersten Ringknoten
// folgen. Die Koordinaten der Anschlüsse dienen nur der Identifikation.
export function rebstockAxis(roads) {
  const links=roads.filter(r=>r.kind==='secondary' && r.p.some(([x,z])=>x>0 && x<400 && z>30 && z<90))
  const segments=new Set(),surface=[]
  const first=links.find(r=>r.p.some(([x,z])=>Math.hypot(x-40.73,z-35.36)<.02) && r.p.some(([x])=>x<0))
  let current=first?.p.find(([x])=>x<0)
  while(current && current[0]<365.91) {
    const road=links.find(r=>r.p.some(p=>String(p)===String(current)) && r.p.some(([x])=>x>current[0]))
    if(!road) break
    segments.add(road)
    current=road.p.find(([x])=>x>current[0])
    surface.push(current)
  }
  if(!current || Math.hypot(current[0]-365.92,current[1]-73.95)>.02)
    throw Error('Achse der Konstanzerstrasse am Rebstockplatz prüfen')
  const [a,b]=first.p
  surface.unshift([-9,a[1]+(-9-a[0])*(b[1]-a[1])/(b[0]-a[0])])
  // Gemeinsame Gehrung am Knick, damit die Randlinien nicht verspringen.
  const angles=surface.slice(1).map(([x,z],i)=>Math.atan2(z-surface[i][1],x-surface[i][0]))
  const normals=surface.map((_,i)=>{
    const a=angles[i-1]??angles[0],b=angles[i]??a
    const scale=1/Math.cos((b-a)/2)
    return [-Math.sin((a+b)/2)*scale,Math.cos((a+b)/2)*scale]
  })
  function at(x,offset=0) {
    let i=1
    while(i<surface.length-1 && surface[i][0]<x) i++
    const [u,v]=surface[i-1],[r,s]=surface[i],t=(x-u)/(r-u)
    const delta=k=>offset*((1-t)*normals[i-1][k]+t*normals[i][k])
    return [x+delta(0),v+t*(s-v)+delta(1)]
  }
  const circle=links.filter(r=>r.p.every(([x,z])=>Math.hypot(x-ring[0],z-ring[1])<13.2))
  return {at,surface,segments,circle}
}

export function rebstockStreet(axis,owner,emit,trees,legend) {
  const {at}=axis
  function add([x,z],draw,solids=[]) {
    const cell=owner(x,z)
    cell.streetObjects??=[]
    cell.streetObjects.push({draw,solids})
  }
  function strip([x,z],[u,v],width,color,y=-.002) {
    const length=Math.hypot(u-x,v-z)
    emit({x:(x+u)/2,z:(z+v)/2,ux:(u-x)/length,uz:(v-z)/length,length,width,color,y})
  }
  const line=(a,c,d,w,color,y)=>strip(at(a,d),at(c,d),w,color,y)
  for(const [a,c] of [[-3,111],[129,332]])
    for(let x=a;x<c;x+=7) line(x,Math.min(x+3,c),0,.139,white)
  for(const s of [-1,1]) {
    for(const [a,c] of [[s<0?32:20,109],[133,322],[329,s<0?335:354]])
      for(let x=a;x<c;x+=5) line(x,Math.min(c,x+2.23),s*2.98,.113,yellow)
    // Unterbrüche auch an den schmalen Wegen und abgesenkten Einfahrten.
    const ranges=s<0?[[-9,-5],[12,31],[49,69],[78,95],[102,116],[121,149],
      [154,170],[181,221],[229,263],[274,290],[302,321],[330,334],[354,359]]:
      [[-9,17],[30,61],[64,77],[81,106],[110,134],[139,161],[166,188],[193,205],
        [209,214],[218,252],[260,315],[329,357]]
    for(const [a,c] of ranges) for(let x=a;x<c;x+=5) {
      const end=Math.min(x+5,c)
      tyreEdge(owner,at(x,s*kerb),at(end,s*kerb),.032,.064,.22)
      line(x,end,s*kerb,.22,0xd6d1c4,.002)
      line(x,end,s*(kerb-.147),.065,0x514e4a,.003)
      for(let j=x+1;j<=end;j++) line(j-.029,j,s*kerb,.222,0x898780,.006)
    }
    for(const [x,d] of [[-7.65,1],[116.48,-1],[123.76,1]]) {
      line(Math.max(-9,x-1.72),x+1.72,s*.76,.106,white)
      strip(at(x+1.72*d,s*.76),at(x+4.29*d),.11,white)
    }
  }
  // Die Querungen bei -12 und 120 stammen bereits aus der Bodenreferenz.
  for(const [x,sign] of [[-7.65,false],[116.48,false],[123.76,true]]) {
    const frame=elevation(at(Math.max(-9,x-1.43)),at(x+1.43))
    refuge(add,frame,1.2,sign)
  }
  // Parkplatz-Wegweiser am bestehenden Mast der Schützenstrasse (Bild 06).
  const junction=owner(78.79,30.83).signs.find(s=>s.kind==='street' &&
    s.labels.some(l=>l.name==='Schützenstrasse'))
  if(junction) junction.labels.push({
    yaw:-Math.PI/2,y:2.02,w:1.43,h:.43,name:'P',paint(ctx) {
      ctx.fillStyle='#f4f3ea'
      ctx.fillRect(0,0,512,96)
      ctx.fillStyle='#185793'
      ctx.fillRect(372,6,129,84)
      ctx.fillStyle='#ffffff'
      ctx.font='bold 80px Arial'
      ctx.fillText('P',410,77)
      ctx.fillStyle='#273139'
      ctx.beginPath()
      for(const xy of [[15,48],[134,10],[134,36],[337,36],[337,60],[134,60],[134,86]]) ctx.lineTo(...xy)
      ctx.fill()
    }
  })

  for(const [x,s] of [[36,1],[54,-1],[82,1],[111,-1],[142,1],[168,-1],[186,1],
    [222,-1],[250,1],[277,-1],[306,1],[331,-1],[355,1]]) {
    const [u,z]=at(x,1.81*s),[a,c]=at(x,3.9*s)
    add([u,z],(b,lod)=>{
      if(lod) return
      b.pole(u,-.006,z,.314,.028,0x4d4a45)
      b.pole(u,-.002,z,.266,.029,0x716e66)
      b.box(a,.001,c,.52,.014,.29,0x464544)
      for(let j=-3;j<=3;j++) b.box(a+j*.065,.011,c,.031,.009,.23,0x252527)
    })
  }
  for(const x of [73.45,174.12,225.35]) {
    for(let i=-2;i<=2;i++) line(x+i*.75-.23,x+i*.75+.23,-4.32,.21,white)
    const e=elevation(at(x-2,-5.12),at(x+2,-5.12))
    for(let j=0;j<5;j++) {
      const u=j*.79
      emit({p:[e.point(u,0),e.point(u+.61,0),e.point(u+.305,.52)],color:white})
    }
  }
  for(const [x,s] of [[48,-1],[60,1],[94.6,-1],[120,-1],[163,1],[187,1],[220,1],[248,1],
    [273,-1],[302,1],[329,1],[350,1]]) {
    const frame=elevation(at(x-.5,s*6.01),at(x+.5,s*6.01))
    add(frame.point(.5,0),(b,lod)=>{
      if(lod===2) return
      const f=frame.draw(b)
      f.pole(.5,0,3.81,.074,7.62,steel)
      f.box(.5,s*.73,7.62,.085,1.59,.09,steel)
      f.box(.5,s*1.64,7.64,.37,.93,.16,0x596468)
      f.box(.5,s*1.64,7.54,.32,.85,.055,0xfff9db)
    },[{p:frame.rect(.5,0,.16,.16),top:7.68}])
  }
  // Die beiden OSM-Masten, Bank und Briefkasten bleiben beim Bestand.
  for(const [a,c,s] of [[17.9,30.9,-1],[2.1,15.2,1]]) {
    const e=elevation(at(a,s*4.47),at(c,s*4.47))
    const w=e.length
    add(e.point(w/2,0),(b,lod)=>{
      const f=e.draw(b)
      f.box(w/2,-s*.31,.043,w,.84,.117,0xc3bfb4)
      f.box(w/2,s*.041,.094,w,.175,.048,white)
      if(lod) return
      for(let i=1;i<w;i++) f.box(i,-s*.29,.105,.028,.81,.009,0x908e87)
      for(let i=0;i<6;i++) f.box(s>0?w-1.56+i*.13:1+i*.13,-s*.39,.114,.056,.57,.019,white)
    })
    line(a,c,s*4.06,.11,white)
    for(let i=0;i<3;i++) line(a+.35+i*4,a+3.05+i*4,s*3.48,.114,0xf3cd5b)
  }
  // Vorplatz Bär + Sohn und Parkfelder vor der Villa.
  for(const [a,c,n] of [[31.6,46.6,6],[176.96,179.61,1],[293,300.5,3]]) {
    line(a,c,-6.07,.104,white)
    for(let i=0;i<=n;i++) {
      const x=a+(c-a)*i/n
      strip(at(x,-6.07),at(x,-10.89),.09,white)
    }
  }
  legend('BUS',at(342.65,-2.68),at(341.65,-2.68))
  roundabout(at,add,line,strip)
  canopyCores(trees,add)
  return rebstockGardens(axis,add)
}

function refuge(add,e,width,sign) {
  const w=e.length,r=width/2
  const outline=(l,h)=>[[l+.26,-h],[w-l-.26,-h],[w-l,-h*.57],[w-l,h*.57],
    [w-l-.26,h],[l+.26,h],[l,h*.57],[l,-h*.57]].map(p=>e.point(...p))
  add(e.point(w/2,0),(b,lod)=>{
    b.prism(outline(0,r),-.017,.116,0xa6a499,0xe3dfd3)
    b.prism(outline(.106,r-.102),.115,.129,steel,0xb9b2a1)
    const f=e.draw(b)
    f.pole(w/2,0,.62,.136,.99,0x232527)
    for(let i=0;i<3;i++) f.pole(w/2,0,.33+i*.307,.14,.137,yellow)
    if(!sign || lod===2) return
    f.pole(w/2,0,1.51,.042,.91,steel)
    f.box(w/2,0,2.27,.075,.82,.94,0x195490)
    for(const s of [-1,1]) {
      const q=elevation(e.point(w/2,s*.4),e.point(w/2,-s*.4)).draw(b)
      q.surface([[.05,.044,2.01],[.4,.044,2.64],[.75,.044,2.01]],[0,1,2],white)
      q.face(.4,.063,2.38,.087,.089,charcoal)
      q.box(.39,.063,2.24,.078,.021,.19,charcoal,.24)
      for(const n of [-1,1]) q.box(.4+n*.05,.065,2.1,.037,.023,.17,charcoal,n*.58)
      for(let k=-2;k<=2;k++) q.face(.4+k*.116,.067,2.019,.081,.041,charcoal)
    }
  },[{p:outline(0,r),top:.13},{p:e.rect(w/2,0,.27,.27),top:sign?2.74:1.12}])
}

function roundabout(at,add,line,strip) {
  // Die Haltebalken rahmen die Schrift am Rebstockplatz ein.
  for(const x of [336.7,348.6]) strip(at(x,-4.16),at(x,-1.21),.27,yellow,.009)
  for(let i=0;i<4;i++) line(335+i*4,337.4+i*4,-4.24,.129,white)
  const wedge=(x,s)=>{
    const a=at(335,s*.085),b=at(354.4,s*.88)
    return a.map((v,i)=>v+(b[i]-v)*(x-335)/19.4)
  }
  for(const s of [-1,1]) strip(wedge(335,s),wedge(354.4,s),.154,white)
  for(let x=338;x<353;x+=2.35) strip(wedge(x,-.87),wedge(x+1.22,.87),.32,white)
  for(const s of [-1,1]) for(let i=0;i<4;i++)
    line(355.6,358.9,s*(.88+.89*i),.49,0xffdd52,.006)

  // Der lange Bus schwenkt einwärts über die generalisierte Achse aus.
  // Die feste Nase beginnt erst im freien Keil zwischen den Schleppkurven.
  refuge(add,elevation([361.64,72.7],[364.12,73.48]),.82,false)
  for(const s of [-1,1]) strip([359.3,71.94],[363.95,73.46+s*.58],.125,white)
  const [x,z]=ring
  const rim=r=>Array.from({length:36},(_,i)=>[x+r*Math.cos(i*Math.PI/18),z+r*Math.sin(i*Math.PI/18)])
  add(ring,(b,lod)=>{
    b.prism(rim(7.24),-.016,.104,0xa6a6a0,0xd6d3c9)
    b.prism(rim(6.86),.102,.123,0x888578,0xb5ae9e)
    b.prism(rim(5.67),.12,.27,0xa19c8a,0x7c944a)
    for(let i=0;i<12;i++) {
      const a=i*Math.PI/6
      b.plant(x+3.76*Math.cos(a),.61,z+3.76*Math.sin(a),1.47,i%3?.73:1,1.35,i%2?0x65813a:0x537536)
    }
    if(lod===0) for(let j=0;j<36;j++) {
      const a=j*Math.PI/18
      b.strip({x:x+Math.cos(a)*6.26,z:z+Math.sin(a)*6.26,ux:Math.cos(a),uz:Math.sin(a),
        width:.04,length:1.13,y:.131,color:0x89877b})
    }
  },[{p:rim(7.24),top:.13},{p:rim(5.67),top:1.35}])
  const pos=at(359,6.46),e=elevation(pos,[pos[0]+.45,pos[1]-.89])
  add(pos,(b,lod)=>{
    if(lod===2) return
    const f=e.draw(b)
    f.pole(0,0,1.53,.049,3.06,steel)
    for(const [r,d,col] of [[.62,.062,0xbc222a],[.48,.075,white]])
      f.surface([[-r,d,2.92+r*.57],[r,d,2.92+r*.57],[0,d,2.92-r*1.16]],[0,1,2],col)
    const circle=Array.from({length:18},(_,i)=>[.438*Math.cos(i*Math.PI/9),.064,1.78+.438*Math.sin(i*Math.PI/9)])
    f.surface(circle,Array.from({length:16},(_,i)=>[0,i+2,i+1]).flat(),0x17599e)
    for(let i=0;i<3;i++) {
      const a=i*Math.PI*2/3
      const point=(u,h)=>[u*Math.cos(a)-h*Math.sin(a),.082,1.78+u*Math.sin(a)+h*Math.cos(a)]
      f.surface([point(-.19,.19),point(.077,.23),point(.077,.29),point(.252,.14),point(.04,.07),
        point(.04,.144),point(-.19,.117)],[0,1,5,0,5,6,2,3,4],white)
    }
  },[{p:e.rect(0,0,.13,.13),top:3.27}])
}
