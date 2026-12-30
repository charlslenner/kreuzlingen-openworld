import { elevation } from './landmarks.js'
import { tyreEdge } from './kerbProfile.js'
import { widths } from './markings.js'
import { bernrainCrossings,bernrainInseln } from './bernrainInseln.js'

const edge=widths.secondary/2,asphalt='#747475',walk='#b2aca2'
const white=0xf8f5e7,yellow=0xffd044,stone=0xc7c3b8,metal=0x606364

// Knoten der Achse, erster Punkt des jeweiligen TLM-Astes, halbe
// Mündungsbreite und Bodenmarkierung. Die Seitenstrassen selbst bleiben.
const arms=[
  [1,[-236.24,376.25],2.31],
  [5,[-266.57,390.58],2.17],[5,[-309.05,383.87],2.58],
  [8,[-272.1,487.57],3.34,'stop'],
  [10,[-327.53,496.83],2.27],
  [11,[-326.84,510.07],2.25],[11,[-313.82,515.42],2.25],
  [12,[-308.34,544.64],3.46,'zugang'],
  [14,[-359.83,568.28],2.64,'zugang'],
  [18,[-318.6,683.14],3.16,'vortritt'],[18,[-374.75,660.25],3.08,'vortritt'],
  [23,[-322.52,762.01],2.74,'vortritt'],
  [30,[-411.53,876.51],3.23,'vortritt'],[31,[-436.23,871.83],2.41]
]
// Zusätzliche Einfahrten, Fusswege und Treppen. Positiv rechts bergauf.
const entrances=[
  [1,12,18],[-1,19,26],[-1,37,45],[1,49,58],[1,81,86],[1,92,101],
  [1,148,155],[1,172,182],[-1,261,265],[-1,290,298],[-1,319,324],
  [1,372,384],[1,397,402],[-1,408,413],[-1,430,433],[-1,451,456],
  [1,483,490],[-1,554,559]
]

