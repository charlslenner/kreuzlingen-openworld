import { elevation } from './landmarks.js'
import { widths } from './markings.js'

const white=0xf8f5e8, yellow=0xffd238, iron=0x495251, steel=0x838a89
const concrete=0xbdbbb2, leaf=0x5a7439, wood=0x855c40
const edge=widths.secondary/2

// t = 60 - Szenen-Z. Querabstand d nach rechts in Richtung Plaza.
// Die beiden Ringfahrbahnen und das letzte Anschlussstück bleiben beim Bestand.
export function unterseeAxis(roads) {
  const segments=new Set(),surface=[]
  const links=roads.filter(r=>r.kind==='secondary' && r.p.every(([x,z])=>
    z<60 && z>=-430.1 && Math.abs(x-361-.26*z)<5))
  let a=links.flatMap(r=>r.p).find(([x,z])=>Math.hypot(x-376.4,z-59.6)<.08)
  while(a && a[1]>-429) {
    surface.push(a)
    const road=links.find(r=>r.p.some(p=>String(p)===String(a)) &&
      r.p.some(p=>p[1]<a[1]))
    if(!road) break
    segments.add(road)
    a=road.p.find(p=>p[1]<a[1])
  }
  if(!a || Math.hypot(a[0]-251,a[1]+430)>.1) throw Error('Anschluss Unterseestrasse prüfen')
  surface.push(a)
  function sample(t) {
    let i=1
    while(i<surface.length-1 && surface[i][1]>60-t) i++
    const [x,z]=surface[i-1],[u,v]=surface[i], m=(u-x)/(v-z)
    return [x+(60-t-z)*m,Math.hypot(1,m)]
  }
  function at(t,d=0) {
    const [x,k]=sample(t)
    return [x+k*d,60-t]
  }
  function local([x,z]) {
    const [u,k]=sample(60-z)
    return [60-z,(x-u)/k]
  }
  return {at,local,segments,surface}
}

export function unterseeTrees({at,local},trees) {
  // Bestehende Gruppen ausserhalb des schmalen neu bepflanzten Streifens erhalten.
  for(let i=trees.length-1;i>=0;i--) {
    const [t,d]=local(trees[i])
    if(t<3||t>490||trees[i].rebstock) continue
    const inParking=d>10 && d<20 && (t<18 || t>25&&t<40)
    if(inParking || Math.abs(d)<10.2 && !(d>0 && t>350 && t<370)) trees.splice(i,1)
  }
  function row(d,h,stations,slender=false) {
    for(const t of stations) {
      const [x,z]=at(t,d)
      if(trees.some(([u,v])=>Math.abs(x-u)<2.5 && Math.hypot(x-u,z-v)<2.5)) continue
      trees.push(Object.assign([x,z],{height:h+(t%5)*.37,slender,untersee:true,
        species:slender?'Pine1':t%3?'Maple3':'Maple1'}))
    }
  }
  row(8.45,11.8,[7,15,29,37,46,54,66,76,84,104,113,123,132])
  row(-8.45,5,[54,57,62,71,75,79],true)
  row(-10.6,12,[103,121,137,151,164,178,192,206,217])
  row(-8.65,10,[225,236,249])
  row(7.85,10,[207,218,228,238,248,258,267,276])
  row(-10.7,9,[356,369,378,389])
  row(8.65,4.5,[381,391,404,418])
  row(-7.8,6,[397,406,428,441,462])
  row(10,13,[475,486])
}

// Beginn, Anzahl, fahrbahnseitiger Rand und Grundst?cksseite.
export const parkingRows=[
  [5,5,14,1],[26,5,13,1],[42,2,-13,-1],[150,6,8,1],
  [187,5,7.9,1],[320,4,-10.6,-1],[419,2,-9.5,-1]
]
export const stops=[[232,252,-1],[236,256,1],[464,484,-1],[468,488,1]]
const crossings=[12,151,324]
const openings=[
  // Grundstückszufahrten und Knoten, inkl. Redingstrasse und beider Bächlistrasse-Arme.
  [[3,11],[32,50],[83,94],[165,171],[254,309],[315,322],[342,348],[363,369],
    [385,393],[411,425],[453,458]],
  [[16,26],[54,61],[87,102],[132,146],[148,176],[182,201],[281,317],[331,336],
    [350,370],[425,442],[461,466]]
]

