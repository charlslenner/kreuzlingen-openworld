import * as T from 'three'
import { canvasTexture, randomSequence } from './geometry.js'
import { contains } from './collision.js'
import { STATION } from './config.js'

const blue=0x0056b5,steel=0x566273,white=0xf5f6f7,ink=0x152739

// Die drei Inseln teilen sich eine Querachse. Die Bedienfelder zeigen
// zu den Fahrgassen, die Stützen stehen jeweils auf der Shopseite.
export function pumps(b,world,sign,logo) {
  const {pumps:xs,row:z,islandWidth,islandLength}=STATION
  const box=b.box.bind(b), w=islandWidth/2,d=islandLength/2
  const curve=new T.CatmullRomCurve3([
    [.32,2.08,-.45],[.47,1.74,-.61],[.51,.53,-.53],[.51,.39,-.16],[.43,1.32,-.06]
  ].map(p=>new T.Vector3(...p)))
  const tube=new T.TubeGeometry(curve,13,.029,5)
  const hose=tube.toNonIndexed()
  tube.dispose()
  for(const x of xs) {
    const island=[[-w,-d+.2],[-w+.2,-d],[w-.2,-d],[w,-d+.2],
      [w,d-.2],[w-.2,d],[-w+.2,d],[-w,d-.2]].map(([u,v])=>[x+u,z+v])
    b.prism(island,0,.13,0x737576,0xc2beb5)
    world.add(island,.13)
    const post=z-.48
    box(x,1.44,post,.68,2.62,.66,blue)
    box(x,2.78,post,.7,.06,.68,0xadb2b1)
    box(x,3.495,post,.68,1.37,.66,0x414348)
    world.box(x,post,.68,.66,4.18)
    for(const side of [-1,1]) {
      box(x,2.2,post+side*.333,.022,3.94,.009,0x252f3b)
      box(x+side*.35,1.78,post,.19,.33,.23,0xa6a8a5)
    }
    // Papierfach und Abfallöffnung zur Shopseite.
    box(x,.72,post-.51,.55,1.18,.36,steel)
    box(x,1.16,post-.698,.41,.138,.029,ink)
    box(x,.87,post-.7,.45,.18,.032,blue)
    box(x,1.32,post-.52,.58,.049,.4,0xbec1c0)
    world.box(x,post-.53,.58,.4,1.35)
    const pump=z+.7
    box(x,.24,pump,.81,.22,1.45,ink)
    box(x,.75,pump,.75,.8,1.35,0xc8ccca)
    box(x,1.62,pump,.72,.94,1.33,white)
    box(x,2.16,pump,.83,.14,1.49,blue)
    box(x,1.58,pump+.671,.597,.715,.025,0xb8c1c5)
    box(x,1.58,pump+.689,.542,.65,.016,0xdee1de)
    for(let i=0;i<4;i++) b.face(x,1.77-i*.059,pump+.7,.403,.022,steel)
    box(x,.86,pump+.677,.756,.226,.022,blue)
    sign(x,.86,pump+.7,.689,.159,logo)
    world.box(x,pump,.83,1.49,2.23)
    world.box(x,pump,1.1,1.33,2.1,.32)
    for(const side of [-1,1]) {
      const yaw=side===1?0:Math.PI
      const face=(u,y,v,l,h,color)=>box(x+side*u,y,pump+v*side,.025,h,l,color)
      face(.385,.84,0,1.32,.19,blue)
      face(.37,1.63,.29,.61,.68,ink)
      face(.389,1.75,.29,.52,.26,0xafced1)
      for(const y of [1.69,1.79]) face(.404,y,.37,.23,.046,steel)
      for(let i=0;i<3;i++) face(.389,1.45,.15+i*.14,.096,.069,i===2?0x26ac78:white)
      for(const dz of [-.033,-.25]) {
        b.shape(hose,x,0,pump+side*dz,1,1,1,0x151b22,yaw)
        face(.38,1.49,dz-.06,.17,.51,ink)
        box(x+.435*side,1.43,pump+side*(dz-.06),.103,.355,.105,
          dz?0x27a668:0x313943,0,side*.22)
      }
    }
    if(x!==xs[1]) drinks(b,world,x,z-1.78)
  }
  hose.dispose()
}

