import * as T from 'three'
import { buildings,centre,places,roads,streets,trees } from './area.js'
import { contains } from './collision.js'
import { WORLD } from './config.js'
import { widths } from './markings.js'
import { canvasTexture } from './geometry.js'

function gap(x,z,[[a,b],[u,v]]) {
  const dx=u-a,dz=v-b
  const t=T.MathUtils.clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1),0,1)
  return Math.hypot(x-a-t*dx,z-b-t*dz)
}

export function streetAt(cell,x,z) {
  if(Math.hypot(x-centre[0],z-centre[1])>WORLD.detailRadius) return
  let best=Infinity,result
  for(const {name,main,p} of cell.streets) {
    const d=gap(x,z,p)
    if(d<best && d<=(main?6:3.8)) {
      best=d
      result=name
    }
  }
  return result
}

// Use the shared nodes of named ways. Find a pavement corner clear of
// traffic and walls, then mount both names on one post.
export function orientation(distribute,owner) {
  const junctions=new Map()
  for(const {p,name,main,country='CH'} of streets) for(let i=0;i<p.length;i++) {
    const pt=p[i],key=String(pt)
    if(!junctions.has(key)) junctions.set(key,{pt,country,arms:new Map()})
    const other=p[i+1]??p[i-1]
    junctions.get(key).arms.set(name,Math.atan2(pt[1]-other[1],other[0]-pt[0]))
    if(i) distribute({name,main,p:[p[i-1],pt]})
  }
  const local=([x,z])=>Math.hypot(x-centre[0],z-centre[1])<=WORLD.detailRadius
  const blocks=buildings.filter(b=>b.p.some(q=>Math.hypot(q[0]-centre[0],q[1]-centre[1])<WORLD.detailRadius+100))
  const routes=roads.filter(r=>r.p.some(local) && (widths[r.kind]||0)>4)
  for(const {pt,arms,country} of junctions.values()) {
    if(arms.size<2 || !local(pt)) continue
    const angle=arms.values().next().value
    let found=false
    for(const step of [5.1,5.8,6.6,7.2]) {
      for(const side of [1,-1,-3,3]) {
        const a=angle+side*Math.PI/4
        const x=pt[0]+Math.cos(a)*step*Math.SQRT2,z=pt[1]-Math.sin(a)*step*Math.SQRT2
        if(!local([x,z]) || routes.some(r=>gap(x,z,r.p)<widths[r.kind]/2+.65) ||
          blocks.some(b=>contains(b.p,x,z)||b.p.some((q,i)=>gap(x,z,[q,b.p[(i+1)%b.p.length]])<1.2)) ||
          trees.some(([u,v])=>Math.hypot(u-x,v-z)<1.5)) continue
        const labels=[...arms].map(([name,yaw],i)=>({name,yaw,y:2.55+.43*i,w:2.35,h:.39}))
        owner(x,z).signs.push({x,z,kind:'street',country,labels})
        found=true
        break
      }
      if(found) break
    }
  }
  for(const {pt:[x,z],name,kind} of places) {
    if(kind==='bus') {
      owner(x,z).signs.push({x,z,kind,labels:[{name,yaw:0,y:2.45,w:2.05,h:.5}]})
      continue
    }
    const block=blocks.find(b=>contains(b.p,x,z))
    if(!block) continue
    const outline=block.p.map(q=>new T.Vector2(...q))
    const sign=T.ShapeUtils.isClockWise(outline)?-1:1
    let best=Infinity,front
    for(let i=0;i<block.p.length;i++) {
      const [a,b]=block.p[i], [c,d]=block.p[(i+1)%block.p.length]
      const length=Math.hypot(c-a,d-b)
      if(length<4.2 || (block.facades?.[i]??block.h)<3.8) continue
      const nx=sign*(d-b)/length,nz=sign*(a-c)/length
      const u=(a+c)/2+nx*.28,v=(b+d)/2+nz*.28
      const sight=[[u,v],[u+nx*8,v+nz*8]]
      const screened=trees.some(([tx,tz])=>gap(tx,tz,sight)<2.35)
      const score=Math.min(...routes.map(r=>gap(u+nx*3,v+nz*3,r.p)))+.2*Math.hypot(x-u,z-v)+(screened?9:0)
      if(score>=best || blocks.some(b=>contains(b.p,u+nx,v+nz))) continue
      best=score
      front={x:u,z:v,kind,labels:[{name,yaw:Math.atan2(nx,nz),y:3.25,w:Math.min(6,length-.5),h:.94}]}
    }
    if(front) owner(front.x,front.z).signs.push(front)
  }
}

