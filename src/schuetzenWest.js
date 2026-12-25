import { elevation, stairway, survey } from './landmarks.js'
import { pane, sheet, sign } from './hauptFacades.js'

export { westGardens } from './schuetzenWestGardens.js'

const plaster=0xebe8dc,light=0xf4f4f1,concrete=0xb2afa6,iron=0x34393d
const zinc=0x899598,glass=0x516879,slate=0x504945,metal=0xabb7b8
const putty=0xb8ae98,stone=0xc8bfac,pink=0xdeaba9

// Östlich der Grundstücke mit CityGML sind die Vorlagen generalisierte
// Kartenpolygone. Den langen Bau nicht mit seinen Anbauten zusammenlegen.
// Traufen und Fensterteilungen sind Schätzungen aus 18:51:56–18:53:09.
const factory=[
  [92.14,147.55,19,20,'amcor',11.65,18.8,putty],
  [90.2,150.81,7,21,'amcorTurm',19.1,19.3,0x978b82],
  [91.36,148.78,5,10,'amcorSchacht',9.77,10,zinc],
  [78.48,149.86,42,8,'amcorTechnik',7.8,8,0x808888],
  [78.57,153.88,10,19,'amcorSilo',18.75,19,0xc2d3d7],
  [75.06,159.18,10,19,'amcorSiloSued',18.75,19,0xaabfc2],
  [25.81,119.67,10,15,'amcorBuero',12.37,12.55,0xc3bda9]
]
const surveyed={
  665357:['finkenNord',pink,iron,block],
  665356:['finkenHof',pink,iron,block],
  664884:['gartentor',0xf2ebd4,slate,villa],
  191689844:['minervaBeige',0xe2c8a5,iron,flats]
}

export function schuetzenWest(buildings,project) {
  const keys=new Map(factory.map(([x,z,n,h,...spec])=>[[...project([x,z]),n,h].join(),spec]))
  for(const house of buildings) {
    if(house.site||house.frontage) continue
    const {p,h,egid}=house
    const measured=house.v&&surveyed[egid]
    const data=!house.v&&keys.get([...p[0],p.length,h].join())
    if(!measured&&!data) continue
    const [id,color,tile,draw]=measured||[data[0],data[3],slate,industry]
    const site={id,street:'Schützenstrasse',top:measured?h:data[2],solids:[],labels:[]}
    const tasks=[]
    const edge=(a,b=(a+1)%p.length)=>elevation(p[a],p[b])
    function wall(e,fn) {
      tasks.push((batch,lod)=>fn(e.draw(batch),e.length,lod,batch))
    }
    function solid(e,u,v,w,d,base,top) {
      site.solids.push({p:e.rect(u,v,w,d),base,top})
    }
    function stairs(e,u,w,n,rise) {
      const flight=stairway(site.solids,e,n,i=>[u,i?.76+.31*i:.45,w,i?.317:.92,(n-i)*rise])
      wall(e,(f,width,lod)=>flight(f,concrete,step=>{
        if(lod===2) return
        for(const side of [-1,1]) {
          const x=u+side*(w/2-.064)
          f.box(x,step.v,step.top+.46,.05,.055,.92,iron)
          f.box(x,step.v,step.top+.96,.066,step.d,.057,iron)
        }
      }))
    }
    const eave=data?.[1]
    draw({edge,site,p,id,wall,solid,stairs,eave})
    site.extent=p.concat(...site.solids.map(s=>s.p))
    site.draw=function* (b,building,lod) {
      const start=b.positions.length
      if(measured) survey(b,building,color,tile)
      else b.prism(site.footprint??p,-.07,eave,color,tile)
      b.plasterFrom(start)
      if(!measured&&id!=='amcor') b.prism(p,eave,site.top,zinc,slate)
      yield
      for(const task of tasks) {task(b,lod);yield}
    }
    house.frontage=site
  }
}

