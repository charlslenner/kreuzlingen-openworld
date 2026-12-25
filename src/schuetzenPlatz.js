import { elevation } from './landmarks.js'
import { sheet } from './hauptFacades.js'
import { board } from './bahnhofFacades.js'

const pale=0xf6f3e6,zinc=0x92999a,iron=0x454949,stone=0xc1baac
const wood=0x825941,green=0x59753a,brick=0xb45648,blue=0x4a91bf
const whitewash=0xeeeae4,ivoryPost=0xe0dacc

export function zentrumGardens(ctx) {
  const {at,along,across,object,plot,band,line}=ctx
  // Vorplätze sind Farbflächen in den vorhandenen Bodenkacheln. Die
  // Fahrbahn der Sonnenstrasse behält an beiden Seiten ihre Kartenachse.
  band(670,581,-10.1,8.3,'#b2a49d')
  band(650,638,6,17,'#aeaca6')
  band(618,576,-40,-5,'#b8ada4')
  band(588,539,-17.1,-4.7,'#a99f97')
  band(606,577,5,23,'#a2998e')
  band(581,545,4.7,11,'#c7bfb4')
  band(557,550,5,22,'#8b8b86')
  band(541,492,-46,-4,'#938e84')
  band(547,518,5,15,'#919b5d')
  band(518,473,4,13,'#849450')
  band(493,472,-13,-5,'#90a455')
  band(501,495,5,19,'#a89d91')
  band(491,488,-11,-5,'#a89d91')
  band(576,559,5.4,7.53,'#715a4b')
  for(const [x,count,k] of [[651,1,1],[636,2,1],[620,1,-1]]) {
    const a=3.06*k,b=5.07*k
    line(at(x,a),at(x-6*count,a),.121,blue)
    for(let j=0;j<=count;j++) line(at(x-j*6,a),at(x-j*6,b),.116,blue)
  }
  // Parkreihe und begrünte Rundung gegenüber der Geschäftstafel.
  const lot=elevation(at(584.7,6.7),at(578.68,18.92))
  plot({p:lot.rect(5.2,.37,11.2,5.9),color:'#868582',roadway:false})
  for(let j=0;j<=4;j++) line(lot.point(2.56*j,-2.08),lot.point(2.56*j,2.86),.09,pale)
  for(let i=0;i<3;i++) {
    const e=along(588.16-i*2.85,5.53)
    object(e,2.85,.82,.59,f=>f.hedge(0,0,.269,2.86,.82,.61,green))
  }
  plot({p:Array.from({length:14},(_,i)=>along(585.31,5.86).point(Math.cos(i*Math.PI/7)*4.92,1.31*Math.sin(i*Math.PI/7))),
    color:'#82984a',roadway:false})
  for(const [x,d] of [[638,4.76],[614,-5.85],[584,-6.2]])
    plot({p:along(x,d).rect(0,0,1.28,1.18),color:'#806e59',roadway:true})
  for(const x of [608,601]) {
    object(across(x,0),0,0,0,(f,lod)=>{
      if(lod===2) return
      f.box(0,0,7.47,13.14,.034,.032,iron)
      for(let i=-2;i<=2;i++) {
        const u=i*1.96,y=5.87+.056*i*i,c=[0xe9c466,0x8cae52,0x629cc7,0x4584bc,0xf0ce63][i+2]
        sheet(f,[[u-.89,0,7.47],[u+.89,0,7.47],[u+.86,.07,y],[u-.86,.07,y]],c)
      }
    })
  }
  for(const x of [601,608]) for(const d of [-6.57,6.57])
    object(along(x,d),.17,.17,7.64,f=>f.pole(0,0,3.79,.076,7.6,iron))
  terrace(ctx)
  plaza(ctx)
  gardens(ctx)
}

