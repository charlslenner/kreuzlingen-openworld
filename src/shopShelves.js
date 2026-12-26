import * as T from 'three'

const frame=0x17191d, charcoal=0x333337, rim=0x696970, paper=0xfffbe7
const east=Math.PI/2
const cupShape=new T.CylinderGeometry(.5,.37,1,8,1,true).toNonIndexed()
// Grundfarben, Aufdruck und Banderole. Verwandte Sorten stehen als Block
// zusammen. Die aufgestellten Tüten haben eine gefalzte obere Kante.
const range={
  thai:[0xb11d14,'THAI','#211d1c'], curry:[0x8a2516,'CURRY','#1c1819'],
  herbs:[0x719743,'BASIL','#2e572f'], rice:[0xf6cf45,'PASTA','#b62319'],
  chips:[0xf5a527,'Chips','#cb281d'], salt:[0x293877,'Salz','#f7e1af'],
  paprika:[0xbc3723,'Paprika','#921709'], mint:[0x1b9182,'MINT','#e2fff4'],
  berry:[0xaa254d,'Berry','#efacc7'], bar:[0x5e2d1f,'Choc','#a97235'],
  milk:[0x533883,'Milch','#b398d7'], nut:[0xdab077,'Nuss','#622e1c'],
  soup:[0x792537,'NOODLES','#31222e'], hot:[0x312b20,'HOT','#ad201a']
}

function packet(id) {
  return ctx=>{
    const [color,name,label]=range[id]
    const sweet=['bar','milk','nut','mint','berry'].includes(id)
    ctx.fillStyle='#'+color.toString(16).padStart(6,'0')
    ctx.fillRect(0,0,256,128)
    ctx.textAlign='center'
    for(let i=0;i<3;i++) {
      const x=43+85*i
      ctx.fillStyle=i===0?'#ffffff17':i===1?'#00000012':'#00000029'
      ctx.fillRect(x-42,0,85,128)
      ctx.fillStyle='#100c1140'
      ctx.fillRect(x+34,0,9,128)
      ctx.fillStyle='#ffefd04f'
      ctx.fillRect(x-36,6,6,116)
      ctx.fillRect(x-39,5,77,3)
      ctx.fillRect(x-39,120,77,3)
      ctx.fillStyle=label
      const band=sweet?57:id==='herbs'?32:21
      ctx.fillRect(x-32,band,64,37)
      ctx.fillStyle=label[1]==='e'||label[1]==='f'?'#213a57':'#fff7d6'
      ctx.font='italic bold 23px Arial'
      ctx.fillText(name,x,band+25,60)
      if(sweet) {
        ctx.fillStyle='#fff1c5'
        ctx.fillRect(x-31,13,62,36)
        ctx.fillStyle=id==='milk'?'#5a3823':label
        for(let j=0;j<3;j++) ctx.fillRect(x-27+19*j,16,17,29)
        ctx.fillStyle='#fff4db'
        ctx.fillRect(x-24,103,48,4)
        continue
      }
      if(id==='thai' || id==='herbs') {
        ctx.fillStyle='#ffe99c'
        for(let j=-4;j<=4;j++) ctx.fillRect(x+j*6,band+38,4,108-band-38)
        ctx.fillStyle='#fff6df'
        ctx.fillRect(x-22,11,44,3)
        continue
      }
      ctx.fillStyle='#fdf1c2'
      ctx.beginPath()
      ctx.ellipse(x,86,31,22,-.25,0,7)
      ctx.fill()
      for(let n=0;n<6;n++) {
        ctx.fillStyle=(sweet?['#5a2c1c','#ce8547','#9c5824']:['#edb445','#cf5022','#759340'])[n%3]
        ctx.beginPath()
        ctx.ellipse(x-16+(n%3)*15,79+Math.floor(n/3)*12,10,5,.5*n,0,7)
        ctx.fill()
      }
      ctx.fillStyle='#fffbe9'
      ctx.fillRect(x-20,112,40,3)
    }
  }
}

