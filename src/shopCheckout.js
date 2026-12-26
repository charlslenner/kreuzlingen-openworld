// Die Kasse blickt nach +X. Fensterregal und Backstation stehen quer dazu.
const east=Math.PI/2, black=0x17181c, chalk=0xfffbef, oak=0xe7c397
const steel=0xbec2c7, edge=0x85868a, shadow=0x353639

// Ganze Packungsreihen belegen jeweils nur einen Ausschnitt des Ladenatlasses.
const packs=[
  ['#8f2826','#e98729','#f4bd48','#b52730','#703628','#502436'],
  ['#78b334','#298f72','#2093bf','#214288','#423582','#b22a6c'],
  ['#43251d','#ae7b48','#d94129','#583128','#842523','#253063'],
  ['#e0789d','#57afc2','#9b8bb8','#cfaf65','#4586b7','#d03546'],
  ['#153761','#ddd3b8','#1f678c','#a72930','#a7cbc2','#7da650']
]
const counterRows=[
  [3,0,0,3,2,2,0],
  [1,1,3,1,0,2,2],
  [1,3,1,2,2,0,0],
  [2,2,0,2,0,2,2]
]

function wrappers(type) {
  return ctx=>{
    ctx.fillStyle='#302930'
    ctx.fillRect(0,0,256,128)
    const colors=packs[type]
    for(let i=0;i<6;i++) {
      const x=2+i*42, y=4+(i*5+type*3)%13
      ctx.fillStyle=colors[i]
      ctx.fillRect(x,y,40,122-y)
      ctx.fillStyle='#ffffff6b'
      ctx.fillRect(x,y+4,40,3)
      ctx.fillRect(x,115,40,3)
      ctx.fillRect(x+3,y,2,121-y)
      if(type===4) {
        ctx.fillStyle='#fdf8e8'
        ctx.fillRect(x+2,y+3,36,26)
        ctx.fillRect(x+7,88,27,9)
        ctx.fillStyle='#44729c'
        ctx.fillRect(x+7,y+8,21,4)
        ctx.fillRect(x+7,y+17,15,3)
        ctx.fillStyle='#ffedb6'
        ctx.fillRect(x+10,57,20,6)
        ctx.fillRect(x+17,50,6,20)
        continue
      }
      if(type===2) {
        ctx.save()
        ctx.translate(x+20,68)
        ctx.rotate(-east)
        ctx.fillStyle='#ebca92'
        ctx.fillRect(-44,-16,87,32)
        ctx.fillStyle='#492625'
        ctx.font='italic bold 23px Georgia'
        ctx.fillText(i<3?'Choc':'Nuss',-33,7,62)
        ctx.restore()
        continue
      }
      ctx.fillStyle='#fff7df'
      ctx.beginPath()
      ctx.ellipse(x+20,50,16,23,.24,0,7)
      ctx.fill()
      ctx.fillStyle=colors[i]
      ctx.font='italic bold 14px Arial'
      ctx.fillText(['Mix','Mint','Choc','Pop','+'][type],x+6,56,29)
      ctx.fillStyle='#fff4ce'
      ctx.fillRect(x+7,91,26,4)
      ctx.fillRect(x+7,99,18,3)
    }
  }
}

function toiletries(ctx) {
  ctx.fillStyle='#22212a'
  ctx.fillRect(0,0,256,128)
  for(let i=0;i<5;i++) {
    const x=i*51+4,y=15+(i%3)*8
    ctx.fillStyle=['#f5edcc','#c7e3f4','#1b8fc9','#f6c45f','#e87a54'][i]
    ctx.fillRect(x,y,42,108-y)
    ctx.fillRect(x+5,y-7,32,9)
    ctx.fillStyle='#3275b2'
    ctx.fillRect(x,y+18,42,23)
    ctx.fillStyle='#fff'
    ctx.font='bold 14px Arial'
    ctx.fillText('care',x+6,y+35,30)
    ctx.fillRect(x+8,101,25,4)
    ctx.fillStyle='#828494'
    ctx.fillRect(x+8,84,29,3)
    ctx.fillRect(x+8,90,23,3)
  }
}

