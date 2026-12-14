import * as T from 'three'
import { Batch, canvasTexture, panel, randomSequence } from './geometry.js'
import { canopy, shop } from './area.js'

const blue=0x0056b5, red=0xed2533, steel=0x566273, white=0xf5f6f7, ink=0x152739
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

function brand(light=false) {
  return canvasTexture(1024,192,ctx=>{
    const gradient=ctx.createLinearGradient(0,0,0,192)
    gradient.addColorStop(0,'#0272c7')
    gradient.addColorStop(1,'#013795')
    ctx.fillStyle=light ? '#f5f6f3' : gradient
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
  const sideLogo=brand(true)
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
  for(const k of [-1,1]) {
    const x=k*6.6
    box(x,4.87,front(x)+.06,6.35,.39,.09,0x0272c0,angle)
    box(x,4.585,front(x)+.095,6.35,.08,.08,0x2397d1,angle)
  }
  sign(0,4.8,front(0)+.08,7.38,.88,logo,angle)
  for(const [start,end] of [[canopy.p[3],canopy.p[4]],[canopy.p[5],canopy.p[0]]]) {
    const dx=end[0]-start[0],dz=end[1]-start[1],length=Math.hypot(dx,dz)
    const nx=dz/length,nz=-dx/length
    sign((start[0]+end[0])/2+nx*.012,4.8,(start[1]+end[1])/2+nz*.012,
      Math.min(6,length*.76),.88,sideLogo,Math.atan2(nx,nz))
  }
  for (let x=-10;x<9;x+=1.35) box(x,4.17,8,.027,.02,15.3,0xd8dbd7)
  for (const x of [-8,-2,2,7.6]) for (const z of [3,8,13]) {
    box(x,4.145,z,1.19,.05,.44,steel)
    box(x,4.11,z,1.12,.03,.38,0xffffff)
  }
  for(const x of [-7.1,5.8]) box(x,5.29,8.64,1.25,.038,11.4,0x567178)

  // Pumps, screens, hoses, impact guards and road markings.
  let number=0
  for (const x of [-4.45,4.45]) {
    box(x,.069,9.25,1.68,.14,8.8,0xc2c0b6)
    for(const d of [-1,1]) {
      box(x+d*.846,.071,9.25,.02,.09,8.8,0xffbe25)
      box(x+d*1.35,.004,9.25,.1,.008,10.25,0xf4f2df)
    }
    box(x,.004,14.35,2.79,.009,.11,0xf4f2df)
    box(x,.004,4.15,2.79,.009,.11,0xf4f2df)
    world.box(x,9.25,1.67,8.8,.14)
    solid(x,9.25,.56,.66,4.19,0x40494c)
    box(x,.58,9.25,.59,.99,.68,0xaaaead)
    box(x,2.08,9.25,.59,.15,.69,blue)
    for(const z of [6.43,12.02]) {
      number++
      world.box(x,z,1.35,.85,2.25)
      box(x,.25,z,1.36,.32,.86,ink)
      box(x,.68,z,1.24,.79,.8,0xb8c1be)
      box(x,1.52,z,1.23,1.05,.74,white)
      box(x,2.08,z,1.35,.16,.86,steel)
      for (const d of [-1,1]) {
        box(x,1.59,z+.38*d,.83,.55,.06,ink)
        box(x,1.68,z+.42*d,.63,.22,.02,0xbce0e3)
        for(let k=0;k<4;k++) box(x-.24+k*.16,1.44,z+.42*d,.1,.06,.035,k===3?0x37b876:white)
        box(x,.99,z+.406*d,1.22,.078,.028,red)
        const pipe=new T.CatmullRomCurve3([
          [d*.59,1.98,0],[d*.87,1.68,0],[d*.94,.62,0],[d*.74,.53,.21],[d*.65,1.24,.24]
        ].map(([u,y,v])=>new T.Vector3(u,y,v)))
        const hose=new T.TubeGeometry(pipe,14,.035,5,false).toNonIndexed()
        b.shape(hose,x,0,z,1,1,1,ink)
        box(x+d*.635,1.33,z+.24,.11,.38,.13,d===1 ? 0x16a55c:0x252e38,0,-.19*d)
      }
      sign(x,.67,z+.416,1.14,.23,logo)
      box(x,3.76,z,.08,.84,.075,steel)
      sign(x,3.34,z+.06,.68,.68,label(String(number),'#00499f','white',1))
    }
    for (const z of [5.19,13.32]) for(const d of [-1,1]) {
      const u=x+d*.57
      b.pole(u,.48,z,.095,.96,red)
      b.pole(u,.76,z,.1,.17,white)
      world.box(u,z,.19,.19,.96)
    }
  }

  // Street pylon and price board (decorative sample prices).
  const px=8.73,pz=16.95
  solid(px,pz,2.35,.51,5.87,blue)
  box(px,5.56,pz,2.64,1.04,.6,blue)
  for(const x of [px-1.13,px+1.13]) box(x,2.78,pz,.12,5.52,.58,0xc7ccc9)
  box(px,4.93,pz,2.39,.11,.55,red)
  for (const dir of [1,-1]) {
    const angle=dir===1?0:Math.PI
    sign(px,5.56,pz+dir*.31,2.6,.72,sideLogo,angle)
    for(const [i,fuel] of ['95   1.79','98   1.89','D    1.85'].entries()) {
      sign(px,3.85-i*.71,pz+dir*.264,2.12,.6,label(fuel,'#101e32',i===2?'#ffbb40':'#9efd62'),angle)
    }
    sign(px,1.54,pz+dir*.264,2.15,.64,label('avec.','#b42251'),angle)
  }
  // Decorative planted beds are placeholders, like the other shop fittings.
  for (const [x,z,w,d] of [[px,pz,3.8,1.6],[-4.6,21.1,.84,8.4],[12.8,22,.82,8.2]]) {
    solid(x,z,w,d,.37,0x717782)
    box(x,.4,z,w+.05,.11,d+.05,0xd9d4c8)
    for (let i=0;i<22;i++) {
      const u=x+(random()-.5)*(w-.4),v=z+(random()-.5)*(d-.4)
      b.bush(u,.63,v,.33,.23+random()*.29,.36,i%2 ? 0x589238:0x809f38)
      b.bush(u,.91,v,.1,.09,.1,i%3 ? 0xffb532:0xff5447)
    }
    world.box(x,z,w,d,.94)
  }
  for(const [x,z] of [[11.3,14.7],[-4.57,18.7]]) {
    b.pole(x,1.9,z,.16,3.8,0x6e4c38)
    world.box(x,z,.34,.34,5.8)
    for(let i=0;i<10;i++) {
      const a=i*2.4
      b.bush(x+Math.cos(a)*.78,3.85+random()*1.6,z+Math.sin(a)*.84,1.21,1.58,1.15,
        [0x4b853f,0x71a539,0x92b842,0x3e7937][i%4])
    }
  }

  // Keep the directional signs at the edges of the forecourt.
  b.pole(px-1.55,.77,pz+.48,.037,1.54,steel)
  box(px-1.55,1.36,pz+.48,.54,.63,.08,0x0060a9)
  box(px-1.55,1.34,pz+.529,.1,.31,.012,white)
  b.triangles([[px-1.71,1.44,pz+.536],[px-1.39,1.44,pz+.536],[px-1.55,1.65,pz+.536]],
    [0,1,2],white)
  const ix=-19.7,iz=9.6
  const island=[[ix-.53,iz-.95],[ix+.42,iz-.69],[ix+.47,iz+.71],[ix-.37,iz+1.05]]
  b.prism(island,0,.12,0xa4a6a1,0xc2c1b4)
  world.add(island,.12)
  b.pole(ix,.83,iz,.045,1.65,steel)
  world.box(ix,iz,.13,.13,1.95)
  const circle=new T.CircleGeometry(.31,20)
  const disc=circle.toNonIndexed().rotateY(-Math.PI/2)
  b.shape(disc,ix-.052,1.69,iz,1,1,1,0xd22639)
  disc.dispose()
  circle.dispose()
  box(ix-.055,1.69,iz,.012,.095,.48,white)
  // Mark the parking on the edge of the mapped apron. White lines sit
  // above the slab and leave the centre of the forecourt open.
  for(const z of [17.4,20.05,22.7]) box(-9.72,.009,z,4.15,.011,.072,0xf0eee1)
  box(-11.78,.008,20.05,.074,.011,5.35,0xf0eee1)

  // Shop walls meet a permanently open, level doorway.
  b.slab(shop.p,3.55,shop.h-3.55,0xd6d6cf)
  world.add(shop.p,shop.h,3.55)
  b.slab(shop.p,-.05,.055,0xe1dfd5)
  for (let i=1;i<shop.p.length;i++) {
    const a=shop.p[i-1], c=shop.p[i]
    b.wall(a,c,1.8,3.6,.22,0xece8de)
    const len=Math.hypot(c[0]-a[0],c[1]-a[1])
    const nx=.11*(c[1]-a[1])/len,nz=-.11*(c[0]-a[0])/len
    world.add([[a[0]+nx,a[1]+nz],[c[0]+nx,c[1]+nz],[c[0]-nx,c[1]-nz],[a[0]-nx,a[1]-nz]],3.6)
  }
  box(0,3.27,0,18.76,1.04,.32,0x263445)
  world.box(0,0,18.76,.32,3.8,2.75)
  sign(0,3.29,.185,3.6,.92,label('avec.','#bb2151'))
  box(0,3.8,.16,18.76,.22,.19,blue)
  box(0,2.81,.18,18.75,.09,.09,0xe8e9df)
  for(const side of [-1,1]) {
    const x=5.32*side
    world.box(x,0,8.14,.16,2.85)
    box(x,.23,0,8.14,.46,.14,blue)
    box(x,1.12,0,8.14,.08,.14,white)
    for(let i=0;i<=4;i++) box(side*(1.25+2.03*i),1.4,0,.115,2.8,.19,ink)
    const glass=new T.Mesh(new T.BoxGeometry(8.05,2.31,.055),new T.MeshBasicMaterial({
      color:0x77b4d5,transparent:true,opacity:.25,depthWrite:false
    }))
    glass.position.set(x,1.6,0)
    scene.add(glass)
    solid(2.04*side,1.1,.8,.8,.68,0x525b65)
    b.bush(2.04*side,1,1.1,.58,.64,.56,0x699c43)
    world.box(2.04*side,1.1,.84,.8,1.46)
  }
  box(0,.011,-.91,2.32,.012,1.65,0x394354)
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
}
