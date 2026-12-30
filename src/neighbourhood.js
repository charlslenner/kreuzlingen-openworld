import { registerKerbs } from './kerbProfile.js'
import { siteOffset } from './siteGround.js'
import { contains } from './collision.js'
import arcades from './arcades.json' with {type:'json'}
import * as T from 'three'
import { terrain, foundation } from './terrain.js'
import { seedAt } from './spatial.js'
import { randomSequence } from './geometry.js'
import { NeighbourhoodBatch } from './buildingSurfaces.js'
import { hall, lebertHall } from './bahnhofStreet.js'
import { signBases } from './orientation.js'

const walls = [0xd4cbbd,0xe1ded6,0xbdb5a9,0xe4d9c7,0xc7cccd,0xd0bba4,0xc4bbaa]
const leaves = [0x58784b,0x6e8050,0x4d7256,0x7a8954,0x4b6d46,0x657e4b]

// Identische Grundrisse für sichtbare Pfeiler und die Kollision unter
// den wenigen generischen Häusern mit durchgehender Kartenachse.
const openings=new Map(arcades.map(({key,parts})=>[key,parts]))
function opening(building) {
  if(building.site||building.frontage||building.v||building===hall) return
  if(building.piers===undefined) building.piers=openings.get(building.p.flat().map(v=>Math.round(v*100)).join())??null
  return building.piers
}
const clearance=3.1