// Ein Blechbogen mit Rücklauf in die Dachfläche. Beim Werk ist das
// Bogenfeld verglast, bei der Villa schliesst es über einem Fenster ab.
function hood(f,x,v,y,r,h,lod,house=false) {
  const n=lod?6:10
  const color=house?0x946d53:stone
  const point=(i,d,k=1)=>[x+r*k*Math.cos(i*Math.PI/n),v+d,y+h*k*Math.sin(i*Math.PI/n)]
  for(let i=0;i<n;i++) {
    const a=point(i,0),b=point(i+1,0)
    sheet(f,[a,b,point(i+1,-3.42),point(i,-3.42)],house?0x6b5145:0x809999)
    sheet(f,[a,b,[x,v,y]],house?0xb28c6a:0x738b9f)
    if(lod!==2) sheet(f,[point(i,.025),point(i+1,.025),point(i+1,.025,.83),point(i,.025,.83)],color)
  }
  f.box(x,v+.03,y,2*r+.11,.22,.14,color)
  if(!house&&lod!==2) for(const j of [-.5,0,.5]) {
    const height=h*.84*Math.sqrt(1-j*j)
    f.face(x+j*r*.83,v+.048,y+height/2,.066,height,light)
  }
}

function industry(ctx) {
  const {id,edge,wall,eave}=ctx
  if(id==='amcor') return historicWorks(ctx)
  if(id==='amcorBuero') return office(ctx)
  if(id==='amcorTechnik') return services(ctx)
  if(id.startsWith('amcorSilo')) {
    // Die grossen Behälter sind bereits als eigene Zehnecke kartiert.
    for(let i=0;i<10;i++) wall(edge(i),(f,w,lod)=>{
      if(lod===2) return
      for(const y of [12.4,15.57,eave-.08]) f.face(w/2,.028,y,w,.099,iron)
      if(!lod) f.face(0,.057,14.5,.073,8,zinc)
    })
  } else wall(edge(0),(f,w,lod)=>{
    f.box(w/2,.08,eave-.27,w+.35,.38,.39,metal)
    if(lod===2) return
    f.face(w/2,.07,eave-1.53,w*.72,1.31,iron)
    if(!lod) for(let j=0;j<7;j++) f.face(w/2,.085,eave-.94-j*.18,w*.74,.087,zinc)
  })
}