function priceRail(ctx) {
  ctx.fillStyle='#787576'
  ctx.fillRect(0,0,256,128)
  for(let i=0;i<5;i++) {
    const x=i*51+3
    ctx.fillStyle='#faf9ec'
    ctx.fillRect(x,14,40,97)
    ctx.fillStyle='#585155'
    ctx.fillRect(x+4,28,23,10)
    ctx.fillRect(x+19,53,16,37)
  }
}

function tickets(ctx) {
  ctx.fillStyle='#181717'
  ctx.fillRect(0,0,256,128)
  for(let j=0;j<4;j++) for(let i=0;i<5;i++) {
    const x=i*51+2, y=j*31+2
    ctx.fillStyle=packs[(i+j)%4][(i+2*j)%6]
    ctx.fillRect(x,y,48,29)
    ctx.font='italic 900 11px Arial'
    ctx.fillStyle='#ffecae'
    ctx.fillText(['GOLD','BINGO','LUCKY','LOS','777'][(i+3*j)%5],x+3,y+10,42)
    for(let k=0;k<8;k++) ctx.fillRect(x+5+(k%4)*10,y+14+Math.floor(k/4)*7,7,5)
  }
}

function tobaccoRows(style) {
  return ctx=>{
    ctx.fillStyle='#17151c'
    ctx.fillRect(0,0,256,128)
    const colors=['#c53537','#edf0dd','#be9751','#233764','#eee9df','#6b377b','#26abb3']
    for(let j=0;j<3;j++) {
      const y=42*j+2
      for(let i=0;i<10;i++) {
        const x=3+25*i
        if(j===2 && i===4+style) continue
        ctx.fillStyle=colors[(Math.floor(i/4)+j*2+style*3)%7]
        if(style===2 && j===1) {
          ctx.fillStyle=['#334a65','#673856','#308368'][Math.floor(i/4)]
          ctx.beginPath()
          ctx.ellipse(x+11,y+16,11,12,.16,0,7)
          ctx.fill()
          ctx.strokeStyle='#fff'
          ctx.lineWidth=2
          ctx.stroke()
          ctx.fillStyle='#fff'
          ctx.fillRect(x+4,y+14,14,4)
          continue
        }
        ctx.fillRect(x,y,23,34)
        ctx.fillStyle='#ffffffee'
        ctx.fillRect(x+3,y+6,17,4)
        ctx.fillStyle=style===2?'#f2f1dc':'#ece52d'
        ctx.fillRect(x+1,y+15,21,18)
        ctx.fillStyle='#403e34'
        ctx.fillRect(x+5,y+21,13,2)
        ctx.fillRect(x+7,y+25,9,2)
      }
      ctx.fillStyle='#e3e3e3'
      ctx.fillRect(0,y+36,256,4)
    }
  }
}

function monitor(ctx) {
  ctx.fillStyle='#247bba'
  ctx.fillRect(0,0,256,128)
  ctx.fillStyle='#d6f2ff'
  ctx.font='900 58px Arial'
  ctx.fillText('avec',23,77)
  ctx.fillRect(23,87,116,3)
  ctx.fillStyle='#edc78c'
  ctx.fillRect(170,33,51,72)
  ctx.fillStyle='#ffffff'
  ctx.fillRect(166,28,59,10)
  ctx.fillStyle='#d22e39'
  ctx.fillRect(170,59,51,32)
}

function tobaccoWall({b,art},wall) {
  const {x,z,w,d,h,right,front}=wall
  const span=d/5
  b.box(x,h/2,z,w-.12,h,d,black)
  b.box(x,h/2,wall.back-.358,.115,h,.72,black)
  for(let i=0;i<5;i++) {
    const u=front-(i+.5)*span
    b.box(right-.044,.31,u,.08,.45,span-.012,chalk)
    b.box(right-.035,.31,u,.068,.022,span-.046,edge)
    b.box(right-.044,2.34,u,.08,.33,span-.007,0x262529)
    const style=i<2?i:2
    for(let row=0;row<3;row++) {
      const y=.55+row*.51
      art('cashWall'+style,right-.05,y+.255,u,span-.04,.51,east,tobaccoRows(style))
      b.box(right-.037,y,u,.066,.022,span-.025,steel)
    }
    b.box(right-.043,1.32,u+span/2-.018,.08,1.56,.032,i===3?0x72b2f2:shadow)
    b.box(right-.045,2.132,u,.085,.082,span-.04,[shadow,shadow,0x9f2d3b,0x26639a,0x9172d6][i])
  }
  for(const sign of [-1,1]) {
    const u=z+sign*.4
    b.box(right-.045,2.44,u,.09,.46,.78,black)
    art('cashTV',right+.002,2.44,u,.73,.414,east,monitor)
  }
  const lit=wall.back+.43
  for(const side of [-1,1]) {
    b.box(right-.016,1.51,lit+side*.338,.03,.55,.022,0xccaeff)
    b.box(right-.016,1.51+side*.272,lit,.03,.02,.68,0xd9baff)
  }
  b.box(right-.031,1.51,lit,.026,.524,.655,0x493c87)
  art('cashWrap4',right-.014,1.51,lit,.604,.296,east,wrappers(4))
}

