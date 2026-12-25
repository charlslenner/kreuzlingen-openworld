import { passages, railBed } from './passages.js'
import { terrain } from './terrain.js'

const concrete=0xb7b3aa,steel=0x485258,ballast=0x80766b
const indices=[0,1,2,0,2,3]
const rect=(a,b,l,r)=>[a.point(l),a.point(r),b.point(r),b.point(l)]
const rim=(f,d)=>terrain(...f.point(d))
const ceiling=(f,w)=>Math.min(f.height()+4.86,rim(f,-w)-.32,rim(f,w)-.32,rim(f,0)-.32)

function addRailBed(owner,distribute) {
  for(const cut of railBed.cuts) distribute(cut)
  const batches=new Map()
  for(const {p,q,r,covered} of railBed.triangles) {
    const cell=owner((p.x+q.x+r.x)/3,(p.z+q.z+r.z)/3)
    if(!batches.has(cell)) batches.set(cell,{floor:[],roof:[],solids:[]})
    const {floor,roof,solids}=batches.get(cell)
    for(const {x,y,z} of [p,q,r]) floor.push([x,y,z])
    if(!covered) continue
    const points=[p,q,r],heights=points.map(({f,w})=>ceiling(f,w))
    points.forEach(({x,z},i)=>roof.push([x,heights[i],z]))
    solids.push({p:points.map(v=>[v.x,v.z]),base:Math.min(...heights),top:Math.max(...heights)+.17,absolute:true})
  }
  for(const [cell,{floor,roof,solids}] of batches) {
    const groundIndex=[...floor.keys()],roofIndex=[...roof.keys()]
    cell.streetObjects??=[]
    cell.streetObjects.push({absolute:true,solids,draw(batch) {
      batch.triangles(floor,groundIndex,ballast)
      if(roof.length) batch.triangles(roof,roofIndex,0x666563,true)
    }})
  }
  // Eine durchgehende Stirn und ein Geländer pro Brückenkante. Das
  // Profil folgt auch dem kleinen Längsversatz der beiden Portale.
  for(const [i,[a,b]] of railBed.portals.entries()) {
    const edge=[a.outer,[a.x,a.z],[b.x,b.z],b.outer]
    const [x,z]=a.outer,[u,v]=b.outer
    const length=Math.hypot(u-x,v-z),angle=Math.atan2(z-v,u-x)
    const top=Math.max(...edge.map(p=>terrain(...p)))+.18
    const heights=[a,a,b,b].map(({f,w})=>ceiling(f,w))
    const solids=[]
    for(let j=1;j<edge.length;j++) {
      const [l,m]=edge[j-1],[s,t]=edge[j]
      const dx=(t-m)*.085/Math.hypot(s-l,t-m),dz=(l-s)*.085/Math.hypot(s-l,t-m)
      solids.push({p:[[l-dx,m-dz],[s-dx,t-dz],[s+dx,t+dz],[l+dx,m+dz]],
        base:Math.min(heights[j-1],heights[j]),top:top+.85,absolute:true})
    }
    const cell=owner(x,z)
    cell.streetObjects??=[]
    cell.streetObjects.push({absolute:true,solids,draw(batch,lod) {
      for(let j=1;j<edge.length;j++) {
        const [l,m]=edge[j-1],[s,t]=edge[j]
        batch.triangles([[l,heights[j-1],m],[s,heights[j],t],[s,top,t],[l,top,m]],indices,concrete,i===1)
      }
      batch.box((x+u)/2,top,(z+v)/2,length+.17,.16,.26,concrete,angle)
      if(lod===2) return
      batch.box((x+u)/2,top+.82,(z+v)/2,length,.075,.095,steel,angle)
      const count=Math.ceil(length/1.35)
      for(let j=0;j<=count;j++) batch.pole(x+(u-x)*j/count,top+.41,z+(v-z)*j/count,.046,.82,steel)
    }})
  }
}

