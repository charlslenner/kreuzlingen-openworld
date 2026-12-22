import { plantBatches } from './vegetation.js'
import * as T from 'three'
import { Batch, canvasTexture, panel, randomSequence } from './geometry.js'
import { canopy, shop } from './area.js'
import { terrain } from './terrain.js'
import { pumps, roadside } from './forecourt.js'
import { shopfront } from './shopfront.js'

const blue=0x0056b5, steel=0x566273, white=0xf5f6f7, ink=0x152739
const signs = new Map()
function label(text,background='#0054ae',color='white',ratio=4) {
  const key = [text,background,color,ratio].join()
  if (!signs.has(key)) signs.set(key,canvasTexture(128*ratio,128,ctx=>{
    const w=128*ratio
    ctx.fillStyle=background
    ctx.fillRect(0,0,w,128)
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.font='900 100px Arial'
    ctx.fillStyle=color
    ctx.fillText(text,w/2,70,w*.89)
  }))
  return signs.get(key)
}

function brand() {
  return canvasTexture(1024,192,ctx=>{
    const gradient=ctx.createLinearGradient(0,0,0,192)
    gradient.addColorStop(0,'#0272c7')
    gradient.addColorStop(1,'#013795')
    ctx.fillStyle=gradient
    ctx.fillRect(0,0,1024,192)
    ctx.translate(500,106)
    ctx.transform(1.21,0,-.2,1,0,0)
    ctx.font='1000 172px Arial Black, Arial'
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.lineJoin='round'
    ctx.lineWidth=18
    ctx.strokeStyle='#ffffff'
    ctx.strokeText('TAMOIL',0,0)
    ctx.fillStyle='#ee1e2f'
    ctx.fillText('TAMOIL',0,0)
    ctx.lineWidth=3
    ctx.strokeStyle='#ee1e2f'
    ctx.strokeText('TAMOIL',0,0)
  })
}

