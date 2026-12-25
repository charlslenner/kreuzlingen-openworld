import { tyreEdge } from './kerbProfile.js'
import { elevation } from './landmarks.js'
import { treePits } from './schuetzenAxis.js'
import { zentrumGardens } from './schuetzenZentrum.js'
import { quartierGardens } from './schuetzenQuartier.js'
import { westGardens } from './schuetzenWest.js'
import { schuetzenStops, streetFurniture } from './schuetzenStops.js'

const white=0xf8f5e7,yellow=0xffce32,asphalt='#75736e',walk='#b5afa7'
const crossings=[568,461,363,301.9,273.6]
// Ost–West, -1 nördlicher Rand, +1 südlicher Rand, 0 beidseitig.
// Auch die kurzen Durchgänge, Hofeinfahrten und Trottoirüberfahrten freihalten.
const gaps=[
  [680,674,0],[652,641,1],[637,623,1],[621,581,-1],[606,580,1],[556,548,1],
  [532,495,-1],[501,494,1],[477,460,0],[439,433,-1],[412,407,-1],[381,376,-1],
  [364,350,0],[351,346,-1],[323,319,-1],[317,311,1],[298,277,0],
  [238,219,1],[238,227,-1],[204,191,-1],[186,168,1],[167,163,-1],[160,146,1],
  [159,147,-1],[147,133,0],[92,78,1],[75,68,-1],[66,53,-1],[23,15,1],
  [16,10,-1],[5,-14,-1],[-4,-36,1],[-45,-54,0]
]

// Halbe Breite in der Querkoordinate d. Die Diagonale beim Werk benötigt
// für dieselbe lichte Breite mehr Abstand als die Gerade am Palmenweg.
function width(x) {
  if(x>596) return 2.95
  if(x>468) return x<558&&x>527?3.28:3.12
  if(x>140) return 3.05
  if(x>59) return 3.23
  return 3.12
}