// Die untere Öffnung bleibt frei. Zwei warme Farbtöne unterscheiden die
// beiden Seiten der radialen Holzlamellen auch im Schatten des Dachs.
function pendant(b,{x,z,h,base}) {
  const count=18
  const point=(a,r,y)=>[x+Math.cos(a)*r,base+y,z+Math.sin(a)*r]
  const profile=[[.13,0],[.222,.102],[.28,.28],[.256,.412],[.18,.515],[.059,h-base]]
  const face=[0,1,2,0,2,3]
  for(let i=0;i<count;i++) {
    const a=(i+.5)*2*Math.PI/count, next=a+2*Math.PI/count
    const vane=profile.map(([r,y])=>point(a,r,y))
    // Die Innenkante verläuft zum Sockel der Birne.
    vane.push(point(a,.107,.37),point(a,.101,.085))
    const triangles=[0,1,7,1,2,7,2,6,7,2,3,6,3,4,6,4,5,6]
    b.triangles(vane,triangles,0xc59364)
    b.triangles(vane,triangles,0x926646,true)
    // Schmale Stirnseiten trennen die Lamellen auch bei flachem Blick.
    for(let j=1;j<profile.length;j++) {
      const [r,y]=profile[j-1],[s,t]=profile[j]
      b.triangles([point(a-.025,r,y),point(a-.025,s,t),
        point(a+.025,s,t),point(a+.025,r,y)],face,0x583b2a)
    }
    b.triangles([point(a,.112,0),point(a,.139,0),point(next,.139,0),point(next,.112,0)],face,chalk)
    b.triangles([point(a,.139,0),point(a,.139,.01),point(next,.139,.01),point(next,.139,0)],face,oak)
  }
  b.pole(x,(3.54+h)/2,z,.008,3.54-h,black)
  b.pole(x,h-.089,z,.03,.18,shadow)
  b.oval(x,h-.239,z,.051,.073,.051,0xfffbe6)
}

