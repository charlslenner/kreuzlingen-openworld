import data from './a7Roads.json' with {type:'json'}
import { project } from './area.js'
import { passages } from './passages.js'

// Die Stadt liefert die befahrbare Fläche bis zum Einschnitt. Streifen
// nur auf den durchgehenden Achsen anbringen, die Kreiselarme frei lassen.
export function motorwayApproach(distribute,emit) {
  for(const route of passages) {
    if(route.kind!=='motorway') continue
    const name=route.name.endsWith('Ost')?'A7 · Kreuzlingen Nord':'A7 · Girsbergtunnel'
    for(const {a,b,covered} of route.spans) {
      if(covered) break
      distribute({name,main:true,p:[a.point(),b.point()]})
    }
  }
  for(const [points,from,to] of [
    [data.outbound,26,46],
    [data.inbound,283,301]
  ]) {
    let phase=0
    for(let i=from;i<to;i++) {
      const p=points.slice(i,i+2).map(project)
      const [[x,z],[a,b]]=p,n=Math.hypot(a-x,b-z),ux=(a-x)/n,uz=(b-z)/n
      const name=points===data.outbound?'A7 · Müllheim':'A7 · Kreuzlingen Nord'
      distribute({p,main:true,name})
      function stripe(d,start,end) {
        if(end<=start) return
        const mid=(start+end)/2
        emit({x:x+mid*ux-uz*d,z:z+mid*uz+ux*d,ux,uz,length:end-start,width:.15,color:0xf5f2df,y:.012})
      }
      for(let t=0;t<n;t+=10) for(const d of [-3.3,3.3]) stripe(d,t,Math.min(n,t+10))
      for(let t=-phase;t<n;t+=18) stripe(0,Math.max(0,t),Math.min(t+6,n))
      phase=(phase+n)%18
    }
  }
}
