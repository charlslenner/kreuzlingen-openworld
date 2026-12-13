import * as T from 'three'
import { buildings, trees, centre } from './area.js'
import { Batch, randomSequence } from './geometry.js'

const walls = [0xe6d6bc,0xe6e2da,0xc9b9a5,0xf1e2c8,0xd7dddf,0xe7c6a0,0xcab99d]
const leaves = [0x58934d,0x7da838,0x448461,0x85ae41,0x3c8249,0x72a448]

export function neighbourhood(scene,world) {
  const random = randomSequence(321)
  const sample = colors => colors[Math.floor(random()*colors.length)]
  const cells = new Map()
  function batch(x,z) {
    const key=Math.floor(x/42)*1000+Math.floor(z/42)
    if (!cells.has(key)) cells.set(key,new Batch())
    return cells.get(key)
  }

  for (const {h,p} of buildings) {
    const [x,z]=p[0], b=batch(x,z)
    const nearby = Math.hypot(x-centre[0],z-centre[1]) < 92
    world.add(p,h)
    const color=sample(walls)
    const tile=sample([0xb15b42,0x95533b,0x59616c,0x95624e])
    const pitched = p.length<10 && h>6 && random()>.23
    const height=pitched ? h-1.85 : h-.32
    b.slab(p,-.05,height+.05,color)
    b.slab(p,height,.32,pitched?tile:0x747981)
    const mid = p.reduce(([a,b],[u,v])=>[a+u/p.length,b+v/p.length],[0,0])
    const floors=Math.max(1,Math.round(height/3.15))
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
        b.wall(a,end,height,.18,.34,pitched ? 0x70443a : 0xece7dc)
        b.wall(a,end,.31,.62,.08,0x948f86)
      }
      const count=Math.floor(len/2.9)
      const angle=-Math.atan2(dz,dx), ox=winding*dz/len, oz=-winding*dx/len
      const outward=Math.atan2(ox,oz)
      // A simple recessed-looking doorway on longer street facades.
      const door=nearby && len>8 ? Math.floor(count/2) : -1
      for(let k=0;k<count;k++) {
        const u=a[0]+dx*(k+.5)/count, v=a[1]+dz*(k+.5)/count
        for (let f=0; f<floors; f++) {
          const y=(f+.53)*height/floors
          const glass=sample([0x557184,0x3f596b,0x668190,0x38516a])
          if (k===door && f===0) {
            b.face(u+ox*.06,1.21,v+oz*.06,1.62,2.42,0xf5f2e2,outward)
            b.face(u+ox*.08,1.16,v+oz*.08,1.4,2.32,0x354354,outward)
            b.face(u+ox*.1,1.5,v+oz*.1,1.16,1.31,glass,outward)
            b.box(u+ox*.32,2.51,v+oz*.32,2.2,.13,.83,0x62717e,angle)
            continue
          }
          if (nearby) {
            b.face(u+ox*.06,y,v+oz*.06,1.54,1.65,0xf4eee1,outward)
            b.box(u+ox*.11,y-.82,v+oz*.11,1.68,.11,.27,0xefece6,angle)
            b.face(u+ox*.112,y,v+oz*.112,.065,1.5,0xd4d7d1,outward)
            if (random()>.7) b.face(u+ox*.13,y+.5,v+oz*.13,1.4,.5,0x9b9b91,outward)
          }
          b.face(u+ox*.08,y,v+oz*.08,1.34,1.45,glass,outward)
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
    }
  }

  for (const [x,z] of trees) {
    const b=batch(x,z), h=3.7+random()*5
    world.box(x,z,.44,.44,h*.8)
    b.pole(x,.34*h,z,.21,.68*h,0x695441)
    b.bush(x,.72*h,z,h*.31,h*.43,h*.32,sample(leaves))
    for(let i=0;i<4;i++) {
      const a=i*1.57+random()*.4
      b.bush(x+Math.cos(a)*h*.21,h*(.52+random()*.29),z+Math.sin(a)*h*.21,h*.23,h*.26,h*.22,sample(leaves))
    }
  }

  // Illustrative street furniture and zebra crossing seen in SWISSIMAGE.
  for (let i=-4;i<=4;i++) {
    const x=8+i*29,z=30.03+.016*x
    const b=batch(x,z)
    world.box(x,z,.2,.2,6)
    b.pole(x,3,z,.085,6,0x465466)
    b.box(x,5.98,z+.85,.12,.12,1.8,0x465466)
    b.box(x,5.96,z+1.87,.46,.16,1.18,0x343943)
    b.box(x,5.87,z+1.87,.4,.04,1,0xfffae2)
  }
  for (let i=-4;i<=4;i++) if(i!==0) batch(-17,34).box(-17,.001,34.45+i*.9,4,.012,.49,0xffda3f)
  for(const b of cells.values()) b.flush(scene)
}
