import * as T from 'three'
import { Batch, canvasTexture, panel, randomSequence } from './geometry.js'
import { canopy, shop } from './area.js'
import { terrain } from './terrain.js'
import { contains } from './collision.js'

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
  for (let x=-10;x<9;x+=1.35) box(x,4.17,8,.027,.02,15.3,0xd8dbd7)
  for (const x of [-8,-2,2,7.6]) for (const z of [3,8,13]) {
    box(x,4.16,z,.74,.045,.44,0xb2afa6)
    box(x,4.13,z,.66,.025,.37,0xfff8d5)
  }
  for(const x of [-7.1,5.8]) box(x,5.29,8.64,1.25,.038,11.4,0x567178)

  // Zapfsäulen auf niedrigen Inseln mit Anfahrschutz.
  let number=0
  for (const x of [-4.45,4.45]) {
    box(x,.07,9.25,1.68,.14,8.8,0xc2c0b6)
    for(const d of [-1,1]) {
      box(x+d*.846,.071,9.25,.02,.09,8.8,0x8a8780)
    }
    world.box(x,9.25,1.68,8.8,.14)
    solid(x,9.25,.56,.66,4.19,0xa5a49d)
    box(x,.58,9.25,.59,.99,.68,0xaaaead)
    box(x,2.28,9.25,.59,.66,.69,blue)
    for(const d of [-1,1]) {
      box(x+d*.23,2.02,9.25,.045,3.86,.67,0x85898b)
      for(let k=0;k<3;k++) box(x,2.36-k*.08,9.25+d*.35,.34,.024,.015,white)
    }
    for(const z of [6.43,12.02]) {
      number++
      world.box(x,z,1.36,.88,2.16)
      world.box(x,z,1.96,.4,2.02,.47)
      box(x,.25,z,1.36,.32,.86,ink)
      box(x,.68,z,1.24,.79,.8,0xe3e4df)
      box(x,1.52,z,1.23,1.05,.74,white)
      box(x,2.08,z,1.35,.16,.86,blue)
      for (const d of [-1,1]) {
        box(x,1.59,z+.38*d,.83,.55,.06,ink)
        box(x,1.68,z+.42*d,.63,.22,.02,0xbce0e3)
        for(let k=0;k<4;k++) box(x-.24+k*.16,1.44,z+.42*d,.1,.06,.035,k===3?0x37b876:white)
        box(x,.99,z+.406*d,1.22,.14,.028,blue)
        box(x,1.68,z+.434*d,.028,.22,.012,ink)
        for(const k of [-1,1]) box(x+k*.16,1.68,z+.434*d,.16,.033,.012,steel)
        box(x+d*.516,1.46,z+.38*d,.112,.37,.047,steel)
        const pipe=new T.CatmullRomCurve3([
          [d*.59,1.98,0],[d*.87,1.68,0],[d*.94,.62,0],[d*.74,.53,.21],[d*.65,1.24,.24]
        ].map(([u,y,v])=>new T.Vector3(u,y,v)))
        const hose=new T.TubeGeometry(pipe,14,.035,5,false).toNonIndexed()
        b.shape(hose,x,0,z,1,1,1,ink)
        hose.dispose()
        box(x+d*.635,1.33,z+.24,.11,.38,.13,d===1 ? 0x16a55c:0x252e38,0,-.19*d)
      }
      sign(x,.67,z+.416,1.14,.23,logo)
      box(x,3.91,z,.05,.56,.06,steel)
      box(x,3.5,z,.52,.49,.09,blue)
      sign(x,3.5,z+.056,.46,.44,label(String(number),'#00499f','white',1))
    }
    for (const z of [5.19,13.32]) for(const d of [-1,1]) {
      const u=x+d*.57
      b.pole(u,.39,z,.075,.55,steel)
      b.pole(u,.56,z,.08,.089,red)
      world.box(u,z,.16,.16,.67)
    }
  }

  // Schmale Stirnseite zum Hof, beide Preistafeln zum Verkehr.
  const px=9.12,pz=17.66,yaw=-1.22
  const c=Math.cos(yaw),s=Math.sin(yaw)
  const at=(u,v)=>[px+c*u+s*v,pz-s*u+c*v]
  function casing(u,y,w,h,d,color) {
    const [x,z]=at(u,0)
    box(x,y,z,w,h,d,color,yaw)
  }
  casing(0,2.97,1.81,5.84,.29,0x767e85)
  casing(0,3.44,1.92,2.68,.46,blue)
  casing(0,5.48,2.04,1.02,.45,blue)
  for(const u of [-.95,.95]) casing(u,3.01,.105,5.98,.32,0xc7ccc9)
  world.add([at(-1,-.23),at(1,-.23),at(1,.23),at(-1,.23)],6)
  for(const dir of [1,-1]) {
    function board(y,v,w,h,map) {
      const [x,z]=at(0,v*dir)
      sign(x,y,z,w,h,map,dir===1?yaw:yaw+Math.PI)
    }
    board(5.48,.236,1.97,.63,sideLogo)
    for(const [i,fuel] of ['95   1.79','98   1.89','D    1.85'].entries())
      board(4.19-i*.74,.243,1.76,.57,label(fuel,'#19202c',i===2?'#ffbb40':'#f36051'))
    board(1.66,.16,1.68,.49,label('avec.','#b42251'))
  }
  const bed=[[6.82,16.65],[7.25,16.25],[9.62,16.25],[10.2,17],[10.2,19.05],
    [8.52,19.05],[8.19,17.65],[7.1,17.55]]
  b.prism(bed,0,.115,0x858684,0xb3a995)
  world.add(bed,.18)
  const stones=randomSequence(47)
  for(let i=0;i<66;i++) {
    const x=6.99+stones()*3.06,z=16.49+stones()*(x<8.5?.91:2.39)
    if(!contains(bed,x,z)) continue
    const herb=i%8===0
    b.bush(x,.145,z,.117,herb?.21:.085,.126,herb?0x809142:[0x857d70,0xc8bba4,0xe0d9c6][i%3])
  }
  b.pole(7.16,.83,17,.037,1.66,steel)
  box(7.16,1.46,17,.56,.67,.08,0x0060a9)
  box(7.21,1.43,17.047,.078,.37,.017,white)
  b.triangles([[7.08,1.56,17.056],[7.34,1.56,17.056],[7.21,1.73,17.056]],[0,1,2],white)
  box(7.06,1.47,17.047,.045,.25,.017,red)
  b.triangles([[6.98,1.39,17.056],[7.06,1.26,17.056],[7.14,1.39,17.056]],[0,1,2],red)
  world.box(7.16,17,.56,.1,1.8)

  // Verzinkter Rollcontainer mit vier kleinen Rollen ausserhalb der Fahrgasse.
  const binX=11.22,binZ=18.46
  box(binX,.68,binZ,1.34,.94,.86,0x9ca19e)
  box(binX,1.2,binZ,1.46,.12,.96,0x383e3f)
  box(binX,1.28,binZ,1.34,.065,.78,0x4b5052)
  box(binX,1.06,binZ+.46,1.4,.048,.09,0xc8c9bb)
  box(binX-.33,.87,binZ+.44,.19,.18,.02,blue)
  for(const d of [-1,1]) {
    box(binX+d*.6,.64,binZ+.44,.048,.83,.054,0xb5bbb5)
    for(const e of [-1,1]) {
      box(binX+d*.54,.18,binZ+e*.32,.09,.18,.08,steel)
      box(binX+d*.54,.085,binZ+e*.32,.1,.17,.17,ink)
    }
  }
  world.box(binX,binZ,1.46,.96,1.32)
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
  box(0,3.27,0,18.76,1.04,.32,0x263445)
  world.box(0,0,18.76,.32,3.8,2.75)
  sign(0,3.29,.185,3.6,.92,label('avec.','#bb2151'))
  box(0,3.8,.16,18.76,.22,.19,blue)
  box(0,2.81,.18,18.75,.09,.09,0xe8e9df)
  box(0,2.83,.208,2.7,.145,.082,steel)
  box(0,2.83,.259,.34,.085,.04,ink)
  for(const side of [-1,1]) {
    const x=5.32*side
    world.box(x,0,8.14,.16,2.85)
    box(x,.23,0,8.14,.46,.14,blue)
    box(x,1.12,0,8.14,.08,.14,white)
    for(let i=0;i<=4;i++) box(side*(1.25+2.03*i),1.4,0,.115,2.8,.19,ink)
    box(x,2.43,.048,8.14,.052,.094,ink)
    box(x,2.36,.095,8.13,.045,.02,red)
    box(side*1.36,1.32,.089,.046,2.59,.052,0xc5c5be)
    for(let j=0;j<2;j++) {
      const u=side*(6.02+j*.81)
      box(u,1.54,.065,.7,.99,.04,white)
      box(u,1.8,.092,.63,.32,.019,j?blue:red)
      for(let k=0;k<3;k++) box(u,1.53-k*.123,.092,.48,.037,.019,steel)
      box(u,1.15,.092,.6,.091,.019,0xefb341)
    }
    const glass=new T.Mesh(new T.BoxGeometry(8.05,2.31,.055),new T.MeshBasicMaterial({
      color:0x77b4d5,transparent:true,opacity:.25,depthWrite:false
    }))
    glass.position.set(x,1.6,0)
    scene.add(glass)
    solid(2.04*side,1.1,.8,.8,.68,0x525b65)
    b.bush(2.04*side,1,1.1,.58,.64,.56,0x699c43)
    world.box(2.04*side,1.1,.84,.8,1.46)
  }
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