// Die lokalen Koordinaten laufen entlang des Tablars und zur Kundschaft.
// Derselbe Aufbau bedient beide Gangseiten, Stirnseiten und Fenster.
function face({b,art,glass},x,z,yaw) {
  const c=Math.cos(yaw),s=Math.sin(yaw)
  const point=(u,y,v)=>[x+c*u+s*v,y,z-s*u+c*v]
  return {
    box(u,y,v,w,h,d,color,tilt=0) {
      b.box(...point(u,y,v),w,h,d,color,yaw,tilt)
    },
    panel(key,u,y,v,w,h,draw) { art(key,...point(u,y,v),w,h,yaw,draw) },
    pane(u,y,v,w,h) { glass(...point(u,y,v),w,h,yaw) },
    cup(u,y,v,width,h,color) {
      b.shape(cupShape,...point(u,y+h/2,v),width,h,width,color)
      b.pole(...point(u,y+h,v),width*.53,.011,0xffcc71)
    },
    bottle(u,y,v) {
      b.pole(...point(u,y+.076,v),.039,.15,0x8c311e)
      b.pole(...point(u,y+.168,v),.02,.07,0xe33b25)
      b.face(...point(u,y+.08,v+.04),.064,.078,frame,yaw)
      b.face(...point(u,y+.08,v+.041),.05,.016,paper,yaw)
    }
  }
}

function tickets(ctx) {
  ctx.fillStyle='#5d5c68'
  ctx.fillRect(0,0,256,128)
  for(let i=0;i<4;i++) {
    const x=i*64+4
    ctx.fillStyle=i===2?'#def1fd':'#fffbea'
    ctx.fillRect(x,19,44,92)
    ctx.fillStyle='#433e47'
    ctx.fillRect(x+6,42,16,15)
    ctx.fillRect(x+24,45,14,39)
    ctx.fillRect(x+5,83,11,7)
  }
}

function stock(f,span,rows,depth,step,seed) {
  const groups=Math.round(span/.32), pitch=(span-.054)/groups
  for(let r=0;r<rows.length;r++) {
    const y=.124+r*step
    f.box(0,y,-depth/2,span,.034,depth,charcoal)
    f.box(0,y,-.008,span,.035,.019,rim)
    for(let j=0;j<groups;j++) {
      const mid=pitch*(j-(groups-1)/2)
      f.panel('rails',mid,y,.003,pitch,.034,tickets)
      const k=seed*13+r*5+j
      const id=rows[r][Math.floor(j*rows[r].length/groups)]
      if(!id || (k%19===3&&r<4)) continue
      if(id==='sauce') {
        for(let n=-1;n<2;n++) f.bottle(mid+n*pitch*.28,y+.019,-.084)
        continue
      }
      const h=(step-.053)*[.76,.89,1,.95][k%4], w=pitch-.009
      const v=-.026-.014*(k%3), color=range[id][0]
      const cup=id==='soup'||id==='hot'
      const bag=['chips','salt','paprika','rice'].includes(id)
      const bottom=y+.021
      // Tiefe Reihen statt Kartons bis zur Rückwand. Gelegentlich bleibt
      // hinter einer zurückgesetzten Packung ein Stück Tablar sichtbar.
      const d=depth+v-.02
      if(cup) {
        for(let i=-1;i<=1;i++) {
          const u=mid+i*pitch/3
          const width=pitch/3-.009
          f.cup(u,bottom,v-width/2,width,h,color)
        }
        f.panel('pack'+id,mid,bottom+h*.5,v,w,.61*h,packet(id))
      } else if(bag) {
        for(let i=-1;i<=1;i++) {
          const u=mid+i*pitch/3
          f.box(u,bottom+h*.46,v-d*.5,pitch/3-.009,h*.88,d,color)
          f.box(u,bottom+h*.94,v-.025,pitch/3-.009,.04,.036,color,i*.12)
        }
        f.panel('pack'+id,mid,bottom+h*.48,v+.002,w,h*.91,packet(id))
      } else {
        f.box(mid,bottom+h*.5,v-d/2,w,h,d,color)
        f.panel('pack'+id,mid,bottom+h*.5,v+.002,w,h,packet(id))
        for(let i=1;i<=2;i++) f.box(mid,bottom+h+.002,v-i*d/3,w,.004,.006,0x452921)
      }
    }
  }
}