function historicWorks({p,site,edge,wall,solid,eave}) {
  const front=edge(0),side=edge(5)
  // Beide Tangenten des abgerundeten Eckstücks enden auf den
  // Vermessungspunkten. Die Kollision verwendet dieselben sechs Sehnen.
  const arc=Array.from({length:7},(_,i)=>{
    const t=i/6,u=1-t
    return p[1].map((a,j)=>a*u*u*u+3*front.point(front.length+3.57,0)[j]*u*u*t+
      3*side.point(-3.31,0)[j]*u*t*t+p[5][j]*t*t*t)
  })
  site.footprint=[p[0],...arc,...p.slice(6)]
  const bend=arc.slice(1).map((q,i)=>elevation(arc[i],q))
  const corner=elevation(arc[2],arc[4])
  const x=corner.length/2
  solid(corner,x,2.53,1.81,.26,0,4.76)
  sign(site,corner,x,2.72,4.23,1.56,.43,'amcor','#f4f6f7','#20415a','italic bold 76px Arial')
  wall(corner,(f,w,lod)=>{
    for(const a of [-1,1]) f.box(x+a*.84,2.53,2.22,.147,.26,5.07,light)
    f.box(x,2.53,3.56,1.63,.32,2.24,metal)
    f.face(x,2.707,4.17,1.65,1.18,light)
    if(lod<2) f.face(x,2.73,4.54,.47,.055,0x35788d)
  })
  // Durchgehendes Walmdach mit zwei Firsten. Alle Dreiecke am Bogen
  // treffen am selben Firstpunkt zusammen, auch in der Fernansicht.
  wall(front,(f,w,lod,b)=>{
    const peak=site.top,high=pt=>[pt[0],peak,pt[1]],low=pt=>[pt[0],eave,pt[1]]
    const west=high(front.point(7.43,-7.52)),elbow=high(front.point(w,-7.52))
    const south=high(side.point(29.56,-7.48))
    const a=low(front.point(-.42,.55)),d=low(side.point(side.length+.42,.55))
    const e=low(side.point(side.length+.42,-15.26)),g=low(front.point(-.6,-15.58)),k=low(p[13])
    const lip=arc.map((pt,i)=>{
      const v=bend[Math.min(i,5)],u=bend[Math.max(0,i-1)]
      const a=v.point(i===6?v.length:0,.55),b=u.point(i?u.length:0,.55)
      return low([(a[0]+b[0])/2,(a[1]+b[1])/2])
    })
    function roof(...points) {
      const indices=points.length===4?[0,1,2,0,2,3]:[0,1,2]
      b.triangles(points,indices,slate)
      b.triangles(points,indices,slate,true)
    }
    roof(a,lip[0],elbow,west)
    for(let i=0;i<6;i++) roof(lip[i],lip[i+1],elbow)
    roof(lip[6],d,south,elbow)
    roof(d,e,south)
    roof(e,k,elbow,south)
    roof(k,g,west,elbow)
    roof(g,a,west)
  })
  for(const e of [front,...bend,side]) {
    const curved=e!==front&&e!==side
    const groups=curved?1:6,n=curved?1:3
    wall(e,(f,w,lod)=>{
      f.box(w/2,.017,.65,w,.17,1.46,0x8c8272)
      f.box(w/2,.24,eave-.31,w+.17,.62,.47,stone)
      f.box(w/2,.48,eave-.026,w+.19,.2,.175,iron)
      if(lod<2) f.box(w/2,.21,eave-.6,w+.13,.49,.126,plaster)
    })
    for(let j=0;j<groups;j++) wall(e,(f,w,lod)=>{
      const pitch=w/groups,u=j*pitch,major=!curved||e===bend[3]
      const width=major?.49:.21
      f.box(u,.125,5.49,width,.36,11.27,stone)
      if(!curved) hood(f,u+pitch/2,-.11,eave+.09,2.04,1.81,lod)
      for(let i=0;i<n;i++) {
        const paneWidth=curved?pitch-.37:(pitch-.59)/n-.21
        const x=curved?pitch/2:u+.295+(i+.5)*(pitch-.59)/n
        if(i&&!lod) f.box(x-(pitch-.59)/(2*n),.08,5.49,.179,.29,11.22,putty)
        for(const y of [3.65,9.05]) {
          if(lod===2) { f.face(x,.024,y,paneWidth,3.21,glass);continue }
          f.face(x,.032,y,paneWidth+.1,3.42,0x766e61)
          f.face(x,.052,y,paneWidth,3.24,glass,true)
          f.face(x,.078,y,.075,3.23,light)
          f.face(x,.09,y+.87,paneWidth,.074,light)
          if(lod) f.face(x,.1,y-1.69,paneWidth+.12,.1,stone)
          else f.box(x,.091,y-1.69,paneWidth+.12,.24,.1,stone)
          if(!lod) {
            f.face(x,.081,y-.67,paneWidth,.058,light)
            if(curved&&y>5||(i+j*2+(y<5?3:0))%7===1) {
              const drop=curved?2.53:1.38
              f.face(x,.102,y+1.62-drop/2,paneWidth,drop,0x889093)
              for(let t=.13;t<drop;t+=.21) f.face(x,.118,y+1.62-t,paneWidth,.037,0x626967)
            }
          }
        }
        if(!lod) {
          f.face(x,.036,6.27,paneWidth-.12,1.11,0x9e9582)
          f.face(x,.049,6.26,paneWidth-.2,1.02,putty)
          f.face(x,.112,.56,paneWidth-.15,.51,iron)
        }
      }
    })
  }
  // Äusseres Fallrohr und die Rückseite des ersten Flügels zum Hof.
  wall(edge(18,0),(f,w,lod)=>{
    f.box(w/2,.1,eave-.27,w+.48,.36,.43,stone)
    if(lod===2) return
    f.pole(w-.3,.13,5.76,.092,11.47,iron)
    for(const y of [3.65,9.05]) pane(f,w/2,0,y,1.5,3.15,!lod,light)
  })
}

