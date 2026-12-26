const silver=0xbec2c3, steel=0x787b7e, edge=0xededdd, dark=0x18191c
const drinks={
  spirits:['#743820','#396149','#b58037','#3e433c'],
  fresh:['#efc15d','#8ba242','#e4d7cd','#b24632'],
  water:['#89bdcc','#6394c7','#c2dce7','#275595'],
  cola:['#b02c28','#363232','#e44426','#b92322'],
  orange:['#f09a19','#e2ca49','#75b352','#ed6f28'],
  milk:['#f3eddf','#9bc8d5','#577db3','#f4e1c6'],
  beer:['#497444','#debe55','#923329','#254683'],
  cans:['#c4bdb7','#3c83ad','#8cc04c','#bd3926']
}
const ink=['#fff9e7','#ffebae','#fff','#f5e9c8']

// Die Flaschenreihen liegen versetzt hinter den Türen. Lichtkante,
// Hals, Kapsel und typisches Etikett bleiben auch durch Glas erkennbar.
function bottles(type) {
  const palette=drinks[type], cart=type==='milk'||type==='fresh', can=type==='cans'
  return ctx=>{
    const glow=ctx.createLinearGradient(0,0,0,128)
    glow.addColorStop(0,'#fffde8')
    glow.addColorStop(.32,'#adac99')
    glow.addColorStop(1,'#514f49')
    ctx.fillStyle=glow
    ctx.fillRect(0,0,256,128)
    for(let i=0;i<7;i++) {
      const x=i*36+5,top=7+(i>>1)%3*4,j=(i>>1)%4
      const color=palette[j], neck=cart||can?4:28
      if(!cart&&!can) {
        ctx.fillStyle=color
        ctx.fillRect(x+9,top,14,34)
        ctx.fillStyle=ink[j]
        ctx.fillRect(x+7,top,18,6)
        ctx.fillStyle='#ffffff7f'
        ctx.fillRect(x+11,top+6,4,19)
      }
      ctx.fillStyle=color
      ctx.beginPath()
      ctx.moveTo(x,top+neck+6)
      ctx.lineTo(x+(cart?4:8),top+neck-1)
      ctx.lineTo(x+24,top+neck-1)
      ctx.lineTo(x+32,top+neck+6)
      ctx.lineTo(x+32,124)
      ctx.lineTo(x,124)
      ctx.fill()
      ctx.fillStyle=cart?'#385893':ink[j]
      ctx.fillRect(x,54,32,40)
      ctx.fillStyle=cart?'#faf4e7':color
      ctx.beginPath()
      ctx.ellipse(x+16,72,12,14,.5,0,Math.PI*2)
      ctx.fill()
      ctx.fillStyle=cart?'#385893':'#fffcef'
      ctx.fillRect(x+6,70,20,5)
      ctx.fillStyle='#11132540'
      ctx.fillRect(x+24,top+neck+6,8,114-top-neck)
      ctx.fillStyle='#ffffff61'
      ctx.fillRect(x+3,top+neck+4,4,112-top-neck)
      ctx.fillRect(x,116,32,4)
      if(can||cart) ctx.fillRect(x+1,top+4,30,5)
    }
  }
}

function poster(ctx,title) {
  ctx.fillStyle=title==='Cool for you'?'#a62021':'#222225'
  ctx.fillRect(0,0,256,128)
  ctx.textAlign='center'
  if(title==='Pause') {
    ctx.fillStyle='#e2ceae'
    ctx.fillRect(0,0,256,128)
    for(let i=0;i<5;i++) {
      ctx.fillStyle='#b999743c'
      ctx.fillRect(0,i*26,256,2)
    }
    ctx.translate(127,65)
    ctx.rotate(-.32)
    for(const [i,color] of ['#944526','#f0b454','#659541','#fff3d3','#b74122','#dc9437'].entries()) {
      ctx.fillStyle=color
      ctx.beginPath()
      ctx.ellipse(0,20-i*8,81-i%2*7,i===5?20:11,0,0,7)
      ctx.fill()
    }
  } else {
    ctx.fillStyle='#fff4df'
    ctx.font='italic bold 44px Georgia'
    ctx.fillText(title,128,78,222)
  }
}