// Schrägborde aus der Vorderkante herleiten. Die Waren liegen tatsächlich
// auf der geneigten Fläche, auch wenn man über die Theke blickt.
function candy({b,art},unit,windowSide) {
  const yaw=windowSide?Math.PI:east
  const length=windowSide?unit.w-.06:unit.d-.23
  const rows=windowSide?7:4, cols=windowSide?3:7
  const point=(u,y,inset)=>windowSide?[unit.x-u,y,unit.back+inset]:[unit.right-inset,y,unit.z-u]
  const shelf=(u,y,inset,w,h,d,c,tilt=0)=>b.box(...point(u,y,inset),d,h,w,c,yaw-east,tilt)
  if(windowSide) {
    shelf(0,.065,.29,unit.w,.13,.57,black)
    shelf(0,.79,.494,unit.w,1.45,.17,shadow)
    for(const side of [-1,1]) shelf(side*(unit.w/2-.017),.76,.282,.034,1.52,.56,black)
  } else {
    b.box(unit.left+.267,.5,unit.z,.445,1,unit.d-.228,shadow)
    b.box(unit.left+.03,.533,unit.z,.06,.915,unit.d-.224,chalk)
    b.box(unit.x,unit.h-.034,unit.z,unit.w,.068,unit.d,oak)
    for(const side of [-1,1]) {
      shelf(side*(unit.d/2-.056),.53,unit.w/2,.112,.91,unit.w,chalk)
      shelf(side*(unit.d/2-.056),.04,unit.w/2,.11,.08,unit.w-.044,black)
    }
  }
  for(let j=0;j<rows;j++) {
    const y=windowSide ? .15+j*.19 : .108+j*.216
    const a=j===0&&!windowSide ? .32 : .235
    const s=Math.sin(a),c=Math.cos(a)
    shelf(0,y+.19*s,.197,length,.023,.38,j===0?chalk:edge,-a)
    shelf(0,y+.015,.018,length,.04,.028,steel)
    const bins=j===0&&!windowSide
    const n=bins?4:cols, span=length/n
    for(let i=0;i<n;i++) {
      const u=span*(i+.5-n/2)
      const type=windowSide?(i===0?j%2:(i+j)%4):counterRows[j][i]
      if(bins) {
        const sweets=[0xdbc595,0xe23531,0xffe994,0x245284]
        for(let k=0;k<7;k++) {
          const pos=u+(k-3)*span/7
          shelf(pos,y+.089,.207,span/7-.01,.078,.237,sweets[(i+Math.floor(k/4))%4],-.32)
          shelf(pos,y+.124,.186,span/7-.028,.015,.046,chalk,-.32)
        }
        shelf(u,y+.089,.025,span,.01,.017,steel)
        for(let k=-6;k<=6;k++) b.face(...point(u+span*k/13,y+.048,.019),.006,.083,steel,yaw)
        continue
      }
      const height=.044+.009*((3*i+j)%4),depth=(j+i)%5===0?.209:.28
      const inset=.055+.5*depth*c,level=y+.012+inset*s/c
      shelf(u,level+height*c/2,inset-height*s/2,span-.012,height,depth,packs[type][i%6],-a)
      art('cashWrap'+type,...point(u,level+height*c+.002,inset-height*s),span-.016,depth-.002,yaw,wrappers(type),a-east)
      art('cashRail',...point(u,y+.015,.002),span,.033,yaw,priceRail)
      for(let k=-2;k<=2;k++) b.face(...point(u+span*k/6,y+.05,.035),.006,.036,shadow,yaw)
    }
  }
  if(!windowSide) for(let j=0;j<=4;j++) shelf(length*(j/4-.5),.19,.194,.024,.158,.36,chalk,-.32)
}

function register({b,art,glass},[cards,terminal,screen,goods,lottery]) {
  const {x,z,base}=screen
  b.box(x,base+.021,z,.27,.042,.3,black)
  b.pole(x,base+.12,z,.042,.19,black)
  b.box(x,screen.h-.127,z,.07,.242,.438,black,0,-.21)
  art('cashTV',x-.037,screen.h-.119,z,.402,.19,-east,monitor,-.21)
  b.box(terminal.x,base+.036,terminal.z,.2,.072,.142,black)
  b.box(terminal.x,base+.121,terminal.z,.246,.066,.168,shadow,0,-.47)
  b.box(terminal.x-.016,base+.173,terminal.z,.097,.009,.13,0x5893c0,0,-.47)
  for(let i=0;i<3;i++) b.box(terminal.x+.073,base+.129,terminal.z+.041*(i-1),.07,.01,.03,
    [0xc2443c,0xe6cc60,0x86bc60][i],0,-.47)

  b.box(cards.left+.069,(base+cards.h)/2,cards.z,.082,cards.h-base,cards.d,black)
  for(let i=0;i<4;i++) {
    const y=base+.075+i*.16
    const u=cards.left+.36-.069*i
    b.box(u,y,cards.z,.09,.15,.432,edge)
    art('cashWrap'+i,u+.047,y,cards.z,.431,.15,east,wrappers(i))
    b.box(u+.06,y-.064,cards.z,.022,.023,.448,black)
  }
  // Zweistufige, durchsichtige Thekenaufsteller.
  for(let i=0;i<2;i++) {
    const u=goods.right-.09-i*.247, y=base+.016+i*.193
    b.box(u-.033,base+(y-base)/2,goods.z,.214,y-base,goods.d,steel)
    for(let k=0;k<2;k++) {
      const z=goods.z+(k-.5)*.34, h=.138+i*.117
      b.box(u-.033,y+h/2,z,.144,h,.325,0x8ea0b2)
      const type=i===1?4:k*3
      art('cashWrap'+type,u+.041,y+h/2,z,.319,h,east,wrappers(type))
    }
    glass(u+.08,y+.067,goods.z,.69,.134,east)
    b.box(u+.08,y+.135,goods.z,.007,.006,.696,0xe9fcff)
  }
  const rack=lottery
  const center=rack.back+.324
  b.box(rack.right-.118,base+.302,center,.091,.604,.624,black,0,.129)
  art('cashTickets',rack.right-.069,base+.31,center,.603,.56,east,tickets,-.129)
  b.box(rack.right-.022,base+.025,center,.043,.05,.622,0xcc2431)
  glass(rack.right-.009,base+.306,center,.624,.535,east)
  // Kleines Glücksrad hinter dem Losständer.
  const cx=rack.left+.267,cy=rack.h-.224,cz=rack.front-.227
  b.box(cx-.018,base+.25,cz,.038,.5,.043,black)
  const p=(a,r)=>[cx,cy+r*Math.sin(a),cz-r*Math.cos(a)]
  for(let i=0;i<16;i++) {
    const a=i*Math.PI/8,t=a+Math.PI/8
    const panel=[p(a,0),p(a,.149),p(t,.149),p(a,.221),p(t,.221)]
    b.triangles(panel,[1,3,4,1,4,2],i%2?0xb09962:0x453c4c)
    b.triangles(panel,[0,1,2],0x406d5c)
    b.triangles(panel,[0,3,4],shadow,true)
  }
  b.box(cx+.01,cy+.046,cz,.021,.27,.018,black)
}

