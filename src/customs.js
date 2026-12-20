import { ShapeUtils, Vector2 } from 'three'

// Die Basiskarte führt die zusammenhängenden Dächer über beiden
// Autobahnspuren als vier Vollkörper. Die Durchfahrt ist ein Platzhalter.
export function customsRoofs(buildings,project) {
  const corners=[[-423.57,-700.76],[-451.33,-680.06],[-414.28,-700.16],[-430.72,-640.73]]
  const reference=project([-427,-650])
  for(const corner of corners) {
    const house=buildings.find(b=>b.h===10&&String(b.p[0])===String(project(corner)))
    if(!house||house.frontage||house.site) throw Error('Dach am Autobahnzoll prüfen')
    const {p}=house,base=6.2,top=house.h
    const supports=p.filter((_,i)=>i%2===0).filter(([x,z])=>{
      for(const [a,b] of [[[-415,-722],[-450,-599]],[[-404,-719],[-436,-605]]]) {
        const [u,v]=project(a),[l,r]=project(b)
        if(Math.abs((x-u)*(r-v)-(z-v)*(l-u))<6*Math.hypot(l-u,r-v)) return false
      }
      return true
    })
    const solids=supports.map(([x,z])=>({top:base,p:[[x-.23,z-.23],[x+.23,z-.23],[x+.23,z+.23],[x-.23,z+.23]]}))
    house.frontage={id:'autobahnzoll',base,top,solids,reference,labels:[],*draw(b) {
      b.prism(p,base,top,0xb9b9b2,0x84888a)
      const triangles=ShapeUtils.triangulateShape(p.map(q=>new Vector2(...q)),[])
      b.triangles(p.map(([x,z])=>[x,base,z]),triangles.flat(),0x8e9190)
      for(const [x,z] of supports) b.box(x,base/2,z,.46,base,.46,0x9b9c96)
    }}
  }
}