// Die Rasterfläche über dem Tunnel ist selbst das Deck. Nur die offenen
// Zufahrten ausschneiden. Der Abschluss ragt unter den Belag am Portal.
export function addPassages(owner,distribute) {
  addRailBed(owner,distribute)
  for(const {sections,spans,w,entry,exit,kind,rail,inner} of passages) {
    const left=inner===-1?-railBed.shoulder:-w,right=inner===1?railBed.shoulder:w
    // Je Rampe nur den Aussenrand schneiden. Innere Querschnitte
    // dürfen weder die Anzahl der Geländevertices noch die LOD erhöhen.
    if(!inner) for(const ramp of [sections.filter(f=>f.s<=entry),sections.filter(f=>f.s>=exit)]) {
      if(ramp.length<2) continue
      distribute(ramp.map(f=>f.point(-w-.045)).concat(ramp.reverse().map(f=>f.point(w+.045))))
    }
    for(const {a,b,covered} of spans) {
      const cell=owner(a.x,a.z)

      const solids=[]
      // Einlenkbereich an den flachen Rampenköpfen frei halten.
      const railings=a.s>=3&&b.s<=sections.at(-1).s-3
      const ya=ceiling(a,w),yb=ceiling(b,w)
      if(covered) solids.push({p:rect(a,b,left,right),base:Math.min(ya,yb),top:Math.max(ya,yb)+.17,absolute:true})
      const portal=covered&&!inner&&(a.s===entry?a:b.s===exit&&exit<sections.at(-1).s?b:null)
      if(portal) {
        const along=(d,t)=>{
          const [x,z]=portal.point(d)
          return [x+t*portal.dx,z+t*portal.dz]
        }
        solids.push({p:[along(-w,-.085),along(w,-.085),along(w,.085),along(-w,.085)],
          base:ceiling(portal,w),top:Math.max(rim(portal,w),rim(portal,-w))+1.03,absolute:true})
      }
      for(const side of [-1,1]) {
        if(side===inner) continue
        const d=side*w
        const top=covered?Math.max(ya,yb):Math.max(rim(a,d),rim(b,d))+(railings?1.04:.085)
        if(railings||covered) solids.push({p:rect(a,b,d,d+.13*side),base:Math.min(a.height(d),b.height(d))-.12,top,absolute:true})
      }
      cell.streetObjects??=[]
      cell.streetObjects.push({absolute:true,solids,draw(batch,lod) {
        const quad=(points,color,flip=false)=>batch.triangles(points,indices,color,flip)
        const vertex=(f,d,y)=>{
          const [x,z]=f.point(d)
          return [x,y,z]
        }
        const band=(l,r,y,z,color,flip)=>quad([vertex(a,l,y),vertex(a,r,y),vertex(b,r,z),vertex(b,l,z)],color,flip)
        const surface=(l,r,h,color)=>{
          const point=(f,d)=>vertex(f,d,f.height(d)+h)
          quad([point(a,l),point(a,r),point(b,r),point(b,l)],color)
        }
        const wall=(d,l,m,h,k,color)=>quad([vertex(a,d,l),vertex(b,d,m),vertex(b,d,k),vertex(a,d,h)],color,d>0)
        surface(left,right,0,rail?ballast:covered?0x4d4e50:0x666668)
        if(covered) {
          band(left,right,ya,yb,0x666563,true)
          if(lod<2&&Math.floor(a.s/1.7)%4===0) band(-.12,.12,ya-.04,yb-.04,0xffe8b0,true)
          if(portal) {
            const f=portal,y=ceiling(f,w)
            quad([vertex(f,-w,y),vertex(f,w,y),vertex(f,w,rim(f,w)+.18),vertex(f,-w,rim(f,-w)+.18)],concrete,f===b)
            const angle=Math.atan2(f.dx,f.dz)
            const top=Math.max(rim(f,-w),rim(f,w))+.18
            batch.box(f.x,top,f.z,2*w+.26,.16,.26,concrete,angle)
            if(lod<2) {
              batch.box(f.x,top+.82,f.z,2*w,.075,.095,steel,angle)
              const count=Math.ceil(2*w/1.35)
              for(let i=0;i<=count;i++) {
                const [x,z]=f.point((2*i/count-1)*w)
                batch.pole(x,top+.41,z,.046,.82,steel)
              }
            }
          }
        }
        for(const side of [-1,1]) {
          const d=side*w
          if(rail) surface(side*.72-.067,side*.72+.067,.013,steel)
          else if(kind!=='minor') surface(side*(w-.52)-.07,side*(w-.52)+.07,.006,0xeeeada)
          if(side===inner) continue
          const u=covered?ya:rim(a,d)+.085,v=covered?yb:rim(b,d)+.085
          wall(d,a.height(d)-.04,b.height(d)-.04,u,v,covered?0x85827f:concrete)
          if(covered) continue
          const outside=d+side*.15
          band(Math.min(d,outside),Math.max(d,outside),u,v,concrete)
          quad([vertex(a,outside,u),vertex(b,outside,v),vertex(b,outside,v-.23),vertex(a,outside,u-.23)],concrete,d>0)
          if(lod===2||!railings) continue
          const [x,z]=a.point(d)
          batch.pole(x,u+.48,z,.042,1,steel)
          for(const rise of [.45,.94]) {
            wall(d,u+rise,v+rise,u+rise+.06,v+rise+.06,steel)
            band(d-.036,d+.036,u+rise+.06,v+rise+.06,steel)
          }
        }
      }})
    }
  }
}
