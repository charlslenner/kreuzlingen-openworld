import * as T from 'three'
import { seedAt } from './spatial.js'
import { randomSequence } from './geometry.js'
import { NeighbourhoodBatch } from './buildingSurfaces.js'
import { hall, lebertHall } from './bahnhofStreet.js'
import { signBases } from './orientation.js'

const walls = [0xd4cbbd,0xe1ded6,0xbdb5a9,0xe4d9c7,0xc7cccd,0xd0bba4,0xc4bbaa]
const leaves = [0x58784b,0x6e8050,0x4d7256,0x7a8954,0x4b6d46,0x657e4b]

function house(b,{p,h,eave,facades,v:vertices,wall,roof:faces,clay},lod) {
  const random=randomSequence(seedAt(p[0]))
  const sample=colors=>colors[Math.floor(random()*colors.length)]
  const nearby=lod===0
  const color=sample(walls)
  const tile=sample([0x975e49,0x825541,0x59616a,0x87614f])
  const pitched = !vertices && p.length<10 && h>6 && random()>.23
  const height=vertices ? eave : pitched ? h-1.85 : h-.32
  const cap=pitched?tile:0x747981
  const wallStart=b.positions.length
  if(vertices) {
    b.triangles(vertices,wall,color)
    b.plasterFrom(wallStart)
    const warm=clay??(h-eave>.65)
    const finish=warm?sample([0x975e49,0x8d5d48,0x87614f]):sample([0x747981,0x67646a,0x646972])
    b.triangles(vertices,faces,finish)
    // The GML roof is a sheet. Give projecting eaves a shaded underside.
    if(nearby) b.triangles(vertices,faces,0x766c63,true)
  } else {
    b.prism(p,-.05,height,color,cap)
    b.plasterFrom(wallStart)
  }
  if (lod===2) return
  if(!vertices) b.prism(p,height,height+.32,cap,cap)
  const mid = p.reduce(([a,b],[u,v])=>[a+u/p.length,b+v/p.length],[0,0])
  const winding=T.ShapeUtils.isClockWise(p.map(([u,v])=>new T.Vector2(u,v))) ? -1 : 1
  const roof=[]
  for (let i=0;i<p.length;i++) {
    const a=p[i], end=p[(i+1)%p.length]
    const dx=end[0]-a[0], dz=end[1]-a[1], len=Math.hypot(dx,dz)
    if (len<.01) continue
    if (pitched) {
      roof.push(a[0],height+.31,a[1],mid[0],h,mid[1],end[0],height+.31,end[1])
    }
    if (nearby) {
      if(!vertices) b.wall(a,end,height,.18,.34,pitched ? 0x70443a : 0xece7dc)
      b.wall(a,end,.31,.62,.08,0x948f86)
    }
    const available=facades?.[i]??height
    if(available<2.55) continue
    const floors=Math.max(1,Math.round(available/3.15))
    const count=Math.floor(len/2.9)
    const angle=-Math.atan2(dz,dx), ox=winding*dz/len, oz=-winding*dx/len
    const outward=Math.atan2(ox,oz)
    // A simple recessed-looking doorway on longer street facades.
    const door=nearby && len>8 ? Math.floor(count/2) : -1
    for(let k=0;k<count;k++) {
      const u=a[0]+dx*(k+.5)/count, v=a[1]+dz*(k+.5)/count
      for (let f=0; f<floors; f++) {
        const y=(f+.53)*available/floors
        const glass=sample([0x515e62,0x465257,0x5f6869,0x46525d])
        if (k===door && f===0) {
          b.face(u+ox*.06,1.21,v+oz*.06,1.62,2.42,0xf5f2e2,outward)
          b.face(u+ox*.08,1.16,v+oz*.08,1.4,2.32,0x354354,outward)
          b.glass(u+ox*.1,1.5,v+oz*.1,1.16,1.31,glass,outward)
          b.box(u+ox*.32,2.51,v+oz*.32,2.2,.13,.83,0x62717e,angle)
          continue
        }
        if (nearby) {
          b.face(u+ox*.06,y,v+oz*.06,1.54,1.65,0xf4eee1,outward)
          b.box(u+ox*.11,y-.82,v+oz*.11,1.68,.11,.27,0xefece6,angle)
          b.face(u+ox*.112,y,v+oz*.112,.065,1.5,0xd4d7d1,outward)
          if (seedAt([u+f,v])%10>1) b.face(u+ox*.13,y+.5,v+oz*.13,1.4,.5,0x9b9b91,outward)
        }
        b.glass(u+ox*.08,y,v+oz*.08,1.34,1.45,glass,outward)
      }
    }
  }
  if (roof.length) {
    const g=new T.BufferGeometry()
    if (winding<0) {
      for(let i=0;i<roof.length;i+=9) for(let k=0;k<3;k++)
        [roof[i+k],roof[i+6+k]]=[roof[i+6+k],roof[i+k]]
    }
    g.setAttribute('position',new T.Float32BufferAttribute(roof,3))
    g.computeVertexNormals()
    b.shape(g,0,0,0,1,1,1,tile)
    g.dispose()
  }
}


