import * as T from 'three'

const dark=0x16171c, iron=0x373840, steel=0xa2a7ad, paper=0xfff7dc, oak=0xd7ad75
const side=-Math.PI/2

const ring=new T.TorusGeometry(1,.029,3,12).toNonIndexed().rotateX(Math.PI/2)
const disc=new T.CylinderGeometry(.5,.5,1,20).toNonIndexed()
const tub=new T.CylinderGeometry(.5,.35,1,8).toNonIndexed()
const tin=new T.CylinderGeometry(.5,.5,1,6,1,true).toNonIndexed()
function cable(points,segments,radius) {
  const line=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
  return new T.TubeGeometry(line,segments,radius,3,false).toNonIndexed()
}
const hook=cable([[0,0,0],[0,.13,0],[.037,.168,0],[.075,.13,0],[.075,.1,0]],8,.011)
const spring=cable(Array.from({length:121},(_,i)=>{
  const a=i*Math.PI/3
  return [.022*Math.cos(a),i*.02,.022*Math.sin(a)]
}),120,.006)

// Alle Flächen und Schriften werden mit den übrigen Ladenmotiven zusammengefasst.
function print(ctx,text,bg,fg,font='bold 91px Arial') {
  ctx.fillStyle=bg
  ctx.fillRect(0,0,256,128)
  ctx.fillStyle=fg
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.font=font
  ctx.fillText(text,128,68,236)
}

function bakeryStamp(ctx) {
  ctx.fillStyle='#efdfc8'
  ctx.fillRect(0,0,256,128)
  ctx.fillStyle='#e4cfb2'
  for(let i=0;i<5;i++) ctx.fillRect(0,9+27*i,256,1.5)
  ctx.translate(128,64)
  ctx.scale(.74,1)
  ctx.strokeStyle=ctx.fillStyle='#553e30'
  for(const r of [51,55]) {
    ctx.beginPath()
    ctx.arc(0,0,r,0,7)
    ctx.stroke()
  }
  ctx.rotate(-.17)
  ctx.textAlign='center'
  ctx.font='bold 28px Arial'
  ctx.fillText('BAKERY',0,10)
  for(const s of [-1,1]) ctx.fillRect(-66,15*s,132,1.5)
  ctx.font='13px Georgia'
  for(const y of [-24,34]) ctx.fillText('daily fresh',0,y)
}

function coffee({b,art,layout:{coffee:c}}) {
  const {x,z,w,d,front:f,back}=c
  b.box(x,.47,z,w,.92,d-.02,oak)
  for(let i=-8;i<=8;i++) b.face(x+i*.068,.47,f-.008,.006,.9,0x936b4a)
  b.box(x,.92,z,w,.06,d,0x6e6b66)
  b.box(x,1.68,back+.06,w,1.5,.12,0x4a3d37)
  b.box(c.left+.018,1.735,z,.036,1.57,d,dark)
  b.box(x,2.176,z+.037,w-.046,.321,.093,0x4a3d37)
  b.box(x,2.437,z,w,.112,d,dark)
  b.face(x,1.5,back+.123,w-.17,1.04,0xe4d6be)
  function nescafe(ctx) {
    print(ctx,'NESCAFÉ','#4a3d37','white')
    ctx.fillRect(16,11,187,5)
    ctx.fillStyle='#d94239'
    ctx.fillRect(223,6,19,10)
  }
  art('entryNescafe',x-.062,2.17,z+.086,w-.245,.29,0,nescafe)
  b.box(x,2.8,f-.055,.95,.62,.07,oak)
  art('entryCoffee',x,2.8,f-.018,.91,.58,0,
    ctx=>print(ctx,'Coffee','#202128','white','italic 45px Georgia'))

  const u=x-.26
  b.box(u,1.29,z-.05,.43,.65,.51,dark)
  b.box(u,1.67,z-.05,.38,.12,.34,0x5e453c)
  b.box(u,1.74,z-.05,.39,.025,.35,dark)
  b.box(u,1.49,f-.15,.38,.25,.12,0x273046)
  art('entryMenu',u,1.49,f-.087,.34,.21,0,ctx=>{
    ctx.fillStyle='#142744'
    ctx.fillRect(0,0,256,128)
    for(const j of [0,1]) for(const i of [0,1,2,3]) {
      ctx.fillStyle=j?'#abdff5':'#edbc76'
      ctx.fillRect(18+i*64,14+j*61,28,24)
      ctx.fillStyle='white'
      ctx.fillRect(10+i*64,47+j*61,44,4)
    }
  })
  b.box(u,1.24,f-.16,.16,.11,.12,iron)
  b.pole(u,1.17,f-.12,.021,.04,steel)
  b.box(u,.988,f-.102,.41,.063,.2,dark)
  for(let j=-4;j<=4;j++) b.box(u+j*.04,1.024,f-.095,.014,.009,.16,steel)
  b.box(x+.25,1.12,z-.17,.44,.35,.15,dark)
  for(const y of [.98,1.29]) b.box(x+.25,y,z,.45,.05,.41,dark)
  art('entryNescafe',x+.25,1.29,z+.207,.177,.043,0,nescafe)
  for(let i=0;i<4;i++) {
    b.box(x+.085+i*.11,1.055,z+.087,.09,.1,.15,[0xd74637,paper,0x4586a6,0xbd906a][i])
    for(const j of [0,1]) {
      const h=.16+.14*j+.04*((i*3+j)%4),a=x+.085+i*.11,v=z+.08-.14*j
      b.pole(a,1.315+h/2,v,.049,h,paper)
      for(let k=1;k<=4;k++) b.face(a,1.316+.018*k,v+.05,.058,.006,0xc6b89b)
    }
  }
}