export function unterseeStreet({at,surface},owner,emit,trees,size) {
  // Ausgef?llte Kronen hinter den instanzierten Laubkarten, ohne weitere St?mme.
  for(const tree of trees) if(tree.untersee) {
    const [x,z]=tree,h=tree.height,cell=owner(x,z)
    cell.streetObjects??=[]
    cell.streetObjects.push({draw(b,lod) {
      if(tree.slender) {
        for(let i=0;i<3;i++) {
          const r=h*(.17-.038*i)
          b.bush(x,h*(.32+.21*i),z,r,h*.259,r,i===1?0x476239:0x425d38)
        }
      } else {
        const r=h*.245
        b.bush(x,.628*h,z,r,h*.294,r,0x526c38)
        if(!lod) for(const k of [-1,1])
          b.bush(x+r*k*.44,.61*h,z-r*k*.43,r*.76,r*.89,r*.77,k<0?0x647e3f:0x486637)
      }
    }})
  }
  function strip([x,z],[u,v],width,color=yellow,y=.001) {
    const length=Math.hypot(u-x,v-z)
    emit({x:(x+u)/2,z:(z+v)/2,ux:(u-x)/length,uz:(v-z)/length,length,width,color,y})
  }
  const line=(a,c,d,w,col,y)=>strip(at(a,d),at(c,d),w,col,y)
  function object(e,draw,solids=[]) {
    const cell=owner(...e.point(e.length/2,0))
    cell.streetObjects??=[]
    cell.streetObjects.push({draw:(b,lod)=>draw(e.draw(b),lod,e.length),solids})
  }
  const solid=(e,w,d,top,base=0)=>({p:e.rect(e.length/2,0,w,d),top,base})
  function span(a,c,d,draw,depth,height) {
    const e=elevation(at(a,d),at(c,d))
    object(e,draw,depth?[solid(e,e.length,depth,height)]:[])
  }
  // Bodenflächen je berührter Kachel nur einmal vor dem Strassennetz aufmalen.
  function ground(a,c,d,r,color) {
    const ts=[a,...surface.map(p=>60-p[1]).filter(t=>t>a&&t<c),c]
    const p=[...ts.map(t=>at(t,d)),...ts.reverse().map(t=>at(t,r))]
    const xs=p.map(q=>q[0]),zs=p.map(q=>q[1])
    const lo=v=>Math.floor((Math.min(...v)-3)/size),hi=v=>Math.floor((Math.max(...v)+3)/size)
    for(let i=lo(xs);i<=hi(xs);i++) for(let j=lo(zs);j<=hi(zs);j++)
      (owner(i*size,j*size).unterseePlots??=[]).push({p,color})
  }
  for(const s of [-1,1]) {
    for(const [a,c] of s<0?[[4,490]]:[[4,350],[370,490]])
      ground(a,c,s*4.8,s*7.05,'#b9b4a9')
    const gaps=openings[s<0?0:1]
    for(const [a,c] of gaps) {
      if(s>0&&a===350) continue
      ground(a,c,s*5.1,s*9.2,'#aaa8a3')
    }
    for(let a=3;a<490;) {
      const c=Math.min(a+5,490)
      if(!gaps.some(([l,r])=>a<r&&c>l) && !stops.some(([l,r,k])=>s===k&&a<r&&c>l))
        span(a,c,s*(edge+.095),(f,lod,w)=>{
          if(lod<2) f.box(w/2,0,.022,w,.19,.083,concrete)
        })
      a=c
    }
    for(let t=17;t<487;t+=5) {
      if(s>0 && (t<42||t>349&&t<370)) continue
      if(!gaps.some(([a,c])=>t<c&&t+2>a) && !stops.some(([a,c,k])=>k===s&&t<c&&t+2>a))
        line(t,t+2,s*5.56,.093,s<0||t>433?yellow:white)
    }
  }
  for(let t=37;t<488;t+=7)
    if(!crossings.some(q=>Math.abs(q-t-1.5)<4.3) && ![91,141,307,417,434].some(q=>Math.abs(q-t-1.5)<5))
      line(t,t+2.9,0,.13,white)

  // Schmale bepflanzte Insel und auslaufende Sperrfläche hinter dem Ring.
  span(3.3,9.6,0,(f,lod,w)=>{
    f.box(w/2,0,.064,w,1.18,.17,concrete)
    f.box(w/2,0,.17,w-.25,.94,.16,leaf)
    if(!lod) for(let i=.5;i<w;i+=.58) f.foliage(i,0,.26,.49,.22,.48,0x78964a)
  },1.18,.32)
  for(const s of [-1,1]) {
    line(2,9.9,s*.76,.14,white)
    strip(at(15,s*.78),at(35,0),.13,white)
  }
  for(let t=16;t<30;t+=2.4) {
    const d=.72*(35-t)/20
    strip(at(t,-d),at(t+1,d),.17,white)
  }
  // Wartefl?chen und Vortrittsmarkierung am ?bergang zum kombinierten Weg.
  for(const [t,s] of [[87.7,-1],[94.9,1],[142.6,1],[302,-1],[311,1],[415,-1],[436,1]]) {
    const e=elevation(at(t-2,s*6.82),at(t+2,s*6.82))
    object(e,(f,lod)=>{
      if(lod===2) return
      for(let j=0;j<5;j++) {
        const u=j*.77
        f.surface([[u,0,.003],[u+.6,0,.003],[u+.3,-s*.49,.003]],[0,1,2],white,s>0)
      }
    })
  }
  for(const t of crossings) {
    const e=elevation(at(t-1),at(t+1))
    for(let i=-4;i<=4;i++) {
      if(!i&&t===12) continue
      strip(e.point(e.length/2-1.85,i*.91),e.point(e.length/2+1.85,i*.91),.49)
    }
    for(const s of [-1,1]) sign(t-2.25*s,s,false)
  }
  function sign(t,s,bus) {
    const e=elevation(at(t,s*5.17),at(t,s*4.37))
    object(e,(f,lod)=>{
      if(lod===2) return
      f.pole(.4,0,1.49,.047,2.98,steel)
      f.box(.4,0,2.65,.8,.09,.8,bus?white:0x175eae)
      if(bus) {
        f.box(.4,0,2.91,.82,.103,.18,0x32749c)
        f.box(.4,0,2.34,.81,.104,.12,0x7da53d)
        f.box(.4,0,1.49,.48,.12,.71,white)
        if(!lod) {
          for(let i=0;i<6;i++) f.box(.4,0,1.71-i*.086,.39,.127,.028,steel)
          f.box(.4,0,2.64,.44,.12,.205,iron)
          for(let i=-1;i<=1;i++) f.box(.4+i*.127,0,2.679,.102,.132,.087,white)
          for(const i of [-1,1]) f.box(.4+i*.134,0,2.513,.075,.124,.075,iron)
        }
      } else for(const k of [-1,1])
        f.surface([[.04,k*.05,2.34],[.76,k*.05,2.34],[.4,k*.05,2.96]],[0,1,2],white,k===1)
      if(!bus && !lod) {
        f.box(.41,0,2.606,.068,.118,.164,iron,-.24)
        f.box(.45,0,2.744,.082,.12,.083,iron)
        for(const k of [-1,1]) {
          f.box(.39+k*.057,0,2.47,.046,.12,.18,iron,-k*.63)
          f.box(.41+k*.069,0,2.602,.039,.12,.135,iron,-k*.92)
        }
        for(let i=-2;i<=2;i++) f.box(.4+i*.115,0,2.376,.078,.118,.022,iron)
      }
    },[solid(e,.12,.12,3)])
  }
  for(const [a,c,s] of stops) {
    sign(s===1?c-1:a+1,s,true)
    for(let t=a;t<c;t+=2)
      span(t,t+2,s*4.73,(f,lod,w)=>{
        f.box(w/2,0,.056,w,.83,.15,concrete)
        f.box(w/2,s*.31,.138,w,.16,.027,white)
        if(!lod) for(let i=0;i<3;i++) f.box(w/2,s*(.12-i*.12),.136,w,.046,.018,stoneGrey)
      })
    for(let i=0;i<10;i++) strip(at(a+2*i,s*(i%2?2.18:4)),at(a+2*i+2,s*(i%2?4:2.18)),.13)
    ground(a,c,s*5.7,s*7.4,'#c2beb2')
  }

  // Piktogramme auf den abgesetzten Wegen, aus kurzen normalen Farbstrichen.
  for(const [t,s] of [[51,-1],[107,1],[155,-1],[291,-1],[317,-1],[419,1],[448,-1]]) {
    const e=elevation(at(t-1,s*5.03),at(t+1,s*5.03))
    const pen=(a,b,c,d)=>strip(e.point(a,b),e.point(c,d),.053)
    for(const u of [.5,1.55]) for(let i=0;i<10;i++) {
      const q=i*Math.PI/5,r=q+Math.PI/5
      pen(u+.31*Math.cos(q),.28*Math.sin(q),u+.31*Math.cos(r),.28*Math.sin(r))
    }
    pen(.5,0,1,.21); pen(1,.21,1.02,-.19); pen(1.02,-.19,.5,0)
    pen(1,.21,1.55,0); pen(1.55,0,1.02,-.19)
    pen(1.55,0,1.69,-.26); pen(1.55,0,1.69,.26)
    for(const k of [-1,1]) {
      pen(.29,-1.25*s,.76,(-1.25+k*.21)*s)
      pen(.76,(-1.25+k*.21)*s,1.09,-1.25*s)
      pen(1.09,-1.25*s,1.47,(-1.25+k*.26)*s)
    }
    pen(1.09,-1.25*s,1.36,-1.25*s)
    strip(e.point(1.56,-1.25*s),e.point(1.75,-1.25*s),.19)
  }
  for(const [t,s] of [[16,-1],[47,1],[81,-1],[116,-1],[174,1],[197,-1],[231,1],
    [253,-1],[313,-1],[352,-1],[387,1],[430,-1],[459,1],[487,-1]]) {
    const e=elevation(at(t,s*7.2),at(t,s*6.2))
    object(e,(f,lod)=>{
      if(lod===2) return
      f.pole(.5,0,3.67,.071,7.34,steel)
      if(t>300) {
        for(let i=0;i<6;i++) {
          const a=(i+.5)*Math.PI/12
          f.box(.5+1.36*(1-Math.cos(a)),0,7.32+1.36*Math.sin(a),.38,.096,.094,steel,a-Math.PI/2)
        }
      } else f.box(1.25,0,7.34,1.62,.096,.096,steel)
      const y=t>300?8.66:7.34
      f.box(2.14,0,y,.89,.33,.18,iron)
      f.box(2.14,0,y-.11,.78,.3,.05,white)
    },[solid(e,.16,.16,t>300?8.75:7.5)])
  }
  gardens({at,ground,span,line,strip,object,solid})
}