function washStand({b,art},{left,right,front,back,h,w,x}) {
  const basin=right-.559
  b.box(x,h/2,back+.045,w,h,.085,black)
  b.box(right-.022,1.178,front-.346,.044,2.356,.686,black)
  b.box(x,2.285,back+.192,w,.27,.366,black)
  b.box(basin,.386,front-.365,1.002,.764,.607,shadow)
  for(const side of [-1,1]) {
    b.box(basin+side*.489,.497,front-.357,.018,.765,.598,chalk)
    b.box(basin+side*.25,.497,front-.044,.493,.765,.04,chalk)
    b.box(basin+side*.412,.708,front-.015,.022,.156,.024,steel)
    b.box(basin+side*.375,.901,front-.331,.266,.045,.633,oak)
    b.box(basin+side*.229,.845,front-.332,.026,.145,.362,steel)
    b.box(basin,.901,front-.331+side*.251,.484,.045,.13,oak)
    b.box(basin,.845,front-.331+side*.178,.472,.145,.02,steel)
  }
  b.box(basin,.788,front-.331,.468,.026,.363,edge)
  b.pole(basin,.803,front-.331,.036,.01,shadow)
  b.pole(basin,1.017,front-.556,.021,.209,steel)
  b.box(basin,1.11,front-.469,.042,.035,.207,steel)
  b.pole(basin,1.077,front-.384,.02,.061,steel)
  for(let i=0;i<2;i++) {
    b.pole(basin-.337,.995-i*.032,front-.19-i*.116,.049,.148-i*.064,chalk)
    b.pole(basin-.337,1.071-i*.064,front-.19-i*.116,.044,.004,edge)
    b.pole(basin-.337,.976,front-.19-i*.116,.05,.021,i?0x1b5072:0xae3138)
    b.box(basin+.13*i,1.289,back+.182,.106,.227,.105,0xe8e4d8)
    b.face(basin+.13*i,1.264,back+.236,.084,.04,i?0xbfc3d3:0xb62b31,0)
    b.pole(basin+.13*i,1.16,back+.182,.029,.04,chalk)
  }
  b.box(right-.102,1.39,front-.217,.12,.3,.27,chalk)
  b.box(right-.162,1.261,front-.217,.008,.022,.225,shadow)
  b.box(right-.138,1.215,front-.216,.012,.064,.186,chalk)
  b.box(basin+.306,1.045,front-.474,.19,.243,.139,black)
  b.box(basin+.306,1.051,front-.401,.165,.198,.01,chalk)
  // Von oben durchgehende Hygieneartikel, links neben dem Becken bis zum Boden.
  for(let i=0;i<9;i++) {
    const y=.138+i*.224
    const width=i<6?w-1.094:w-.068,center=left+width/2
    b.box(center,y,back+.226,width,.034,.36,0x363745)
    const count=i<6?2:5
    for(let n=0;n<count;n++) art('cashRail',left+(n+.5)*width/count,y,back+.408,width/count,.028,0,priceRail)
    for(let k=0;k<count;k++) {
      if(i===7 && k===2) continue
      const u=left+(k+.5)*width/count, ht=.128+.025*((i+k)%3)
      b.box(u,y+.017+ht/2,back+.281,width/count-.015,ht,.154,chalk)
      if((i+k)%3) art('cashTravel',u,y+.017+ht/2,back+.36,width/count-.02,ht,0,toiletries)
      else art('cashWrap4',u,y+.017+ht/2,back+.36,width/count-.02,ht,0,wrappers(4))
    }
  }
}