function house(b,building,lod) {
  const supports=opening(building)
  const {p,h,eave,facades,v:vertices,wall,roof:faces,clay,ground,foot}=building
  // Die schmalen OSM-Reststücke liegen in den individuellen Zollhäusern.
  // An der Hauptstrasse nur die bisherigen Pfeiler und die Untersicht
  // behalten. Der generische Vollkörper würde das Bogendach überdecken.
  if(building.seam) {
    if(supports) {
      for(const part of supports) {
        b.prism(part,foot-ground,clearance,0xe4dfd2,0xc3c3bc)
        for(let i=0;i<part.length;i++) {
          const a=part[i],end=part[(i+1)%part.length]
          const dx=end[0]-a[0],dz=end[1]-a[1],width=Math.hypot(dx,dz)
          if(width<2.1) continue
          // Schalterfenster im bestehenden Kontrollposten, mit der
          // schmalen grünen Einfassung unter dem gewölbten Schweizer Dach.
          const at=d=>[a[0]+d*dx/width,a[1]+d*dz/width]
          b.wall(a,end,2.97,.21,.065,0x55746c)
          b.wall(at(.21),at(width-.21),1.72,1.42,.063,0x415753)
          const n=Math.ceil(width/1.8),step=(width-.52)/n
          for(let j=0;j<n;j++)
            b.wall(at(.26+j*step),at(.21+(j+1)*step),1.72,1.26,.082,0x61808e)
          if(lod===0) b.wall(at(.16),at(width-.16),.997,.091,.18,0x8d918c)
        }
      }
      const tris=T.ShapeUtils.triangulateShape(p.map(q=>new T.Vector2(...q)),[])
      b.triangles(p.map(([x,z])=>[x,clearance,z]),tris.flat(),0xbcbcb4)
      b.prism(p,clearance,clearance+.16,0x768e81,0x859588)
    }
    return
  }
  const random=randomSequence(seedAt(p[0]))
  const sample=colors=>colors[Math.floor(random()*colors.length)]
  const nearby=lod===0
  const color=building.finish?.wall??sample(walls)
  const tile=sample([0x975e49,0x825541,0x59616a,0x87614f])
  const pitched = !vertices && p.length<10 && h>6 && random()>.23
  const height=vertices ? eave : pitched ? h-1.85 : h-.32
  const cap=pitched?tile:0x747981
  const wallStart=b.positions.length
  if(vertices) {
    // Nur die gemessene Wandunterkante verlängern. Das Dach, die
    // Geschosse und die einzeln abgesenkten Türen bleiben starr.
    const points=building.surveyLevel===undefined ? vertices :
      vertices.map(q=>q[1]<=0 ? [q[0],foot-ground,q[2]] : q)
    b.triangles(points,wall,color)
    b.plasterFrom(wallStart)
    const warm=clay??(h-eave>.65)
    const finish=building.finish?.tile??(warm?sample([0x975e49,0x8d5d48,0x87614f]):sample([0x747981,0x67646a,0x646972]))
    b.triangles(vertices,faces,finish)
    // The GML roof is a sheet. Give projecting eaves a shaded underside.
    if(nearby) b.triangles(vertices,faces,0x766c63,true)
    // Vermessene Wände, Sockel und Dächer bleiben unter der individuellen Fassade erhalten.
    if(building.finish) return building.finish.draw(b,building,lod)
  } else {
    if(supports) {
      const tris=T.ShapeUtils.triangulateShape(p.map(q=>new T.Vector2(...q)),[])
      b.triangles(p.map(([x,z])=>[x,clearance,z]),tris.flat(),0x777770)
      for(const part of supports) b.prism(part,foot-ground,clearance,0x9b988f,color)
    }
    b.prism(p,supports?clearance:foot-ground,height,color,cap)
    b.plasterFrom(wallStart)
  }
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
      const base=foot-ground
      if(!supports) b.wall(a,end,(base+.62)/2,.62-base,.08,0x948f86)
    }
    const available=facades?.[i]??height
    if(available<2.55) continue
    const floors=Math.max(1,Math.round(available/3.15))
    const count=Math.floor(len/2.9)
    if(lod===2) continue
    if(b.windowGrid && !vertices && !supports) {
      b.windowGrid(wallStart+i*18,count,floors,height)
      continue
    }
    const angle=-Math.atan2(dz,dx), ox=winding*dz/len, oz=-winding*dx/len
    const outward=Math.atan2(ox,oz)
    // A simple recessed-looking doorway on longer street facades.
    const door=nearby && len>8 ? Math.floor(count/2) : -1
    for(let k=0;k<count;k++) {
      const u=a[0]+dx*(k+.5)/count, v=a[1]+dz*(k+.5)/count
      for (let f=0; f<floors; f++) {
        const y=(f+.53)*available/floors
        const glass=sample([0x515e62,0x465257,0x5f6869,0x46525d])
        if(supports&&y-.91<clearance) {
          const onWall=supports.some(part=>[-1.12,0,1.12].every(d=>
            contains(part,u-ox*.08+d*dx/len,v-oz*.08+d*dz/len)))
          if(!onWall) continue
        }
        if (k===door && f===0) {
          // Der Eingang folgt der einzelnen Türschwelle am Hang.
          const sill=Math.min(0,terrain(u+ox*.08,v+oz*.08)-ground)
          b.face(u+ox*.06,sill+1.21,v+oz*.06,1.62,2.42,0xf5f2e2,outward)
          b.face(u+ox*.08,sill+1.16,v+oz*.08,1.4,2.32,0x354354,outward)
          b.glass(u+ox*.1,sill+1.5,v+oz*.1,1.16,1.31,glass,outward)
          b.box(u+ox*.32,sill+2.51,v+oz*.32,2.2,.13,.83,0x62717e,angle)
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

// Die oberste Stufe schliesst am Haus an. Die übrigen gleichen den
// Höhenunterschied zum unteren Antritt in gleichmässigen Schritten aus.
function stairDatum(ground,tread) {
  return ground+(terrain(...tread.foot)-ground)*(1-tread.fraction)
}

// Collision is synchronous and independent of the visual LOD queue.
export function registerObstacles(cell,world) {
  const release=[]
  if(cell.kerbs) release.push(registerKerbs(world,cell.kerbs))
  for(const building of cell.buildings) {
    if(building.scenery) continue
    const {p,h,site,frontage}=building
    const supports=opening(building)
    const base=supports?clearance:frontage?.base??0
    // Beim begehbaren Haus kommen Wände, Türen und Geschossdecken aus
    // dem Innenausbau. Die Hofelemente bleiben beim Kartenabschnitt.
    const ground=foundation(building)
    if(!site?.enterable) release.push(world.add(frontage?.footprint??p,frontage?.top??h,base,null,false,ground))
    if(supports) for(const part of supports) release.push(world.add(part,clearance,0,null,false,building.ground))
    const add=(p,top,base,local=false,step=false,tread)=>world.add(p,top,base,null,step,
      local ? undefined : tread?.foot ? stairDatum(building.ground,tread) : building.ground)
    site?.obstacles({add},release)
    for(const solid of (frontage??building.finish)?.solids??[]) {
      const {p,top,base,local,step}=solid
      release.push(add(p,top,base,local,step,solid))
    }
  }
  for(const pt of cell.trees) if(!pt.scenery) release.push(world.box(...pt,.44,.44,treeHeight(pt)*.8+siteOffset(...pt)))
  for(const pt of cell.lamps) release.push(world.box(...pt,.2,.2,6))
  for(const {boxes,solids} of cell.streetObjects??[]) {
    for(const box of boxes??[]) release.push(world.box(...box))
    for(const {p,top,base,step,absolute} of solids??[]) release.push(world.add(p,top,base,null,step,absolute?0:undefined,absolute))
  }
  for(const {kind,x,z} of cell.signs)
    if(kind==='bus'||kind==='street') release.push(world.box(x,z,.16,.16,3.2))
  return ()=>{ for(const remove of release) remove() }
}

// Yield between objects so a dense block cannot occupy the entire frame.
export function* neighbourhood(cell,lod,siteLod=lod,proceduralTrees=true,buildingLod=lod) {
  const b=new NeighbourhoodBatch()
  b.anchors=[]
  if(lod<2) signBases(b,cell.signs)
  for(const strip of cell.paint) b.strip(strip)
  let drawn=0
  for(const object of cell.streetObjects??[]) {
    const start=b.positions.length
    b.datum=object.absolute?0:undefined
    object.draw(b,lod)
    if(object.absolute) b.anchors.push({start,end:b.positions.length,y:0})
    if(++drawn%8===0) yield
  }
  yield* drawBuildings(b,cell,buildingLod,siteLod)
  // Auch vor dem Laden der GLB-Datei bleiben die Kronen durchbrochen.
  for(const point of proceduralTrees ? cell.trees : []) {
    const start=b.positions.length
    const [x,z]=point,h=treeHeight(point),seed=seedAt(point)>>>0
    const pine=point.species?point.species==='Pine1':seed%3===2
    const width=h*(point.slender?.12:pine?.22:point.avenue?.30:.4)
    b.datum=terrain(x,z)+siteOffset(x,z)
    b.pole(x,.34*h,z,.021*h,.68*h,0x695441)
    if(pine) for(let i=0;i<3;i++) {
      const r=width*(1-.27*i)
      b.plant(x,(.44+i*.19)*h,z,r,h*.19,r,0x456345,0,'pine')
    } else b.plant(x,.64*h,z,width,h*.36,width,leaves[seed%leaves.length],0,'crown')
    b.anchors.push({start,end:b.positions.length,y:b.datum})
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

export function* drawBuildings(b,cell,lod,siteLod=lod) {
  for(const building of cell.buildings) {
    const start=b.positions.length
    const h=foundation(building)
    b.datum=h
    if(building.site) yield* building.site.draw(b,siteLod)
    else if(building.frontage) yield* building.frontage.draw(b,building,lod)
    else if(building===hall) yield* lebertHall(b,building,lod)
    else house(b,building,lod)
    const supported=building.site||building.frontage||(building.v && building.surveyLevel===undefined)||building===hall
    let cursor=start
    function fixed(end) {
      if(cursor<end) b.anchors.push({start:cursor,end,y:h,building:!!supported,open:building.frontage?.base>0})
    }
    for(const range of b.groundRanges??[]) {
      fixed(range.start)
      if(range.tread) b.anchors.push({...range,y:stairDatum(h,range.tread),building:true})
      cursor=range.end
    }
    b.groundRanges=undefined
    fixed(b.positions.length)
    if(supported && !building.site?.enterable && building.foot<h-.15) {
      // Geschlossener, leicht vorspringender Sockel auch unter langen
      // Fassaden, deren tiefster Punkt zwischen zwei Ecken liegt.
      const p=building.frontage?.footprint??building.p
      const bottom=building.foot-h
      const start=b.positions.length
      for(let i=0,j=p.length-1;i<p.length;j=i++)
        b.wall(p[j],p[i],bottom/2,-bottom,.039,0x938d83)
      b.anchors.push({start,end:b.positions.length,y:h})
    }
    yield
  }
}