function bakery({b,art,layout:{bakery:c}}) {
  const {x,z,w,d,front:f,back}=c
  const span=w-.14
  for(const edge of [c.left+.032,c.right-.032]) b.box(edge,1.26,z,.064,2.52,d,dark)
  b.box(x,2.8,f-.04,w-.22,.62,.064,oak)
  art('entryStamp',x,2.8,f-.006,w-.26,.58,0,bakeryStamp)
  b.box(x,2.17,z-.14,span,.3,.12,oak)
  art('entryBakery',x,2.17,z-.078,span-.37,.28,0,ctx=>print(ctx,'BAKERY','#ebc993','#352c29','bold 110px Arial'))
  // Zwei bernsteinfarbene Pendel vor der Holzblende, ohne eigene Lichtquellen.
  for(const s of [-1,1]) {
    const a=x+s*span*.446
    b.pole(a,2.37,f-.104,.009,.25,oak)
    b.pole(a,2.21,f-.104,.036,.08,iron)
    b.oval(a,2.105,f-.104,.085,.096,.085,0xffbc4d)
    b.oval(a,2.1,f-.046,.037,.054,.036,0xfffbd6)
  }
  b.box(x,.485,z-.035,span,.96,d-.09,0x724a35)
  b.box(x,.085,z,span,.15,d,oak)
  b.face(x,1.48,back+.025,span,1.12,0xffe7bd)
  for(let j=0;j<8;j++) {
    const y=.97+j*.132
    b.face(x,y,back+.028,span,.007,0xb89a76)
    for(let i=-2;i<=2;i++) b.face(x+(i+.5*(j%2))*.31,y+.066,back+.028,.006,.13,0xb89a76)
  }
  // Unten Toast, einzeln verpacktes Gebäck und das Fach mit flachen Tüten.
  for(let j=0;j<4;j++) {
    const y=.18+j*.2
    b.box(x,y,f-.13,.26,.042,span,oak,Math.PI/2,.15)
    for(let i=0;i<10;i++) {
      const a=x+(i-4.5)*span/10
      if(j===3) {
        if(i%2===0) b.box(a+.06,y+.055,f-.13,.27,.044,.24,0xefcd94,.09*(i%3))
        continue
      }
      const h=.116+.013*((i+j)%3)
      b.box(a,y+.026+h/2,f-.105,span*.09,h,.16,[paper,0x904631,0xf9ddae][j])
      b.face(a,y+.09,f-.023,.094,.088,[i<5?0x28497d:0xc53939,paper,0x674133][j])
      b.face(a,y+.09,f-.021,.074,.016,j===1?0x703326:paper)
      b.face(a,y+.065,f-.021,.043,.011,j===1?0xa56e4a:0xe0783b)
    }
  }
  // Geneigte Brotborde mit warmer Unterkante, Fanggitter und Preisschildern.
  for(let j=0;j<4;j++) {
    const y=1.01+j*.249
    b.box(x,y+.064,z+.014,d-.055,.035,span,oak,Math.PI/2,.175)
    b.box(x,y,f-.02,span,.048,.039,0xbc936a)
    b.box(x,y-.026,f-.08,span,.009,.033,0xffedab)
    b.box(x,y+.063,f-.026,span,.009,.012,0x87664a)
    for(let i=-2;i<=2;i++) b.face(x+i*.34,y,f+.001,.103,.03,paper)
    if(!j) {
      b.box(x,y+.062,z+.14,.53,.017,span-.04,iron,Math.PI/2,.175)
      for(const s of [-1,1]) {
        b.box(x-.31,y+.106+.033*s,z+.142+s*.021,.32,.021,.026,steel,-s*.127,.18*s)
        b.box(x-.15,y+.106+.062*s,z+.142+s*.04,.072,.034,.057,dark)
      }
      continue
    }
    for(let i=0;i<7;i++) {
      const a=x+(i-3)*span/7
      if(j===3 && i===3) continue
      if(j===3 || j===2 && i<3)
        b.box(a,y+.127,z+.046,.4,.063,.196,j===3?0xe0b47e:0xe36433,Math.PI/2,.29)
      const crust=[0xd27b31,0xe99d43,0xffbf67][(i+j)%3]
      b.oval(a,y+.126,z+.213,.119,.073,.145,crust,.09)
      if(j===1) {
        for(const s of [-1,1]) b.oval(a+.078*s,y+.106,z+.267,.05,.047,.096,0xf6ab50,-s*.26)
      } else {
        b.box(a,y+.116,z+.351,.099,.014,.008,0xffcf82,0,.31)
        b.box(a,y+.144,z+.344,.083,.012,.008,0xffda99,0,.31)
      }
    }
  }
}

