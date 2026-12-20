import { passages } from './passages.js'
import { terrain } from './terrain.js'

const concrete=0xb7b3aa,steel=0x485258
const indices=[0,1,2,0,2,3]
const rect=(a,b,l,r)=>[a.point(l),a.point(r),b.point(r),b.point(l)]
const rim=(f,d)=>terrain(...f.point(d))
const ceiling=(f,w)=>Math.min(f.height()+4.86,rim(f,-w)-.32,rim(f,w)-.32,rim(f,0)-.32)

// Die Rasterfläche über dem Tunnel ist selbst das Deck. Nur die offenen
// Zufahrten ausschneiden. Der Abschluss ragt unter den Belag am Portal.
export function addPassages(owner,distribute) {
  for(const {sections,spans,w,entry,exit,kind,rail} of passages) {
    // Je Rampe nur den Aussenrand schneiden. Innere Querschnitte
    // dürfen weder die Anzahl der Geländevertices noch die LOD erhöhen.
    for(const ramp of [sections.filter(f=>f.s<=entry),sections.filter(f=>f.s>=exit)]) {
      if(ramp.length<2) continue
      distribute(ramp.map(f=>f.point(-w-.045)).concat(ramp.reverse().map(f=>f.point(w+.045))))
    }
    for(const {a,b,covered} of spans) {
      const cell=owner(a.x,a.z)

      const solids=[]
      // Einlenkbereich an den flachen Rampenköpfen frei halten.
      const railings=a.s>=3&&b.s<=sections.at(-1).s-3
      const ya=ceiling(a,w),yb=ceiling(b,w)
      if(covered) solids.push({p:rect(a,b,-w,w),base:Math.min(ya,yb),top:Math.max(ya,yb)+.17,absolute:true})
      const portal=covered&&(a.s===entry?a:b.s===exit&&exit<sections.at(-1).s?b:null)
      if(portal) {
        const along=(d,t)=>{
          const [x,z]=portal.point(d)
          return [x+t*portal.dx,z+t*portal.dz]
        }
        solids.push({p:[along(-w,-.085),along(w,-.085),along(w,.085),along(-w,.085)],
          base:ceiling(portal,w),top:Math.max(rim(portal,w),rim(portal,-w))+1.03,absolute:true})
      }
      for(const side of [-1,1]) {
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
        surface(-w,w,-.018,rail?0x80766b:covered?0x4d4e50:0x666668)
        if(covered) {
          band(-w,w,ya,yb,0x666563,true)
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
          else if(kind!=='minor') surface(side*(w-.52)-.07,side*(w-.52)+.07,-.004,0xeeeada)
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