function office({edge,wall,stairs,solid,eave}) {
  const e=edge(0),pitch=e.length/27
  for(const x of [pitch*1.5,e.length-pitch*1.5]) {
    stairs(e,x,4.15,7,.16)
    solid(e,x,1.18,6.22,2.43,4.12,4.33)
    wall(e,(f,w,lod)=>{
      f.box(x,1.18,4.225,6.22,2.43,.21,iron)
      f.face(x,.036,2.62,5.51,3,glass,true)
      if(lod===2) return
      f.face(x,.061,3.53,5.5,.077,light)
      for(let j=-2;j<=2;j++) f.face(x+j*1.34,.068,2.64,.086,3,light)
      if(!lod) for(const j of [-1,1]) {
        f.box(x+j*.18,.14,2.34,.065,.156,.62,metal)
        f.box(x+j*1.75,1.8,4.085,1.41,.15,.075,light)
      }
    })
  }
  for(const face of [e,edge(1),edge(9)]) wall(face,(f,w,lod)=>{
    f.box(w/2,.045,.52,w,.18,1.19,0x979287)
    f.box(w/2,.17,eave-.08,w+.5,.53,.24,zinc)
    if(lod===2) return
    for(const h of [.49,1.01]) f.box(w/2,.075,eave+h,w,.053,.054,iron)
    for(let x=.08;x<w;x+=2.55) f.box(x,.075,eave+.48,.063,.063,1.09,iron)
  })
  for(let j=0;j<3;j++) wall(e,(f,w,lod)=>{
    for(let i=0;i<27;i++) {
      if(j===0&&(i<3||i>=24)) continue
      const x=pitch*(i+.5),y=2.86+3.68*j,a=i===12?.74:1.62
      f.face(x,.028,y,a+.14,2.29,0x79766d)
      f.face(x,.05,y,a,2.14,glass,true)
      if(lod===2) continue
      f.face(x,.074,y-.61,a,.074,light)
      f.face(x,.075,y+.23,.063,1.66,light)
      if(!lod) {
        f.face(x,.091,y-1.12,a+.21,.109,metal)
        if((i*2+j)%9===0) f.face(x,.096,y+.46,a,1.19,zinc)
      }
    }
  })
  wall(edge(1),(f,w,lod)=>{
    if(lod===2) return
    for(const y of [2.86,6.54,10.22]) {
      f.face(3.02,.04,y,3.61,2.17,zinc)
      if(!lod) for(let i=-6;i<=6;i++) f.face(3.02,.068,y+i*.164,3.59,.043,iron)
    }
  })
}

function services({edge,wall,solid}) {
  const e=edge(0),x=e.length/2
  // 18:52:40 – der Rohrsteg überspannt den freien Werkhof.
  solid(e,x,6.9,12.7,.62,8.27,8.82)
  solid(e,.18,6.89,.24,.31,0,8.27)
  solid(e,x,1.25,e.length,2.6,3.75,4.11)
  wall(e,(f,w,lod)=>{
    f.box(x,6.9,8.55,12.7,.62,.55,zinc)
    f.box(.18,6.89,4.1,.24,.31,8.41,zinc)
    f.box(x,1.25,3.93,w,2.6,.36,iron)
    f.face(x,.051,2,w-.64,2.89,zinc)
    if(lod<2) {
      f.box(x,7.23,8.56,12.7,.088,.17,metal)
      for(let i=0;i<12;i++) f.face(x,.069,.71+i*.23,w-.67,.096,iron)
      for(const u of [.17,w-.17]) f.pole(u,.3,5.5,.159,11.2,metal)
      for(const y of [4.52,5.11,8.87]) f.box(x,2.54,y,w,.064,.063,metal)
      for(let j=0;j<=5;j++) f.box(j*w/5,2.54,4.58,.061,.066,1.12,zinc)
    }
    for(const u of [x-1.77,x+1.77]) {
      const rim=i=>[u+1.25*Math.cos(i*Math.PI/6),1.32,5.74+1.25*Math.sin(i*Math.PI/6)]
      for(let j=0;j<12;j++) {
        const a=rim(j),b=rim(j+1)
        sheet(f,[a,b,[u,1.32,5.74]],0xc8d4d7)
        if(lod<2) {
          sheet(f,[a,b,[b[0],0,b[2]],[a[0],0,a[2]]],zinc)
          if(!lod&&(j===0||j===3)) f.box(u,1.365,5.74,2.46,.092,.063,zinc,j?.75:-.75)
        }
      }
    }
  })
}