function sandwichCase({b,glass,layout:{showcase:c,baskets}}) {
  const {x,z,w,d,front:f}=c
  for(const u of [c.left+.053,c.right-.053]) for(const v of [c.back+.065,f-.065]) {
    b.box(u,.076,v,.043,.072,.043,steel)
    b.box(u,.034,v,.056,.068,.074,dark)
  }
  b.box(x,.41,z,w,.64,d,0x898d8f)
  b.face(x,.44,f+.002,w-.08,.23,dark)
  for(let i=-5;i<=5;i++) b.face(x,.44+.019*i,f+.004,w-.1,.005,iron)
  b.face(x,.23,f+.003,.24,.04,dark)
  b.face(x+.06,.23,f+.006,.044,.018,0xeb4545)
  b.box(x,.744,z,w,.027,d,iron)
  for(let j=0;j<2;j++) for(let i=0;i<5;i++) {
    if(j===1 && i===2) continue
    const u=x+(i-2)*.159,v=f-.207-j*.344
    b.box(u,.809,v,.136,.114,.306,0xdfa85e)
    b.box(u,.843,v+.032,.138,.069,.068,paper)
    b.box(u,.881,v+.032,.09,.003,.042,0xc77b34)
    b.face(u,.813,f-.052,.107,.02,paper)
  }
  for(const v of [c.back,f]) {
    glass(x,.915,v,w,.33,0)
    b.box(x,c.h-.006,v,w,.012,.012,steel)
    b.box(x,.754,v,w,.046,.02,dark)
    for(let i=-2;i<=2;i++) b.box(x+.163*i,.754,v,.067,.026,.023,paper)
  }
  for(const u of [c.left,c.right]) {
    glass(u,.915,z,d,.33,side)
    b.box(u,c.h-.006,z,.012,.012,d,steel)
    for(const v of [c.back,f]) b.box(u,.915,v,.015,.33,.015,iron)
  }
  const q=baskets
  b.box(q.x,.069,q.z,q.w,.031,q.d,steel)
  for(const s of [-1,1]) for(const t of [-1,1])
    b.box(q.x+s*.125,.032,q.z+t*.183,.045,.064,.061,iron)
  for(let i=0;i<9;i++) {
    b.shape(ring,q.x,.12+i*.06,q.z,.157,.16,.216,steel)
    const a=2*i*Math.PI/9
    b.box(q.x+.157*Math.cos(a),.355,q.z+.216*Math.sin(a),.008,.51,.008,steel)
  }
}

