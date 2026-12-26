import { ShapeUtils, Vector2 } from 'three'
import { elevation, stairway } from './landmarks.js'
import { openings } from './bahnhofAccess.js'
import { clock, machine, bench, threshold, railSign, pavement } from './bahnhofPerrons.js'

const trim=0xf8f6ea,iron=0x394248,glass=0x74939c,grey=0x96958e,stone=0xcac7bd
const ochre=0xf2d494,tile=0x504b48,wood=0x704332,green=0x283e36

// Kartenschlüssel aus Anfangspunkt, Eckenzahl und Höhe. Bei den Dächern
// bleibt der Raum darunter offen. Der Inselperron gehört zu Emmishofen.
const plots=[
  [251.36,-182.71,5,12,'bahnhof',ochre,8.3],
  [219.31,-192.05,4,7,'westbau',ochre,4.9],
  [282.77,-184.21,9,5,'busdach',stone,4.48],
  [282.77,-184.21,3,5,'dachfuge',stone,4.48],
  [248.28,-194.3,4,5,'hausperron',stone,4.48],
  [284.99,-175.02,5,5,'zugang',stone,4.48],
  [221.58,-198.53,4,6,'gleisbau',ochre,5.7],
  [258.63,-182.07,6,6,'avec',ochre,3.85],
  [347.34,-126.56,14,21,'lang',0xeac6ac,20.6],
  [330.73,-130.21,25,30,'aroma',0xe6e9ef,29.6],
  [275.97,-145.48,4,18,'fensterhalle',0xf2ece7,9.8],
  [274.34,-145.84,4,16,'treppenhaus',0xefeae3,11.2],
  [214.32,-162.2,19,19,'hotel',0xffe38b,14.1],
  [250.46,-150.54,7,7,'saal',0xffe38b,6.7],
  [154.68,-179.38,8,17,'park31',0xd4ab94,13.45],
  [137.62,-185.03,4,15,'laeden',0xede1cd,11.67],
  [151.02,-180.9,4,8,'zwischenbau',0xf3f1e9,7.7],
  [418.37,-104.41,9,18,'altbau',0xb99776,14.2],
  [510.1,-204.1,25,15,'bandbau',0xa27768,14.6]
]

export function board(e,u,v,y,w,h,name,bg='#faf8ec',fg='#272c33',style='bold 73px Arial') {
  const sign=e.label(u,v,y,w,h,name,'roadside')
  sign.labels[0].paint=c=>{
    c.fillStyle=bg
    c.fillRect(0,0,512,96)
    if(name==='avec') {
      c.fillStyle='#af3075'
      c.fillRect(75,9,156,78)
      c.fillStyle='#6eac45'
      c.fillRect(231,9,206,78)
      c.font='italic bold 76px Arial'
      c.textAlign='center'
      c.scale(1.6,1)
      c.fillStyle='white'
      c.fillText('avec',159,73,196)
      return
    }
    const offset=name==='Kreuzlingen'?134:0
    if(offset) {
      c.fillStyle='#e51f2c'
      c.fillRect(0,0,offset,96)
      c.fillStyle='white'
      c.font='bold 87px Arial'
      c.fillText('↔',19,75,94)
      c.fillRect(57,21,8,59)
      c.fillRect(73,21,8,59)
    }
    c.textBaseline='middle'
    c.textAlign='center'
    c.fillStyle=fg
    c.font=style
    const ratio=5.33*h/w
    c.scale(ratio,1)
    c.fillText(name,(256+offset/2)/ratio,52,(490-offset)/ratio)
  }
  return sign
}

function pane(f,x,y,w,h,lod,shutters=0,d=.04) {
  f.face(x,d,y,w+.16,h+.18,trim)
  f.face(x,d+.02,y,w,h,glass,true)
  if(lod===2) return
  if(shutters) for(const side of [-1,1])
    f.face(x+side*(w*.72+.13),d+.04,y,w*.43,h+.1,shutters)
  if(lod) return
  f.face(x,d+.04,y,.056,h,trim)
  f.face(x,d+.05,y+h*.23,w,.054,trim)
  f.box(x,d,y-h/2-.1,w+.27,.31,.11,stone)
}