function gum(f) {
  f.box(0,.87,-.075,.216,1.55,.021,0x9c2030)
  for(let i=0;i<7;i++) {
    const y=.33+i*.185,id=i%3?'mint':'berry'
    f.box(0,y,-.034,.22,.109,.056,range[id][0])
    f.panel('pack'+id,0,y,-.004,.211,.105,packet(id))
    f.box(0,y-.065,-.033,.226,.012,.11,0xb2c4cd)
  }
  f.pane(0,.89,.021,.23,1.49)
}

function phones(f) {
  f.box(0,.92,-.099,.31,1.46,.027,frame)
  for(let i=-1;i<=1;i++) for(let j=0;j<6;j++) {
    if(i===-1 && j===3) continue
    const u=i*.097,y=.25+j*.237
    f.box(u,y+.108,-.041,.008,.009,.104,0xd1d1d2)
    f.box(u,y,-.043,.086,.19,.058,paper,(i+j%2)*.03)
    f.panel('phone',u,y,-.012,.082,.188,ctx=>{
      ctx.fillStyle='#f5f3eb'
      ctx.fillRect(0,0,256,128)
      ctx.fillStyle='#d33528'
      ctx.fillRect(0,102,256,26)
      ctx.fillStyle='#292933'
      ctx.fillRect(101,8,54,7)
      ctx.lineWidth=9
      ctx.strokeStyle='#292933'
      ctx.beginPath()
      ctx.ellipse(123,63,70,28,0,0,7)
      ctx.stroke()
      ctx.fillRect(147,25,32,32)
    })
  }
}

function gondola(shop,rack,second) {
  const {x,z,w,d,left,right,front,back,h}=rack,{b}=shop
  b.box(x,.061,z,w-.06,.121,d-.06,frame)
  b.box(x,.8,z,w-.16,1.48,.092,frame)
  for(const u of [left+.202,right-.202]) {
    b.box(u,.791,z,.037,1.56,d,frame)
    for(const v of [front-.021,back+.021]) b.box(u,.826,v,.033,1.62,.04,frame)
  }
  const asian=[['rice','rice','chips'],['rice','nut'],['rice','rice','rice'],['thai','herbs','rice'],['herbs','herbs','curry'],['thai','thai','sauce']]
  const soups=[['herbs','herbs','rice'],['rice','rice','herbs'],['herbs','rice'],['rice','hot','herbs'],['soup','soup','hot'],['hot','herbs','soup']]
  const snacks=[['nut','milk'],['milk','bar','nut'],['bar','milk','nut'],['salt','paprika'],['paprika','chips','salt'],['chips','salt','chips']]
  for(const side of [-1,1]) {
    const v=z+side*(d/2-.094)
    const f=face(shop,x,v,side===1?0:Math.PI)
    stock(f,w-.405,side===1?snacks:second?asian:soups,.405,.258,second?4:6)
    const u=second?right-.37:left+.37
    const end=face(shop,u,z+side*(d/2-.028),side===1?0:Math.PI)
    if(second&&side===-1) phones(end)
    else gum(end)
  }
  for(const side of [-1,1]) {
    const f=face(shop,x+side*(w/2-.009),z,side*east)
    stock(f,d-.048,side===1?(second?soups:asian):snacks,.19,.258,second?8:2)
    for(const t of [-1,1]) f.box(t*(d/2-.017),h*.47,-.093,.027,h*.94,.18,frame)
  }
}

function windowShelf(shop,r) {
  const {b}=shop,{x,z,w,d,h,left,right,front,back}=r
  b.box(x,.079,z,w,.158,d,frame)
  b.box(x,.78,front-.03,w,1.48,.057,frame)
  for(const u of [left+.016,x,right-.016]) b.box(u,h*.47,z,.032,h*.94,d,frame)
  const sweets=[['nut','milk','bar'],['milk','bar','nut'],['nut','bar','milk'],['bar','milk','nut'],['milk','nut','bar'],['bar','nut']]
  const crisps=[['salt','nut'],['chips','salt'],['paprika','chips','salt'],['salt','chips'],['paprika','salt','chips'],['chips','paprika']]
  for(const side of [-1,1]) stock(face(shop,x+w/4*side,back,Math.PI),w/2-.034,side===1?crisps:sweets,d-.07,.238,side+2)
}

