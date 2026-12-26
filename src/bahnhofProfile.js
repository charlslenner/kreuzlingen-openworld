import { bahnhof, roads } from './area.js'
import { openings } from './bahnhofAccess.js'
import { terrain } from './terrain.js'

const {point,local}=bahnhof
const clamp=t=>Math.min(1,Math.max(0,t))
const lookup=new Map()
const key=(x,z)=>Math.floor(x/12)*1024+Math.floor(z/12)

// Die Anschlüsse liegen quer zur schrägen PU. Beide neuen Schnittkanten
// genau in die Folge der Trogquerschnitte einfügen. So teilen sich Wand,
// Decke und das anschliessende Podest dieselben Eckpunkte.
export function joinStation(route,approaches) {
  const {sections,frame,w,entry,exit}=route
  const west=route.name==='Gleisquerung West'
  if(!west && route.name!=='Bahnhof') return
  route.station=true
  const branches=route.branches=[]
  for(const spec of openings) {
    if(west!==(spec.id==='inselWest')) continue
    const {id,top,height,v,stairs}=spec
    const dir=top===spec.west?1:-1
    const end=dir===1?spec.east:spec.west
    const lo=v-spec.w,hi=v+spec.w,side=west?-dir:dir
    // Wie bei den beiden Trogeinfahrten ersetzt der modellierte Zugang
    // die generalisierte Wegachse. Kein ebener Wegbelag über dem Loch.
    if(id==='inselOst'||id==='platz') {
      const kind=id==='platz'?'path':'minor'
      const approach=roads.find(r=>{
        if(r.kind!==kind) return false
        const [[a,l],[b,h]]=r.p.map(local)
        return l>lo&&l<hi&&h>lo&&h<hi&&Math.min(a,b)<top&&Math.max(a,b)>top+2
      })
      if(!approach) throw Error('Bahnhofszugang nach Kartenimport prüfen: '+id)
      approaches.add(approach)
    }
    const edge=f=>local(f.point(w*side))
    const cuts=[lo,hi].map(limit=>{
      let a=entry,b=exit
      for(let i=0;i<38;i++) {
        const m=(a+b)/2
        if((edge(frame(m))[1]<limit)===west) a=m
        else b=m
      }
      return frame((a+b)/2)
    })
    sections.push(...cuts)
    sections.sort((a,b)=>a.s-b.s)
    const start=Math.min(...cuts.map(f=>f.s)),stop=Math.max(...cuts.map(f=>f.s))
    const rim=sections.filter(f=>f.s>=start&&f.s<=stop).map(f=>{
      const [s,v]=edge(f)
      if((s-end)*dir<.1) throw Error('Überlappender Abgang '+id)
      return {s,v,f}
    }).sort((a,b)=>a.v-b.v)
    const bottom=cuts[0].height()
    const length=Math.abs(end-top)
    const tread=stairs?.34:0,landing=1.32,half=stairs/2
    const count=stairs||Math.ceil(length/1.5)
    const at=i=>stairs?i*tread+(i>half?landing:0):length*i/count
    const runs=[]
    for(let i=0;i<count;i++) {
      if(stairs&&i===half) runs.push({a:at(i),b:at(i)+landing,t:i/count,u:i/count,pad:true})
      runs.push({a:at(i)+(stairs&&i===half?landing:0),b:at(i+1),t:i/count,u:(i+1)/count})
    }
    if(stairs) runs.push({a:at(count),b:length,t:1,u:1,pad:true})
    const split=id==='platz'?v:hi
    const ground=d=>terrain(...point(top,d))+height
    const level=(t,d)=>bottom+(ground(d)-bottom)*(1-t)
    function floor(s,d,y) {
      const distance=(s-top)*dir
      if(d<lo-1e-6||d>hi+1e-6||distance< -1e-6) return
      if(distance>length) {
        if(y>=-.38) return
        // Bis an die schräge Wand. Die Fuge auch bei seitlichem Einbiegen
        // sowie an der Innenseite eines Bogens lückenlos überdecken.
        const i=rim.findIndex((q,i)=>i&&d<=q.v+1e-6)
        if(i<1) return
        const a=rim[i-1],b=rim[i]
        if((s-a.s-(b.s-a.s)*(d-a.v)/(b.v-a.v))*dir>.025) return
        return bottom
      }
      if(d>split) return bottom
      if(!stairs) return level(clamp(distance/length),d)
      const advance=distance-Math.min(landing,Math.max(0,distance-half*tread))
      return level(clamp(Math.floor(advance/tread)/stairs),d)
    }
    const cut=bahnhof.frame.rect((top+end)/2,v,length,2*spec.w)
    branches.push({...spec,lo,hi,split,dir,end,side,start,stop,rim,bottom,length,runs,level,cut})
    const corners=cut.concat(rim.map(q=>q.f.point(w*side)))
    const xs=corners.map(p=>p[0]/12),zs=corners.map(p=>p[1]/12)
    for(let i=Math.floor(Math.min(...xs));i<=Math.max(...xs);i++)
      for(let j=Math.floor(Math.min(...zs));j<=Math.max(...zs);j++) {
        const k=i*1024+j
        if(!lookup.has(k)) lookup.set(k,[])
        lookup.get(k).push(floor)
      }
  }
}

export function stationOffset(x,z,y) {
  const floors=lookup.get(key(x,z))
  if(!floors) return
  const [s,d]=local([x,z])
  for(const floor of floors) {
    const h=floor(s,d,y)
    if(h!==undefined) return h-terrain(x,z)
  }
}