// Traufe, Stirndreiecke und zwei Dachflächen im System der Fassadenkante.
function roof(f,w,d,y,h,wall,hip=0,cover=tile) {
  const l=-.51,r=w+.51
  const vertices=[[l,.63,y],[r,.63,y],[r,-d-.63,y],[l,-d-.63,y],
    [l+hip,-d/2,h],[r-hip,-d/2,h]]
  const indices=[0,5,1,0,4,5,3,2,5,3,5,4]
  if(hip) indices.push(0,3,4,1,5,2)
  else for(const x of [0,w]) {
    const pts=[[x,.63,y],[x,-d-.63,y],[x,-d/2,h]]
    f.surface(pts,[0,1,2],wall,x===w)
  }
  for(const reverse of [false,true]) f.surface(vertices,indices,cover,reverse)
  f.box(w/2,-d/2,y-.025,w+1,d+1.23,.077,0x6d6258)
  for(const v of [.59,-d-.59]) f.box(w/2,v,y,w+1.08,.15,.19,iron)
  f.box(w/2,-d/2,h,w+1.11-2*hip,.19,.14,cover)
}

function arch(f,u,base,width,colour) {
  for(const [r,d,c] of [[width/2,.09,trim],[width/2-.13,.12,colour]]) {
    f.face(u,d,(base+.68)/2,2*r,base-.65,c)
    for(let i=0;i<10;i++) {
      const pt=j=>[u+r*Math.cos(j*Math.PI/10),d,base+r*Math.sin(j*Math.PI/10)]
      f.surface([[u,d,base],pt(i+1),pt(i)],[0,1,2],c)
    }
  }
  f.face(u,.145,base,width-.2,.1,trim)
  f.face(u,.15,base-.83,.08,1.73,trim)
}