function drinks(b,world,x,z) {
  const box=b.box.bind(b),wire=0x9da4a4
  box(x,.216,z,1.06,.172,.81,0x877354)
  for(const s of [-1,1]) {
    for(let i=0;i<5;i++) {
      box(x,.34+i*.113,z+s*.393,1.06,.015,.018,wire)
      box(x+s*.52,.34+i*.113,z,.018,.015,.79,wire)
    }
    for(let i=-4;i<=4;i++) box(x+i*.13,.57,z+s*.393,.015,.56,.017,wire)
    for(let i=-2;i<=2;i++) box(x+s*.52,.57,z+i*.13,.017,.56,.015,wire)
  }
  for(let i=0;i<7;i++) for(let j=0;j<4;j++) {
    const u=x-.435+i*.145,v=z-.27+j*.18
    box(u,.5,v,.129,.4,.134,i<4?0x759837:0x4d8285)
    box(u,.72,v,.062,.055,.063,0xe1bd33)
    const label=i<4?0xd0d750:0xe9ecda
    if(j===0 || j===3) b.face(u,.51,v+(j?.069:-.069),.125,.126,label,j?0:Math.PI)
    if(i===0 || i===6) b.face(u+(i?.067:-.067),.51,v,.13,.126,label,i?Math.PI/2:-Math.PI/2)
  }
  world.box(x,z,1.06,.81,.85)
}

// Beide Seiten verwenden dieselbe Zeichnung und dieselben fiktiven Spielpreise.
function priceBoard() {
  return canvasTexture(384,1024,ctx=>{
    const rect=(x,y,w,h,color)=>{
      ctx.fillStyle=color
      ctx.fillRect(x,y,w,h)
    }
    const text=(word,x,y,size,color)=>{
      ctx.fillStyle=color
      ctx.font='900 '+size+'px Arial'
      ctx.textAlign='center'
      ctx.fillText(word,x,y)
    }
    rect(0,0,384,1024,'#757880')
    ctx.save()
    ctx.translate(192,139)
    ctx.rotate(-.12)
    for(const [r,color] of [[147,'#f8f8fa'],[139,'#034ca4']]) {
      ctx.beginPath()
      ctx.ellipse(0,0,r,r*.59,0,0,Math.PI*2)
      ctx.fillStyle=color
      ctx.fill()
    }
    ctx.clip()
    rect(-144,-33,288,66,'#fafafa')
    ctx.transform(1,0,-.16,1,0,0)
    text('TAMOIL',0,19,57,'#e32035')
    ctx.restore()
    rect(0,275,384,397,'#084dad')
    rect(29,312,326,322,'#e8e6df')
    const segments=[[4,0,30,6],[33,4,6,30],[33,39,6,30],[4,67,30,6],
      [0,39,6,30],[0,4,6,30],[4,34,30,6]]
    for(const [i,[fuel,color,price]] of [
      ['95','#097843','1.79'],['98','#8bbb20','1.89'],['D','#303338','1.85']
    ].entries()) {
      const y=334+i*95
      rect(42,y,58,86,color)
      text(fuel,71,y+54,32,'white')
      rect(107,y,234,86,'#231c26')
      let x=171
      for(const digit of price) {
        if(digit==='.') {
          rect(x,y+70,9,9,'#fc3949')
          x+=15
          continue
        }
        const lit=['012345','12','01643','01623','5612','05623','056234','012','0123456','012356'][digit]
        segments.forEach(([u,v,w,h],k)=>rect(x+u,y+6+v,w,h,lit.includes(k)?'#ff3947':'#482330'))
        x+=51
      }
    }
    text('avec',192,753,58,'#cf2343')
    // WLAN, Kaffee, WC und Einkaufskorb.
    ctx.strokeStyle='#f1f1ee'
    ctx.lineWidth=5
    for(const r of [9,18,27]) {
      ctx.beginPath()
      ctx.arc(78,819,r,3.94,5.49)
      ctx.stroke()
    }
    ctx.strokeRect(130,794,30,24)
    ctx.strokeRect(160,798,9,11)
    rect(125,824,43,4,'white')
    text('WC',215,819,29,'white')
    ctx.strokeRect(271,796,37,28)
    ctx.strokeRect(281,786,17,10)
  })
}