const styles={
  street:['#095098','#ffffff'],de:['#ffffff','#182a39'],bus:['#fcf8e9','#1a2842'],
  restaurant:['#943634','#fff3d1'],bar:['#192f4c','#ffcc64'],
  thai:['#9c303b','#ffd059'],salon:['#52514d','#e6e6dd'],wash:['#e1e1d9','#573633'],
  tamoil:['#0065a4','#d92d3e'],number:['#345474','#ffffff'],houseNumber:['#e1ddc8','#453f36']
}

export function signBases(batch,signs) {
  for(const {x,z,kind,labels} of signs) {
    if(kind==='street'||kind==='bus') {
      batch.pole(x,1.43,z,.053,2.86,0x697884)
      batch.pole(x,.14,z,.095,.28,0x535c63)
    }
    for(const {yaw,y,w,h} of labels) {
      batch.box(x,y,z,w+.05,h+.05,.1,0x34414b,yaw)
      if(kind==='bar'||kind==='restaurant') {
        const accent=kind==='bar'?0x244463:0xb13b31
        for(let i=0;i<11;i++) {
          const t=(i-5)*w/11
          const u=x+Math.cos(yaw)*t+.26*Math.sin(yaw),v=z-Math.sin(yaw)*t+.26*Math.cos(yaw)
          batch.box(u,2.64,v,w/11,.15,.94,i%2?0xffe6bd:accent,yaw)
        }
      }
    }
  }
}

// One transient atlas and one draw per labelled chunk, shared by both sides.
export function labelsFor(signs) {
  const rows=signs.flatMap(s=>s.labels.map(l=>({...s,...l})))
  const positions=[],uv=[]
  const map=canvasTexture(512,rows.length*96,ctx=>{
    rows.forEach(({x,z,y,yaw,w,h,name,kind,country,paint},i)=>{
      const [bg,fg]=styles[country==='DE'?'de':kind]??styles.restaurant
      ctx.save()
      ctx.translate(0,i*96)
      if(paint) paint(ctx)
      else {
        ctx.fillStyle=bg
        ctx.fillRect(0,0,512,96)
        ctx.strokeStyle=fg
        ctx.lineWidth=3
        ctx.strokeRect(6,6,500,84)
        ctx.textBaseline='middle'
        ctx.textAlign='center'
        ctx.font=kind==='tamoil'?'italic 900 70px Arial':'bold 63px Arial'
        ctx.fillStyle=fg
        if(kind==='tamoil') {
          ctx.strokeStyle='#ffffff'
          ctx.lineWidth=7
          ctx.strokeText(name,256,51,471)
        }
        ctx.fillText(name,kind==='bus'?303:256,51,kind==='bus'?376:471)
        if(kind==='bus') {
          ctx.fillStyle='#cf2735'
          ctx.fillRect(8,8,93,80)
          ctx.fillStyle='white'
          ctx.font='bold 36px Arial'
          ctx.fillText('BUS',55,50)
        }
      }
      ctx.restore()
      for(const dir of kind==='street'||kind==='bus'?[1,-1]:[1]) {
        const c=dir*Math.cos(yaw),s=dir*Math.sin(yaw)
        for(const [u,v] of [[0,0],[1,0],[0,1],[0,1],[1,0],[1,1]]) {
          positions.push(x+(u-.5)*w*c+s*.057,y+(v-.5)*h,z-(u-.5)*w*s+c*.057)
          uv.push(u,1-(i+.98-.96*v)/rows.length)
        }
      }
    })
  })
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  return new T.Mesh(geometry,new T.MeshBasicMaterial({map}))
}