function canopy(site,p,frame) {
  const {id,solids,labels}=site
  const underside=p.map(([x,z])=>[x,4.48,z])
  const triangles=ShapeUtils.triangulateShape(p.map(([x,z])=>new Vector2(x,z)),[]).flat()
  site.base=4.48
  const bus=id==='busdach',access=id==='zugang',home=id==='hausperron'
  const opening=openings.find(q=>q.id===(access?'platz':'haus'))
  const posts=[],seats=[],lights=[]
  const block=(s,v,w,d,h)=>solids.push({p:frame.rect(s,v,w,d),top:h,local:h<2})
  const sign=(s,v,text,w=1.18)=>{
    railSign(labels,elevation(frame.point(s,v),frame.point(s,v+1)),3.18,w,.54,text)
    solids.push({p:frame.rect(s,v,.1,w),base:2.91,top:3.45})
    lights.push([s,v])
  }
  if(access) {
    block(156.85,13.53,20.82,1.16,4.48)
    sign(opening.top+.41,15.33,'↓  2 / 3',1.82)
  }
  if(home||bus) {
    for(let s=home?109:146;s<(home?142:240);s+=9) {
      for(const v of bus&&s<=173?[18.79,23.84]:[22.4]) {
        posts.push([s,v])
        block(s,v,.34,.34,4.5)
      }
      if(s%18===2&&s>173) {
        seats.push(s)
        block(s,21,2.84,.58,.94)
      }
    }
    if(bus) {
      sign(opening.top-1,22,'↓  2 / 3',1.93)
      sign(186,25.4,'C 1')
      sign(148,25.4,'C 1')
    } else sign(125,25.4,'B 1')
  }
  const ticket=bus?machine(site,elevation(frame.point(172.1,23.25),frame.point(171.1,23.25)),0):null
  return function* (b,house,lod) {
    b.prism(p,4.48,access?4.69:5,access?iron:0xbfc7c8,access?0xa8cfce:0x8c9496)
    b.triangles(underside,triangles,access?0xd7f0ed:bus?0xd3a66b:0xbcbcb4)
    const f=frame.draw(b)
    if(home||bus) {
      const start=home?105.6:141.7,end=home?141.6:240
      f.box((start+end)/2,home?20.71:18.48,4.74,end-start,.15,.39,trim)
      if(!lod&&bus) for(let i=1;i<38;i++)
        f.box(190.85,18.86+i*.198,4.474,98.3,.014,.018,0xa47d53)
      for(const [s,v] of posts) {
        f.pole(s,v,2.24,.157,4.48,iron)
        if(!lod) f.pole(s,v,.109,.177,.218,grey)
      }
      if(lod<2) for(const [s,v] of lights)
        f.box(s,v,3.96,.063,.076,1.04,iron)
      for(let s=home?109:146;s<end;s+=9) {
        if(!bus) f.box(s,23.8,4.38,.22,6.12,.24,grey)
        if(lod<2) {
          for(const v of [home?21.56:20.31,25.4]) {
            f.box(s+2.9,v,4.28,2.83,.16,.13,grey)
            f.box(s+2.9,v,4.196,2.77,.137,.048,0xfff7db)
            if(!lod) for(const i of [-1,1]) f.box(s+2.9+i,v,4.38,.04,.04,.221,iron)
          }
          if(s===173||s===218) for(const d of [-1,1])
            clock(elevation(frame.point(s,20.74),frame.point(s,20.74+d)).draw(b),0,0,3.51)
        }
        yield
      }
      const floor=b.positions.length
      for(const s of seats) bench(f,s,21,0,lod)
      if(bus) {
        const {west,east,v,w}=opening
        for(const bounds of [[138.95,west,18.48,24.2],[west,east,18.48,v-w],
          [west,east,v+w,24.2],[east,222,18.48,24.2]])
          pavement(b,frame,bounds,.016,26.9)
        f.surface([[138.95,19.36,.029],[222,19.36,.029],[222,19.64,.029],[138.95,19.64,.029]],
          [0,1,2,0,2,3],trim)
      }
      b.groundFrom(floor)
      if(ticket) {
        threshold(b,frame,opening)
        ticket(b,lod)
      }
    }
    if(!access) return
    // Die Glasfelder stehen in sechs offenen, quer geteilten Rahmen.
    // Über den beiden Treppenläufen reichen nur die Hängelampen hinab.
    const pitch=20.64/6
    for(let i=0;i<=6;i++) {
      const s=146.48+i*pitch
      f.box(s,13.55,2.24,.156,1.32,4.48,iron)
      f.box(s,15.85,4.37,.167,5.99,.227,iron)
      f.box(s,15.79,4.704,.138,5.99,.067,iron)
      if(i===6) continue
      f.box(s+.96,13.43,2.36,1.75,.084,3.91,0xb2ded9)
      f.box(s+1.85,13.43,2.38,.09,.152,4.12,iron)
      if(lod<2) {
        f.box(s+pitch/2,15.85,4.415,.087,5.97,.129,iron)
        if(!lod) for(const sign of [-1,1])
          f.box(s+2.61,13.42,2.36,.015,.022,4.12,grey,sign*.337)
        if(i<4) {
          f.pole(s+pitch/2,16.15,4.082,.019,.72,iron)
          f.oval(s+pitch/2,16.15,3.756,.22,.16,.22,grey)
          f.pole(s+pitch/2,16.15,3.633,.201,.066,0xfff8df)
        }
      }
    }
    for(const v of [12.96,18.67]) f.box(156.8,v,4.34,20.79,.14,.29,iron)
    if(lod<2) for(const [s,v] of lights) f.box(s,v,3.94,.07,.07,1.04,iron)
    const start=b.positions.length
    f.box(156.83,13.53,.19,20.9,1.16,.38,stone)
    f.box(156.83,13.53,.409,20.9,1.19,.063,iron)
    b.groundFrom(start)
    threshold(b,frame,opening)
  }
}

