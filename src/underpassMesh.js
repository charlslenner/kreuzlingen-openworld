import { spans, start, end, entry, exit, width, soffit, kerbEdge, kerbRise } from './underpass.js'

const stone=0xbebbb1, seam=0x888880, steel=0x515759, white=0xfaf7eb
const indices=[0,1,2,0,2,3]
function vertex(f,d,y) {
  const [x,z]=f.point(d)
  return [x,y,z]
}
function ring(a,b,left,right) {
  return [a.point(left),a.point(right),b.point(right),b.point(left)]
}

function drawSpan(batch,lod,{a,b,trench,bridge}) {
  const near=lod===0
  const quad=(points,color,reverse)=>batch.triangles(points,indices,color,reverse)
  function band(l,r,h,color,flat=false) {
    const ya=flat?h:a.y+h,yb=flat?h:b.y+h
    quad([vertex(a,l,ya),vertex(a,r,ya),vertex(b,r,yb),vertex(b,l,yb)],color,l>r)
  }
  function face(d,lowA,lowB,highA,highB,color,reverse=d<0) {
    quad([vertex(a,d,lowA),vertex(a,d,highA),vertex(b,d,highB),vertex(b,d,lowB)],color,reverse)
  }
  // Die Betonwanne liegt vollständig im ausgeschnittenen Gelände.
  // Getrennte Bänder teilen Kanten. Bei verdrehten Vierecken in den
  // Rampenkurven könnten aufgelegte Linien im Asphalt verschwinden.
  const asphalt=bridge?0x38393a:0x626264
  const pavement=trench?0:.003
  band(-.067,.067,pavement,trench?(bridge?0xadaeaa:white):asphalt)
  for(const side of [-1,1]) {
    const d=side*width,kerb=side*kerbEdge
    band(side*.067,side*3.71,pavement,asphalt)
    band(side*3.71,side*3.85,pavement,bridge?0xbdbcb3:white)
    band(side*3.85,kerb,pavement,bridge?0x303232:0x4d4e50)
    const ya=a.y+Math.max(pavement,kerbRise(a.s)),yb=b.y+Math.max(pavement,kerbRise(b.s))
    quad([vertex(a,kerb,ya),vertex(a,d,ya),vertex(b,d,yb),vertex(b,kerb,yb)],bridge?0x58595a:0x98948e,side<0)
    face(kerb,a.y+pavement,b.y+pavement,ya,yb,seam)
    if(!trench) {
      face(d,-.023,-.023,ya,yb,seam,side>0)
      continue
    }
    const top=bridge?soffit:.17
    const begin=batch.positions.length
    face(d,a.y+.08,b.y+.08,top,top,bridge?0x66686a:stone)
    batch.plasterFrom(begin)
    face(d-side*.01,a.y+.08,b.y+.08,a.y+.25,b.y+.25,bridge?0x48494a:seam)
    if(a.s===start || b.s===end) {
      const f=a.s===start?a:b
      const outer=d+side*.37
      quad([vertex(f,d,-.02),vertex(f,outer,-.02),vertex(f,outer,top),vertex(f,d,top)],
        stone,(side<0)!==(f===b))
    }
    if(near) {
      // Schalungsbretter und senkrechte Stösse, ohne Bildtextur.
      for(let y=top-.36;y>Math.max(a.y,b.y)+.24;y-=.36)
        face(d-side*.008,y,y,y+.016,y+.016,bridge?0x55565a:0xaaa89f)
      const [x,z]=a.point(d)
      batch.box(x,(a.y+top)/2,z,.026,top-a.y,.035,seam,Math.atan2(a.dx,a.dz))
    }
    if(bridge) continue
    band(d,d+side*.37,top,stone,true)
    face(d+side*.37,-.03,-.03,top,top,seam,side>0)
    face(d+side*.08,top,top,.69,.69,0x34393a)
    face(d+side*.08,top,top,.69,.69,steel,side>0)
    if(lod<2) {
      const [x,z]=a.point(d+side*.08)
      batch.pole(x,.79,z,.039,1.33,steel)
      for(const y of [.7,1.38]) band(d+side*.05,d+side*.12,y,steel,true)
      if(near) for(const y of [.35,.53,.93,1.15,1.38])
        face(d+side*.07,y,y,y+.021,y+.021,0x777c7a)
    }
  }
  if(!bridge) return
  const edge=width+.37
  band(-edge,edge,0,0x817c73,true)
  quad([vertex(a,-edge,soffit),vertex(a,edge,soffit),
    vertex(b,edge,soffit),vertex(b,-edge,soffit)],0x555657,true)
  // Helle Leuchten statt zusätzlicher Lichtquellen.
  if(lod<2 && Math.floor(a.s/2.5)%2) for(const side of [-1,1]) {
    const [x,z]=a.point(side*3.46)
    batch.box(x,soffit-.049,z,.25,.095,1.45,0xffe2a2,Math.atan2(a.dx,a.dz))
  }
}

export function buildUnderpass(add) {
  for(const span of spans) {
    const {a,b,trench,bridge}=span
    const solids=[]
    if(bridge) {
      solids.push({p:ring(a,b,-width-.37,width+.37),base:soffit,top:0})
      for(const side of [-1,1]) solids.push({
        p:ring(a,b,side*width,side*(width+.37)),base:a.y,top:0
      })
    } else if(trench) {
      for(const side of [-1,1]) solids.push({
        p:ring(a,b,side*width,side*(width+.37)),base:Math.min(a.y,b.y)-.05,top:1.45
      })
    }
    add(a.point(),(batch,lod)=>drawSpan(batch,lod,span),solids)
    for(const f of [a,b]) {
      if(!bridge || f.s!==entry && f.s!==exit) continue
      const yaw=Math.atan2(f.dx,f.dz)
      const [x,z]=f.point()
      const foot=(d,l)=>[x-f.dz*d+f.dx*l,z+f.dx*d+f.dz*l]
      add([x,z],(batch,lod)=>{
        batch.box(x,-.245,z,10.14,1.19,.22,stone,yaw)
        batch.box(x,-.82,z,9.4,.13,.35,seam,yaw)
        batch.box(x,1.38,z,10.14,.072,.08,steel,yaw)
        if(lod<2) for(let d=-5;d<=5;d+=1.25) {
          const [u,v]=f.point(d)
          batch.pole(u,.85,v,.046,1.08,steel)
        }
      },[{p:[foot(-5,-.12),foot(5,-.12),foot(5,.12),foot(-5,.12)],base:soffit,top:1.42}])
    }
  }
}