export function roadside(b,world,sign) {
  const {x:px,z:pz,yaw}=STATION.pylon
  const c=Math.cos(yaw),s=Math.sin(yaw)
  const at=(u,v)=>[px+c*u+s*v,pz-s*u+c*v]
  const box=b.box.bind(b),map=priceBoard()
  const bed=[[10.03,26.64],[10.5,26.06],[11.74,25.97],[12.62,26.25],
    [12.92,27.22],[12.57,27.85],[10.82,27.89],[10.16,27.55]]
  b.prism(bed,0,.104,0x777779,0xa39c8e)
  world.add(bed,.104)
  for(let i=0;i<bed.length;i++) b.wall(bed[i],bed[(i+1)%bed.length],.075,.15,.07,0x858789)
  box(px,.2,pz,2.09,.192,.54,steel,yaw)
  box(px,3.13,pz,2.08,5.68,.37,0x74767f,yaw)
  world.add([at(-1.045,-.27),at(1.045,-.27),at(1.045,.27),at(-1.045,.27)],5.97)
  for(const dir of [-1,1]) {
    const [x,z]=at(0,.195*dir)
    sign(x,3.13,z,2.06,5.68,map,dir===1?yaw:yaw+Math.PI)
    const [u,v]=at(1.049*dir,0)
    box(u,3.13,v,.033,5.69,.408,0xb2b7bd,yaw)
    box(u,3.34,v,.049,2.21,.415,blue,yaw)
  }
  const random=randomSequence(47)
  for(let i=0;i<128;i++) {
    const x=10.13+random()*2.67,z=26.09+random()*1.72
    if(!contains(bed,x,z) || Math.abs((x-px)*s+(z-pz)*c)<.31) continue
    const r=.045+.07*random()
    b.oval(x,.114,z,r,r*.66,r*.85,[0x837d76,0xc4bbaa,0xe5ddce][i%3])
    if(i%13===0) for(const k of [-1,1])
      b.plant(x+k*.044,.23,z,.14,.13,.14,k===1?0x739442:0x92aa58,k*.46,'grass')
  }
  const sx=10.34,sz=27.24
  b.pole(sx,.81,sz,.043,1.42,steel)
  box(sx,1.49,sz,.56,.69,.065,white,yaw)
  sign(sx+s*.043,1.49,sz+c*.043,.519,.648,canvasTexture(128,160,ctx=>{
    ctx.fillStyle='#0755a7'
    ctx.fillRect(0,0,128,160)
    ctx.fillStyle='white'
    for(const [x,scale] of [[82,1],[34,-.64]]) {
      ctx.save()
      ctx.translate(x,80)
      ctx.scale(Math.abs(scale),scale)
      ctx.beginPath()
      for(const p of [[-9,58],[9,58],[9,-17],[26,-17],[0,-59],[-26,-17],[-9,-17]]) ctx.lineTo(...p)
      ctx.fill()
      ctx.restore()
    }
  }),yaw)
  world.box(sx,sz,.56,.14,1.84)

  const {x,z}=STATION.container
  box(x,.67,z,1.34,.93,.86,0x9ca19e)
  box(x,1.17,z,1.46,.097,.96,0x383e3f)
  box(x,1.245,z,1.34,.067,.78,0x4b5052)
  box(x,1.06,z+.46,1.4,.048,.09,0xc8c9bb)
  box(x-.33,.87,z+.44,.19,.18,.023,blue)
  for(const dir of [-1,1]) {
    box(x+dir*.6,.64,z+.44,.048,.83,.054,0xb5bbb5)
    box(x+dir*.68,.66,z,.06,.79,.065,0x858887)
    for(const e of [-1,1]) {
      box(x+dir*.54,.18,z+e*.32,.09,.18,.08,steel)
      box(x+dir*.54,.085,z+e*.32,.1,.17,.17,ink)
    }
  }
  world.box(x,z,1.46,.96,1.28)
}