function station(site,edges,annex) {
  const {solids,labels}=site
  const e=edges[annex?2:3],end=edges[annex?1:2],w=e.length
  const depth=end.length,y=annex?4.9:8.3
  if(!annex) {
    labels.push(board(e,20.8,.19,4.24,4.6,.75,'Kreuzlingen','#183b83','white'),
      board(e,3.1,.18,3.89,2.33,.82,'avec','#fffaf4','#c52233'),
      board(end,depth-2,.16,3.64,2.19,.7,'avec','#fffaf4','#c52233'),
      board(end,depth-2,.76,2.13,1.08,.22,'Selecta','#fffcf1','#c52233'))
    labels.at(-1).local=true
    solids.push({p:end.rect(depth-1.52,.36,2.18,.76),top:2.24,local:true},
      {p:e.rect(w/2,.6,10.6,1.31),base:4.05,top:8.3})
  }
  return function* (b,house,lod) {
    const f=e.draw(b)
    roof(f,w,depth,y,site.top,ochre,0,annex?0x935845:0xab5845)
    for(const edge of [e,...(annex?[edges[0]]:[elevation(edges[1].point(edges[1].length,0),edges[0].point(0,0))])]) {
      const front=edge.draw(b)
      front.box(w/2,.02,.24,w,.12,.48,grey)
      if(annex) {
        for(let j=0;j<12;j++) pane(front,1.9+j*2.67,2.36,1.18,2.37,lod)
      } else {
        for(const u of [1.65,4.65,19.55,22.55]) pane(front,u,6.36,1.2,1.85,lod,green)
        for(let i=0;i<4;i++) {
          const u=w/2-3.81+i*2.54
          pane(front,u,2.01,2.15,3.47,lod)
          pane(front,u,5.99,1.72,2.97,lod)
        }
        for(const u of [1.7,4.1,18.8,21,22.8]) front.face(u,.064,2.4,.81,.87,0xbbaa82)
      }
      yield
    }
    if(annex) return
    // Die vier Schleppgauben öffnen sich zur Bahnhofstrasse.
    for(const u of [4.6,9.55,14.5,19.45]) {
      f.box(u,-2.72,9.94,1.93,2.81,1.38,0x864435)
      pane(f,u,9.97,1.24,.85,lod,0,-1.29)
      const cap=[[u-1.11,-1.09,10.63],[u+1.11,-1.09,10.63],
        [u+1.11,-5.31,11.37],[u-1.11,-5.31,11.37]]
      for(const reverse of [false,true]) f.surface(cap,[0,1,2,0,2,3],0x984f40,reverse)
      f.box(u,-1.09,10.64,2.26,.12,.091,wood)
    }
    for(const u of [1.3,21.76]) {
      f.box(u,-5.72,11.69,.64,.79,1.81,0xba8f73)
      f.box(u,-5.72,12.57,.74,.91,.13,iron)
    }
    f.box(w/2,.56,4.14,10.8,1.35,.22,stone)
    for(const u of [6.9,w/2,w-6.9]) f.box(u,1.09,6.18,.15,.16,4.15,wood)
    f.box(w/2,.87,8.28,10.95,.95,.19,wood)
    for(const h of [4.35,5.34]) f.box(w/2,1.18,h,10.6,.1,.1,wood)
    if(!lod) for(let i=0;i<75;i++) f.box(6.93+i*.14,1.18,4.83,.064,.074,1.03,wood)
    else f.box(w/2,1.18,4.77,10.6,.08,.84,wood)
    for(const edge of [end,edges[4]]) {
      const g=edge.draw(b)
      for(const u of [2.35,6.3,10.25]) pane(g,u,6.29,1.27,1.84,lod,green)
      pane(g,depth/2,9.55,.97,1.34,lod)
      pane(g,6,1.58,4.8,3.07,lod)
      for(const u of [.16,depth-.16]) g.pole(u,.11,4.16,.078,8.32,iron)
    }
    const g=end.draw(b)
    const vending=b.positions.length
    g.box(depth-.89,.43,.71,.74,.78,1.42,0xffc416)
    g.face(depth-.89,.84,1.14,.54,.12,iron)
    g.box(depth-2,.39,1.12,1.16,.7,2.24,iron)
    g.face(depth-2,.76,1.24,.87,1.19,0x1c303d)
    if(!lod) for(let i=0;i<4;i++) for(let j=0;j<5;j++)
      g.face(depth-2.33+i*.21,.78,.85+j*.2,.14,.15,[0xe34639,trim,0xffc246,0x5494aa][(i+j)%4])
    b.groundFrom(vending)
  }
}