export function schuetzenStreet(axis,owner,emit,plot,legend,project) {
  const {at,local,nodes}=axis
  function object(e,w,d,h,draw,base=0) {
    const cell=owner(...e.point(0,0))
    cell.streetObjects??=[]
    const item={draw:(b,lod)=>draw(e.draw(b),lod),solids:h?[{p:e.rect(0,0,w,d),top:h,base}]:[]}
    cell.streetObjects.push(item)
    return item
  }
  const along=(x,d)=>elevation(at(x,d),at(x-1,d))
  const across=(x,d,dir=1)=>elevation(at(x,d),at(x,d+dir))
  function line([x,z],[a,b],width=.115,color=white) {
    const length=Math.hypot(a-x,b-z)
    if(length<.001) return
    emit({x:(x+a)/2,z:(z+b)/2,ux:(a-x)/length,uz:(b-z)/length,length,width,color})
  }
  // Alle Beläge als Farbflächen im vorhandenen Geländeraster. An jedem
  // Kartenknoten trennen und an den Abschnittsgrenzen denselben Rand nutzen.
  function band(a,b,l,r,color,roadway=false) {
    if(a<b) [a,b]=[b,a]
    for(let x=a;x>b;) {
      const end=Math.max(x-32,b,nodes.find(([q])=>q<x)?.[0]??b)
      const n=typeof l==='function'||typeof r==='function'?Math.ceil((x-end)/2):1
      const path=d=>Array.from({length:n+1},(_,i)=>{
        const u=x+(end-x)*i/n
        return at(u,typeof d==='function'?d(u):d)
      })
      plot({p:path(l).concat(path(r).reverse()),color,roadway})
      x=end
    }
  }
  const ctx={at,local,object,along,across,plot,line,band,owner,emit,legend,project}
  zentrumGardens(ctx)
  quartierGardens(ctx)
  westGardens(ctx)

  // Die Hauptstrasse zeichnet ihren flachen Anschluss selbst. Die beiden
  // Äste des Nationalstrassenkreisels enden 10,5 m vom Mittelpunkt.
  for(const [a,b,side,c,road] of [
    [676,596.59,5.42,'#afa29a','#9f938d'],[596.59,580,5.8,'#b9b0a6','#988e87'],
    [580,468.08,5.32,walk,'#777570'],[468.08,356.43,4.88,'#aaa59b','#73726c'],
    [356.43,300,5.03,walk,asphalt],[275.5,140.34,5.03,walk,asphalt],
    [140.34,58.95,5.54,'#afa99d','#717170'],[58.95,-50,5.09,walk,'#74736f']
  ]) {
    band(a,b,-side,side,c)
    band(a,b,x=>-width(x),width,road,true)
  }
  // Die Trichter des bestehenden Minikreisels enden schräg zur
  // Strassenachse. Die Gehrung liegt auf ihrem letzten Querschnitt.
  for(const [e,x,k] of [[axis.eastArm,300,1],[axis.westArm,275.5,-1]]) {
    band(k>0?301:280,k>0?295:274,-5.2,5.2,walk)
    plot({p:[e.point(10.5,-2.25),e.point(10.5,2.25),at(x,-k*3.05),at(x,k*3.05)],
      color:asphalt,roadway:true})
  }
  // Der kurze Trichter trifft die vorhandenen Vortrittszähne bei der
  // Konstanzerstrasse. Keine weitere Vortrittslinie auf derselben Fläche.
  const end=elevation(at(-54.18),at(-46))
  const mouth=k=>[[4.25,4.63],[5.25,3.58],[6.5,3.07],[8.8,2.86]].map(([s,d])=>end.point(s,k*d))
  plot({p:mouth(-1).concat(mouth(1).reverse()),color:'#74736f',roadway:true})
  function kerb(a,b,low=false) {
    const profile=tyreEdge(owner,a,b,low?-.009:.014,low?.037:.08,low?.125:.168)
    const cell=owner(...a)
    cell.streetObjects??=[]
    cell.streetObjects.push({draw:(batch,lod)=>{
      if(lod<2) batch.wall(...profile,low?0xbbb4ab:0xcac8be)
    }})
  }
  for(const k of [-1,1]) {
    let start
    for(let x=676;x>=-46;x--) {
      const u=x-.5
      const open=x===-46||gaps.some(([a,b,d])=>(!d||d===k)&&u<a&&u>b)||
        crossings.some(s=>Math.abs(u-s)<2.45)
      if(start!==undefined&&(open||start-x===4||width(x)!==width(x-1))) {
        kerb(at(start,k*width(start)),at(x,k*width(x)),start>=580)
        start=undefined
      }
      if(!open) start??=x
    }
    const p=mouth(k)
    for(let i=1;i<p.length;i++) kerb(p[i-1],p[i])
  }

  // Aufweitungen liegen auf der Richtung der jeweils ersten TLM-Kante,
  // einschliesslich des kleinen Versatzes südlich der Alleestrasse.
  for(const [x,towards] of [
    [596.59,[614.36,43.98]],[596.59,[568.87,174.81]],
    [468.08,[461.57,35.3]],[468.08,[475.14,165.63]],
    [356.43,[351.62,104.05]],[356.43,[357.81,146.92]],
    [198.37,[209.74,87.08]],[140.34,[149.39,110.92]],[140.34,[138.18,169.45]],
    [58.95,[64.75,111.98]],[-7.79,[-20.1,121.89]]
  ]) {
    const e=elevation(at(x),project(towards))
    const corner=k=>[[1.4,5.73],[3,4.8],[3.35,3.73],[4,2.91],[5.3,2.4],[7.2,2.25]]
      .map(([s,d])=>e.point(s,d*k))
    plot({p:corner(-1).concat(corner(1).reverse()),color:x===596.59?'#988e87':asphalt,roadway:true})
    for(const k of [-1,1]) {
      const p=corner(k)
      for(let i=2;i<p.length;i++) kerb(p[i-1],p[i],x===596.59||x===-7.79)
    }
  }
  for(const x of crossings) {
    const e=along(x,0),n=x===363?7:6
    for(let i=0;i<n;i++) {
      const d=(i-(n-1)/2)*(n===7?.81:.88)
      line(e.point(-1.84,d),e.point(1.84,d),.5,yellow)
    }
  }
  for(const [x,k] of [[555,-1],[479,1],[448,-1],[334,-1],[162,1],[39,1]])
    legend('30',at(x,k*1.48),at(x+k*2,k*1.48))
  // Nur die auf den Bildern sichtbaren kurzen Leitlinien und Sperrflächen.
  for(const [x,y] of [[373,365.2],[307.8,304.1],[271.4,267.7]]) line(at(x),at(y),.135)
  for(let i=0;i<5;i++) line(at(373-i*2,-2.88),at(371.88-i*2,-2.88),.12,yellow)
  for(const [x,d] of [[149,0],[129,0],[-44.5,0]]) {
    const e=along(x,d)
    for(const k of [-1,1]) {
      for(const j of [1.42,2.23]) line(e.point(k*j,-2.86),e.point(k*j,2.86),.074)
      for(let i=0;i<3;i++) {
        const v=k*(.59+i*.75)
        emit({p:[e.point(k*2.19,v-.317),e.point(k*2.19,v+.317),e.point(k*1.46,v)],color:white})
      }
    }
  }
  for(const [x,dx,k] of [[596.59,1,1],[140.34,-1,-1],[140.34,1,1]]) {
    const e=along(x,0)
    for(let i=0;i<5;i++) {
      const p=t=>e.point(dx*(6-4.2*Math.sin(t)),k*4.2*(1-Math.cos(t)))
      line(p(.29*i),p(.29*i+.158),.13)
    }
  }

  // Gepflasterte Randbänder, Bauminseln und einzelne Parkfelder vor dem Werk.
  band(132,61,-5.86,-4.91,walk)
  band(53,22,4.94,6.16,walk)
  band(133,92,4.92,6.34,walk)
  band(92,28,5.05,6.32,walk)
  for(const k of [-1,1]) {
    for(const [a,b] of [[133,61],[54,0],[-15,-40]]) {
      for(let x=a;x>b;x-=4) {
        const y=Math.max(x-4,b)
        line(at(x,k*(width(x)-.16)),at(y,k*(width(y)-.16)),.122,0xe0ded2)
      }
    }
  }
  for(const [x,d] of treePits) {
    const e=along(x,d)
    plot({p:e.rect(0,0,2.45,1.46),color:'#91904e',roadway:true})
    for(const k of [-1,1]) {
      kerb(e.point(1.22*k,-.76),e.point(1.22*k,.76))
      kerb(e.point(-1.21,.76*k),e.point(1.21,.76*k))
    }
    object(e,1.13,1.06,1.83,(f,lod)=>{
      if(lod===2) return
      for(const k of [-1,1]) {
        for(const j of [-1,1]) f.box(k*.53,j*.48,.91,.068,.07,1.86,0x937454)
        for(const h of [.87,1.71]) {
          f.box(k*.53,0,h,.08,1.05,.095,0x856949)
          f.box(0,k*.48,h,1.1,.077,.095,0x997d5c)
        }
      }
      if(!lod) for(let j=0;j<4;j++) f.foliage(-.78+.51*j,.21*(j%2),.11,.39,.23,.41,0x818640,'cover')
    })
  }
  for(const [a,b,k] of [[96.65,80.35,-1],[42.65,25.35,1]]) {
    band(a,b,k*3.15,k*5.12,'#817e76',true)
    line(at(a,k*3.31),at(b,k*3.31),.11,0x4d89cf)
    for(let i=0;i<=3;i++) {
      const x=a+(b-a)*i/3
      line(at(x,k*3.31),at(x,k*5.1),.1,0x4d89cf)
    }
  }
  schuetzenStops(ctx)
  streetFurniture(ctx)
}