function standAndTable({b,art,layout:{stand:s,table:t,showcase}}) {
  const v=s.front-.22,blue=0x16549d
  b.shape(disc,s.x,.409,v,.43,.818,.43,blue)
  b.box(s.x,.969,v-.182,.404,.48,.031,0x162b5b)
  art('entryStand',s.x,.409,v+.219,.201,.806,0,ctx=>{
    const sky=ctx.createLinearGradient(0,0,0,128)
    sky.addColorStop(0,'#154e9a')
    sky.addColorStop(1,'#809ed1')
    ctx.translate(0,128)
    ctx.rotate(-Math.PI/2)
    ctx.scale(.5,2)
    print(ctx,'OK –',sky,'white','bold 98px Arial')
  })
  for(const dx of [-1,0,1]) for(const dz of [-1,1]) {
    const u=s.x+dx*.106
    b.box(u,.929,v+dz*.051,.094,.227+.046*dx,.087,dx?0x488bd1:0x86baee,-dx*.12,.09*dx)
    b.face(u,.94,v+.104,.06,.021,paper)
  }
  // Die hölzernen Schirmgriffe zeigen zum Gang.
  b.box(s.x,.374,s.back+.17,s.w-.021,.748,.29,0xf2e6d9)
  const colours=[0x293999,0xec4168,0x0a9699,0xf2ab29]
  for(let i=0;i<6;i++) {
    const a=s.left+.048+.064*i,p=s.back+.09+i%2*.11
    b.shape(tub,a,.651,p,.087,.829,.087,colours[i%4])
    b.box(a,.866,p,.065,.18,.064,colours[(i+2)%4],.19,.064)
    b.pole(a,.99,p,.046,.026,0xf7822b)
    b.shape(hook,a,1.06,p,1,1,1,0xf2c887,-Math.PI/2)
  }
  b.shape(disc,t.x,.029,t.z,.49,.058,.49,dark)
  b.pole(t.x,.546,t.z,.05,1,dark)
  b.shape(disc,t.x,1.043,t.z,t.w,.062,t.d,oak)
  b.box(t.x,1.085,t.z,.578,.022,.38,dark)
  for(let j=0;j<5;j++) for(const edge of [-1,1]) {
    const y=1.099+j*.017,w=.574+j*.009,d=.36+j*.009,c=j%2?iron:dark
    b.box(t.x+edge*w/2,y,t.z,.015,.017,d,c)
    b.box(t.x,y,t.z+edge*d/2,w+.015,.017,.015,c)
  }
  for(let i=-8;i<=8;i++) b.box(t.x+i*.03,1.098,t.z,.011,.006,.34,iron)
  for(let i=-5;i<=5;i++) b.box(t.x,1.101,t.z+i*.03,.56,.005,.009,0x26262a)
  const u=showcase.left+.022,p=showcase.back+.021
  b.box(u,showcase.h,p,.049,.052,.046,iron)
  b.shape(spring,u,showcase.h,p,1,1.01,1,dark)
}

