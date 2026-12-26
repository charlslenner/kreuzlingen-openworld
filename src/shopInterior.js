import * as T from 'three'
import { Batch, canvasTexture } from './geometry.js'
import { layout, shopColliders } from './shopLayout.js'
import { shopCheckout } from './shopCheckout.js'
import { shopEntrance } from './shopEntrance.js'

// Atlas mit zwei Pixeln Innenrand pro Motiv. Eine Fläche pro Warenzeile
// oder Schild, alle im selben Zeichenaufruf. Lokales +Z ist die Vorderseite.
function surfaces() {
  const images=new Map(),positions=[],uv=[],panes=[]
  function quad(out,x,y,z,w,h,yaw,pitch) {
    const c=Math.cos(yaw),s=Math.sin(yaw)
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]) {
      const a=u*w/2,b=v*h/2,r=b*Math.sin(pitch)
      out.push(x+c*a+s*r,y+b*Math.cos(pitch),z-s*a+c*r)
    }
  }
  function glass(x,y,z,w,h,yaw=0) {
    quad(panes,x,y,z,w,h,yaw,0)
  }
  function art(key,x,y,z,w,h,yaw,draw,pitch=0) {
    if(!images.has(key)) images.set(key,{draw,index:images.size})
    const {index}=images.get(key)
    quad(positions,x,y,z,w,h,yaw,pitch)
    const l=(index%8+.01)/8,r=l+.98/8,t=1-((index>>3)+.02)/8,b=t-.96/8
    uv.push(l,b,r,b,r,t,l,b,r,t,l,t)
  }
  function finish(scene) {
    const map=canvasTexture(2048,1024,ctx=>{
      if(images.size>64) throw Error('Zu viele Motive im Ladenatlas')
      for(const {draw,index} of images.values()) {
        ctx.save()
        ctx.translate(index%8*256,(index>>3)*128)
        ctx.beginPath()
        ctx.rect(0,0,256,128)
        ctx.clip()
        ctx.fillStyle='#18191b'
        ctx.fillRect(0,0,256,128)
        draw(ctx)
        ctx.restore()
      }
    })
    const print=new T.BufferGeometry()
    print.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    print.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    scene.add(new T.Mesh(print,new T.MeshBasicMaterial({map})))
    const sheet=new T.BufferGeometry()
    sheet.setAttribute('position',new T.Float32BufferAttribute(panes,3))
    const material=new T.MeshBasicMaterial({color:0x9ad8fc,transparent:true,opacity:.105,
      depthWrite:false,side:T.DoubleSide,forceSinglePass:true})
    scene.add(new T.Mesh(sheet,material))
  }
  return {glass,art,finish}
}

// Feste Lichtstimmung im Innenraum. Die Spots kosten keine dynamischen
// Lichtquellen. Unterseiten, Seitenflächen und Sockel sind abgedunkelt.
function bake(b) {
  const {positions:p,normals:n,colors:c}=b
  for(let i=0;i<p.length;i+=3) {
    const x=p[i],y=p[i+1],z=p[i+2]
    const factor=(.84+.09*n[i]+.24*n[i+1]+.05*n[i+2])*Math.min(1,.61+y*.55)
    const warm=Math.max(0,1-Math.min((x+7.14)**2, (z+6.2)**2+(x-.78)**2)*.8)
    c[i]*=factor*(1+warm*.16)
    c[i+1]*=factor
    c[i+2]*=factor*(1-warm*.14)
  }
}

export function shopInterior(scene,world) {
  shopColliders(world)
  const b=new Batch()
  const shop={b,layout,...surfaces()}
  for(const {x,z,w,d,h,base} of layout.walls) b.box(x,(h+base)/2,z,w,h-base,d,0x18191d)
  shopCheckout(shop)
  shopEntrance(shop)
  for(const name of ['fruit','window','ice','islands','coolers']){
    for(const {x,z,w,d,h} of [layout[name]].flat()) b.box(x,h/2,z,w,h,d,0x373845)
  }
  b.box(-3.18,3.52,-3.01,11.95,.05,5.98,0x222225)
  bake(b)
  const mesh=b.flush(scene,false,new T.MeshBasicMaterial({vertexColors:true}))
  mesh.name='avec – Ladeneinrichtung'
  shop.finish(scene)
}
