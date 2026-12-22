import { elevation, stairway } from './landmarks.js'
import { randomSequence } from './geometry.js'

// Site coordinates in metres. U follows Schützenstrasse towards Minervaweg,
// V points into the two courtyards. Die Aussenanlagen folgen dem Gelände.
const charcoal=0x343943,edge=0x252c35,concrete=0xbab7ab,silver=0xb8bec0
const gold=0xe3aa56,soffit=0xe7ba74,rail=0x272d35,stone=0xa5a6a2
const spiral=[27.33,37.42]
const gardenTrees=[[38.23,20],[9.21,24.2]]
const lampSites=[[9,-5.48],[36,-5.48],[47.18,5],[46.6,25.85]]
const hedges=[
  [22.3,-5.85,44.2,.68,.66],[46.28,21.45,.78,6.8,.86],
  [40.42,14.25,8.55,.86,.88],[5.05,25.8,.78,22,1.26],
  [5.8,40.7,1.36,6.9,1.25],[-1.23,4.75,.72,10.5,.72]
]
const planters=[[38,20],[40.55,19.6],[42.35,19.85],[8.1,28.6],[9.8,23.24],[8.6,21.1]]
const racks=[[7.25,41.2],[13.45,41.2],[7.25,43.98],[13.45,43.98]]
const landings=[[6.85,10.62,13.7,1.52],[39.7,10.63,9.9,1.58],[25.72,35.7,1.65,3.13]]
const base=.38