function hotel(site,edges,frame) {
  const e=edges[2],corner=frame.point(115,-14),{solids,labels}=site
  const arc=r=>Array.from({length:16},(_,i)=>frame.point(115+r*Math.cos(i*Math.PI/8),-14+r*Math.sin(i*Math.PI/8)))
  const bay=elevation(frame.point(115,-14),frame.point(116,-15))
  solids.push({p:arc(3.42),top:14.3})
  const flight=stairway(solids,bay,4,i=>[0,3.16+i*.38,3.45,.42,(4-i)*.16])
  labels.push(board(e,4,.15,10.1,3.27,.94,'Hotel','#ffe18c','#695333','bold 79px Georgia'),
    board(bay,0,3.51,4.13,4.36,.61,'RESTAURANT','#ffdf89','#904534','bold 76px Georgia'))
  return function* (b,house,lod) {
    const f=e.draw(b)
    roof(f,17.35,12,14.1,18.4,0xffe38b,3.7)
    roof(edges[0].draw(b),16.6,12,15.7,18.7,0xe5e4dc,3.2)
    edges[0].draw(b).box(8.3,-6,14.82,16.6,12,1.52,0xe5e4dc)
    const side=elevation(frame.point(117,-14),frame.point(124,-30))
    roof(side.draw(b),16,12,14.1,18.4,0xffe38b,3)
    // 16:36:07, bisher fensterlose Rückseite zur Nationalstrasse.
    const rear=edges[8].draw(b),w=edges[8].length
    const clay=0xa45942
    for(const i of [8,9]) {
      const wall=edges[i].draw(b)
      for(const x of [2.14,6.41]) for(const y of [2.44,5.98,9.12,12.29])
        pane(wall,x,y,1.23,1.83,lod,0xa29d90)
    }
    const wing=edges[6].draw(b)
    arch(wing,2.73,2.66,1.88,wood)
    for(const h of [5.98,9.12,12.29]) pane(wing,2.4,h,1.31,1.83,lod,0xa29d90)
    rear.surface([[0,0,14.1],[w/2,0,18.5],[w,0,14.1]],[0,1,2],0xffe38b)
    for(const x of [-.47,w+.47]) {
      const vertices=[[x,.55,14.1],[x,-7.65,14.1],[w/2,-7.65,18.5],[w/2,.55,18.5]]
      for(const reverse of [false,true]) rear.surface(vertices,[0,1,2,0,2,3],clay,reverse)
    }
    pane(rear,w/2,15.42,1.41,1.69,lod,0xaba498)
    const dormer=edges[7].draw(b)
    dormer.box(.47,-1.12,15.14,1.96,2.62,2.17,clay)
    dormer.box(.47,-1.06,16.21,2.18,2.78,.18,clay)
    pane(dormer,.47,15.13,1.29,1.43,lod,0,.22)
    for(const a of [e,edges[3],edges[5]]) {
      const g=a.draw(b)
      g.box(a.length/2,.005,.94,a.length,.13,1.89,grey)
      for(let x=1.68;x<a.length-1;x+=3.24) {
        arch(g,x,2.47,2.22,iron)
        for(const h of [5.98,9.12,12.29]) pane(g,x,h,1.26,1.97,lod,0xb0ada2)
      }
      yield
    }
    const modern=edges[0].draw(b)
    modern.box(8.3,0,8.1,16.6,.24,15.2,0xe2dfd4)
    for(let x=1.58;x<16;x+=3.22) {
      pane(modern,x,1.6,3.02,3.01,lod,0,.16)
      for(let y=5;y<15;y+=3.02) pane(modern,x,y,2.25,1.46,lod,0,.16)
    }
    modern.box(8.3,.57,3.44,16.7,1.3,.31,iron)
    for(const x of [3.4,9.4]) {
      f.box(x,-1.61,15.02,3.3,3.7,1.95,tile)
      f.box(x,-1.61,16,3.62,3.95,.17,iron)
      pane(f,x,15.1,2.11,1.27,lod,0,.26)
    }
    const p=arc(3.42)
    b.prism(arc(3.09),0,3.75,0xf7d887,grey)
    b.prism(p,3.7,14.3,0xffe38b,tile)
    for(let i=0;i<16;i++) {
      const a=p[i],c=p[(i+1)%16]
      const g=elevation(c,a).draw(b)
      if(i<=6||i>=14) for(const y of [5.95,9.08,12.26]) pane(g,.67,y,1.09,1.84,lod)
      const pt=([x,z],h)=>[x,h,z]
      b.triangles([pt(a,14.3),pt(c,14.3),pt(corner,19)],[0,1,2],tile)
    }
    const door=bay.draw(b)
    flight(door,0x79756f)
    arch(elevation(bay.point(0,3.1),bay.point(1,3.1)).draw(b),0,2.74,1.66,wood)
  }
}

