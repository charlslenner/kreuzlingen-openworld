import { WORLD } from './config.js'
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

// Zwei geschlossene Schlagbäume je Zollstelle. Ihr Mittelpunkt ist der
// amtliche Schnittpunkt der Schweizer Fahrbahn, die Breite eine Annäherung.
// Alle Teile stehen auf der Aussenseite. Physisch gilt nur country.fits.
export function addBorder(owner,country,centre,roads,project) {
  const gates=[[286.94,-579.76,5.05],[568.85,-500.79,3.55]].map(([x,z,half])=>{
    const [u,v]=project([x,z])
    const point=roads.find(r=>r.kind==='primary' && r.p.some(([a,b])=>
      Math.hypot(u-a,v-b)<2 && country.nearest(a,b).d<.001))?.p.find(p=>country.nearest(...p).d<.001)
    if(!point) throw Error('Fahrspur am Zoll prüfen')
    return {point,half}
  })
  function install(x,z,object) {
    const cell=owner(x,z)
    cell.streetObjects??=[]
    cell.streetObjects.push(object)
  }
  for(const {x,z,dx,dz} of country.edges) {
    const n=Math.hypot(dx,dz),ux=dx/n,uz=dz/n,angle=-Math.atan2(uz,ux)
    const side=country.inside(x+dx/2-uz*.1,z+dz/2+ux*.1)?-1:1
    const point=(t,d=.22)=>[x+t*ux-d*uz*side,z+t*uz+d*ux*side]
    function rail(from,to) {
      const count=Math.ceil((to-from)/2.45),span=(to-from)/count
      for(let i=0;i<count;i++) {
        const [a,b]=point(from+(i+.5)*span)
        if(Math.hypot(a-centre[0],b-centre[1])>WORLD.radius+WORLD.view) continue
        install(a,b,{draw(batch,lod) {
          batch.box(a,.98,b,span+.006,.073,.078,0x596268,angle)
          batch.box(a,.48,b,.092,1.08,.092,0x475457,angle)
          if(lod<2) batch.box(a,.51,b,span+.006,.055,.06,0x788387,angle)
        }})
      }
    }
    let start=0
    for(const {point:[u,v],half} of gates) {
      const t=(u-x)*ux+(v-z)*uz
      if(t<=0||t>=n||Math.abs((u-x)*uz-(v-z)*ux)>.001) continue
      rail(start,t-half)
      start=t+half
      const [a,b]=point(t,.34)
      install(a,b,{gate:true,draw(batch,lod) {
        const metal=0x3e4c51,white=0xf5f2e7,red=0xd42e21
        for(const sign of [-1,1]) {
          function box(dist,y,w,h,d,color,shift=.34) {
            const [x,z]=point(t+dist*sign,shift)
            batch.box(x,y,z,w,h,d,color,angle)
          }
          box(half,.08,.71,.22,.64,0xa8a79e)
          box(half,.68,.48,1.08,.51,0xd9dad3)
          box(half,1.23,.5,.11,.53,metal)
          box(half,1.34,.19,.115,.18,0xf7ae26)
          box(half,.95,.31,.31,.14,metal,.1)
          box(half/2+.025,.95,half-.05,.155,.093,white,.09)
          if(lod===2) continue
          for(let i=.42;i<half-.25;i+=.84) box(i,.95,.38,.16,.098,red,.09)
          box(half,.44,.26,.23,.025,metal,.078)
          box(half,.52,.18,.042,.03,red,.076)
          box(half+.55,.42,.13,.91,.13,white)
          box(half+.55,.7,.14,.18,.14,red)
        }
      }})
    }
    rail(start,n)
  }
}
