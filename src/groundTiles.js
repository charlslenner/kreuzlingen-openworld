import * as T from 'three'
import { canvasTexture, randomSequence } from './geometry.js'
import { WORLD } from './config.js'
import { seedAt,distance } from './spatial.js'
import { centre,rotation,surface } from './area.js'

import { widths } from './markings.js'
const pad=16
let mask
export function decodeSurface({span,rle}) {
  const pixels=new Uint8Array(span*span)
  let i=0
  for(const byte of atob(rle)) {
    const run=byte.charCodeAt(0),end=i+(run>>2)
    pixels.fill(run&3,i,end)
    i=end
  }
  if(i!==pixels.length) throw Error('Bodenmaske unvollständig')
  return pixels
}

function landCover(ctx,cell) {
  if(distance(cell.bounds,...centre)>WORLD.detailRadius+4) return
  const {span}=surface
  if(!mask) {
    mask=document.createElement('canvas')
    mask.width=mask.height=span
    const g=mask.getContext('2d'),image=g.createImageData(span,span)
    const palette=[[0,0,0],[124,169,83],[170,171,163],[152,167,115]]
    decodeSurface(surface).forEach((value,i)=>{
      if(!value) return
      const r=Math.hypot(i%span-span/2+.5,Math.floor(i/span)-span/2+.5)
      const t=T.MathUtils.smoothstep(WORLD.detailRadius-r,0,WORLD.blend)
      image.data.set(palette[value],4*i)
      image.data[4*i+3]=Math.round(255*t)
    })
    g.putImageData(image,0,0)
  }
  ctx.save()
  ctx.translate(...centre)
  ctx.rotate(rotation)
  ctx.drawImage(mask,-span/2,-span/2)
  ctx.restore()
}

let grain
function noise() {
  if(grain) return grain
  grain=document.createElement('canvas')
  grain.width=grain.height=128
  const ctx=grain.getContext('2d'), img=ctx.createImageData(128,128)
  const random=randomSequence(450)
  for(let i=0;i<img.data.length;i+=4) {
    const value=random()*255
    img.data[i]=img.data[i+1]=img.data[i+2]=value
    img.data[i+3]=14
  }
  ctx.putImageData(img,0,0)
  return grain
}

// Repaint all overlapping strokes in global coordinates. A gutter surrounds
// each tile so bilinear filtering and mipmaps sample the neighbouring road.
export function paint(ctx,cell,scale,size) {
  const {left,top,contacts,roads,shade}=cell
  ctx.fillStyle='#86b65d'
  ctx.fillRect(0,0,size,size)
  ctx.save()
  ctx.translate(pad-left*scale,pad-top*scale)
  ctx.scale(scale,scale)
  function path(p) {
    ctx.beginPath()
    for(const [x,z] of p) ctx.lineTo(x,z)
  }
  function stroke(p,color,width) {
    path(p)
    ctx.strokeStyle=color
    ctx.lineWidth=width
    ctx.stroke()
  }
  ctx.lineJoin=ctx.lineCap='round'
  landCover(ctx,cell)
  for(let i=Math.floor((left-16)/32);i<=Math.floor((left+WORLD.chunk+16)/32);i++)
    for(let j=Math.floor((top-16)/32);j<=Math.floor((top+WORLD.chunk+16)/32);j++) {
      const random=randomSequence(seedAt([i,j]))
      for(let k=0;k<12;k++) {
        ctx.fillStyle=k%2 ? '#ffffff09' : '#345a3710'
        ctx.beginPath()
        ctx.arc((i+random())*32,(j+random())*32,2+random()*8,0,2*Math.PI)
        ctx.fill()
      }
    }
  for(const p of cell.parking) {
    path(p)
    ctx.fillStyle='#898e90'
    ctx.fill()
  }
  for(const {p:[a,b],count} of cell.bays) {
    const dx=b[0]-a[0],dz=b[1]-a[1],n=Math.abs(count)
    const depth=4.8*Math.sign(count)/Math.hypot(dx,dz)
    const offset=([x,z])=>[x-dz*depth,z+dx*depth]
    path([a,b,offset(b),offset(a)])
    ctx.fillStyle='#82898c'
    ctx.fill()
    stroke([a,b],'#f4efde',.14)
    for(let i=0;i<=n;i++) {
      const point=[a[0]+dx*i/n,a[1]+dz*i/n]
      stroke([point,offset(point)],'#f4efde',.14)
    }
  }
  for(const {p} of contacts) stroke([...p,p[0]],'#b8b6a8',3.4)
  for(const site of cell.sites) site.paint(ctx)
  ctx.fillStyle='#a9acac'
  path([[-9,32],[16,32],[13,2],[31,1],[33,-11],[18,-20],[-11,-15],[-21,8]])
  ctx.fill()
  for(const [extra,color] of [[3.1,'#c8c6bb'],[.5,'#e0ded2'],[0,'#616a74']]) {
    for(const {kind,p} of roads) {
      const small=(widths[kind]||2)<4
      if(small && extra) continue
      stroke(p,kind==='rail'?'#847b70':small?'#b9b5a8':color,(widths[kind]||2)+extra)
    }
  }
  ctx.lineCap='butt'
  for(const {p} of contacts)
    for(const r of [3,1.5,.7]) stroke([...p,p[0]],'#21223724',r)
  for(const [x,z] of shade) {
    const spot=ctx.createRadialGradient(x,z,0,x,z,3.4)
    spot.addColorStop(0,'#1c3e2c90')
    spot.addColorStop(1,'#29412a00')
    ctx.fillStyle=spot
    ctx.fillRect(x-3.4,z-3.4,6.8,6.8)
  }
  ctx.restore()
  ctx.save()
  const dx=(left*scale-pad)%128,dz=(top*scale-pad)%128
  ctx.translate(-dx,-dz)
  ctx.fillStyle=ctx.createPattern(noise(),'repeat')
  ctx.fillRect(dx,dz,size,size)
  ctx.restore()
}

export function groundTile(cell) {
  const span=WORLD.chunk, scale=WORLD.pixelsPerMetre, size=span*scale+2*pad
  const map=canvasTexture(size,size,ctx=>paint(ctx,cell,scale,size))
  // A context restore regenerates the active tiles from their spatial index.
  // Free the large CPU canvas as soon as the texture has reached the GPU.
  map.onUpdate=()=>{ map.image.width=map.image.height=1 }
  map.offset.setScalar(pad/size)
  map.repeat.setScalar(span*scale/size)
  const mesh=new T.Mesh(new T.PlaneGeometry(span,span),new T.MeshLambertMaterial({map}))
  mesh.rotation.x=-Math.PI/2
  mesh.position.set(cell.left+span/2,-.02,cell.top+span/2)
  mesh.receiveShadow=true
  return mesh
}

export function releaseGround(mesh) {
  const {map}=mesh.material
  mesh.removeFromParent()
  mesh.geometry.dispose()
  mesh.material.dispose()
  map.dispose()
  // Release Safari's backing canvas as well as the WebGL texture.
  map.image.width=map.image.height=0
}