function freezer({b,art,layout:{ice:r}}) {
  const {x,z,w,d,back,h}=r
  b.box(x,.455,z,w,.842,d,0x4789be)
  b.box(x,.195,z,w+.002,.265,d+.002,0x63a550)
  b.box(x,h-.055,z,w,.085,d,0xd7dfdf)
  for(const side of [-1,1]) {
    b.box(x+side*.226,h-.013,z,.426,.017,d-.09,0x899ba4)
    b.box(x+side*.226,h-.002,z+.243,.16,.009,.028,frame)
    for(let i=0;i<4;i++) b.box(x+side*.226,h-.003,z-.232+.14*i,.391,.004,.006,0xd8ddda)
  }
  for(const [u,v,yaw,span] of [[x,back-.003,Math.PI,w],[r.right+.003,z,east,d]])
    art('glace',u,.525,v,span-.034,.606,yaw,ctx=>{
      ctx.fillStyle='#5099cc'
      ctx.fillRect(0,0,256,128)
      ctx.fillStyle='#799c46'
      ctx.beginPath()
      ctx.ellipse(120,136,207,38,0,0,7)
      ctx.fill()
      ctx.fillStyle='#fffaeb'
      ctx.textAlign='center'
      ctx.font='900 42px Georgia'
      ctx.fillText('GLACÉ',124,73)
      for(const [x,y] of [[28,22],[171,19],[237,91]]) {
        ctx.beginPath()
        ctx.ellipse(x,y,28,9,0,0,7)
        ctx.fill()
      }
    })
}

const apple=new T.IcosahedronGeometry(1)
function crates({b,layout:{fruit:r}}) {
  const {x,z,front,w,d}=r
  const wood=0xd2a36d
  b.box(x,.095,z,w,.069,d,wood)
  for(const i of [-1,1]) {
    b.box(x+i*.303,.707,front-.052,.042,1.283,.047,frame)
    for(const j of [-1,1]) b.box(x+i*.284,.035,z+j*.254,.065,.069,.064,frame)
  }
  // Drei zum Gang geneigte Lattenkisten. Die Früchte folgen den Böden.
  for(let j=0;j<3;j++) {
    const y=.233+j*.417,a=.26
    const point=(u,h,v)=>[x+u*Math.cos(a)-h*Math.sin(a),y+h*Math.cos(a)+u*Math.sin(a),z+v]
    const slat=(u,h,v,w,d,t,c)=>b.box(...point(u,h,v),w,d,t,c,0,a)
    slat(0,-.022,0,.65,.047,.636,frame)
    slat(0,.01,0,.63,.029,.61,wood)
    for(const s of [-1,1]) for(const rise of [.049,.119]) {
      slat(0,rise,s*.298,.634,.059,.022,wood)
      slat(s*.306,rise,0,.023,.059,.58,wood)
    }
    for(let i=-2;i<=2;i++) for(let k=-1;k<=1;k++) {
      const u=.105*i+.015*(k%2),v=.139*k
      if(j===1) {
        const p=point(u,.094,v)
        b.limb(point(u-.036,.136,v-.068),p,.033,0xffcd36)
        b.limb(point(u+.038,.133,v+.068),p,.034,0xffdc4a)
      } else {
        const color=j===2?[0xbd3621,0xd24c25,0xe1993f]:[0x679648,0xec8a3d,0xf0ddb6]
        b.shape(apple,...point(u,.099+(i%2)*.008,v),.058,.062,.061,color[(i+k+3)%3])
      }
    }
  }
}

export function shelves(shop) {
  const {islands,window}=shop.layout
  gondola(shop,islands[0],false)
  gondola(shop,islands[1],true)
  windowShelf(shop,window)
  freezer(shop)
  crates(shop)
}