function terrace({along,object}) {
  for(const x of [605.34,609.86]) {
    object(along(x,5.21),2.21,1.28,1.03,(f,lod)=>{
      f.pole(0,0,.38,.087,.77,iron)
      f.box(0,0,.77,1.04,.89,.084,wood)
      for(const k of [-1,1]) {
        f.box(k*.83,0,.44,.51,.51,.106,iron)
        f.box(k*1.055,0,.55,.063,.49,.89,iron)
        if(!lod) f.box(k*.63,0,.225,.07,.44,.45,iron)
      }
    })
    object(along(x+1.34,5.67),.51,.53,3.48,(f,lod)=>{
      f.pole(0,0,1.74,.048,3.48,zinc)
      f.pole(0,0,.12,.27,.26,iron)
      f.pole(0,0,2.51,.21,2,brick)
      if(!lod) for(const k of [-1,1]) f.box(.16*k,0,2.29,.1,.25,1.77,0x782c21,.15*k)
    })
  }
  for(const [x,d] of [[610.3,-5.93],[602.7,-6.38],[599.56,6.32],[591,-9.15]]) {
    object(along(x,d),1.03,1.03,.88,(f,lod)=>{
      f.pole(0,0,.23,.42,.46,stone)
      f.pole(0,0,.41,.55,.19,zinc)
      f.foliage(0,0,.71,.59,.37,.59,green)
      if(!lod) for(let i=0;i<7;i++)
        f.oval(.38*Math.cos(i*.9),.38*Math.sin(i*.9),.93,.13,.115,.13,i%2?0xffdb39:0xe15134)
    })
  }
}

function plaza({along,across,owner,object,at}) {
  const label=(e,y,w,h,name,bg,fg,x=0,v=.18,vertical=false)=>{
    const item=board(e,x,v,y,w,h,name,bg,fg)
    Object.assign(item.labels[0],{decal:true,vertical})
    item.local=true
    owner(item.x,item.z).signs.push(item)
  }
  // Die Tafel und die Preissäule stehen leicht zur Zufahrt gedreht.
  const directory=elevation(at(588.39,-7.82),at(586.81,-6.04))
  object(directory,2.76,.41,5.11,f=>{
    f.box(0,0,2.55,2.76,.41,5.11,zinc)
    f.box(0,0,4.63,2.93,.47,.95,stone)
  })
  for(const [i,name] of ['coop','karussell','MANOR','OCHSNER SPORT','H&M','Sunrise','CALIDA'].entries())
    label(directory,i===0?4.63:4.2-i*.55,2.58,i===0?.87:.5,name,
      i===2?'#263134':i===6?'#f6dc31':'#efeee8',
      i===2?'#fff':i===0?'#f46f14':i===3||i===4||i===5?'#a72336':'#262d33',0,i===0?.25:.22)
  for(let i=0;i<3;i++) {
    const e=across(592.94+i*1.36,-14.85-i*2.72)
    object(e,.27,.27,7.37,f=>{
      f.pole(0,0,3.68,.059,7.39,zinc)
      f.box(.61,0,5.27,1.16,.055,3.87,pale)
    })
    label(e,5.25,1.08,3.67,i===1?'karussell':'coop','#f5f5ed',i===1?'#383635':'#ff7920',.61,0,true)
  }
  object(along(606.37,-8.35),1.19,1.19,3.81,f=>{
    f.pole(0,0,1.72,.59,3.52,whitewash)
    f.pole(0,0,.18,.68,.38,0x195488)
    f.pole(0,0,3.47,.68,.18,0x195488)
    f.oval(0,0,3.47,.68,.49,.68,0x195488)
    f.face(0,.605,1.83,.71,1.91,0xc89a58)
  })
  for(const x of [589,582,574,565,557]) {
    object(along(x,-4.21),.44,.44,.64,f=>f.box(0,0,.32,.41,.42,.66,0x797974))
  }
  for(const x of [584.56,580.29,576.02]) object(along(x,-8.12),3.31,.78,.82,(f,lod)=>{
    f.box(0,0,.18,3.31,.12,.077,zinc)
    if(lod) {
      f.box(0,0,.75,3.31,.12,.083,iron)
      for(const k of [-1,1]) f.box(k*1.47,0,.39,.07,.07,.78,iron)
      return
    }
    for(let j=-2;j<=2;j++) {
      f.box(j*.69,0,.78,.061,.73,.061,iron)
      for(const k of [-1,1]) f.box(j*.69,k*.34,.39,.061,.061,.78,iron)
    }
  })
  for(const [x,d] of [[590.34,-5.34],[583.05,-5.02],[571.18,-6.21]])
    object(along(x,d),2.47,.58,.53,f=>{
      f.box(0,0,.21,2.47,.56,.44,stone)
      f.box(0,0,.46,2.51,.58,.096,wood)
    })
  // Preisanzeige als feste Aufnahme aus 18:49:01, ohne Tankfunktion.
  const pylon=elevation(at(495.89,-6.84),at(495.03,-5.02))
  object(pylon,2.16,.43,5.28,f=>{
    f.box(0,0,2.64,2.15,.42,5.28,whitewash)
    f.box(0,0,4.79,2.37,.55,1,stone)
    f.box(0,0,.16,2.29,.64,.33,zinc)
  })
  label(pylon,4.81,2.27,.94,'coop','#efeee9','#f7781e',0,.29)
  label(pylon,3.82,2.04,.47,'karussell','#efeee9','#393b3c')
  for(const [i,name] of ['95    161⁰','98    169⁰','diesel   168⁰'].entries())
    label(pylon,3.22-.64*i,1.88,.57,name,'#352d30','#ff7257')
  label(pylon,1.21,1.76,.58,'pronto','#efeee9','#393b3c')
}