function cardRow(ctx,offset) {
  ctx.fillStyle='#10141a'
  ctx.fillRect(0,0,256,128)
  const tones=['#db6e57','#74babc','#e6a9b9','#6f8ac5','#f3c25c']
  for(let i=0;i<5;i++) {
    const u=51*i+26,j=(i+offset)%5
    ctx.fillStyle=j%2?'#fff8e5':'#e1eaf2'
    ctx.fillRect(u-24,2,48,124)
    ctx.fillStyle=tones[j]
    if(j%2===0) {
      for(let k=-1;k<=1;k++) {
        ctx.beginPath()
        ctx.arc(u+10*k,36+Math.abs(k)*18,11,0,Math.PI*2)
        ctx.fill()
      }
    } else {
      for(let k=0;k<3;k++) {
        ctx.strokeStyle=tones[(j+k)%tones.length]
        ctx.lineWidth=4
        ctx.beginPath()
        ctx.arc(u,56,18-5*k,Math.PI,Math.PI*2)
        ctx.stroke()
      }
    }
    ctx.fillStyle='#544045'
    ctx.fillRect(u-15,85,30,4)
    ctx.fillRect(u-12,93,24,2)
  }
}

// Eigene Titelbilder mit Bergsilhouette, Sonne und kurzen Satzspiegeln.
function issue(ctx,style) {
  ctx.scale(2,.5)
  const ink=['#af2139','#205a79','#d27134'][style]
  ctx.fillStyle='#fff4e2'
  ctx.fillRect(0,0,128,256)
  ctx.fillStyle=ink
  ctx.fillRect(0,0,128,50)
  ctx.fillStyle='white'
  ctx.font='italic bold 34px Georgia'
  ctx.fillText(['Tour','Fokus','Leben'][style],6,39,115)
  ctx.fillStyle=['#a6d6ec','#bbcdc7','#afccb1'][style]
  ctx.fillRect(5,55,116,111)
  ctx.fillStyle='#ffda73'
  ctx.beginPath()
  ctx.arc(27+style*29,88,21,0,7)
  ctx.fill()
  ctx.fillStyle=ink
  ctx.beginPath()
  ctx.moveTo(5,166)
  ctx.lineTo(39,100)
  ctx.lineTo(65,141)
  ctx.lineTo(94,110)
  ctx.lineTo(121,166)
  ctx.fill()
  for(let i=0;i<4;i++) ctx.fillRect(7,176+15*i,i%2?64:85,7)
  ctx.fillRect(95,180,25,51)
}