export function station(scene,world) {
  const b=new Batch()
  const logo=brand()
  const random=randomSequence(100)
  const box=b.box.bind(b)
  const sign=(x,y,z,w,h,map,a=0)=>panel(scene,x,y,z,w,h,map,a)
  function solid(x,z,w,d,h,color) {
    box(x,h/2,z,w,h,d,color)
    world.box(x,z,w,d,h)
  }

  // Preserve the surveyed outlines and the open circulation below.
  b.slab(canopy.p,4.18,.14,white)
  b.slab(canopy.p,4.32,.95,blue)
  world.add(canopy.p,5.27,4.18)
  for(let j=0;j<canopy.p.length;j++) {
    const a=canopy.p[j], end=canopy.p[(j+1)%canopy.p.length]
    b.wall(a,end,4.34,.075,.13,white)
    b.wall(a,end,5.27,.065,.13,0x3a99d8)
  }
  // Front fascia follows the skewed edge between the two street-side vertices.
  const a=canopy.p[4], end=canopy.p[5]
  const angle=Math.atan2(end[1]-a[1],a[0]-end[0])
  const front=x=>a[1]+Math.tan(angle)*(a[0]-x)
  sign(5.96,4.79,front(5.96)+.034,4.94,.82,logo,angle)
  box(0,4.19,front(0)+.035,1.32,.17,.085,0xefbc42,angle)
  for(const k of [-3,-2,2,3])
    box(k*.18,4.19,front(k*.18)+.085,.08,.17,.012,ink,angle,-.29)
  sign(0,4.19,front(0)+.09,.5,.15,label('3.90 m','#efbc42','#21252c'),angle)
  for(const [start,end] of [[canopy.p[3],canopy.p[4]],[canopy.p[5],canopy.p[0]]]) {
    const dx=end[0]-start[0],dz=end[1]-start[1],length=Math.hypot(dx,dz)
    const nx=dz/length,nz=-dx/length
    sign((start[0]+end[0])/2+nx*.012,4.8,(start[1]+end[1])/2+nz*.012,
      Math.min(5,length*.76),.79,logo,Math.atan2(nx,nz))
  }
  for (let x=-12.75;x<9.3;x+=.235) {
    const start=Math.max(.34,(-9.35-x)*1.16)
    const end=front(x)-.12
    box(x,4.172,(start+end)/2,.014,.016,end-start,0xc5c5c2)
  }
  for (const x of [-8,-1,2.6,7.6]) for (const z of [3,8,13]) {
    box(x,4.16,z,.74,.045,.44,0xb2afa6)
    for(const side of [-1,1]) box(x,4.13,z+side*.09,.63,.024,.132,0xfff8d5)
  }
  for(const x of [-7.1,5.8]) box(x,5.29,8.64,1.25,.038,11.4,0x567178)

  pumps(b,world,sign,logo)
  roadside(b,world,sign)

  const ix=-19.7,iz=9.6,base=terrain(ix,iz)
  const island=[[ix-.53,iz-.95],[ix+.42,iz-.69],[ix+.47,iz+.71],[ix-.37,iz+1.05]]
  b.prism(island,Math.min(...island.map(p=>terrain(...p))),base+.12,0xa4a6a1,0xc2c1b4)
  world.add(island,.12)
  b.pole(ix,base+.83,iz,.045,1.65,steel)
  world.box(ix,iz,.13,.13,1.95)
  const circle=new T.CircleGeometry(.31,20)
  const disc=circle.toNonIndexed().rotateY(-Math.PI/2)
  b.shape(disc,ix-.052,base+1.69,iz,1,1,1,0xd22639)
  disc.dispose()
  circle.dispose()
  box(ix-.055,base+1.69,iz,.012,.095,.48,white)

  // Shop walls meet a permanently open, level doorway.
  b.slab(shop.p,3.55,shop.h-3.55,0xd6d6cf)
  world.add(shop.p,shop.h,3.55)
  for (let i=1;i<shop.p.length;i++) {
    const a=shop.p[i-1], c=shop.p[i]
    b.wall(a,c,1.8,3.6,.22,0xece8de)
    const len=Math.hypot(c[0]-a[0],c[1]-a[1])
    const nx=.11*(c[1]-a[1])/len,nz=-.11*(c[0]-a[0])/len
    world.add([[a[0]+nx,a[1]+nz],[c[0]+nx,c[1]+nz],[c[0]-nx,c[1]-nz],[a[0]-nx,a[1]-nz]],3.6)
  }
  shopfront(scene,b,world,sign,label)
  // Aisles are open on both ends. Packaged goods share one static batch.
  const goods=[0xea453b,0xf6ad2a,0x179483,0x2363bc,0xf1d975,0x962a60,0xe7e1cb]
  function shelf(x,z,w,rows) {
    const h=rows*.37+.22
    solid(x,z,w,.82,h,0x424e5d)
    for(let r=0;r<rows;r++) {
      const y=.2+.37*r
      box(x,y,z,w+.05,.075,1.07,white)
      for(let j=0;j<w/.24-1;j++) {
        const color=goods[Math.floor(random()*goods.length)]
        const height=.17+random()*.14
        for(const d of [-1,1]) box(x-w/2+.18+j*.24,y+.04+height/2,z+d*.452,.202,height,.143,color)
      }
    }
  }
  for(const x of [-4.2,3.85]) for(const z of [-4.2,-7.64]) shelf(x,z,4,4)
  for(const x of [-3.8,.3,4.4]) shelf(x,-11.35,3.88,6)
  solid(5.17,-1.77,3.91,1.03,1.04,0xb52548)
  box(5.17,1.07,-1.77,4,.11,1.12,white)
  box(4.16,1.39,-1.75,.65,.55,.14,ink)
  box(4.16,1.44,-1.675,.55,.32,.02,0x7fc3da)
  sign(5.3,2.49,-1.76,2,.51,label('KASSE','#bb2151'))
  for(const z of [-2,-5.6,-9.1]) for(const x of [-5,0,5])
    box(x,3.51,z,2.75,.065,.42,0xffffff)
  b.flush(scene)
  plantBatches(scene,b.plants,0)
}