// Die gestaffelten Dachgeschosse und Rücksprünge beider Hälften des
// rosa Blocks sind Teil der Vermessung. Fenster am Versatz getrennt setzen.
function block({id,edge,wall,stairs,solid}) {
  const front=id==='finkenNord'
  const faces=front?[edge(9,11),edge(13,0),edge(0,1)]:[edge(3,4),edge(1,2),edge(2,3)]
  const main=faces[0]
  for(const e of faces) wall(e,(f,w,lod)=>{
    f.box(w/2,.02,.78,w,.12,1.64,plaster)
    f.box(w/2,.025,11.81,w,.12,.75,light)
    f.box(w/2,.09,12.18,w+.18,.2,.11,iron)
    const n=e===main?(front?1:3):Math.round(w/4.5)
    for(let j=0;j<4;j++) for(let i=0;i<n;i++) {
      const x=w*(i+.5)/n,y=3.14+2.58*j,width=Math.min(5.18,w/n*.79)
      f.face(x,.066,y,width,1.36,glass,true)
      if(lod===2) continue
      f.face(x,.091,y,.17,1.36,light)
      if(i===0||i+j===3) for(const k of [-1,1]) {
        const height=k===1&&j===0?.65:1.34
        f.face(x+k*width*.25,.085,y+.68-height/2,width/2-.103,height,metal)
      }
      if(!lod) f.face(x,.093,y-.73,width+.1,.087,iron)
    }
  })
  if(front) {
    wall(main,(f,w,lod)=>{
      for(let j=0;j<4;j++) {
        const x=w*(j+.5)/4
        f.face(x,.103,.79,w/4-.19,1.57,zinc)
        if(!lod) for(let i=0;i<4;i++) f.face(x,.118,.24+i*.33,w/4-.21,.29,plaster)
      }
      if(lod!==2) pane(f,3,-.86,13.47,3.18,1.41,!lod,light,.52)
    })
    const south=faces[1]
    for(let j=1;j<=4;j++) {
      const y=1.5+(j-1)*2.58
      solid(south,14.03,.77,5.63,1.51,y-.087,y+1.09)
      wall(south,(f,w,lod)=>{
        f.box(14.03,.77,y,5.63,1.51,.174,light)
        f.box(14.03,1.48,y+.54,5.63,.13,.94,light)
        if(lod!==2) for(const x of [11.28,16.77]) f.box(x,.78,y+.54,.12,1.5,.97,light)
      })
    }
  } else {
    const x=main.length*.59
    stairs(main,x,2.21,9,.172)
    solid(main,x,1.2,3.61,2.43,4.15,4.42)
    wall(main,(f,w,lod)=>{
      f.box(x,1.2,4.28,3.61,2.43,.27,light)
      f.face(x,.14,2.84,2.31,2.54,iron)
      if(lod!==2) pane(f,x,.143,2.95,1.72,1.99,!lod,light)
    })
  }
}

