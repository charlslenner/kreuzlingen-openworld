import { randomSequence } from './geometry.js'

// Das begehbare Haus mit Treppen und Garage stammt aus dem UNUS-Modell.
// Bepflanzung, Velounterstand und Hofbeläge bleiben beim Kartenabschnitt.
const edge=0x252c35,stone=0xa5a6a2,silver=0xb8bec0,rail=0x272d35,concrete=0xbab7ab
const gardenTrees=[[38.23,20],[9.21,24.2]]
const lampSites=[[9,-5.48],[36,-5.48],[47.18,5],[46.6,25.85]]
const hedges=[
  [22.3,-5.85,44.2,.68,.66],[46.28,21.45,.78,6.8,.86],
  [40.42,14.25,8.55,.86,.88],[5.05,25.8,.78,22,1.26],
  [5.8,40.7,1.36,6.9,1.25],[-1.23,4.75,.72,10.5,.72]
]
const planters=[[38,20],[40.55,19.6],[42.35,19.85],[8.1,28.6],[9.8,23.24],[8.6,21.1]]
const racks=[[7.25,41.2],[13.45,41.2],[7.25,43.98],[13.45,43.98]]
export function createSchuetzen34(building) {
  const {p,h}=building
  const [x,z]=p[0],dx=p.at(-1)[0]-x,dz=p.at(-1)[1]-z
  const length=Math.hypot(dx,dz),c=dx/length,s=dz/length
  if(p.length!==15 || Math.abs(length-44.62)>.1 || Math.abs(h-8.93)>.15)
    throw Error('Geänderte Geometrie an der Schützenstrasse 34 prüfen')
  const point=(u,v)=>[x+u*c+v*s,z+u*s-v*c]
  const polygon=points=>points.map(q=>point(...q))
  const rect=(u,v,w,d)=>polygon([[u-w/2,v-d/2],[u+w/2,v-d/2],[u+w/2,v+d/2],[u-w/2,v+d/2]])
  const heading=-Math.atan2(dz,dx)
  function obstacles(world,release) {
    const solid=(u,v,w,d,top,bottom=0)=>release.push(world.add(rect(u,v,w,d),top,bottom,true))
    for(const dims of hedges) solid(...dims)
    for(const [u,v] of gardenTrees) solid(u,v,.2,.2,2.76)
    for(const [u,v] of lampSites) solid(u,v,.18,.18,4.7)
    for(const [u,v] of racks) solid(u,v,.1,.1,2.27)
    solid(10.35,42.6,6.68,3.28,2.38,2.2)
    solid(10.42,42.4,5.05,1.88,1.19)
    solid(45.85,30,1.13,4.95,.68)
    solid(46.03,11.12,1.22,.48,.93)
    solid(-5.89,14.4,4.46,5.1,2.48,2.28)
    for(const u of [-7.87,-3.91]) for(const v of [12.2,16.6]) solid(u,v,.14,.14,2.31)
  }

  function paint(ctx) {
    ctx.save()
    ctx.transform(c,s,s,-c,x,z)
    function paving(u,v,w,d,tiles=true) {
      ctx.fillStyle='#b9b7aa'
      ctx.fillRect(u,v,w,d)
      if(!tiles) return
      ctx.fillStyle='#67696089'
      for(let t=.52;t<w;t+=.52) ctx.fillRect(u+t,v,.062,d)
      for(let t=.52;t<d;t+=.52) ctx.fillRect(u,v+t,w,.062)
    }
    ctx.fillStyle='#88b654'
    ctx.fillRect(-.2,-6.45,46.9,17)
    ctx.fillRect(5.2,10,40.9,26)
    ctx.fillRect(6,35,19.8,6.5)
    paving(-8.64,-8.5,7.16,25.8,false)
    paving(-2,11.55,16,5.74)
    paving(6,16,2.16,20)
    for(const v of [18.1,22,26.2,30.8,34.1]) paving(8.16,v,6.18,1.63)
    paving(6.3,35,9.1,10.35)
    paving(13,38.7,19.8,3.12)
    paving(13,41.8,9.55,1.79,false)
    paving(35,15,13.4,1.86)
    paving(37,16.8,7.74,1.28)
    paving(37,18.08,1.08,5.34)
    paving(42.78,18.08,2,5.34)
    paving(38,21.98,4.8,1.44)
    paving(44.66,9.81,3.24,1.18)
    paving(0,-1.94,45.4,1.24,false)
    paving(35,8.9,9.7,3.23)
    paving(43.1,12.13,1.57,2.87)
    paving(44.62,-1.82,.54,11.65,false)
    ctx.fillStyle='#d4bf72'
    for(const v of [-.2,2.48,5.16,7.84,10.52]) ctx.fillRect(-7.25,v,5.63,.105)
    for(let i=0;i<4;i++) ctx.fillRect(13.1+i*2.55,40.48,.1,2.99)
    for(const [u,v] of planters) {
      ctx.fillStyle='#798444'
      ctx.fillRect(u-1.1,v-.47,2.2,.94)
    }
    // Contact shadows remain even when the dynamic light volume moves on.
    ctx.fillStyle='#25271c32'
    for(const [u,v,w,d] of hedges) ctx.fillRect(u-w/2-.15,v-d/2-.12,w+.38,d+.32)
    ctx.fillStyle='#39352d21'
    ctx.fillRect(7.1,41.19,6.5,2.8)
    ctx.fillRect(13.5,38.35,21,.31)
    ctx.restore()
  }

  function* draw(b,lod) {
    const near=lod===0,far=lod===2
    const random=randomSequence(191660695)
    function box(u,v,y,w,d,height,color,angle=0) {
      const [a,k]=point(u,v)
      b.box(a,y,k,w,height,d,color,heading+angle)
    }
    function pole(u,v,y,r,height,color) {
      const [a,k]=point(u,v)
      b.pole(a,y,k,r,height,color)
    }
    function bush(u,v,y,r,rise,color,kind) {
      const [a,k]=point(u,v)
      b.plant(a,y,k,r,rise,r,color,0,kind)
    }
    function beam([u,v,y],[a,t,q],width,color,depth=width) {
      const run=Math.hypot(a-u,t-v)
      const [cx,cz]=point((u+a)/2,(v+t)/2)
      b.box(cx,(y+q)/2,cz,Math.hypot(run,q-y)+.005,width,depth,color,
        heading+Math.atan2(t-v,a-u),Math.atan2(q-y,run))
    }
    const outside=b.positions.length
    if(far) {
      for(const [u,v,w,d,rise] of hedges) box(u,v,rise/2,w,d,rise,0x78874a)
      b.groundFrom(outside)
      return
    }
    // Light roof on four posts, separate from the parking canopy.
    for(const [u,v] of racks) pole(u,v,1.125,.058,2.25,silver)
    box(10.35,42.6,2.293,6.68,3.28,.113,0xc2c0a6)
    for(const v of [41,44.18]) box(10.35,v,2.26,6.74,.078,.145,0x898f8a)
    for(const u of [-7.87,-3.91]) for(const v of [12.2,16.6])
      box(u,v,1.16,.13,.13,2.32,0x636967)
    box(-5.89,14.4,2.38,4.46,5.1,.198,0x757c7a)
    beam([7.19,42.06,.51],[13.45,42.06,.51],.052,silver)
    if(near) for(let i=0;i<6;i++) {
      const u=8.31+i*.83,v=42.5+(i%2)*.19
      const color=[0x394a54,0xa34834,0x305c70,0x899594,0x483843,0xa97c36][i]
      const rear=[u,v-.56,.329],front=[u,v+.56,.329],crank=[u,v-.11,.31]
      const saddle=[u,v-.234,.91],stem=[u,v+.415,.842]
      for(const axle of [rear,front]) {
        const rim=k=>[u,axle[1]+.305*Math.cos(k*Math.PI/6),.329+.305*Math.sin(k*Math.PI/6)]
        for(let k=0;k<12;k++) {
          beam(rim(k),rim(k+1),.045,0x20252d)
          if(k%2===0) beam(rim(k),axle,.013,silver)
        }
      }
      for(const [start,end] of [[rear,saddle],[rear,crank],[saddle,crank],[crank,stem],[front,stem],[stem,saddle]])
        beam(start,end,.035,color)
      box(u,v-.234,.93,.15,.24,.059,edge)
      pole(u,v+.415,.953,.022,.23,silver)
      box(u,v+.415,1.063,.51,.045,.043,rail)
      yield
    }

    // Keep the map's surveyed trees along the street. The low garden trees
    // and bedding in the courtyards are local details.
    for(const [u,v,w,d,rise] of hedges) {
      box(u,v,rise*.435,w,d,rise*.91,0x62783c)
      if(!near) continue
      const count=Math.ceil(Math.max(w,d)/.69)
      for(let i=0;i<count;i++) {
        const t=(i+.5)/count-.5
        const cap=rise*(.88+random()*.15)
        const x=u+(w>d?w*t:0),z=v+(w>d?0:d*t)
        box(x,z,cap*.6,w>d?.735:w+.05,d>w?.735:d+.05,cap*.77,
          [0x7b8c4a,0x748447,0x798844,0x788d47][i%4],random()*.12-.06)
        bush(x,z,cap*.89,.46,.18,0x85924c)
        for(const side of [-1,1])
          bush(x+(w<d?side*w*.44:0),z+(w>d?side*d*.44:0),cap*.52,.37,cap*.51,0x69813c)
      }
      yield
    }
    for(const [u,v] of planters) {
      for(let i=0;i<(near?6:2);i++) {
        const a=u+random()*1.7-.85,t=v+random()*.65-.325
        const rise=.26+random()*.47,y=Math.min(.35,rise*.81)
        bush(a,t,y,.43,rise,i%2?0x57803a:0x829d50)
        if(near && i%2) bush(a,t,y+rise*.89,.103,.098,0xe5ad68,'flower')
      }
    }
    for(const [u,v] of gardenTrees) {
      pole(u,v,1.35,.079,2.7,0x65513d)
      for(let i=0;i<6;i++){
        const a=i*2.4,x=u+.89*Math.cos(a),z=v+.89*Math.sin(a)
        beam([u,v,1.39],[x,z,2.94],.072,0x65513d)
        bush(x,z,3+random()*.57,1.13,.92,i%2?0x7d9c3f:0x97ad4e)
      }
    }
    yield
    if(near) for(const [u,v] of [[44.5,23.5],[42.9,22.2],[44.5,20.9],[7,38.9],[6.5,40.65],[27.9,39.12]]) {
      for(let j=0;j<6;j++) {
        const angle=j*2.4,a=u+.54*Math.cos(angle),t=v+.54*Math.sin(angle)
        const height=.48+random()*.66
        beam([u,v,-.025],[a,t,height],.038,0x61543a)
        bush(a,t,height,.46,.48,[0x53712f,0x7c963e,0x638443][j%3])
      }
      yield
    }
    box(45.85,30,.325,1.13,4.95,.68,stone)
    box(46.03,11.12,.45,1.22,.48,.93,0x999d98)
    box(46.03,11.12,.951,1.29,.55,.08,concrete)
    for(const [u,v] of lampSites) {
      pole(u,v,2.3,.068,4.6,silver)
      pole(u,v,.136,.124,.29,0x838780)
      box(u,v,4.59,.91,.36,.104,0x737f85)
      box(u,v,4.53,.83,.315,.026,0xfff8db)
    }
    b.groundFrom(outside)
  }
  return {enterable:true,point,paint,draw,obstacles,extent:rect(20,19.5,58,53)}
}