export function bernrainStreet(axis,owner,emit,plot,legend,project) {
  const {at,local,nodes,length}=axis
  function add(pt,draw,solids=[]) {
    const cell=owner(...pt)
    cell.streetObjects??=[]
    cell.streetObjects.push({draw,solids})
  }
  function line([x,z],[u,v],width=.122,color=white) {
    const length=Math.hypot(u-x,v-z)
    if(length<.001) return
    emit({x:(x+u)/2,z:(z+v)/2,ux:(u-x)/length,uz:(v-z)/length,length,width,color})
  }
  // Die gleichen Gehrungen für Farbe, Markierungen und Reifen verwenden.
  // Ein durchgehender Belag auf dem Geländeraster vermeidet Doppelflächen.
  function sections(a,b,step,fn) {
    for(const [s] of nodes) {
      if(s<=a) continue
      const end=Math.min(b,s)
      while(a<end) {
        const t=Math.min(a+step,end)
        fn(a,t)
        a=t
      }
      if(a>=b) break
    }
  }
  function band(a,b,l,r,color,surface) {
    sections(a,b,32,(s,t)=>plot({p:[at(s,l),at(s,r),at(t,r),at(t,l)],color,
      roadway:!!surface,surface}))
  }
  const path=(a,b,d=0,w=.125,c=white)=>sections(a,b,9,(s,t)=>line(at(s,d),at(t,d),w,c))
  // Nach der Hornackerstrasse endet das linke Trottoir an der Böschung.
  // Der breite gemeinsame Fuss- und Veloweg begleitet die rechte Fahrbahn.
  band(4,121,edge,6.36,walk)
  band(121,length,edge,7.05,'#aaa79f')
  band(4,497,-5.96,-edge,walk)
  band(497,length,-4.62,-edge,'#aaa799')
  const openings=entrances.slice()
  for(const s of bernrainCrossings) openings.push([0,s-2.1,s+2.1])

  function kerb(a,b) {
    const profile=tyreEdge(owner,a,b,.019,.088,.172)
    add(a,(batch,lod)=>{if(lod<2) batch.wall(...profile,stone)})
  }
  // Bei den schrägen Ästen nicht rechtwinklig auf die Fahrbahn zeichnen.
  // Die Aufweitung läuft zum vorhandenen 4,5-m-Querschnitt zurück.
  for(const [node,target,width,mark] of arms) {
    const [s,x,z]=nodes[node]
    const e=elevation([x,z],project(target))
    const [station,offset]=local(e.point(edge,0)),k=Math.sign(offset)
    const join=edge*edge/Math.abs(offset)
    const centre=s+(station-s)*join/edge
    const mouth=width+(mark?1.83:1.02)
    openings.push([k,centre-mouth,centre+mouth])
    function side(dir) {
      const q=dir*k
      const p=[at(centre+q*mouth,k*edge),e.point(join+.58,dir*(width+.49)),
        e.point(join+1.68,dir*width),e.point(join+3.26,dir*width),
        e.point(join+6.42,dir*widths.minor/2)]
      if(mark) for(let j=2;j<p.length;j++) kerb(p[j-1],p[j])
      return p
    }
    plot({p:side(-1).concat(side(1).reverse()),color:mark==='zugang'?'#898681':asphalt,roadway:true})
    // v positiv ist die rechte Spur bei der Anfahrt aus dem Seitenarm.
    if(mark==='stop') {
      line(e.point(join+.62,.08),e.point(join+.62,width),.35)
      line(e.point(join+.57,0),e.point(join+6.55,0),.13)
      legend('STOP',e.point(join+2.72,width/2),e.point(join+1,width/2))
    } else if(mark==='vortritt') {
      const dist=join+2.45,step=width/4
      for(let i=0;i<4;i++) {
        const v=(i+.5)*step
        emit({p:[e.point(dist,v-.38*step),e.point(dist,v+.38*step),e.point(dist+.68,v)],color:white})
      }
      line(e.point(dist,0),e.point(dist+3.5,0))
    } else if(mark==='zugang') {
      line(e.point(join+1.9,-width),e.point(join+1.9,width),.095,0xd9d4c7)
    }
  }
  // Der Ring bleibt bis zum Trichter frei. Am anderen Ende übernimmt
  // der schräge Bahnübergang den Rand und die Platten auf beiden Seiten.
  for(const k of [-1,1]) {
    let start=6
    const gaps=openings.filter(([side])=>!side||side===k).sort((a,b)=>a[1]-b[1])
    for(const [,a,b] of [...gaps,[k,591.5,591.5]]) {
      if(a>start) {
        sections(start,a,4,(s,t)=>{
          kerb(at(s,k*edge),at(t,k*edge))
          line(at(s,k*(edge-.15)),at(t,k*(edge-.15)),.103,0x575758)
        })
        // Ausserhalb des üblichen 1,55-m-Streifens auch den Schuh- und
        // Reifenkontakt des gemeinsamen Geh- und Velowegs berücksichtigen.
        if(k>0&&a>121) band(Math.max(start,121),a,edge,7.05,'#aaa79f','pavement')
      }
      start=Math.max(start,b)
    }
  }

  // Vortritt am Kreisel. Keine zweite Ringfahrbahn oder Wegweiser setzen.
  for(let i=0;i<5;i++) {
    const d=-.5-i*.77
    emit({p:[at(4.98,d-.31),at(4.98,d+.31),at(5.66,d)],color:white})
  }
  line(at(5.16),at(9.45,-.70))
  line(at(5.16),at(9.45,.70))
  band(0,length,-edge,edge,asphalt,'asphalt')
  bernrainInseln({at,owner,add,line,plot})

  // Die Leitlinie wechselt am Kurvenausgang sowie vor den Einmündungen
  // und weicht den drei Inseln aus. Vor dem Gleis folgt der Haltebalken.
  for(const [a,b] of [[19,37],[81,98],[208,226],[275,303],[378,394],[547,552],[582,591.5]])
    path(a,b)
  for(const [a,b,dash,gap] of [
    [37,61,3,4],[61,81,1.23,1.12],[98,178,3,4],[226,239,1.23,1.12],
    [239,275,3,4],[303,335,1.32,1.19],[365,378,1.23,1.12],
    [394,547,3,4]
  ]) for(let s=a;s<b;s+=dash+gap) path(s,Math.min(b,s+dash))
  for(let s=16;s<86;s+=5) path(s,s+2.35,2.89,.128,yellow)
  for(const s of [171,264,372,496]) legend('Weg',at(s,5.62),at(s+1,5.62))
  line(at(590,.1),at(590,edge-.19),.32)
  path(569.1,581,edge-.23,.135)
  // Vortritt auf dem Kurvenstück, Spitalhinweis vor der Klinik und
  // gemeinsamer Geh- und Veloweg nach der Schmittenstrasse.
  for(const [s,d,kind] of [[47,6.08,'vortritt'],[211,6.86,'spital'],[375,6.79,'weg']]) {
    const e=elevation(at(s,d),at(s,d-1))
    add(at(s,d),(b,lod)=>{
      if(lod===2) return
      const f=e.draw(b)
      f.pole(0,0,1.32,.043,2.64,0x939a97)
      if(kind==='vortritt') {
        f.box(0,0,2.46,.68,.083,.68,white,Math.PI/4)
        f.box(0,.048,2.46,.51,.02,.51,metal,Math.PI/4)
        f.box(0,.065,2.46,.475,.02,.475,yellow,Math.PI/4)
      } else if(kind==='spital') {
        f.box(0,0,2.47,.75,.086,.75,white)
        f.face(0,.054,2.47,.705,.705,0x185599)
        for(const k of [-1,1]) f.face(k*.151,.064,2.47,.106,.539,white)
        f.face(0,.064,2.47,.202,.088,white)
      }
    },[{p:e.rect(0,0,.104,.104),top:2.89}])
    if(kind==='weg') {
      const sign=e.label(0,0,2.5,.75,.91,'Fuss- und Veloweg','roadside')
      sign.labels[0].paint=wegweiser
      owner(sign.x,sign.z).signs.push(sign)
    }
  }
  // Die Schachtdeckel und Ablaufgitter nur in der Nähe zeichnen.
  for(let s=25;s<578;s+=27) {
    if(openings.some(([k,a,b])=>k>=0&&s>=a&&s<=b)) continue
    const e=elevation(at(s,4),at(s+1,4))
    add(at(s,4),(b,lod)=>{
      if(lod) return
      const f=e.draw(b)
      f.box(0,0,.001,.61,.26,.022,metal)
      for(let i=-2;i<=2;i++) f.box(i*.094,0,.015,.045,.21,.009,0x303738)
    })
    const [x,z]=at(s+9,-1.44)
    add([x,z],(b,lod)=>{
      if(lod) return
      b.pole(x,-.005,z,.288,.026,0x4b4c49)
      b.pole(x,.003,z,.247,.021,metal)
    })
  }
}

function wegweiser(c) {
  c.scale(512/80,1)
  c.fillStyle='#f8f7ec'
  c.fillRect(0,0,80,96)
  c.fillStyle='#165298'
  c.beginPath()
  c.arc(40,40,36,0,Math.PI*2)
  c.fill()
  c.strokeStyle='#fff'
  c.lineWidth=3.5
  c.lineCap='round'
  c.beginPath()
  c.arc(40,19,2.4,0,Math.PI*2)
  c.moveTo(40,25)
  c.lineTo(39,34)
  c.lineTo(32,41)
  c.moveTo(39,34)
  c.lineTo(46,41)
  c.moveTo(32,31)
  c.lineTo(40,25)
  c.lineTo(48,31)
  c.stroke()
  c.lineWidth=1.9
  c.beginPath()
  for(const x of [28,52]) {
    c.moveTo(x+7,60)
    c.arc(x,60,7,0,2*Math.PI)
  }
  c.moveTo(28,60)
  for(const [x,y] of [[35,51],[48,51],[39,60],[28,60]]) c.lineTo(x,y)
  c.moveTo(39,60)
  c.lineTo(34,48)
  c.moveTo(52,60)
  c.lineTo(47,47)
  c.lineTo(52,47)
  c.stroke()
}