function villa({edge,wall,solid}) {
  const front=edge(3),side=edge(0,3)
  const oak=0xa7784e,casing=0x866144
  function dormer(f,x,lod) {
    // Unterkante am gemessenen Dachüberstand, Rücklauf zum First.
    f.box(x,-1.48,9.07,2.49,3.41,2.63,plaster)
    f.face(x,.241,9.23,2.16,2.29,oak)
    pane(f,x,.244,9.26,1.57,1.95,!lod,light)
    f.box(x,.163,10.37,2.61,.39,.21,casing)
    hood(f,x,.327,10.46,1.31,.81,lod,true)
  }
  solid(front,front.length/2,.55,8.29,1.16,4.12,5.3)
  wall(front,(f,w,lod)=>{
    for(let i=-1;i<=1;i++) dormer(f,w/2+i*2.67,lod)
    f.box(w/2,.43,7.72,w+1.77,1.08,.21,plaster)
    f.box(w/2,.89,7.83,w+2.12,.27,.12,iron)
    f.box(w/2,.58,4.21,8.29,1.16,.18,stone)
    f.box(w/2,1.12,5.29,8.13,.067,.071,iron)
    for(const x of [w/2-4.12,w/2+4.12,.48,w-.48]) {
      f.box(x,.091,4.03,.43,.25,7.26,light)
      if(lod<2) f.box(x,.12,7.38,.61,.37,.27,plaster)
    }
    if(lod<2) {
      f.box(w/2,1.12,4.49,8.13,.047,.052,iron)
      for(const k of [-1,1]) f.box(w/2+k*4.04,.59,5.28,.062,1.1,.078,iron)
      const n=lod?21:45
      for(let i=0;i<=n;i++) f.face(w/2+8.1*(i/n-.5),1.14,4.78,.031,.98,iron)
    }
    for(const x of [w/2-6.1,w/2-2.67,w/2,w/2+2.67,w/2+6.1]) {
      const centre=Math.abs(x-w/2)<4
      for(const y of [2.48,5.88]) {
        if(y<4&&centre) {
          if(lod<2) {
            pane(f,x,0,y,.79,1.24,!lod,stone)
            hood(f,x,.068,y+.64,.45,.36,lod)
          }
          continue
        }
        pane(f,x,0,y,1.38,2.29,!lod,light)
        for(const k of [-1,1]) {
          const u=x+k*1.046
          f.face(u,.11,y,.55,2.35,oak)
          if(!lod) {
            f.face(u,.125,y+.78,.41,.54,casing)
            for(let j=0;j<6;j++) f.face(u,.136,y+.54+j*.092,.4,.036,oak)
            f.face(u,.123,y-.36,.07,1.48,casing)
          }
        }
      }
    }
  })
  wall(side,(f,w,lod)=>{
    dormer(f,w*.55,lod)
    f.box(w/2,.48,7.69,w+1.9,1.19,.23,plaster)
    f.box(w/2,1.06,7.78,w+2.21,.24,.13,iron)
    if(lod===2) return
    for(const x of [1.84,5.64]) for(const y of [2.47,5.87]) pane(f,x,.01,y,1.18,2.13,!lod,light)
    for(const x of [7.76,8.66,9.56]) f.face(x,.095,3.92,.063,6.66,iron)
    if(!lod) for(let i=0;i<9;i++) f.face(8.66,.106,1+i*.75,2.46,.068,iron)
  })
  wall(edge(8),(f,w,lod)=>{
    for(const x of [1.95,w-1.94]) pane(f,x,.01,2.51,1.43,1.98,!lod,light)
  })
}

function flats({edge,wall,solid}) {
  const entrance=edge(7),road=edge(8),dark=0x2d3032
  function blind(f,x,y,w,lod) {
    f.face(x,.032,y,w+.15,1.24,dark)
    if(lod===2) return
    f.face(x,.054,y,w,1.1,glass,true)
    f.face(x,.086,y,.079,1.11,dark)
    if(!lod&&y>2) for(let i=-4;i<=4;i++) f.face(x,.101,y+.122*i,w,.068,dark)
  }
  const door=entrance.length*.63
  solid(entrance,door,.51,3.75,1.1,3.09,3.28)
  for(const k of [-1,1]) solid(entrance,door+k*1.81,.51,.13,1.1,0,3.1)
  wall(entrance,(f,w,lod)=>{
    f.box(w/2,.054,14.8,w+.11,.13,.129,iron)
    f.face(door-.04,.035,8.79,1.47,11.18,dark)
    for(let i=0;i<5;i++) {
      blind(f,w*.2,1.57+2.88*i,2.86,lod)
      if(i!==0) f.face(door-.04,.061,1.57+2.88*i,1.41,2.25,glass,true)
    }
    f.face(door,.06,1.59,3.74,3.19,dark)
    f.box(door,.51,3.185,3.75,1.1,.19,dark)
    for(const k of [-1,1]) f.box(door+k*1.81,.51,1.45,.13,1.1,3.37,dark)
    if(lod===2) return
    f.face(door-.68,.078,1.37,1.36,2.8,glass,true)
    f.box(door-.28,.163,1.32,.068,.133,.97,metal)
    for(const k of [.44,1.04]) for(const h of [1.08,1.42,1.76]) {
      f.face(door+k,.085,h,.56,.303,iron)
      if(!lod) f.face(door+k,.109,h+.072,.28,.035,light)
    }
  })
  wall(road,(f,w,lod)=>{
    f.box(w/2,.057,14.81,w,.14,.106,iron)
    for(let i=0;i<5;i++) blind(f,2.29,1.57+2.89*i,3.29,lod)
  })
  // Die Loggia liegt schon im CityGML-Rücksprung, vor dem Küchenfenster
  // fällt keine zweite Balkonplatte aus der Flucht.
  const e=edge(10,12),width=e.length
  for(let j=0;j<5;j++) {
    const y=.04+j*2.91
    solid(e,width/2,.84,width,1.69,y-.075,y+.99)
    wall(e,(f,w,lod)=>{
      f.box(w/2,.84,y+.45,w,1.69,.99,0xd9c19f)
      f.box(w/2,1.68,y+.99,w,.09,.068,iron)
      if(lod<2) pane(f,w*.5,.01,y+1.77,w-.57,1.89,!lod,iron)
    })
  }
}