export function createSchuetzen34(building) {
  const {p,h}=building
  const [x,z]=p[0],dx=p.at(-1)[0]-x,dz=p.at(-1)[1]-z
  const length=Math.hypot(dx,dz),c=dx/length,s=dz/length
  if(p.length!==15 || Math.abs(length-44.62)>.1 || Math.abs(h-8.93)>.15)
    throw Error('Geänderte Geometrie an der Schützenstrasse 34 prüfen')
  const point=(u,v)=>[x+u*c+v*s,z+u*s-v*c]
  const polygon=points=>points.map(q=>point(...q))
  const rect=(u,v,w,d)=>polygon([[u-w/2,v-d/2],[u+w/2,v-d/2],[u+w/2,v+d/2],[u-w/2,v+d/2]])
  const frame=elevation(p[0],p.at(-1)),steps=[]
  const front=landings.slice(0,2).map(([u,v,w,d])=>stairway(steps,frame,3,i=>
    [u+Math.sign(u-20)*((w-.2)/2+.14+i*.28),v,.28,d,.122*(3-i)]))
  const rear=stairway(steps,frame,6,i=>[landings[2][0],39.93-(5-i)*.319,1.53,.32,(6-i)*.138])
  const heading=-Math.atan2(dz,dx)
  const floor=i=>base+i*(h-.22-base)/3
  // Horizontal sections through the measured folded eaves. On alternating
  // storeys the deeper and shallower ends of each bay swap sides.
  const wings=[
    {start:[0,0],dir:[1,0],knots:[0,4.56,9.38,13.52,18.22,22.15,27.25,30.97,35.79,40,length],depths:[1.49,.74,1.49,.66,1.45,.73,1.40,.71,1.36,.79,1.32]},
    {start:[33.17,11.5],dir:[0,1],knots:[0,5.01,9.56,14.19,18.41,22.66],depths:[.92,1.62,.83,1.61,.9,1.59]},
    {start:[15.05,37.06],dir:[0,-1],knots:[0,4.66,8.59,13.2,17.41,22.57],depths:[.85,1.64,.87,1.60,1.01,1.56]}
  ].map(({start:[a,b],dir:[du,dv],knots,depths})=>{
    const at=(t,out)=>[a+du*t+dv*out,b+dv*t-du*out]
    const depth=(i,level)=>level%2?depths[i]:2.32-depths[i]
    return {at,knots,depth}
  })

  function obstacles(world,release) {
    const add=local=>(u,v,w,d,top,bottom=0,step=false)=>release.push(world.add(rect(u,v,w,d),top,bottom,local,step))
    const fixed=add(false),solid=add(true)
    for(const {at,knots,depth} of wings) {
      const lip=knots.map((t,i)=>at(t,Math.max(depth(i,0),depth(i,1))+.04))
      release.push(world.add(polygon([at(0,-.08),...lip,at(knots.at(-1),-.08)]),h))
    }
    // Laubengänge und oberster Tritt teilen sich den Eingang. Ein
    // durchgehender Sperrkörper würde hier schon vor der letzten Stufe
    // gegen den Körperradius der Figur stossen.
    for(const [i,[u,v,w,d]] of landings.entries()) {
      const rise=i===2?.45:0
      fixed(u,v,w,d,base+rise,0,true)
      fixed(u,v,w,d,h,floor(1)+rise-.21)
      if(i===2) {
        fixed(u,37.29,w,.062,.787,0,true)
        for(const a of [24.99,26.46]) fixed(a,v,.13,d,base+rise+1)
      } else {
        fixed(u,v-d/2+.03,w,.17,h)
        fixed(u,v+d/2-.09,w,.21,base+1)
      }
    }
    for(const step of steps) release.push(world.add(step.p,step.top,0,false,true,step))
    for(const dims of hedges) solid(...dims)
    for(const [u,v] of gardenTrees) solid(u,v,.2,.2,2.76)
    for(const [u,v] of lampSites) solid(u,v,.18,.18,4.7)
    for(const [u,v] of racks) solid(u,v,.1,.1,2.27)
    solid(10.35,42.6,6.68,3.28,2.38,2.2)
    solid(10.42,42.4,5.05,1.88,1.19)
    fixed(...spiral,2.17,2.17,floor(2)+1)
    for(const u of [24.99,26.46]) fixed(u,38.58,.061,2.88,1.84)
    fixed(24,37.89,21.3,1.14,.787,0,true)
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
    function quad(points,color,both=false) {
      const vertices=points.map(([u,v,y])=>{
        const [a,k]=point(u,v)
        return [a,y,k]
      })
      b.triangles(vertices,both?[0,1,2,0,2,3,2,1,0,3,2,0]:[0,1,2,0,2,3],color)
    }
    function railing(a,t,y,color=rail,upperA=a,upperT=t) {
      const dx=t[0]-a[0],dz=t[1]-a[1],len=Math.hypot(dx,dz)
      const along=(f,height)=>[a[0]+dx*f,a[1]+dz*f,y+height]
      if(!near) {
        quad([along(0,.07),along(1,.07),along(1,1),along(0,1)],color===rail?0x424951:stone,true)
        return
      }
      beam(along(0,1),along(1,1),.052,color)
      beam(along(0,.08),along(1,.08),.044,color)
      // Short brackets join the vertical bars to the inclined supports.
      if(color===rail) for(const [f,upper] of [[0,upperA],[1,upperT]]) {
        const [x,z]=along(f,1),rise=floor(1)-base
        beam([x,z,y+1],[x+(upper[0]-x)/rise,z+(upper[1]-z)/rise,y+1],.05,color)
      }
      const n=Math.ceil(len/.139),r=.017/len
      for(let i=0;i<n;i++) {
        const f=(i+.5)/n
        const strip=[along(f-r,.08),along(f+r,.08),along(f+r,1),along(f-r,1)]
        // Gallery rails face the courtyard. Balcony backs are inaccessible.
        quad(color===rail?strip:strip.reverse(),color,len<2)
      }
      beam(along(.5,0),along(.5,1),.05,color)
    }

    // The measured footprint has two staggered heads at the fire escape.
    b.prism(p,-.04,base,concrete,stone)
    b.prism(p,base,h-.17,charcoal,edge)
    b.prism(p,h-.17,h,edge,0x998570)
    for(const [u,v,w,d] of [[22.3,5,44.32,9.76],[24.1,22.09,17.9,24],[20,35.5,9.64,2.86]]) {
      box(u,v,h+.012,w,d,.02,0xa09177)
    }
    if(!far) {
      box(21.6,14.56,h+.16,2.62,2.16,.32,0x69696a)
      for(let i=0;i<10;i++) pole(2.3+4.36*i,4,h+.16,.115,.32,stone)
    }
    // Board joints, edge trims and downpipes on the closed gables.
    function panels(a,t,color) {
      const len=Math.hypot(t[0]-a[0],t[1]-a[1])
      const at=(f,y)=>[a[0]+f*(t[0]-a[0]),a[1]+f*(t[1]-a[1]),y]
      // Use the facade direction even on vertical panel surfaces.
      const angle=Math.atan2(t[1]-a[1],t[0]-a[0])
      const [u,v]=at(.5,0)
      box(u,v,(h+base-.14)/2,len,.115,h-base-.14,color,angle)
      if(!near) return
      for(let i=1;i<Math.round(len/1.28);i++) {
        const [x,z]=at(i/Math.round(len/1.28),0)
        box(x,z,(h+base-.14)/2,.015,.128,h-base-.15,0x555a5e,angle)
      }
      for(const level of [1,2]) box(u,v,floor(level),len,.13,.023,0x53595f,angle)
    }
    panels([0,-1.42],[0,9.9],0x717778)
    panels([length,9.83],[length,-1.3],0x939899)
    panels([14.26,37.06],[24.94,37.06],0x353b4b)
    panels([26.54,34.16],[34.77,34.16],0x393f50)
    if(far) {
      for(const {at,knots,depth} of wings) for(let i=1;i<knots.length;i++) {
        const l=knots[i-1],r=knots[i]
        const a=at(l,depth(i-1,3)),t=at(r,depth(i,3))
        quad([[...at(l,-.08),h],[...at(r,-.08),h],[...t,h],[...a,h]],stone,true)
        quad([[...at(l,.07),base],[...at(r,.07),base],[...at(r,.07),h],[...at(l,.07),h]],gold)
        for(let f=0;f<3;f++) {
          const y=floor(f)
          const from=at(l+.73,.1),to=at(r-.73,.1)
          quad([[...from,y],[...to,y],[...to,y+2.23],[...from,y+2.23]],0x354353)
          quad([[...a,y-.1],[...t,y-.1],[...t,y+.8],[...a,y+.8]],charcoal)
        }
      }
      for(const [u,v,w,d] of landings) box(u,v,h/2,w,d,h,stone)
      const outside=b.positions.length
      for(const [u,v,w,d,rise] of hedges) box(u,v,rise/2,w,d,rise,0x78874a)
      b.groundFrom(outside)
      return
    }
    for(const [u,v] of [[-.15,-.79],[length+.12,9.49],[15.3,37.2],[33.78,34.31]]) {
      pole(u,v,h/2,.071,h,0x959ca0)
      if(near) for(const y of [1.2,4,6.83]) pole(u,v,y,.086,.053,edge)
    }
    yield

    // Twenty bays, three storeys. Each facade has its own tangent and
    // outward normal, so the glazing stays recessed when the edge folds.
    let bay=0
    for(const {at,knots,depth} of wings) {
      const last=knots.length-1
      for(let i=0;i<last;i++,bay++) {
        const l=knots[i],r=knots[i+1],mid=(l+r)/2
        function plane(left,right,out,low,high,color) {
          quad([[...at(left,out),low],[...at(right,out),low],
            [...at(right,out),high],[...at(left,out),high]],color)
        }
        for(let f=0;f<=3;f++) {
          const y=floor(f),top=f===3
          const left=at(l,depth(i,f)),right=at(r,depth(i+1,f))
          const deck=[at(l,-.08),at(r,-.08),right,left]
          if(near) {
            b.prism(polygon(deck),y-.17,y,edge,top?0x98856e:0x868582)
            quad(deck.map(q=>[...q,y-.17]),soffit,true)
            beam([...left,y-.09],[...right,y-.09],top?.36:.155,top?0x535860:0x393e47,.095)
          } else {
            quad(deck.map(q=>[...q,y]),stone,true)
            quad([[...left,y-.17],[...right,y-.17],[...right,y],[...left,y]],edge)
          }
          if(top) {
            beam([...left,h-.04],[...right,h-.04],.095,edge,.13)
            continue
          }
          const next=floor(f+1),end=next-.17
          plane(l,r,.052,y,end,bay%3===2?0xe2b15e:gold)
          const half=Math.min(1.54,(r-l)*.35)
          const glass=[0x41607b,0x344961,0x587692,0x2d4055][(bay+f*3)%4]
          plane(mid-half-.08,mid+half+.08,.075,y+.02,end-.12,0x302d29)
          plane(mid-half,mid+half,.091,y+.09,end-.19,glass)
          if(near) {
            plane(mid-.09,mid+.003,.106,y+.08,end-.19,edge)
            plane(mid+.025,mid+half,.108,y+.12,y+.38,0x526b7a)
          }
          const drop=[.13,.93,.22,.51,.03,.75,.97,.06,.32][(bay*5+f*7)%9]
          const bottom=end-.13-drop*(end-y-.2)
          plane(mid-half,mid+half,.124,bottom,end-.13,0x252c37)
          if(near) {
            for(let k=bottom+.08;k<end-.14;k+=.114)
              plane(mid-half,mid+half,.13,k,k+.013,0x454b53)
            plane(mid-half,mid+half,.135,bottom,bottom+.043,0x171d25)
          }
          railing(left,right,y,rail,at(l,depth(i,f+1)),at(r,depth(i+1,f+1)))
          // A folded cheek has a full-depth ochre return and a grey
          // structural band leaning between successive balcony lips.
          for(const j of i===last-1?[i,i+1]:[i]) {
            const t=knots[j],low=at(t,depth(j,f)),high=at(t,depth(j,f+1))
            const endPanel=j===0||j===last
            quad([[...at(t,0),y],[...low,y],[...high,next],[...at(t,0),next]],
              endPanel?0x515762:0xd99f50,true)
            beam([...low,y-.07],[...high,next-.09],.135,(j+f)%2?0x86898a:0x595f65,.235)
          }
          if(near && (bay+2*f)%3===1) {
            const [u,v]=at(mid+1.24,.48)
            pole(u,v,y+.168,.167,.335,0x9a583b)
            bush(u,v,y+.51,.252,.29,0x51723c)
            bush(u+.04,v,y+.71,.161,.225,0x719044)
          }
          if(near && (bay+f*3)%5===0) {
            const a=at(mid-.64,.56)
            pole(...a,y+.335,.031,.67,stone)
            pole(...a,y+.69,.32,.047,0xddd9c6)
            const seat=at(mid+.07,.51)
            box(...seat,y+.41,.41,.39,.065,stone)
            for(const offset of [-.15,.15]) pole(...at(mid+.07+offset,.51),y+.22,.025,.43,edge)
            beam([...at(mid-.12,.34),y+.758],[...at(mid+.26,.34),y+.758],.27,stone,.045)
          }
        }
        yield
      }
    }

    // Open walkways facing the two courtyards.
    for(const draw of front) draw(frame.draw(b),concrete)
    for(const [u,v,w,d] of landings.slice(0,2)) {
      const count=3
      for(let f=0;f<3;f++) {
        const y=floor(f),next=floor(f+1)
        box(u,v-d/2+.03,(y+next)/2,w,.17,next-y,0xc6b397)
        box(u,v,y-.086,w,d,.17,concrete)
        box(u,v,next-.145,w,d,.12,0xd6c7ab)
        for(let k=0;k<=count;k++) {
          const a=u+(k/count-.5)*(w-.2)
          box(a,v+d/2-.09,(y+next)/2,.178,.212,next-y,0xd1cfc1)
          if(k===count) continue
          const j=a+(w-.2)/count
          railing([a,v+d/2-.09],[j,v+d/2-.09],y,0x848a89)
          const door=(a+j)*.5
          box(door,v-d/2+.138,y+1.1,1.09,.08,2.2,0x414044)
          box(door,v-d/2+.187,y+1.07,.956,.03,2.11,0x353940)
          if(near) {
            box(door+.37,v-d/2+.22,y+1,.133,.059,.04,0xb5b8b4)
            box(door-.75,v-d/2+.143,y+1.68,.196,.12,.36,0xf2d99c)
          }
        }
        const end=u+(u<20?-1:1)*(w-.2)/2
        if(f) railing([end,v-d/2],[end,v+d/2],y,silver)
      }
      box(u,v,h-.15,w+.06,d+.1,.3,edge)
      yield
    }

    // Split rear elevation and the steel stair at the offset of the wings.
    const [su,sv]=spiral
    const [lu,lv,lw,ld]=landings[2]
    for(let f=0;f<3;f++) {
      const y=floor(f)+.45
      box(lu,lv,y-.09,lw,ld,.18,stone)
      box(lu,34.2,y+1.07,1.08,.12,2.14,edge)
      if(f) railing([24.99,37.16],[26.46,37.16],y,silver)
      for(const u of [24.99,26.46]) {
        box(u,37.16,y+1.22,.133,.137,2.7,silver)
        railing([u,34.25],[u,36.42],y,silver)
      }
    }
    box(lu,lv,h-.12,lw,ld,.24,edge)
    pole(su,sv,(floor(2)+.5)/2,.168,floor(2)+.5,silver)
    const n=near?17:10
    function helix(i,r,up=0) {
      const a=Math.PI+i*2*Math.PI/n
      return [su+Math.cos(a)*r,sv+Math.sin(a)*r,base+.45+(floor(1)-base)*i/n+up]
    }
    for(let i=0;i<2*n;i++) {
      const step=[helix(i,.13),helix(i,1.039),helix(i+1,1.039),helix(i+1,.13)]
      const y=step[0][2]
      b.prism(polygon(step),y-.074,y,0x858c92,0xc0c5c6)
      quad(step.map(([u,v])=>[u,v,y-.074]),stone,true)
      beam(helix(i,1,.99),helix(i+1,1,.99),.048,silver)
      beam(helix(i,1),helix(i,1,.99),.034,silver)
      if(near) beam(helix(i+.5,1,-.07),helix(i+.5,1,.99),.026,silver)
    }
    box(24,37.89,.392,21.3,1.14,.79,concrete)
    box(lu,37.29,.39,lw,.062,.794,concrete)
    rear(frame.draw(b),stone)
    for(const u of [24.99,26.46]) {
      beam([u,40,.76],[u,38.17,1.81],.061,silver)
      beam([u,38.17,1.81],[u,37.16,1.81],.061,silver)
      for(const [v,y] of [[40,.76],[38.17,1.81]]) pole(u,v,y-.44,.031,.91,silver)
    }
    if(near) {
      for(let i=0;i<14;i++) box(13.83+i*1.52,38.466,.391,.022,.026,.773,0x878987)
      box(16.71,37.29,1.78,.71,.4,2.05,0xb8b6b0)
      for(let j=0;j<4;j++) box(16.71,37.52,2.76-j*.058,.73,.078,.031,edge)
    }
    yield

    const outside=b.positions.length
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
  return {point,paint,draw,obstacles,extent:rect(20,19.5,58,53)}
}