const stoneGrey=0x9c9b92


function gardens({at,ground,span,line,strip,object,solid}) {
  function parking(a,n,d,side) {
    const c=a+n*2.58,r=d+side*4.85
    ground(a-.45,c+.45,side*Math.max(5.76,Math.abs(d)-4.95),r+side*.55,'#999892')
    line(a,c,r,.11,white)
    for(let i=0;i<=n;i++) strip(at(a+i*2.58,d),at(a+i*2.58,r),.098,white)
  }
  for(const row of parkingRows) parking(...row)
  ground(254,299,-5.6,-18,'#bab5aa')
  ground(279,305,5.5,14,'#a5a19a')
  ground(329,349,-5.5,-16.5,'#c6c0b4')
  ground(391,411,-5.8,-11.2,'#bbb9b0')
  ground(96,218,-7,-21,'#89a357')

  function hedge(a,c,d,h) {
    span(a,c,d,(f,lod,w)=>{
      f.box(w/2,0,h*.48,w,.83,h*.96,leaf)
      if(!lod) for(let i=.48;i<w;i+=.99)
        f.foliage(i,0,h*.9,.66,.24,.47,i%3<1?0x6c8841:0x648039)
    },.83,h)
  }
  for(const args of [[4,16,7.46,1],[26,53,7.48,1.13],[62,85,7.59,1.27],[104,129,7.5,1.1],
    [15,31,-8.9,1],[51,81,-7.82,.54],[312,315,-9,1.29],[347,352,7.16,.79],
    [350,361,-9.6,1.25],[372,394,7.46,1.34],[399,424,7.48,1.34],[394,409,-7.38,.84],
    [443,460,7.03,1.38],[468,489,7.98,1.5]]) hedge(...args)

  function fence(a,c,d,type) {
    const mesh=type==='mesh', timber=type==='wood',h=mesh?1.56:1.08
    span(a,c,d,(f,lod,w)=>{
      const n=Math.ceil(w/2.42)
      for(let i=0;i<=n;i++) f.box(i*w/n,0,h/2,.085,.092,h,iron)
      for(const y of [.17,h-.06]) f.box(w/2,0,y,w,.064,.069,mesh?steel:iron)
      if(timber) {
        for(let i=0;i<5;i++) f.box(w/2,0,.22+i*.18,w,.106,.15,wood)
      } else if(!lod) {
        if(mesh) {
          for(let i=.56;i<w-.5;i+=.38) for(const k of [-1,1]) {
            const x=i+k*.45,u=i-k*.45
            f.surface([[x,0,.17],[x+.02,0,.17],[u+.02,0,h],[u,0,h]],[0,1,2,0,2,3],steel,d>0)
          }
        } else for(let i=.14;i<w;i+=.24)
          f.box(i,0,.55,type==='latten'?.16:.04,.067,1,type==='latten'?concrete:iron)
      }
    },.13,h)
  }
  for(const [a,c] of [[96,128],[128,164],[172,205],[205,228],[228,253],[323,329]]) fence(a,c,-7.23,'mesh')
  fence(207,231,8.64,'mesh')
  fence(349,363,-7.21,'latten')
  fence(370,385,-7.19,'metal')
  fence(430,451,-7.83,'wood')
  fence(444,460,6.56,'metal')
  for(const [a,c,d,h] of [[51,81,-7.25,.59],[330,342,-7.22,.66],[350,361,-7.29,.29],[430,452,-7.15,.64]]) {
    span(c,a,d,(f,lod,w)=>{
      f.box(w/2,0,h/2,w,.37,h,stoneGrey)
      f.box(w/2,0,h,w,.45,.084,concrete)
      if(!lod) for(let i=0;i<2;i++) {
        f.face(w/2,.19,h*(.24+i*.47),w,.43*h,0xc8bcaa)
        for(let x=.41+i*.47;x<w;x+=1.03) f.face(x,.197,h*(.24+i*.47),.028,h*.43,stoneGrey)
      }
      if(a===430) for(let j=.42;j<w;j+=.8)
        f.foliage(j,0,.81,.59,.25,.44,j%3<1?0x8b7796:0x748450)
    },.39,h)
  }

  // Niedrige Garage vor dem Turm. Freie Aufstellfläche zur Fahrbahn,
  // Schlitzfenster und bepflanztes Dach, anschliessend gestaffelte Tore.
  ground(147,202,5.75,18,'#b2ada2')
  for(const [a,c,d,slots] of [[149,172,15.1,0],[175,187,13.05,4]]) {
    const e=elevation(at(a,d),at(c,d)),w=e.length
    const solids=[{p:e.rect(w/2,-2.86,w,5.72),top:4.24}]
    object(e,(f,lod)=>{
      f.box(w/2,-2.86,1.46,w,5.72,2.92,slots?0xad8967:0xe8dfcc)
      f.box(w/2,-2.86,2.97,w+.23,6.14,.29,concrete)
      f.box(w/2,-1.04,3.62,w-.73,1.54,1.18,0x536e36)
      if(!lod) for(let x=.95;x<w-.4;x+=1.24) f.foliage(x,-1,4,.82,.36,.86,leaf)
      if(slots) for(let i=0;i<slots;i++) {
        const u=(i+.5)*w/slots
        f.face(u,.03,1.27,w/slots-.16,2.54,iron)
        if(!lod) for(let j=1;j<12;j++) f.face(u,.045,j*.21,w/slots-.18,.021,steel)
      }
      else for(let i=1;i<9;i++) f.face(i*w/9,.037,2.27,2.1,.59,iron)
    },solids)
  }
  for(const t of [179,202,206,213,372,381,451,460]) {
    const d=t<220?7.22:-8.65
    const e=elevation(at(t-.4,d),at(t+.4,d))
    object(e,f=>f.foliage(.4,0,.57,.77,.74,.76,leaf),[solid(e,1.09,1.08,1.12)])
  }
  // Seitlicher Unterstand in der Baumreihe.
  const shelter=elevation(at(69,10.97),at(74,10.97))
  object(shelter,(f,lod,w)=>{
    f.box(w/2,0,1.26,w,.14,2.52,stoneGrey)
    f.box(w/2,.84,2.58,w+.32,2.08,.17,iron)
    f.box(w/2,.42,.51,w-.56,.72,.18,wood)
    if(!lod) f.face(w*.31,.095,1.58,1.12,1.36,white)
  },[solid(shelter,shelter.length,.22,2.6),
    {p:shelter.rect(shelter.length/2,.42,shelter.length-.56,.72),top:.6},
    {p:shelter.rect(shelter.length/2,.84,shelter.length+.32,2.08),base:2.49,top:2.67}])
}