function magazines({b,art,layout:{press:p,bakery}}) {
  const {left:x,right:r,front:f}=p
  const cards=f-.443,news=f-1.476,tools=(f-2.06+bakery.front)/2
  b.box(r-.03,1.225,p.z,.06,2.45,p.d,dark)
  b.box(x+.02,2.285,(f-.885+bakery.front)/2,.042,.17,f-.885-bakery.front,dark)
  for(const z of [f-.885,f-2.06,bakery.front]) {
    b.box(x+.014,1.117,z,.028,2.234,.023,dark)
    b.box(p.x,2.285,z,p.w,.17,.028,dark)
  }
  for(const [name,a,v,w] of [['KARTEN',r-.065,cards,.53],['ZEITSCHRIFTEN',x-.002,news,.85],
    ['AUTOZUBEHÖR',x-.002,tools,.79]]) {
    art('entry'+name,a,2.285,v,w,.092,side,ctx=>print(ctx,name,'#16171c','white'))
  }
  // Karten in sechs übereinander versetzten Taschenreihen.
  for(let j=0;j<6;j++) {
    const y=.818+j*.203,u=r-.135+.01*j
    b.box((u+r)/2,y,cards,r-u,.196,.808,0xd4cabb)
    art('entryCard'+j%2,u-.002,y,cards,.806,.194,side,ctx=>cardRow(ctx,j%2))
    b.box(u-.013,y-.056,cards,.007,.008,.827,iron)
  }
  b.box(p.x,.104,cards,p.w,.05,.876,steel)
  for(const s of [-1,1]) b.box(p.x,.046,cards+s*.337,.273,.085,.059,iron)
  for(let j=0;j<3;j++) for(let i=0;i<3-j;i++) {
    const v=cards+(i-1)*.278,y=.217+.18*j
    b.box(p.x,y,v,.402,.173,.273,i===2?0x7aafdb:0x1c5093)
    art('entryBlue',x+.036,y,v,.244,.145,side,ctx=>{
      print(ctx,'ALPEN','#255997','white','italic bold 46px Georgia')
      ctx.fillStyle='#9cd4ee'
      ctx.fillRect(24,99,208,6)
      ctx.fillRect(24,30,208,3)
    })
  }
  // Die Zeitschriften lehnen mit der oberen Kante an der Rückwand.
  for(let j=0;j<4;j++) {
    const y=.238+.479*j
    b.box(p.x,y,news,p.w,.061,1.13,iron)
    b.box(x+.017,y+.052,news,.034,.058,1.13,steel)
    for(let i=0;i<5;i++) {
      const v=news+(i-2)*.217,style=(i+2*j)%3
      b.box(x+.191,y+.224,v,.094,.398,.205,paper,0,-.52)
      art('entryIssue'+style,x+.191-.05*Math.cos(.52),y+.224+.05*Math.sin(.52),
        v,.202,.393,side,ctx=>issue(ctx,style),-.52)
    }
  }
  for(let j=0;j<5;j++) {
    const y=.468+j*.35
    b.box(p.x,y+.163,tools,p.w,.022,1.26,iron)
    for(let i=-4;i<=4;i++) {
      if((j*5+i)%13===0) continue
      const v=tools+.13*i
      b.box(p.x,y+.109,v,.348,.012,.013,steel)
      b.box(x+.139,y,v,.047,.206,.114,j===4?0xe7b94d:j===0?0xb63439:iron)
      b.face(x+.114,y-.01,v,.059,.123,[0xeb3b28,0x315b92,0xeda34d,paper,dark][(j+i+5)%5],side)
      b.face(x+.064,y+.11,v,.071,.038,paper,side)
    }
  }
  b.box(x+.04,2.8,news+.03,.06,.62,1.12,oak)
  art('entryPresse',x+.008,2.8,news+.03,1.08,.58,side,ctx=>{
    ctx.fillStyle='#ead7be'
    ctx.fillRect(0,0,256,128)
    for(const s of [-1,1]) {
      ctx.save()
      ctx.translate(128,40)
      ctx.transform(s,-.17,0,1,0,0)
      ctx.fillStyle='#7b443c'
      ctx.fillRect(0,6,70,69)
      ctx.fillStyle='#fff8de'
      ctx.fillRect(0,0,67,67)
      ctx.fillStyle=s===1?'#387281':'#cf7a4f'
      ctx.fillRect(8,7,51,24)
      ctx.fillStyle='#635450'
      for(let i=0;i<4;i++) ctx.fillRect(8,39+i*6,50,2)
      ctx.restore()
    }
  })
}

// Im Durchgang bleiben nur das vorderste Lagerregal und einige Kisten sichtbar.
function stockroom({b,layout:{flowers,stock}}) {
  const x=flowers.right,{z,back:a,d,left,right,h}=stock
  b.box(x-.01,1.25,flowers.z,.02,2.5,flowers.d,0xeee4d8)
  b.box(x-.015,2.46,z,.03,.23,d+.15,0xebe2d3)
  for(const v of [a,flowers.back]) b.box(x+.212,1.17,v,.51,2.34,.038,0xeae8da)
  b.box(x+.224,2.34,z,.45,.029,d,0xe7e4d6)
  b.box(x+.289,2.309,z,.091,.031,d-.34,0xf2fff7)
  b.face(right-.014,h/2,z,d,h,0x838d85,side)
  for(const v of [a+.08,a+.774]) b.box(left+.018,.95,v,.035,1.9,.039,0x454e50)
  for(let j=0;j<5;j++) {
    const y=.239+j*.398
    b.box(left+.276,y,a+.423,.552,.039,.73,0x5b6667)
    for(let i=0;i<5;i++) {
      const v=a+.149+i*.134
      b.shape(tin,x+.586,y+.149,v,.112,.256,.112,[0x73584c,0x395042,0xa4aeae,0x944a32,0xa78644][j])
      b.face(x+.535,y+.14,v,.078,.073,0xd4cbb9,side)
    }
  }
  for(let j=0;j<3;j++) {
    b.box(x+.73,.155+j*.31,z+.38,.474,.298,.434,j?0xa02c28:0x797b73)
    for(let i=-1;i<=1;i++) b.face(x+.49,.15+j*.31,z+.38+i*.136,.084,.182,0x242327,side)
  }
  b.box(x+.84,1.748,z+.383,.45,.037,.438,0x5b6667)
  b.box(x+.84,1.923,z+.383,.422,.32,.409,0xc69d6c)
}

