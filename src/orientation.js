import * as T from 'three'
import { terrain } from './terrain.js'
import { bahnhof,bernrain,buildings,centre,haupt,loewen,places,roads,streets,trees } from './area.js'
import { contains } from './collision.js'
import { WORLD } from './config.js'
import { widths } from './markings.js'
import { canvasTexture } from './geometry.js'

function gap(x,z,[[a,b],[u,v]]) {
  const dx=u-a,dz=v-b
  const t=T.MathUtils.clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1),0,1)
  return Math.hypot(x-a-t*dx,z-b-t*dz)
}

export function streetAt(cell,x,z,velocity,previous) {
  const speed=velocity ? Math.hypot(velocity.x,velocity.z) : 0
  let best=Infinity,result
  for(const {name,main,p} of cell.streets) {
    const d=gap(x,z,p)
    if(d>(main?6:3.8)) continue
    // An einer Einmündung kann die Seitenstrasse näher als die eigene
    // Achse liegen. Der Queranteil gilt in beiden Fahrtrichtungen.
    if(speed<.4 && name===previous) return name
    let score=d
    if(speed>=.4) {
      const [[a,b],[u,v]]=p,dx=u-a,dz=v-b
      const across=(dx*velocity.z-dz*velocity.x)/(speed*Math.hypot(dx,dz)||1)
      score+=4*across*across-(name===previous?1:0)
    }
    if(score<best) {
      best=score
      result=name
    }
  }
  return result
}

// Use the shared nodes of named ways. Find a pavement corner clear of
// traffic and walls, then mount both names on one post.
export function orientation(distribute,owner) {
  for(const {p} of bernrain.segments) distribute({name:'Bernrainstrasse',main:true,p})
  // Bereits belegte swisstopo-Achsen nur fürs HUD verwenden. Kreisel,
  // Seitenarme und die lokalen Schilder bleiben separat.
  for(const [name,points] of [['Hauptstrasse',haupt.nodes],['Bahnhofstrasse',bahnhof.west],
    ['Löwenstrasse',loewen.nodes]]) {
    for(let i=1;i<points.length;i++) distribute({name,main:true,p:[points[i-1],points[i]]})
  }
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
    if(kind!=='bus') continue
    owner(x,z).signs.push({x,z,kind,labels:[{name,yaw:0,y:2.45,w:2.05,h:.5}]})
  }
}

const styles={
  motorway:['#00664b','#ffffff'],
  street:['#095098','#ffffff'],de:['#ffffff','#182a39'],bus:['#fcf8e9','#1a2842'],
  thai:['#9c303b','#ffd059'],salon:['#52514d','#e6e6dd'],wash:['#eeeae1','#bb2829'],
  tamoil:['#0065a4','#d92d3e'],number:['#345474','#ffffff'],houseNumber:['#e1ddc8','#453f36']
}

export function signBases(batch,signs) {
  for(const {x,z,kind,labels,anchor} of signs) {
    const start=batch.positions.length
    if(kind==='street'||kind==='bus') {
      batch.pole(x,1.43,z,.053,2.86,0x697884)
      batch.pole(x,.14,z,.095,.28,0x535c63)
    }
    for(const {yaw,y,w,h,decal} of labels) {
      if(decal) continue
      batch.box(x,y,z,w+.05,h+.05,.1,0x34414b,yaw)
    }
    batch.anchors?.push({start,end:batch.positions.length,y:anchor??terrain(x,z)})
  }
}

// One transient atlas and one draw per labelled chunk, shared by both sides.
export function labelsFor(signs) {
  const rows=signs.flatMap(s=>s.labels.map(l=>({...s,...l})))
  const positions=[],uv=[]
  const map=canvasTexture(512,rows.length*96,ctx=>{
    rows.forEach(({x,z,y,yaw,w,h,name,kind,country,paint},i)=>{
      ctx.save()
      ctx.translate(0,i*96)
      if(paint) paint(ctx)
      else {
        const [bg,fg]=styles[country==='DE'?'de':kind]??['#943634','#fff3d1']
        ctx.fillStyle=bg
        ctx.fillRect(0,0,512,96)
        ctx.strokeStyle=fg
        ctx.lineWidth=3
        if(kind!=='wash' && kind!=='tamoil') ctx.strokeRect(6,6,500,84)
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
          // Auch senkrechte Schrift nutzt die volle Breite der Atlaszeile.
          if(rows[i].vertical) uv.push(v,1-(i+.02+.96*u)/rows.length)
          else uv.push(u,1-(i+.98-.96*v)/rows.length)
        }
      }
    })
  })
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({map,alphaTest:rows.some(r=>r.decal)?.4:0}))
  let start=0
  mesh.userData.anchors=rows.map(({x,z,kind,anchor})=>{
    const n=kind==='street'||kind==='bus'?36:18
    const record={start,end:start+n,y:anchor??terrain(x,z)}
    start+=n
    return record
  })
  return mesh
}
