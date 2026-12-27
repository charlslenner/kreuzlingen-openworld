import data from './a7Roads.json' with {type:'json'}
import { project } from './area.js'

// Die Stadt liefert die befahrbare Fläche bis zum Einschnitt. Streifen
// nur auf den durchgehenden Achsen anbringen, die Kreiselarme frei lassen.
export function motorwayApproach(owner,distribute,emit) {
  for(const [points,from,to,signs] of [
    [data.outbound,26,46,new Map([[29,'A7   Müllheim  ↑'],[40,'Girsberg  ↑']])],
    [data.inbound,283,301,new Map([[295,'Kreuzlingen Nord  ↑']])]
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
      if(!signs.has(i)) continue
      const u=x-uz*6.1,v=z+ux*6.1,cell=owner(u,v),yaw=Math.atan2(-ux,-uz)
      cell.signs.push({x:u,z:v,kind:'motorway',labels:[{name:signs.get(i),yaw,y:3.12,w:4.38,h:1.05}]})
      cell.streetObjects??=[]
      cell.streetObjects.push({boxes:[[u,v,.16,.16,3.7]],draw(batch) {
        batch.pole(u,1.57,v,.078,3.14,0x747e85)
      }})
    }
  }
}
