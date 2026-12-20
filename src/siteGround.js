import { bruecken, bahnhof } from './area.js'
import { elevation } from './landmarks.js'

// Kleine, bewusst modellierte Höhen über dem Raster. Die Dreiecke
// existieren unabhängig vom Ladezustand ihrer grafischen Abschnitte.
const cells=new Map(),surfaces=[]
const key=(x,z)=>Math.floor(x/8)*1024+Math.floor(z/8)
function surface(p,indices,color) {
  surfaces.push({p,indices,color})
  for(let i=0;i<indices.length;i+=3) {
    const [x,y,z]=p[indices[i]],[a,h,b]=p[indices[i+1]],[u,k,v]=p[indices[i+2]]
    const det=(a-x)*(v-z)-(u-x)*(b-z)
    if(Math.abs(det)<1e-8) continue
    const sample=(px,pz)=>{
      const s=((px-x)*(v-z)-(pz-z)*(u-x))/det
      const t=((pz-z)*(a-x)-(px-x)*(b-z))/det
      return s>=-1e-7 && t>=-1e-7 && s+t<=1.0000001 ? y+s*(h-y)+t*(k-y) : 0
    }
    for(let m=Math.floor(Math.min(x,a,u)/8);m<=Math.floor(Math.max(x,a,u)/8);m++)
      for(let n=Math.floor(Math.min(z,b,v)/8);n<=Math.floor(Math.max(z,b,v)/8);n++) {
        const id=m*1024+n
        if(!cells.has(id)) cells.set(id,[])
        cells.get(id).push(sample)
      }
  }
}

// Begrünte Böschung zwischen Fahrbahn und separatem Weg.
for(const [a,b,d] of [[104,126,2.86],[126,144,4.5],[144,189,2.86],[199,204,2.86],[204,240,4.99],[240,288,2.86]]) {
  const row=t=>[d,(d+7.34)/2,7.34].map((v,i)=>{
    const [x,z]=bruecken.at(t,-v)
    return [x,i===1?.29*Math.min(1,(t-a)/3,(b-t)/3):-.014,z]
  })
  for(let s=a;s<b;s+=3) {
    const p=row(s).concat(row(Math.min(s+3,b)))
    surface(p,[0,3,4,0,4,1],0x80994e)
    surface(p,[1,4,5,1,5,2],0x768f4f)
  }
}

const ramp=elevation(bahnhof.point(283,-10.3),bahnhof.point(294,-10.3))
const slope=(s,d)=>{
  const [x,z]=ramp.point(s,d)
  return [x,s*.12,z]
}
surface([slope(0,.01),slope(11,.01),slope(11,2.91),slope(0,2.91)],[0,1,2,0,2,3],0xba9c76)

export function siteOffset(x,z) {
  const list=cells.get(key(x,z))
  let height=0
  if(list) for(const sample of list) height=Math.max(height,sample(x,z))
  return height
}

export function addSiteGround(owner) {
  for(const {p,indices,color} of surfaces) {
    const [x,,z]=p[0],cell=owner(x,z)
    cell.streetObjects??=[]
    cell.streetObjects.push({draw:b=>b.triangles(p,indices,color)})
  }
  const cell=owner(...ramp.point(5,1.4))
  cell.streetObjects??=[]
  cell.streetObjects.push({draw(b) {
    const f=ramp.draw(b),iron=0x41494b
    for(const d of [.01,2.91])
      f.surface([[0,d,0],[11,d,1.32],[11,d,-.03],[0,d,-.03]],[0,1,2,0,2,3],0xba9c76,d===.01)
    f.box(10.98,1.46,.65,.04,2.9,1.34,0xba9c76)
    for(let i=0;i<9;i++) f.box(i*1.36,2.9,.49+i*.1632,.07,.07,1.07,iron)
    f.box(5.5,2.9,1.64,11.1,.08,.08,iron,-.119)
  },solids:[
    {p:ramp.rect(5.5,2.9,11,.08),top:2.31},
    {p:ramp.rect(6.75,.01,8.5,.04),top:1.32},
    {p:ramp.rect(10.98,1.46,.04,2.9),top:1.32}
  ]})
}