function backOven({b,art,glass},{x,z,w,d,front,left,right,back,h}) {
  b.box(x,1.08,back+.088,w-.044,2.02,.156,shadow)
  b.box(x,h-.111,back+.141,w-.03,.22,.25,black)
  for(const side of [-1,1]) {
    const u=x+side*(w/2-.052)
    b.box(u,.902,z,.052,1.62,d-.038,steel)
    for(const s of [-1,1]) b.box(u,.067,z+s*.252,.044,.113,.086,shadow)
  }
  for(let i=0;i<7;i++) {
    const y=.134+.167*i
    b.box(x,y,z-.014,w-.124,.023,d-.1,edge)
    b.box(x,y,front-.062,w-.125,.032,.027,steel)
    if(i===0) b.box(x,y+.039,z,w-.18,.055,d-.164,0xad865f)
    if(i===1 || i===5 || i===6) for(let j=-1;j<=1;j++) {
      const u=x+j*.186
      b.oval(u,y+.054,front-.198,.083,.049,.094,0xd28b3b)
      b.oval(u,y+.076,front-.186,.045,.036,.094,0xffcd7a)
    }
  }
  b.box(x,1.626,z,w-.032,.166,d-.047,steel)
  b.box(x-.19,1.626,front-.018,.264,.106,.022,black)
  b.face(x-.239,1.626,front-.005,.09,.063,0x4576a8,0)
  b.oval(x-.126,1.626,front-.019,.041,.041,.019,steel)
  b.box(x,1.145,front-.061,w-.123,.036,.066,steel)
  for(const side of [-1,1]) {
    b.box(x+side*.311,1.349,front-.052,.024,.395,.036,shadow)
    b.box(x,1.349+side*.181,front-.051,.616,.024,.037,shadow)
  }
  glass(x,1.35,front-.059,w-.181,.344,0)
  b.box(left+.083,1.351,front-.023,.029,.317,.046,black)
  b.box(x,1.521,front-.1,w-.158,.025,.071,0xffedbd)
  b.box(right-.221,1.798,z,.336,.177,.245,black)
  art('cashWrap4',right-.221,1.798,z+.125,.313,.149,0,wrappers(4))
  for(let i=0;i<4;i++) b.pole(left+.119+i*.053,1.771,z+.013,.022,.126,i%2?edge:shadow)
  b.box(left+.2,1.763,z+.023,.228,.048,.103,0x6b4724)
}

function rack(b,{x,z,w,h,d}) {
  b.box(x,h-.023,z,w,.046,d,steel)
  for(const side of [-1,1]) {
    const u=x+side*(w/2-.026)
    for(const end of [-1,1]) {
      const v=z+end*(d/2-.05)
      b.box(u,.514,v,.032,.867,.039,steel)
      b.box(u,.064,v,.039,.092,.067,edge)
      b.oval(u,.042,v,.027,.046,.048,shadow)
    }
    for(let i=0;i<9;i++) b.box(u-side*.014,.18+.081*i,z,.046,.019,d-.04,edge)
  }
  b.box(x,.21,z,w-.042,.028,.026,steel)
}

export function shopCheckout(shop) {
  const {b,layout}=shop
  tobaccoWall(shop,layout.tobacco)
  candy(shop,layout.counter,false)
  candy(shop,layout.sweets,true)
  register(shop,layout.displays)
  for(const lamp of layout.lamps) pendant(b,lamp)
  washStand(shop,layout.sink)
  backOven(shop,layout.oven)
  rack(b,layout.trolley)
}