function priceTags(ctx) {
  ctx.fillStyle='#777a80'
  ctx.fillRect(0,0,256,128)
  for(let i=0;i<6;i++) {
    const x=i*42+5
    ctx.fillStyle='#fffce8'
    ctx.fillRect(x,16,34,96)
    ctx.fillStyle='#303341'
    ctx.fillRect(x+6,34,18,11)
    ctx.fillRect(x+19,61,10,36)
  }
}

export function cooling({b,glass,art,layout:{coolers:c}}) {
  const {left,x,z,w,d,front,back}=c
  b.box(x,1.78,back+.075,w,3.54,.15,dark)
  b.box(x,.202,z,w,.404,d-.02,steel)
  for(let i=0;i<5;i++) b.box(x,.067+i*.063,front-.023,w,.047,.045,i%2?silver:0x999997)
  b.box(x,2.915,z,w,1.25,d-.16,dark)
  b.box(x,2.314,front-.064,w,.104,.112,silver)
  const fields=['SPIRITUOSEN','FRISCHES','GETRÄNKE','SÄFTE','BIER']
  for(const [i,title] of ['Genuss','Frisch','Pause','Cool for you','Frisch'].entries()) {
    const width=w/fields.length,u=left+width*(i+.5)
    b.box(u,2.8,front-.066,width-.036,.62,.052,0xd5ad7e)
    art('poster'+title,u,2.8,front-.036,width-.075,.58,0,ctx=>poster(ctx,title))
    art(fields[i],u,2.433,front-.074,width-.02,.117,0,ctx=>{
      ctx.fillStyle='#18191c'
      ctx.fillRect(0,0,256,128)
      ctx.fillStyle='white'
      ctx.font='bold 83px Arial'
      ctx.textAlign='center'
      ctx.fillText(fields[i],128,93,Math.min(234,fields[i].length*19))
    })
  }
  const span=w/8
  for(let i=0;i<=8;i++) {
    const post=left+span*i
    b.box(post,1.36,z,.029,1.918,d-.048,silver)
    b.box(post,1.36,front-.041,.036,1.924,.037,steel)
    if(i===8) break
    const u=post+span/2,handle=post+(i%2?.053:span-.053)
    for(const y of [.434,2.253]) b.box(u,y,front-.036,span-.017,.046,.035,edge)
    for(let j=0;j<6;j++) {
      const y=.458+j*.294
      const type=[
        'spirits','fresh',j<2?'water':'milk',j%3?'cola':'cans',
        j%2?'water':'cola',j<2?'milk':'orange',j<4?'beer':'cans',j%3?'cans':'beer'
      ][i]
      const sheet=front-.13-((i+j)%3)*.012
      b.box(u,y,z+.022,span-.028,.033,d-.123,edge)
      art('cold'+type,u,y+.149,sheet,span-.026,.267,0,bottles(type))
      art('tags',u,y,front-.066,span-.026,.031,0,priceTags)
      b.face(u,y+.277,sheet+.002,span-.032,.013,0xffffee)
      // Ausgewählte Waren vor der hinteren Reihe mit räumlicher Kontur.
      if(j%2===0 || i===0) for(const s of [-1,1]) {
        const v=u+s*.116
        const color=[0x825126,0x9aaf59,0xb6dcea,0xa53326,0x476b97,0xf9b540,0x497447,0xd7b473][i]
        b.box(v,y+.114,sheet+.034,.067,.19,.062,color)
        b.face(v,y+.12,sheet+.066,.064,.068,0xfff7df)
        b.face(v,y+.122,sheet+.067,.05,.025,color)
        b.box(v,y+.23,sheet+.034,.038,.044,.04,color)
      }
    }
    if(i>0) {
      glass(u,1.346,front-.055,span-.035,1.795)
      b.box(handle,1.35,front-.009,.021,1.21,.043,0xc2c3c0)
      b.face(handle-.006,1.35,front+.014,.006,1.21,0xf7f9fa)
      for(const y of [.76,1.94]) b.box(handle,y,front-.033,.027,.028,.066,steel)
    }
  }
  b.box(c.right-.012,1.19,z,.024,2.38,d-.02,steel)
}