export function treeHeight(point) {
  return point.height ?? (3.7+randomSequence(seedAt(point))()*5)
}

// Collision is synchronous and independent of the visual LOD queue.
export function registerObstacles(cell,world) {
  const release=[]
  for(const {p,h,site,frontage} of cell.buildings) {
    release.push(world.add(frontage?.footprint??p,frontage?.top??h,frontage?.base??0))
    site?.obstacles(world,release)
    if(frontage) for(const {p,top,base} of frontage.solids) release.push(world.add(p,top,base))
  }
  for(const pt of cell.trees) release.push(world.box(...pt,.44,.44,treeHeight(pt)*.8))
  for(const pt of cell.lamps) release.push(world.box(...pt,.2,.2,6))
  for(const {boxes,solids} of cell.streetObjects??[]) {
    for(const box of boxes??[]) release.push(world.box(...box))
    for(const {p,top,base,step} of solids??[]) release.push(world.add(p,top,base,null,step))
  }
  for(const {kind,x,z} of cell.signs)
    if(kind==='bus'||kind==='street') release.push(world.box(x,z,.16,.16,3.2))
  return ()=>{ for(const remove of release) remove() }
}

// Yield between objects so a dense block cannot occupy the entire frame.
export function* neighbourhood(cell,lod,siteLod=lod,proceduralTrees=true) {
  const b=new NeighbourhoodBatch()
  if(lod<2) signBases(b,cell.signs)
  for(const strip of cell.paint) b.strip(strip)
  let drawn=0
  for(const object of cell.streetObjects??[]) {
    object.draw(b,lod)
    if(++drawn%8===0) yield
  }
  for(const building of cell.buildings) {
    if(building.site) yield* building.site.draw(b,siteLod)
    else if(building.frontage) yield* building.frontage.draw(b,building,lod)
    else if(building===hall) yield* lebertHall(b,building,lod)
    else {
      house(b,building,lod)
      if(building.solar && lod<2) {
        const f=building.solar.draw(b)
        f.box(22,-10,9.06,38,16,.1,0x404d5d)
        for(let i=0;i<=19;i++) f.box(3+i*2,-10,9.12,.055,16,.018,0xa9b2ba)
        for(let j=0;j<=8;j++) f.box(22,-2-j*2,9.12,38,.06,.018,0x8f9aa3)
      }
    }
    yield
  }
  for(const point of proceduralTrees ? cell.trees : []) {
    const [x,z]=point, h=treeHeight(point)
    const random=randomSequence(seedAt(point)+77)
    const sample=colors=>colors[Math.floor(random()*colors.length)]
    b.pole(x,.34*h,z,.21,.68*h,0x695441)
    if(point.slender) {
      b.bush(x,.62*h,z,h*.117,h*.42,h*.117,sample(leaves))
      yield
      continue
    }
    b.bush(x,.72*h,z,h*.31,h*.43,h*.32,sample(leaves))
    if(lod===0) for(let i=0;i<4;i++) {
      const a=i*1.57+random()*.4
      b.bush(x+Math.cos(a)*h*.21,h*(.52+random()*.29),z+Math.sin(a)*h*.21,h*.23,h*.26,h*.22,sample(leaves))
    }
    yield
  }

  for (const [x,z] of cell.lamps) {
    b.pole(x,3,z,.085,6,0x465466)
    b.box(x,5.98,z+.85,.12,.12,1.8,0x465466)
    b.box(x,5.96,z+1.87,.46,.16,1.18,0x343943)
    b.box(x,5.87,z+1.87,.4,.04,1,0xfffae2)
  }
  return b
}