function shops(site,edges) {
  const lang=site.id==='lang',e=edges[lang?2:0],w=e.length
  if(lang) {
    site.labels.push(board(e,26,.4,3.26,4.41,.52,'Marc Lang','#2e3737','#ffde47'))
    site.solids.push({p:e.rect(21.86,.34,3.13,.7),top:1.125,local:true},{p:e.rect(30.74,.34,4.21,.7),top:1.125,local:true})
  } else {
    site.labels.push(board(e,3.2,.43,3.23,5.17,.57,'PIZZERIA AROMA','#fbf4e5','#b12c27'),
      board(e,10.41,.27,2.08,3.27,.51,'Café / Bar','#37474b','#ffeabe','italic 70px Georgia'),
      board(e,6.74,.39,2.5,.37,.27,'27','#214579','white'))
  }
  return function* (b,house,lod) {
    const f=e.draw(b)
    f.box(w/2,.01,1.89,w,.32,3.78,lang?0x393638:0x797b7b)
    f.box(w/2,.25,3.74,w,.74,.17,stone)
    const count=lang?14:4,step=w/count
    for(let i=0;i<count;i++) {
      const x=(i+.5)*step
      pane(f,x,1.61,step-.43,2.79,lod,0,.19)
      if(!lod) {
        f.box(x-step*.49,.18,1.84,.29,.35,3.68,lang?0x383237:grey)
        f.face(x,.22,3.3,step-.52,.47,iron)
      }
      yield
    }
    // Türflügel zwischen den Schaufenstern, mit Aluprofilen und Griffen.
    for(const x of lang?[11.53,26.74,45.97]:[6.89]) {
      f.box(x,.32,1.48,2.36,.12,2.95,stone)
      for(const side of [-1,1]) {
        f.face(x+side*.553,.395,1.51,1.04,2.69,0x49606a,true)
        if(!lod) f.box(x+side*.163,.46,1.16,.04,.076,.48,trim)
      }
    }
    if(!lang) {
      for(const [u,c] of [[1.5,0xb64935],[4.8,0x436743]]) f.box(u,.28,2.59,2.74,.09,.23,c)
      return
    }
    if(lod===2) return
    const appliances=b.positions.length
    for(let i=0;i<7;i++) {
      const x=[20.78,21.85,22.92,29.14,30.21,31.28,32.35][i]
      f.box(x,.36,.56,.89,.59,1.13,i%3?trim:0xb6babe)
      f.face(x,.67,.99,.72,.12,grey)
      f.face(x+.22,.68,.98,.12,.09,iron)
      if(!lod) porthole(f,x,.69,.48,.31)
    }
    b.groundFrom(appliances)
    f.box(26,.16,4.53,1.16,.36,1.32,trim)
    porthole(f,26,.38,4.41,.36)
    f.box(25.09,.31,5.24,.47,.22,.98,0xed803c,.52)
    f.box(25.6,.35,4.97,.89,.2,.28,0x256175,.4)
    f.box(25.86,.35,4.53,.27,.23,.87,0x256175)
    f.oval(25.24,.36,5.89,.24,.21,.22,0xc9835a)
    f.box(24.58,.31,4.84,.13,.19,.91,wood,-.6)
  }
}

function porthole(f,x,d,y,r) {
  for(let i=0;i<12;i++) {
    const pt=j=>[x+r*Math.cos(j*Math.PI/6),d,y+r*Math.sin(j*Math.PI/6)]
    f.surface([[x,d,y],pt(i+1),pt(i)],[0,1,2],iron)
  }
}