// Die Eckhäuser und ihre Dächer gehören weiterhin zum Rebstockplatz.
// 18:53:49/18:54:09 zeigen unter dem bereits vermessenen Dachüberstand
// des Flachdachflügels zwei Loggien und ein offenes Parkgeschoss.
export function schuetzenWing(id,frame,solids) {
  if(id==='665397') {
    const e=frame(19,20)
    return (b,lod)=>{
      const f=e.draw(b),x=e.length/2
      f.face(x,.034,2.36,e.length-.74,1.97,iron)
      f.face(x,.054,2.36,e.length-.96,1.79,glass,true)
      if(lod<2) for(const k of [-1,0,1]) f.face(x+2.2*k,.083,2.36,.078,1.8,iron)
    }
  }
  if(id!=='665401') return
  const e=frame(12,13),garage=frame(11,12),depth=5.51,w=e.length
  const supports=[.62,w/2,w-.62]
  for(const x of supports) solids.push({p:e.rect(x,4.87,.32,.48),top:2.51})
  solids.push({p:e.rect(w/2,depth/2,w,depth),base:2.47,top:8.58})
  return (b,lod)=>{
    const f=e.draw(b),face=garage.draw(b),width=garage.length
    for(const x of supports) f.box(x,4.87,1.09,.32,.48,2.89,light)
    for(const y of [2.56,5.43]) {
      f.box(w/2,depth/2,y,w,depth,.18,light)
      f.box(w/2,depth-.09,y+.56,w,.18,1.13,light)
      f.box(w/2,depth-.09,y+1.15,w,.176,.062,zinc)
      for(const x of [.11,w/2,w-.11]) f.box(x,depth/2,y+1.51,.22,depth,2.86,light)
      face.box(width+depth/2,.013,y+.56,depth,.19,1.13,light)
      for(let i=0;i<5;i++) {
        const x=width+depth*(i+.5)/5
        face.face(x,.117,y+1.99,depth/5-.055,1.53,glass,true)
      }
      if(lod<2) for(let i=0;i<6;i++)
        pane(f,(i+.5)*w/6,0,y+1.4,1.83,2.25,false,light)
      if(!lod) f.foliage(w*.37,depth-.66,y+1.24,.56,.48,.49,0x547238)
    }
    f.box(w/2,depth/2,8.39,w,depth,.32,light)
    f.box(w/2,depth-.06,8.57,w,.15,.099,zinc)
    for(const [x,a] of [[width*.235,width*.39],[width*.707,width*.52]]) {
      face.face(x,.065,1.17,a,2.66,iron)
      face.face(x,.087,1.16,a-.12,2.55,0xd8d7d2)
      if(!lod) for(let i=1;i<9;i++) face.face(x,.108,i*.27,a-.12,.018,concrete)
    }
    for(const y of [4.05,6.87]) for(let j=0;j<3;j++) {
      const x=(j+.5)*width/3
      face.face(x,.053,y,1.31,1.83,j===1?metal:glass,true)
      if(lod===0) for(let k=-5;k<=5;k++) face.face(x,.086,y+k*.156,1.3,.061,zinc)
    }
  }
}