function gardens({at,object,line}) {
  // Kurze Stücke folgen dem Terrain, auch an den Zufahrten und vor der
  // Kindertagesstätte am Giebelhaus mit ihren bunten Zaunfeldern.
  function span(a,b,depth,height,draw) {
    const e=elevation(at(...a),at(...b)),n=Math.ceil(e.length/2.6),w=e.length/n
    for(let i=0;i<n;i++) {
      const t=(i+.5)*w
      object(elevation(e.point(t,0),e.point(t+1,0)),w,depth,height,(f,lod)=>draw(f,lod,w,i))
    }
  }
  function row(a,b,d,height,style) {
    span([a,d],[b,d],.21,height,(f,lod,w,i)=>{
      const fence=style==='weiss'?pale:style==='holz'?wood:style==='bunt'?[0x30537c,brick,0xe9cc33,green][i%4]:iron
      f.box(0,0,.09,w,.21,.21,stone)
      f.box(0,0,height*.89,w,.07,.053,fence)
      f.box(-w/2,0,height*.49,.19,.19,height,ivoryPost)
      if(lod===2) return
      const count=Math.ceil(w/(lod?.32:.18))
      for(let k=1;k<count;k++) {
        const u=(k/count-.5)*w,r=style==='eisen'?.018:.051
        sheet(f,[[u-r,0,.14],[u+r,0,.14],[u+r,0,height],[u-r,0,height]],fence)
      }
    })
  }
  function hedge(a,b,height) {
    span(a,b,.79,height,(f,lod,w)=>{
      f.hedge(0,0,height*.46,w+.018,.79,height*.96,green)
      if(!lod) for(let j=-1;j<=1;j++) f.foliage(j*w*.31,0,height*.91,w*.31,.23,.49,green)
    })
  }
  row(575,564,5.93,.87,'eisen')
  row(572,563,6.56,1.65,'holz')
  hedge([548,7.26],[539,7.26],.79)
  hedge([524,6.71],[517.53,6.71],2.12)
  hedge([516.47,6.71],[502,6.71],2.12)
  row(516,502,5.81,1.12,'eisen')
  row(496,474,5.95,.97,'weiss')
  hedge([494,-6.21],[491,-6.21],1.96)
  hedge([494,-6.56],[492,-17.77],2.15)
  hedge([488,-6.21],[481,-6.21],1.81)
  row(481,473,-5.81,.98,'bunt')
  for(const x of [499,502,505]) line(at(x,-13.73),at(x,-18.37),.112,pale)
}