function rows(site,edges,y) {
  const {id}=site,e=edges[0],w=e.length
  if(id==='avec') {
    site.solids.push({p:edges[1].rect(5.1,.19,2.56,.46),top:3.06},
      {p:edges[1].rect(5.1,.04,10.13,.28),top:3.85})
    for(const x of [1.29,8.86]) site.labels.push(board(edges[1],x,.352,3.48,2.03,.61,'avec'))
    site.labels.push(board(edges[1],5.1,.41,2.62,1.37,.41,'avec'))
  }
  const stair=id==='treppenhaus'?stairway(site.solids,edges[3],4,
    j=>[5.24,.31+j*.37,3.68+.81*j,j?.38:.63,.16*(4-j)]):null
  if(stair) site.solids.push({p:edges[3].rect(5.24,.81,4.92,1.71),base:4,top:4.19})
  if(id==='laeden') for(const h of [4.19,7.38])
    site.solids.push({p:e.rect(w/2,.66,9.5,1.42),base:h-.17,top:h+1})
  if(id==='park31') {
    site.labels.push(board(e,27,2.75,2.68,1.82,.53,'Park31','#887f79','white'))
    site.labels.at(-1).local=true
    site.solids.push({p:e.rect(23,2.96,33,.27),top:.6625,local:true},{p:e.rect(27,2.63,1.89,.29),top:3,local:true})
  }
  return function* (b,house,lod) {
    // Portal gegenüber dem kleinen Hotelsaal. Breite und Höhe jeder
    // Stufe stammen aus demselben Profil wie die begehbare Fläche.
    if(stair) {
      const f=edges[3].draw(b),x=5.24
      stair(f,0x898784)
      for(const h of [2.51,6.04,9.17]) pane(edges[2].draw(b),.83,h,1.02,1.84,lod)
      f.box(x,.12,2.34,2.71,.33,3.55,stone)
      f.face(x,.31,2.27,2.22,3.12,iron,true)
      f.box(x,.81,4.05,4.92,1.71,.14,trim)
      f.box(x,.81,4.16,4.97,1.74,.074,iron)
      for(const a of [-1,1]) {
        f.box(x+a*1.69,.23,2.94,.24,.39,.43,trim)
        f.box(x+a*.81,.34,2.29,.073,.1,2.89,trim)
        f.face(x+a*1.82,.16,1.94,.63,.16,grey)
        if(!lod) f.box(x+a*1.66,.167,1.34,1.08,.081,.069,iron,a*.47)
      }
      for(const h of [1.36,2.34,3.19]) f.face(x,.39,h,2.19,.071,trim)
      for(const u of [x-1.14,x,x+1.14]) pane(f,u,6.23,.92,2.69,lod)
    }
    if(id==='saal') for(const i of [1,2]) {
      const f=edges[i].draw(b),w=edges[i].length,n=Math.round(w/2.26)
      f.box(w/2,.041,2.38,w,.19,2.87,iron)
      for(let j=0;j<n;j++) pane(f,(j+.5)*w/n,2.34,w/n-.16,2.57,lod,0,.135)
      f.box(w/2,.13,3.89,w,.46,.19,stone)
    }
    if(id==='park31') {
      const f=e.draw(b)
      roof(f,w,10.8,y,17,0xd4ab94,3.9)
      for(const x of [6,15,24,33]) {
        f.box(x,-1.53,14.28,2.39,3.64,1.96,tile)
        pane(f,x,14.45,1.64,1.14,lod,0,.34)
        f.box(x,-1.53,15.3,2.8,3.93,.16,iron)
      }
      for(let x=0;x<=w;x+=w/11) f.box(x,.06,6.71,.48,.27,13.42,0xf6e3c9)
      const outside=b.positions.length
      f.box(23,2.96,.31,33,.27,.62,0xefd5bf)
      f.box(23,2.96,.62,33,.34,.085,grey)
      f.box(27,2.6,1.54,1.89,.18,2.95,grey)
      for(let i=0;i<6;i++) for(const j of [-1,1]) f.face(27+j*.44,2.71,.7+i*.29,.82,.24,(j+i)%3?trim:0x7a9299)
      if(lod<2) for(let x=7;x<39;x+=1.42) {
        f.foliage(x,1.54,.49,.78,.56+.48*Math.sin(x)**2,.81,0x47613a)
        if(!lod) for(let j=0;j<4;j++) f.foliage(x+j*.21,2.16,.94+.13*Math.cos(x+j),.09,.09,.09,j%2?trim:0xeb8871,'flower')
      }
      b.groundFrom(outside)
    }
    if(id==='laeden') {
      const f=e.draw(b)
      roof(f,w,14,y,15,0xede1cd,4.4)
      for(const h of [4.19,7.38]) {
        f.box(w/2,.65,h,9.5,1.45,.2,stone)
        f.box(w/2,1.31,h+.99,9.5,.07,.085,iron)
        if(!lod) for(let x=2.31;x<11.8;x+=.18) f.box(x,1.31,h+.53,.038,.042,.91,iron)
        else f.box(w/2,1.31,h+.53,9.5,.074,.91,grey)
      }
    }
    if(id==='avec') {
      const f=edges[1].draw(b)
      f.box(5.1,.06,1.86,10.11,.17,3.72,iron)
      f.box(5.1,.16,3.51,10.26,.31,.762,0xc2c2be)
      for(let i=0;i<4;i++) {
        const x=1.31+i*2.54
        pane(f,x,1.612,2.33,2.87,lod,0,.16)
        f.face(x,.218,2.91,2.27,.143,0xffe8ad)
        f.face(x,.222,.567,2.3,.67,i<2?0x85b349:0xb03780)
        if(!lod) for(let j=-3;j<=3;j++) for(let k=0;k<3;k++) {
          const color=[0xdaba68,0xb66c5f,0xabb679,trim][(i+j+k+4)%4]
          f.face(x+j*.318,.212,1.16+k*.415,.238,.307,color)
        }
      }
      f.box(5.1,.267,1.53,2.56,.18,3.06,iron)
      for(const x of [4.5,5.7]) {
        f.face(x,.37,1.536,1.13,2.87,0xc2b796,true)
        f.face(x,.383,.564,1.12,.68,x<5?0x85b349:0xb03780)
        f.box(x,.412,1.17,.61,.073,.058,trim)
      }
    }
    if(id==='altbau') roof(e.draw(b),w,13.4,y,18,0xb99776,5.6)
    const hall=id==='fensterhalle',band=id==='bandbau'
    for(const edge of edges) {
      const g=edge.draw(b),length=edge.length
      if(length<3||id==='avec'&&edge===edges[1]) continue
      const n=Math.max(1,Math.round(length/(id==='park31'?3.62:3.24)))
      const start=id==='lang'||id==='aroma'?5.66:hall?3.38:id==='altbau'?4.9:2.51
      g.box(length/2,0,.46,length,.13,.91,hall?iron:grey)
      for(let h=start;h<y-1;h+=hall?4:3.22) {
        if(band) g.box(length/2,.02,h-1.25,length,.21,.34,stone)
        if(id==='altbau') g.box(length/2,.05,h-1.28,length,.23,.24,0xe4cfa8)
        for(let i=0;i<n;i++) {
          const x=length*(i+.5)/n
          if(stair&&edge===edges[3]&&h<8&&Math.abs(x-5.24)<2.77) continue
          if(id==='saal'&&(edge===edges[1]||edge===edges[2])&&h<4) continue
          if(hall) {
            pane(g,x,h,2.14,2.53,lod)
            if(!lod) for(let j=-4;j<=4;j++) {
              g.face(x+.219*j,.13,h,.037,2.52,iron)
              g.face(x,.135,h+j*.25,2.17,.025,iron)
            }
          } else if(id==='altbau') arch(g,x,h+.41,1.84,iron)
          else pane(g,x,h,band?2.6:id==='lang'?1.84:1.53,band?2.07:1.69,lod,id==='laeden'&&h>3?0x963e36:0)
        }
        yield
      }
    }
  }
}