// Facettierte Blütenblätter und das dunkle Zentrum teilen sich dieselbe Neigung.
const petals=new T.CircleGeometry(1,16).toNonIndexed()
const heart=new T.CircleGeometry(.33,7).toNonIndexed()
const points=petals.attributes.position
for(let i=0;i<points.count;i++) {
  if(i%3===0) continue
  const inner=(Math.floor(i/3)+i%3-1)%2===1
  if(inner) points.setXYZ(i,points.getX(i)*.66,points.getY(i)*.66,.11)
}
petals.computeVertexNormals()
petals.rotateX(-1)
heart.translate(0,0,.075).rotateX(-1)

function bouquet(b,x,y,z,r,n) {
  b.shape(tub,x,y-.063,z,r*1.79,.123,r*1.79,0x3d632e)
  for(let i=0;i<n;i++) {
    const a=i*Math.PI*2/n,u=x+Math.cos(a)*r,v=z+Math.sin(a)*r
    const h=y+.066+.018*Math.sin(a*3)
    const colour=[0xff6628,0xfffbed,0xffce39,0xfffdef,0xff8827][i%5]
    if(n===8 || i%2===1) {
      b.shape(petals,u,h,v,.064,.064,.064,colour,-.78+.4*Math.sin(a))
      b.shape(heart,u,h,v,.064,.064,.064,0x75411f,-.78+.4*Math.sin(a))
    }
    b.triangles([[x,y-.14,z],[u-.054*Math.sin(a),y,v+.054*Math.cos(a)],
      [u,y+.082,v],[u+.054*Math.sin(a),y,v-.054*Math.cos(a)]],[0,1,2,0,2,3,2,1,0,3,2,0],0x608339)
  }
}

function florists({b,layout:{buckets,plants,tallPlants}}) {
  for(const i of [-1,0,1]) {
    const {x,z,h}=buckets,v=z+i*.414
    b.shape(tub,x,.182,v,.319,.364,.319,dark)
    b.pole(x,.36,v,.17,.043,iron)
    b.shape(tub,x,.427,v,.343,.12,.343,i===0?0xbd8648:steel)
    bouquet(b,x,h-.123,v,.121,8)
  }
  for(const c of [plants,tallPlants]) {
    const {x,z,w,d,h}=c
    const rows=c===plants?2:3
    b.box(x,.109,z,w,.212,d,0x68696a)
    for(const u of [c.left+.035,c.right-.035]) for(const v of [c.back+.05,c.front-.05])
      b.box(u,(h-.49)/2,v,.027,h-.49,.027,0x6c7280)
    for(let j=0;j<rows;j++) {
      const y=h-.492-(rows-1-j)*.451
      b.box(x,y,z,w,.044,d,steel)
      for(const i of [-1,0,1]) {
        const v=z+i*.412,wrapped=j===rows-1
        b.shape(tub,x,y+.122,v,.255,.2,.255,wrapped?0xb93039:i?paper:0x716a5c)
        bouquet(b,x,y+.293,v,.084,5)
        if(!wrapped) continue
        // Klarsichtfolie nur mit Faltkanten und roten Schleifen angedeutet.
        for(const s of [-1,1]) {
          b.box(x-.121,y+.292,v+.085*s,.011,.378,.009,0xe4ebf5,side,-s*.269)
          b.box(x-.147,y+.306,v+.042*s,.11,.062,.028,0xe72a37,side,s*.34)
          b.box(x-.152,y+.244,v+.043*s,.022,.131,.039,0xbc1521,0,.129)
        }
      }
    }
  }
}

export function shopEntrance(shop) {
  coffee(shop)
  bakery(shop)
  standAndTable(shop)
  sandwichCase(shop)
  magazines(shop)
  stockroom(shop)
  florists(shop)
}
