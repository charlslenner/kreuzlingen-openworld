import { approachRoads } from './passages.js'
import * as T from 'three'
import { roadInk } from './roadInk.js'
import { groundGeometry } from './terrainMesh.js'
import { paintForecourt, shopFloor } from './ground.js'
import { bridgeRoads, lowBridges } from './bridges.js'
import { replacedRoads } from './underpass.js'
import { canvasTexture, randomSequence } from './geometry.js'
import { WORLD } from './config.js'
import { distance } from './spatial.js'
import { centre,rotation,shop,surface,emmishofen,bruecken,haupt,kreisel,loewen } from './area.js'
import { surfacePixels } from './surfaces.js'

import { widths } from './markings.js'
import { bahnhof, mamma, national, schuetzen, bernrain } from './area.js'
import { paintKonstanzer } from './konstanzerStreet.js'
import { paintFinkern } from './finkernStreet.js'
export { groundGeometry }

const pad=16
const repeatMetres=16
let mask
let groundPatterns

function patterns(ctx) {
  const size=repeatMetres*WORLD.pixelsPerMetre
  groundPatterns ??= [
    [52,[112,134,77],[[3,18],[9,22],[24,20],[48,17]],27], // Gras
    [93,[91,91,88],[[4,12],[13,14],[35,16]],36], // Asphalt
    [24,[171,167,158],[[4,20],[14,18],[40,10]],23] // Concrete
  ].map(([seed,color,scales,grain])=>{
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=size
    const g=canvas.getContext('2d'),image=g.createImageData(size,size)
    image.data.set(surfacePixels(size,seed,color,scales,grain))
    g.putImageData(image,0,0)
    return canvas
  })
  const transform=new DOMMatrix().scale(1/WORLD.pixelsPerMetre)
  return groundPatterns.map(canvas=>{
    const pattern=ctx.createPattern(canvas,'repeat')
    pattern.setTransform(transform)
    return pattern
  })
}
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
    const palette=[[0,0,0],[103,124,76],[166,164,153],[138,145,103]]
    decodeSurface(surface).forEach((value,i)=>{
      if(!value) return
      const r=Math.hypot(i%span-span/2+.5,Math.floor(i/span)-span/2+.5)
      const t=T.MathUtils.smoothstep(WORLD.detailRadius-r,0,WORLD.blend)
      image.data.set(palette[value],4*i)
      image.data[4*i+3]=Math.round((value===2 ? 220 : 100)*t)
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
  const {left,top,contacts,visibleRoads:roads=cell.roads,shade}=cell
  const [grass,asphalt,concrete]=patterns(ctx)
  ctx.save()
  ctx.translate(pad-left*scale,pad-top*scale)
  ctx.scale(scale,scale)
  ctx.fillStyle=grass
  ctx.fillRect(left-pad/scale,top-pad/scale,size/scale,size/scale)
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
  for(const p of cell.parking) {
    path(p)
    ctx.fillStyle=asphalt
    ctx.fill()
  }
  for(const {p:[a,b],count} of cell.bays) {
    const dx=b[0]-a[0],dz=b[1]-a[1],n=Math.abs(count)
    const depth=4.8*Math.sign(count)/Math.hypot(dx,dz)
    const offset=([x,z])=>[x-dz*depth,z+dx*depth]
    path([a,b,offset(b),offset(a)])
    ctx.fillStyle=asphalt
    ctx.fill()
    stroke([a,b],'#f4efde',.14)
    for(let i=0;i<=n;i++) {
      const point=[a[0]+dx*i/n,a[1]+dz*i/n]
      stroke([point,offset(point)],'#f4efde',.14)
    }
  }
  function plots(roadway) {
    for(const plot of cell.emmishofenPlots) if(plot.roadway===roadway) {
      path(plot.p)
      ctx.fillStyle=plot.color??asphalt
      ctx.fill()
    }
  }
  plots(false)
  for(const contact of contacts) {
    const {p,site}=contact
    if(contact.frontage?.id==='autobahnzoll') {
      path(p)
      ctx.fillStyle=concrete
      ctx.fill()
      stroke([...p,p[0]],concrete,2)
    }
    if(contact.frontage?.base) continue
    stroke([...p,p[0]],site || contact===shop?'#b8b6a8':concrete,3.4)
  }
  for(const site of cell.sites) site.paint?.(ctx)
  paintKonstanzer(ctx,cell,size/scale)
  cell.paintGardens?.(ctx)
  for(const plot of cell.unterseePlots??[]) {
    path(plot.p)
    ctx.fillStyle=plot.color
    ctx.fill()
  }
  ctx.fillStyle='#a9acac'
  path([[-9,32],[16,32],[13,2],[31,1],[33,-11],[18,-20],[-11,-15],[-21,8]])
  ctx.fill()
  for(const [extra,color] of [[3.1,concrete],[.5,'#c4c1b7'],[0,asphalt]]) {
    for(const road of roads) {
      if(mamma.segments.has(road)||national.segments.has(road)||schuetzen.segments.has(road)||bernrain.segments.has(road)) continue
      if(approachRoads.has(road)||replacedRoads.has(road)||emmishofen.segments.has(road)||bruecken.segments.has(road)||haupt.segments.has(road)||kreisel.segments.has(road)||kreisel.dreispitz.segments.has(road)||bahnhof.segments.has(road)||loewen.segments.has(road)) continue
      const {kind,p}=road
      if(bridgeRoads.has(road)) {
        // Kurze, fast bodengleiche Durchlässe am Anschluss untermalen.
        if(extra||!lowBridges.has(road)) continue
      }
      const small=(widths[kind]||2)<4
      if(small && extra) continue
      stroke(p,kind==='rail'?'#847b70':small?concrete:color,(widths[kind]||2)+extra)
    }
  }
  plots(true)
  for(const site of cell.sites) site.paving?.(ctx)
  ctx.lineCap='butt'
  for(const p of cell.streetSurfaces) stroke(p,'#d2c6ad4a',widths.secondary)
  if(cell.finkern) paintFinkern(ctx,cell.finkern,grass,concrete)
  for(const {p,color} of cell.roadPolygons??[]) {
    path(p)
    ctx.fillStyle='#'+color.toString(16).padStart(6,'0')
    ctx.fill()
  }
  if(left<=18 && left+WORLD.chunk>=-16 && top<=31 && top+WORLD.chunk>=-13)
    paintForecourt(ctx,shop,concrete)
  for(const {p,frontage} of contacts) if(!frontage?.base)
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

export function groundTile(cell,lod=0) {
  // Die beiden Hofkacheln übernehmen die Details der früheren Einzeltextur.
  const span=WORLD.chunk
  const court=cell.top===0 && (cell.left===0 || cell.left===-span)
  const scale=WORLD.pixelsPerMetre*(court?2:1), size=span*scale+2*pad
  const map=canvasTexture(size,size,ctx=>paint(ctx,cell,scale,size))
  // A context restore regenerates the active tiles from their spatial index.
  // Free the large CPU canvas as soon as the texture has reached the GPU.
  map.onUpdate=()=>{ map.image.width=map.image.height=1 }
  map.offset.setScalar(pad/size)
  map.repeat.setScalar(span*scale/size)
  const geometry=groundGeometry(cell,lod)
  const mesh=new T.Mesh(geometry,new T.MeshLambertMaterial({map}))
  roadInk(mesh.material,cell)
  shopFloor(mesh.material,cell)
  mesh.rotation.x=-Math.PI/2
  mesh.position.set(cell.left+span/2,0,cell.top+span/2)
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
