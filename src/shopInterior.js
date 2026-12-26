import * as T from 'three'
import { Batch, canvasTexture } from './geometry.js'
import { layout, shopColliders } from './shopLayout.js'
import { shopCheckout } from './shopCheckout.js'
import { shopEntrance } from './shopEntrance.js'
import { cooling } from './shopCooling.js'
import { shelves } from './shopShelves.js'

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
    const factor=(.77+.14*n[i]+.35*n[i+1]+.11*n[i+2])*Math.min(1,.57+y*.61)
    const warm=Math.max(0,1-Math.min((x+7.14)**2, (z+6.2)**2+(x-.78)**2)*.8)
    const lit=y>2 && n[i+1]<0 && c[i]>.93 && c[i+1]>.8
    if(!lit) {
      c[i]*=factor*(1+warm*.21)
      c[i+1]*=factor
      c[i+2]*=factor*(1-warm*.16)
    }
  }
}

function ceiling({b}) {
  const dark=0x15151a, iron=0x303035, black=0x0d0d11
  for(const {x,z,w,d,h} of layout.roof) {
    b.box(x,h-.02,z,w,.036,d,black)
    for(let v=z-d/2+.054;v<z+d/2;v+=.116)
      b.box(x,3.488,v,w,.048,.047,iron)
  }
  // Dunkle Leibung über dem Schaufenster. Der bestehende Sturz bleibt frei.
  b.box(-3.23,3.148,-.19,11.86,.77,.048,dark)
  for(const x of [-8.77,-6.97,-4.66,-2.35,0,2.35]) {
    b.box(x,3.401,-2.99,.096,.16,5.61,dark)
    b.box(x,3.33,-2.99,.17,.025,5.61,iron)
    if(x<2) for(const s of [-1,1])
      b.wall([x+.06,-2.99+1.81*s],[x+2.25,-2.99-1.81*s],3.364,.036,.045,iron)
  }
  for(const {x,z,w} of layout.tracks) {
    for(let i=0;i<3;i++) b.box(x,3.397,z-.14-i*.038,w,.029,.03,i===1?iron:dark)
    b.box(x,3.252,z,w,.066,.066,black)
    for(let u=x-w/2+.25;u<x+w/2;u+=1.03) {
      b.box(u,3.31,z,.026,.12,.03,iron)
      const angle=.32*Math.sin(9*u)
      b.box(u,3.2,z,.087,.078,.08,iron)
      const lens=u+.18*Math.sin(angle)
      b.box(u+.09*Math.sin(angle),3.119,z,.135,.17,.135,black,0,angle)
      b.box(lens,3.033,z,.139,.026,.139,iron,0,angle)
      b.box(lens,3.017,z,.099,.015,.099,0xfffff2,0,angle)
    }
  }
  for(const {x,z,w,d,base:bottom} of layout.vents) {
    const base=bottom+.027
    b.box(x,base+.23,z,w-.13,.4,d-.13,iron)
    b.box(x,base+.044,z,w,.078,d,0xc3bfb7)
    b.box(x,base+.004,z,.93,.02,.93,black)
    b.box(x,base-.009,z,.77,.018,.77,0x8d8e90)
    for(let i=-8;i<=8;i++) b.box(x,base-.02,z+i*.04,.69,.013,.033,iron)
    for(const s of [-1,1]) b.box(x+s*.52,3.39,z,.022,.27,.022,dark)
  }
}

export function shopInterior(scene,world) {
  shopColliders(world)
  const b=new Batch()
  const shop={b,layout,...surfaces()}
  for(const {x,z,w,d,h,base} of layout.walls) b.box(x,(h+base)/2,z,w,h-base,d,0x18191d)
  shopCheckout(shop)
  shopEntrance(shop)
  cooling(shop)
  shelves(shop)
  ceiling(shop)
  bake(b)
  const mesh=b.flush(scene,false,new T.MeshBasicMaterial({vertexColors:true}))
  // Nach dem Einrechnen des Lichts braucht die GPU keine Normalen mehr.
  mesh.geometry.deleteAttribute('normal')
  mesh.name='avec – Ladeneinrichtung'
  shop.finish(scene)
}
