import * as T from 'three'
import { canvasTexture, randomSequence } from './geometry.js'
import { buildings, centre, roads, shop, trees } from './area.js'

// Paint roads and contacts once into one ground texture. Road widths, surface
// materials, parking and paving are illustrative, not survey measurements.
export function ground(scene) {
  const random = randomSequence(450)
  const size=2048, span=320
  const map=canvasTexture(size,size,ctx=>{
    ctx.fillStyle='#86b65d'
    ctx.fillRect(0,0,size,size)
    ctx.scale(size/span,size/span)
    ctx.translate(span/2-centre[0],span/2-centre[1])
    function path(p) {
      ctx.beginPath()
      for (const [x,z] of p) ctx.lineTo(x,z)
    }
    function stroke(p,color,width) {
      path(p)
      ctx.strokeStyle=color
      ctx.lineWidth=width
      ctx.stroke()
    }
    ctx.lineJoin=ctx.lineCap='round'
    for (let i=0;i<1200;i++) {
      ctx.fillStyle=i%2 ? '#ffffff09' : '#345a3710'
      ctx.beginPath()
      ctx.arc(random()*320-160,random()*320-160,2+random()*8,0,2*Math.PI)
      ctx.fill()
    }
    for (const {p} of [...buildings,shop]) {
      stroke([...p,p[0]],'#b8b6a8',3.4)
    }
    ctx.fillStyle='#a9acac'
    path([[-9,32],[16,32],[13,2],[31,1],[33,-11],[18,-20],[-11,-15],[-21,8]])
    ctx.fill()
    const width={ secondary:8.6, minor:4.5, footway:1.8, path:1.4, track:2.7 }
    for (const [extra,color] of [[3.1,'#c8c6bb'],[.5,'#e0ded2'],[0,'#616a74']]) {
      for (const {kind,p} of roads) {
        const small = kind!=='minor' && kind!=='secondary'
        if (small && extra) continue
        stroke(p,small ? '#b9b5a8' : color,(width[kind]||2)+extra)
      }
    }
    ctx.lineCap='butt'
    for (const {kind,p} of roads) if (kind==='secondary') {
      ctx.setLineDash([3,4])
      stroke(p,'#f5f2df',.18)
      ctx.setLineDash([])
      for (const side of [-1,1]) stroke(p.map(([x,z])=>[x,z+side*3.86]),'#e4dfca',.13)
    }
    for (const {p} of [...buildings,shop]) {
      for (const r of [3,1.5,.7]) stroke([...p,p[0]],'#21223724',r)
    }
    for (const [x,z] of trees) {
      const spot=ctx.createRadialGradient(x,z,0,x,z,3.4)
      spot.addColorStop(0,'#1c3e2c90'); spot.addColorStop(1,'#29412a00')
      ctx.fillStyle=spot
      ctx.fillRect(x-3.4,z-3.4,6.8,6.8)
    }
    const img = ctx.getImageData(0,0,size,size)
    for (let i=0;i<img.data.length;i+=4) {
      const n=14*(random()-.5)
      for(let j=0;j<3;j++) img.data[i+j]+=n
    }
    ctx.putImageData(img,0,0)
  })
  const plane=new T.Mesh(new T.PlaneGeometry(span,span),new T.MeshLambertMaterial({map}))
  plane.rotation.x=-Math.PI/2
  plane.position.set(centre[0],-.02,centre[1])
  plane.receiveShadow=true
  scene.add(plane)

  // Separate higher detail concrete in the forecourt.
  const concrete=canvasTexture(1024,1024,ctx=>{
    const img=ctx.createImageData(1024,1024)
    for (let i=0;i<img.data.length;i+=4) {
      const grain=random()*20+156
      img.data.set([grain,grain+2,grain+3,255],i)
    }
    ctx.putImageData(img,0,0)
    for (let i=0;i<1024;i+=128) {
      ctx.fillStyle='#51535c55'
      ctx.fillRect(i,0,2,1024)
      ctx.fillRect(0,i,1024,2)
      ctx.fillStyle='#ffffff44'
      ctx.fillRect(i+2,0,1,1024)
      ctx.fillRect(0,i+2,1024,1)
    }
    for (let i=0;i<200;i++) {
      ctx.fillStyle='#54453609'
      ctx.beginPath()
      ctx.ellipse(random()*1024,random()*1024,5+random()*28,random()*8,random()*6,0,7)
      ctx.fill()
    }
  })
  const court=new T.Mesh(new T.PlaneGeometry(24,29),new T.MeshLambertMaterial({map:concrete}))
  court.rotation.x=-Math.PI/2
  court.position.set(0,-.009,14.5)
  court.receiveShadow=true
  scene.add(court)
}