export function bahnhofFacades(buildings,project,{frame}) {
  const candidates=new Map(buildings.map(b=>[String([...b.p[0],b.p.length,b.h]),b]))
  for(const [x,z,n,h,id,wall,y] of plots) {
    const house=candidates.get(String([...project([x,z]),n,h]))
    if(!house||house.site||house.frontage) throw Error('Bahnhofstrasse prüfen bei '+id)
    const p=house.p,edges=p.map((pt,i)=>elevation(pt,p[(i+1)%n]))
    const site=house.frontage={street:'Bahnhofstrasse',id,top:h,solids:[],labels:[]}
    if(h===5) {
      site.draw=canopy(site,p,frame)
      continue
    }
    const special=id==='bahnhof'||id==='westbau'?station(site,edges,id==='westbau'):
      id==='hotel'?hotel(site,edges,frame):null
    const front=id==='lang'||id==='aroma'?shops(site,edges):null
    const windows=special??rows(site,edges,y)
    const flat=!special&&id!=='park31'&&id!=='altbau'&&id!=='laeden'
    if(flat) site.top=y+.3
    site.draw=function* (b,building,lod) {
      const start=b.positions.length
      b.prism(p,-.06,y,wall,tile)
      b.plasterFrom(start)
      if(flat) b.prism(p,y,y+.3,grey,iron)
      yield* windows(b,house,lod)
      if(front) yield* front(b,house,lod)
    }
  }
}
