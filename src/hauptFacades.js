import { elevation } from './landmarks.js'

const white=0xfaf9f1,cream=0xf7eed9,stone=0xc8c2b5,iron=0x393e40,zinc=0x929998
const slate=0x514e4b,green=0x567742,glass=0x66818a

// Schweizer Grundrisse. Eckpunkt, Eckenzahl und Kartenhöhe als Schlüssel.
// Name, Frontkante, Geschosse, Traufe, Farbe, Bautyp, Dachtiefe und Fensterläden.
const plots=[
  [572.08,-518.55,9,5,'zolldach',-1,0,5,zinc,'dach'],
  [580.52,-501.45,8,5,'zollVordachOst',-1,0,3.6,zinc,'dach'],
  [551.88,-520.51,15,5,'zollVordachWest',-1,0,3.6,zinc,'dach'],
  [550.33,-518.07,6,14,'zollWest',0,3,10.45,white,'zoll',12.86,0x45575a],
  [580.61,-534.01,7,15,'zollOst',4,3,10.45,white,'zoll',12.38,0x45575a],
  [601.43,-485.84,8,8,'zollShop',2,1,3.6,stone,'laden'],
  [563.57,-466.11,5,14,'traube',0,3,10.4,cream,'laden',12.7,0x654b49],
  [603.63,-459.36,8,15,'zollhaus',6,2,7.75,white,'alt',13.4,0xd8cda7],
  [606.76,-426.88,7,18,'saeulen',5,4,14.25,white,'alt',15.2,0x7e8577],
  [608.62,-397.58,8,11,'vorbau',6,1,3.91,cream,'laden'],
  [609.89,-394.8,5,16,'kirche',3,3,11.4,0xffedc8,'alt',14.2,0x695951],
  [571.52,-361.8,8,15,'loggien',0,5,15,0xededed,'block'],
  [635.92,-366.04,38,20,'residenz',30,6,18.8,0xf5f1e4,'wohnen'],
  [575.64,-321.3,17,19,'villa',0,4,14.61,white,'alt',14.1],
  [640.48,-323.94,32,19,'balkone',24,6,18.6,0xeae7d8,'wohnen'],
  [581.77,-280.84,7,17,'garten',0,4,13.28,cream,'alt',15.4],
  [657.87,-285.34,38,20,'ostfluegel',28,6,18.9,0xece8dc,'wohnen'],
  [588.21,-245.22,8,14,'gartenHof',-1,4,13.6,0xe5e5e1,'hof'],
  [589.45,-243.63,5,18,'gartenNord',0,5,16.7,white,'laden'],
  [594.48,-216.82,5,14,'gartenSued',0,3,10.21,0xf2d398,'alt',13.2,0x77888b],
  [653.74,-216.92,11,62,'hochhaus',8,20,61.8,0xeae8dd,'turm'],
  [619.85,-217.78,4,5,'keramik',2,1,4.27,0x443d48,'keramik'],
  [634.7,-220.92,6,16,'storen',4,4,14.4,0xf3efdf,'raster'],
  [632.7,-220.08,20,19,'attika',13,1,18,cream,'attika'],
  [598.5,-198.82,4,19,'glasbalkone',0,5,17.3,0xf8f9fa,'block'],
  [603.97,-170.41,11,16,'westLaden',0,4,14.4,white,'laden'],
  [606.64,-140.73,4,16,'giebelHof',0,3,11.7,white,'hof'],
  [601.36,-124.53,8,16,'ornament',5,3,11.7,white,'laden',12.9,0x89a28d],
  [634.66,-77.04,6,12,'restauration',0,3,9.46,cream,'alt',8.6,0x363932],
  [634.79,-71.01,5,17,'giebelAnbau',-1,3,9.48,cream,'hof'],
  [636.87,-68.25,10,15,'praxis',0,3,11.53,0xd7d8cc,'raster'],
  [639.98,-55.05,7,10,'giebel',0,2,7.37,white,'alt',9.1,0x8e9c9b],
  [643.83,-27,8,14,'bogen',0,3,10.63,0xf1f2ea,'laden',11.63,0x688287],
  [639.1,-22.08,5,15,'bogenHof',-1,3,10.62,0xeae6df,'hof'],
  [677.55,-33.38,11,19,'palais',9,3,13.4,0xd9cfb8,'palais',13.6],
  [635.87,-3.92,17,14,'backstein',1,3,10.65,0xc1885a,'laden',13.77],
  [677.61,5.61,14,19,'bodan',13,4,16.7,0xeae6d8,'raster'],
  [623.93,39.35,12,18,'steinwegNord',4,4,14.4,0xf1ece5,'laden',13.8],
  [626.72,37.68,12,15,'steinwegAnbau',4,4,14.38,0xf1ece5,'hof'],
  [626.35,39.3,11,5,'arkade',7,1,3.79,0xe5e1da,'laden'],
  [659.76,36.95,5,11,'fuge',0,3,10.1,cream,'hof'],
  [660.71,43.76,6,11,'terrasse',0,2,7.99,white,'laden',9.2,0x775858],
  [664.27,58.56,9,13,'schuetzenNord',0,3,10.2,0xf4eee1,'laden',10.5],
  [640.34,70.34,14,11,'eckeNord',5,3,9.88,cream,'laden'],
  [742.54,43.16,11,18,'metall',8,4,16.5,0xcad3d3,'raster'],
  [671.44,91.35,9,13,'rundeEcke',0,3,9.84,white,'laden',10.68,0x436d58],
  [673.69,101.75,4,13,'fugeSued',0,3,9.84,white,'hof'],
  [719.89,94.3,12,16,'blumen',8,4,15.44,0xb9af8b,'raster'],
  [675.43,107.34,7,15,'ciao',0,3,10.98,0xf4e5ce,'laden',11.7,0x735448],
  [677.69,118.55,4,5,'ciaoAnbau',0,1,4.07,0x595952,'laden'],
  [674.47,118.62,5,7,'ciaoHof',-1,2,6.58,0xddd1c1,'hof'],
  [679.94,129.35,4,5,'schaufenster',1,1,4.31,iron,'laden'],
  [666.42,137.69,8,20,'swisscom',2,5,19.88,0xc6b49e,'raster'],
  [678.86,135,4,23,'buero',-1,1,22.46,0xc6b49e,'attika'],
  [674.63,144.34,6,25,'technik',-1,1,24.2,zinc,'attika'],
  [702.91,128.84,6,6,'sonnenLaden',4,1,4.13,iron,'laden'],
  [713.35,127,5,14,'sonnen',3,3,10.76,0xf3daaa,'alt',10.7,0x436d58],
  [718.6,145.37,5,16,'sonnenweg',2,4,14.82,0xf5edd3,'laden'],
  [688.92,170.55,5,15,'sonnenWest',0,3,10.91,0xf1dfbc,'laden',12.7,0x7592a1],
  [694.04,201.38,9,13,'efeu',2,3,10.6,0xe8e6d4,'laden',10.6,0x81403a],
  [743.61,200.69,8,19,'neptun',4,5,18.67,0x585858,'band'],
  [701.08,228.16,13,9,'bistro',0,2,7.8,white,'alt',11.6,0x984339],
  [754.05,216.94,10,17,'cafe',6,4,13.58,0xf1ede8,'laden',14.8,0x963e3c],
  [705.14,247.76,8,16,'markt',0,3,11.29,white,'laden',13.4,0x943c34],
  [734.92,245.09,7,12,'sandbreite',5,3,10.41,cream,'laden',10.66,0x9b493c],
  [710.14,273.38,5,16,'marktSued',0,4,14.89,0xcac6b8,'raster'],
  [714.24,294.59,4,17,'loewen',0,4,14.39,0xefdec0,'laden',13.76],
  [713.9,315.5,13,19,'abschluss',1,5,18.42,0xd4d6cd,'raster']
]

function pane(f,u,v,y,w,h,near,trim,shade=0) {
  f.face(u,v+.033,y,w+.19,h+.22,trim)
  f.face(u,v+.059,y,w,h,[0x54666b,0x405058,glass,0x536772][Math.floor(u*11+y*3)%4],true)
  if(!near) return
  f.face(u,v+.073,y,.072,h,trim)
  f.face(u,v+.074,y+h*.255,w,.064,trim)
  f.box(u,v+.126,y-h*.5-.1,w+.29,.27,.116,trim)
  if(shade) f.face(u,v+.094,y+h*(1-shade)*.5,w,h*shade,0xb3b2ac)
}

function sheet(f,p,c) {
  const indices=p.length===4?[0,1,2,0,2,3]:[0,1,2]
  f.surface(p,indices,c)
  f.surface(p,indices,c,true)
}

function roof(f,w,d,h,top,id,color,lod) {
  const tile=id==='traube'||id==='backstein'?0x865541:slate
  const gable=['giebel','ornament','gartenSued','ciao','sonnen'].includes(id)
  const inset=Math.min(w*.39,d*.42),peak=top-h
  const v=-d/2
  if(gable) {
    for(const z of [0,-d]) {
      sheet(f,[[0,z,h],[w,z,h],[w/2,z,top]],color)
      if(lod<2&&z===0) for(const x of [w*.43,w*.57]) pane(f,x,0,h+.96,1,1.41,!lod,white)
    }
    for(const x of [-.39,w+.39])
      sheet(f,[[x,.46,h],[x,-d-.45,h],[w/2,-d-.45,top],[w/2,.46,top]],tile)
  } else {
    const a=[inset,v,top],b=[w-inset,v,top]
    for(const z of [.42,-d-.42]) {
      sheet(f,[[-.4,z,h],[w+.4,z,h],b,a],tile)
      f.box(w/2,z,h,w+.94,.16,.21,iron)
    }
    for(const x of [-.4,w+.4]) sheet(f,[[x,.42,h],[x,-d-.42,h],x<0?a:b],tile)
    if(lod<2&&peak>2.85&&w>11) {
      for(const x of [w*.32,w*.68]) {
        f.box(x,-1.85,h+.84,2.11,2.24,1.82,zinc)
        f.box(x,-1.85,h+1.8,2.4,2.61,.187,tile)
        pane(f,x,-.72,h+1.02,1.42,1.08,false,white)
      }
    }
  }
  if(lod<2) f.box(w*.61,v-.82,top-.56,.51,.65,1.91,stone)
}

function historic(f,w,h,floors,style,lod,shop) {
  const {id,shutters,color}=style,near=!lod,palace=id==='palais'
  const base=shop?3.74:palace?1.23:id==='villa'||id==='bistro'?1.36:.37
  const step=(h-base)/(floors-(shop?1:0))
  const n=Math.max(1,Math.round(w/(palace?4.23:shutters?3.57:3.02)))
  const pitch=w/n
  f.box(w/2,.032,h-.19,w+.1,.43,.28,white)
  f.box(w/2,.04,h-.49,w,.23,.14,stone)
  if(!shop) f.box(w/2,.015,base/2,w,.18,base,0xaaa79c)
  if(lod===2) return
  const ornate=['palais','villa','ornament','garten','saeulen','schuetzenNord'].includes(id)
  for(let j=0;j<floors-(shop?1:0);j++) {
    const y=base+step*(j+.48)
    if(ornate||id==='restauration') f.box(w/2,.077,base+j*step,w,.204,.128,stone)
    for(let i=0;i<n;i++) {
      const x=pitch*(i+.5),a=Math.min(pitch*(shutters?.415:.54),palace?2:1.62),b=Math.min(step*.56,2.28)
      if(!shop&&!j&&i===Math.floor(n/2)&&!palace) {
        f.box(x,.098,base+1.31,1.94,.23,2.64,stone)
        f.face(x,.237,base+1.23,1.62,2.46,iron)
        f.face(x,.256,base+1.43,1.39,1.86,glass,true)
        f.box(x+.56,.3,base+1.17,.066,.12,.57,cream)
        continue
      }
      if(ornate) {
        f.box(x,.052,y,a+.47,.21,b+.46,palace?0xc4bca8:white)
        f.box(x,.12,y+b*.5+.24,a+.71,.39,.149,palace?stone:0xe1ded3)
        if(near) {
          for(const k of [-1,1]) f.box(x+k*(a*.5+.14),.174,y,.108,.087,b+.18,0xa29e94)
          f.box(x,.19,y+b*.5+.21,.247,.21,.38,white)
        }
      }
      pane(f,x,ornate?.165:0,y,a,b,near,ornate?0xe7e4d8:white)
      if(shutters) for(const k of [-1,1]) {
        const u=x+k*(a*.71+.14)
        f.box(u,.076,y,a*.39,.111,b+.08,shutters)
        if(near) for(let r=-3;r<=3;r++) f.face(u,.143,y+r*b/8,a*.32,.031,iron)
      }
      if(palace&&near&&j===0) {
        for(const k of [-1,1]) f.pole(x+k*1.34,.27,y,.19,b+.89,stone)
        for(let r=0;r<9;r++) {
          const angle=r*Math.PI/8
          f.box(x+1.03*Math.cos(angle),.19,y+.65+Math.sin(angle),.352,.34,.22,0xe7dfcb,angle-Math.PI/2)
        }
      }
    }
  }
  if(ornate&&near) for(let j=0;j<h/.48-1;j++) for(const x of [.29,w-.29])
    f.box(x,.08,.26+j*.48,j%2?.52:.79,.24,.423,palace?0xbbb29c:0xe8e5dc)
  if(id==='backstein'&&near) for(let j=0;j<35;j++) f.face(w/2,.016,3.72+j*.188,w,.019,0xdeb794)
  if(id==='ornament') for(let i=-2;i<=2;i++) f.box(w/2+i*.33,.21,h*.68+.3-.07*i*i,.33,.25,.22,color,i*.28)
}

function modern(f,w,h,style,lod,front,store) {
  const {id,type,floors,color,base}=style,near=!lod
  const metal=id==='metall',bank=id==='swisscom',tower=type==='turm'
  const ribbon=type==='band'||tower,grid=type==='raster',living=type==='wohnen'||type==='block'
  const bottom=store?4.04:base,n=floors-(store?1:0),step=(h-bottom)/n
  const count=Math.max(1,Math.round(w/(bank?2.16:metal?3.61:grid?3.22:3.75))),pitch=w/count
  if(lod===2&&!tower) return
  for(let j=0;j<n;j++) {
    const y=bottom+(j+.55)*step
    if(ribbon||metal) f.face(w/2,.026,y,w,step*.7,iron)
    if(type==='block'||tower||metal) f.box(w/2,.075,bottom+(j+.153)*step,w,.26,step*.305,metal?iron:tower?stone:0xaeb4ba)
    if(bank||id==='bodan') f.box(w/2,.079,bottom+j*step,w,.23,.65,color)
    if(lod===2) continue
    for(let i=0;i<count;i++) {
      const x=pitch*(i+.5),a=pitch*(ribbon?.91:bank?.81:living?.64:.74)
      const b=step*(metal?.72:grid?.61:.52)
      const v=metal?.15:.015
      const closed=(i*7+j*3)%11
      pane(f,x,v,y,a,b,near&&!tower,grid||ribbon?iron:white,closed===3?.91:closed===8?.34:0)
      if(!front) continue
      if(id==='storen'&&(j===0||closed===1)) {
        const drop=closed%2?.58:.89
        f.box(x,.154,y+b*(1-drop)*.5,a+.06,.1,b*drop,0xbb7685)
      }
      if(bank||metal||id==='bodan') {
        f.box(i*pitch,.186,y-step*.05,metal?.29:.24,metal?.65:.44,step,metal?zinc:color)
        if(near&&metal) f.box(i*pitch,.511,y-.18,.091,.087,step,white)
      }
      if(living&&n>1&&j>0&&(i===0||i===count-1)&&pitch>2.52) {
        const z=bottom+j*step
        const d=id==='glasbalkone'?1.54:1.79
        f.box(x,d*.49,z,pitch,d,.213,stone)
        f.box(x,d-.06,z+.54,pitch,.162,.997,id==='glasbalkone'?0x9dafb7:0xd8d6c9)
        f.box(x,d-.06,z+1.12,pitch,.095,.069,iron)
        for(const k of [-1,1]) f.box(x+k*(pitch*.5-.053),d/2,z+.52,.117,d,.93,color)
        if(near&&j%2) for(let k=-1;k<=1;k++) f.foliage(x+k*.57,d-.13,z+1.14,.44,.34,.34,green)
      }
    }
  }
}

function shops(f,w,style,lod) {
  const {id,type}=style,near=!lod
  const ceramics=type==='keramik',metal=id==='metall',bodan=id==='bodan'
  const trim=ceramics?0x403a47:metal||id==='ciao'||id==='neptun'||id==='schaufenster'?iron:
    id==='backstein'||bodan||id==='rundeEcke'?0xe9e5da:0x756f65
  const step=bodan||metal?.69:id==='ciao'?.48:.09
  const h=ceramics?4.19:metal?4.23:3.66
  f.box(w/2,.071,h/2,w,.196,h,trim)
  f.box(w/2,.16,h-.29,w+.086,.39,.61,trim)
  if(lod===2) return
  const n=Math.max(1,Math.round(w/(bodan?3.43:ceramics?3.95:2.64))),pitch=w/n
  for(let i=0;i<n;i++) {
    const x=pitch*(i+.5),door=i===Math.floor(n/2)||w>24&&i===2
    const sill=door?step:step+.24
    const a=pitch*(ceramics?.645:bodan?.79:.928),high=h-.68
    f.face(x,.187,(sill+high)/2,a+.13,high-sill+.12,iron)
    f.face(x,.205,(sill+high)/2,a,high-sill,[0x678489,0x52616a,0x737e7d,0x4a5b5e][(i+id.length)%4],true)
    f.box(x,.223,high-.44,a,.066,.067,trim)
    if(door||near) f.box(x,.242,(sill+high)/2,.073,.081,high-sill,trim)
    if(door) {
      f.box(x+.13,.326,step+1.18,.063,.132,.75,cream)
      f.box(x-.13,.326,step+1.18,.063,.132,.75,cream)
    } else if(near) {
      f.face(x,.261,sill+.54,a,.062,stone)
      f.face(x,.266,high-.23,a*.45,.036,0xffdfae)
      // Auslagen hinter der Glasfront, bei der Buchhandlung in mehreren Reihen.
      if(i%3===1||bodan||id==='backstein'||id==='schaufenster'||id==='rundeEcke') {
        const books=[0xb96c44,0xead9ba,0xb3b999,0x99796a,0x618390]
        for(let j=0;j<(bodan?3:1);j++) {
          const y=sill+.24+j*.56
          f.face(x,.259,y,a*.85,.079,0xcfbd98)
          for(let k=-2;k<=2;k++) {
            const h=.21+.06*((i+k+5+j)%4)
            f.face(x+k*a*.157,.265,y+.04+h/2,a*.126,h,books[(i+k+5+2*j)%5])
          }
        }
      }
      if(i%4===2) f.face(x-.37,.269,sill+1.24,.49,.68,0xd8c6aa)
    }
    if(ceramics&&near) {
      for(let j=0;j<6;j++) f.face(i*pitch+j*.22-.54,.179,2.1,.017,4.2,zinc)
      for(let j=0;j<5;j++) f.face(x,.18,.73+j*.73,pitch,.026,stone)
    }
    if(bodan||metal) f.box(i*pitch,.36,2.03,.34,.83,4.07,bodan?white:zinc)
  }
  if(id==='backstein'||id==='traube'||id==='cafe'||id==='terrasse'||id==='ornament') {
    const depth=id==='traube'?3.17:1.78
    for(let i=0;i<n;i++) {
      const a=i*pitch,b=(i+1)*pitch,c=id==='traube'?0xe3d19b:id==='backstein'?0x99625b:cream
      sheet(f,[[a,.36,3.19],[a,depth,2.67],[b,depth,2.67],[b,.36,3.19]],c)
      f.box((a+b)/2,depth,2.57,pitch,.072,.21,c)
      if(near) for(let j=0;j<6;j++) f.face(a+(.5+j)*pitch/6,depth+.043,2.57,.085,.2,white)
    }
  }
}

function sign(site,e,x,v,y,w,h,name,background,ink='#fff',font='bold 69px Arial') {
  const label=e.label(x,v,y,w,h,name,'ladenschild')
  label.labels[0].paint=ctx=>{
    ctx.fillStyle=background
    ctx.fillRect(0,0,512,96)
    ctx.font=font
    ctx.fillStyle=ink
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.fillText(name,256,52,482)
  }
  site.labels.push(label)
}

// Durchgehendes Vordach aus einzelnen Rundbögen mit offenen Feldern darunter.
// Die niedrigen Nebenpolygone der Karte sind nur Dachplatten.
function customs(site,p,axis) {
  const main=site.id==='zolldach'
  const e=elevation(axis.at(-16,-12),axis.at(-16,12))
  const w=24
  site.base=main?4.62:3.43
  site.top=main?6.68:3.6
  if(main) {
    site.footprint=e.rect(12,-.7,w,10)
    for(const x of [.23,w-.23]) for(const v of [-5.32,3.73])
      site.solids.push({p:e.rect(x,v,.42,.42),top:5.67})
  }
  return function* (b,house,lod) {
    if(!main) {
      b.prism(p,site.base,site.top,0x59736c,0x7c938a)
      return
    }
    const f=e.draw(b)
    const c=0x78968a
    for(const x of [.23,w-.23]) for(const v of [-5.32,3.73]) f.box(x,v,2.83,.42,.42,5.67,0x476158)
    f.box(12,-.69,6.13,w,10.07,1.09,c)
    for(let i=0;i<6;i++) {
      const pt=(j,v)=>[i*4+j*.4,v,4.72+1.24*Math.sin(j*Math.PI/10)]
      for(let j=0;j<10;j++) {
        sheet(f,[pt(j,-5.87),pt(j+1,-5.87),pt(j+1,4.72),pt(j,4.72)],0xadc0ad)
        for(const v of [-5.87,4.72]) {
          const a=pt(j,v),q=pt(j+1,v)
          sheet(f,[a,q,[q[0],v,q[2]+.17],[a[0],v,a[2]+.17]],0x354e48)
        }
      }
      if(lod<2) f.box(i*4+2,-.66,5.47,.127,10.63,.131,white)
      yield
    }
  }
}

function model(site,p,style) {
  const {id,type,h,edge,depth,color,base}=style
  const edges=p.map((q,i)=>elevation(q,p[(i+1)%p.length]))
  const front=edges[edge],width=front?.length??0
  const details=[]
  function solid(x,w,d,low,top) {
    site.solids.push({p:front.rect(x,d/2,w,d),base:low,top})
  }
  function steps(x,w,n) {
    solid(x,w,n*.324,0,n*.153)
    details.push(f=>{
      for(let i=0;i<n;i++) {
        f.box(x,(i+.5)*.32,(n-i)*.076,w,.326,(n-i)*.152,stone)
        f.box(x,(i+1)*.32,(n-i)*.152-.036,w,.04,.062,0x908b82)
      }
    })
  }
  const x=width/2
  const label=(...args)=>sign(site,front,...args)
  if(id==='traube') label(x,.14,6.78,8.32,1.23,'Traube am Zoll','#f5edd7','#34312a','italic bold 73px Georgia')
  if(id==='zollOst'||id==='zollWest') {
    solid(x,width,2.58,3.1,3.52)
    details.push((f,lod)=>{
      f.box(x,1.26,3.33,width,2.61,.16,0x819e92)
      f.box(x,2.52,3.23,width,.14,.26,0x45665c)
      if(!lod) for(let u=.44;u<width;u+=1.21) f.box(u,1.25,3.42,.087,2.63,.098,iron)
    })
  }
  if(id==='saeulen') {
    steps(x,6.67,5)
    for(const k of [-1,1]) site.solids.push({p:front.rect(x+k*2.52,2.21,.49,.49),top:4.43})
    solid(x,6.41,2.76,4.2,4.83)
    details.push(f=>{
      f.box(x,1.39,4.5,6.46,2.87,.61,white)
      for(const k of [-1,1]) {
        f.box(x+k*2.52,2.21,2.44,.48,.51,3.67,white)
        f.box(x+k*2.52,2.21,.97,.6,.61,.48,stone)
        f.box(x+k*2.52,2.21,4.1,.6,.61,.28,stone)
      }
    })
  }
  if(['villa','bistro','zollhaus','garten'].includes(id)) steps(x,id==='villa'?8.27:3.58,id==='zollhaus'||id==='garten'?3:9)
  if(id==='restauration') sign(site,edges[5],edges[5].length/2,.15,6.41,6.8,.69,'R E S T A U R A T I O N','#eee8d8','#403e35')
  if(id==='palais') {
    steps(x,6,8)
    details.push(f=>{
      for(const k of [-1,1]) {
        f.pole(x+k*2.44,1.41,3.03,.31,4.44,stone)
        for(const y of [1.4,4.83]) f.box(x+k*2.44,1.41,y,.9,.92,.44,white)
      }
      f.box(x,.97,5.36,6.14,2.26,.41,stone)
      f.box(x,.97,5.61,6.42,2.48,.16,white)
      for(let i=-9;i<=9;i++) f.box(x+i*.32,2.12,6.04,.059,.07,.88,iron)
      f.box(x,2.12,6.49,6.25,.077,.089,iron)
    })
    solid(x,6.28,2.26,5.14,6.5)
  }
  if(id==='bodan'||id==='metall') {
    steps(x,width-.5,5)
    if(id==='bodan') {
      // Die Schilder sitzen auf der Vorderkante der 83 cm tiefen Pfeiler.
      label(width-3.93,.83,4.07,6.2,1.07,'BODAN','#e6e0d4','#292728','bold 78px Georgia')
      sign(site,edges[0],4.42,.83,4.05,6.68,1.04,'BODAN','#e6e0d4','#292728','bold 78px Georgia')
    }
  }
  if(id==='swisscom') {
    label(width*.18,1.61,4.07,5.85,.93,'swisscom','#867b72')
    label(width*.81,1.61,4.07,6.78,.91,'RAIFFEISEN','#c7b6a2','#c8252e')
    solid(x,width,1.46,3.31,4.94)
    details.push(f=>{
      f.box(x,.68,4.12,width,1.48,1.58,color)
      f.box(x,.71,3.39,width,1.52,.13,iron)
      for(let i=0;i<7;i++) f.box(i*width/6,.85,4.05,.16,1.44,1.79,0x9c9187)
      f.foliage(width*.18+3.37,1.49,4.1,.41,.44,.33,0x3974aa)
      f.foliage(width*.18+3.23,1.57,4.23,.29,.32,.28,0xbe343b)
    })
  }
  if(id==='neptun') label(x,1.51,3.32,5.58,.72,'RAIFFEISEN','#473c39','#fd6755')
  if(id==='ciao') {
    steps(x,3.3,3)
    label(x,1.77,3.4,4.35,.87,'CIAO CIAO','#2e3032')
    for(const k of [-1,1]) solid(x+k*width*.34,width*.31,1.6,0,1.11)
    details.push((f,lod)=>{
      for(const k of [-1,1]) {
        const a=x+k*width*.34
        f.box(a,.77,.51,width*.31,1.61,1.04,0x5c5954)
        if(!lod) for(let i=0;i<6;i++) f.face(a,1.591,.12+i*.16,width*.31,.026,0xa29689)
        for(let j=-1;j<=1;j++) {
          f.pole(a+j*.85,1.16,1.23,.28,.37,0x9b6652)
          f.foliage(a+j*.85,1.16,1.66,.44,.52,.41,green)
        }
      }
    })
  }
  if(id==='rundeEcke') {
    label(x,1.67,3.06,6.4,.64,'Oeler + Beringer','#edeee6','#273738','bold 66px Arial')
    details.push(f=>{
      f.box(x,1.03,3.31,width,1.17,1.26,white)
      for(let i=0;i<8;i++) {
        const pt=(j,h)=>[-1.61*Math.sin(j*Math.PI/16),1.61*Math.cos(j*Math.PI/16),h]
        sheet(f,[pt(i,0),pt(i+1,0),pt(i+1,2.7),pt(i,2.7)],glass)
        sheet(f,[pt(i,2.7),pt(i+1,2.7),pt(i+1,3.94),pt(i,3.94)],white)
        f.pole(...pt(i,1.35),.044,2.7,zinc)
      }
      f.box(-.78,-4.93,3.31,1.65,9.95,1.26,white)
      f.box(-.76,-4.93,1.35,1.59,9.95,2.7,glass)
      f.box(x,.76,1.35,width,1.59,2.7,glass)
      for(let i=0;i<6;i++) {
        const u=width/6
        f.box(i*u,1.56,1.33,.094,.18,2.66,white)
        f.face((i+.5)*u,1.57,1.35,u-.09,2.65,glass,true)
        f.face((i+.5)*u,1.61,.43,u-.09,.19,stone)
        f.face((i+.5)*u,1.61,2.28,u-.09,.068,white)
        f.box(-1.58,-(i+.5)*1.62,1.32,.123,.087,2.65,white)
      }
    })
    solid(x,width,1.62,0,3.94)
    site.solids.push({p:front.rect(-.78,-4.25,1.63,11.42),top:3.94})
  }
  if(['sonnenweg','blumen','neptun','ciao','ciaoAnbau','terrasse','efeu','markt','westLaden'].includes(id)) {
    const planted=id==='blumen'||id==='sonnenweg',d=id==='ciao'?1.76:1.49
    solid(x,width,d,2.93,planted?4.84:3.84)
    details.push((f,lod)=>{
      f.box(x,d/2,3.15,width,d,.39,iron)
      f.box(x,d-.08,3.39,width,.16,.29,id==='neptun'?0x66564e:zinc)
      if(planted) {
        f.box(x,.61,4.15,width,1.37,1.18,0x8e927a)
        if(lod<2) for(let u=.56;u<width;u+=.82)
          f.foliage(u,1.28,4.72,.58,.31+.18*Math.sin(u*3),.42,u%3<1?0x899440:green)
      }
    })
  }
  if(id==='efeu') details.push((f,lod)=>{
    for(let j=0;j<(lod===2?8:lod?22:58);j++) {
      const a=x+Math.sin(j*2.399)*width*.47
      f.foliage(a,.65,4.14+(j*1.39)%6.64,.82,1.21,.86,[0x527636,0x78983e,0x3c622e][j%3])
    }
  })
  if(id==='neptun') {
    sign(site,edges[5],5,1.5,3.33,5.8,.79,'RAIFFEISEN','#473c39','#fd6755')
    site.solids.push({p:edges[5].rect(5,.74,10,1.48),base:2.94,top:3.67})
  }
  if(type==='wohnen'||type==='block') {
    const pitch=width/Math.round(width/3.75)
    for(const u of [pitch/2,width-pitch/2]) solid(u,pitch,1.82,2.85,h)
  }
  if(['backstein','traube','cafe','terrasse','ornament'].includes(id)) solid(x,width,id==='traube'?3.17:1.78,2.47,3.2)

  return function* (b,house,lod) {
    const start=b.positions.length
    b.prism(p,base,h,color,slate)
    b.plasterFrom(start)
    if(depth) roof(front.draw(b),width,depth,h,site.top,id,color,lod)
    else b.prism(p,h,h+.16,zinc,slate)
    yield
    for(const [i,e] of edges.entries()) {
      const w=e.length,main=i===edge
      if(w<2.24||(!main&&lod===2&&type!=='turm')) continue
      const f=e.draw(b)
      const featured=main||id==='bodan'&&(i===0||i>=7)||id==='blumen'&&i===10||id==='neptun'&&i===5||id==='swisscom'&&i===1||
        id==='metall'&&i===9||id==='arkade'&&i===6||id==='restauration'&&i===5
      if(!featured) {
        if(w<4.5||type==='dach'||type==='keramik'||type==='hof'&&w<8) continue
        if(type==='turm'||type==='band') modern(f,w,h,style,lod,false,false)
        else if((id==='zollWest'||id==='zollOst'||id==='saeulen'||id==='villa'||id==='palais'||id==='gartenSued'||id==='ornament'||id==='rundeEcke')&&w>7)
          historic(f,w,h,style.floors,style,lod,false)
        else {
          const n=Math.floor(w/3.89)
          for(let k=0;k<n;k++) for(let j=0;j<style.floors;j++)
            pane(f,(k+.5)*w/n,0,base+(j+.54)*(h-base)/style.floors,1.62,1.62,false,white)
        }
        yield
        continue
      }
      const store=['laden','raster','keramik','band'].includes(type)||id==='glasbalkone'
      if(store&&id!=='swisscom'&&id!=='storen') shops(f,w,style,lod)
      if(type==='alt'||type==='palais'||type==='zoll'||type==='laden'&&style.floors>1&&depth)
        historic(f,w,h,style.floors,style,lod,store)
      else if(style.floors>1||type==='attika') modern(f,w,h,style,lod,true,store)
      if(id==='neptun'&&i===5) f.box(5,.71,3.3,10,1.45,.69,iron)
      if(id==='swisscom'&&i===1) shops(f,w,style,lod)
      if(main) for(const draw of details) draw(f,lod)
      yield
    }
  }
}

export function hauptFacades(buildings,project,axis) {
  const specs=new Map(plots.map(([x,z,n,h,...spec])=>[[...project([x,z]),n,h].join(),spec]))
  for(const house of buildings) {
    if(house.site||house.frontage||house.v) continue
    const {p,h:height}=house,spec=specs.get([...p[0],p.length,height].join())
    if(!spec) continue
    const [id,edge,floors,h,color,type,depth,shutters]=spec
    const site={id,street:'Hauptstrasse',top:depth?Math.max(id==='zollhaus'?10.84:height,h+2.36):h+.16,solids:[],labels:[]}
    const base=type==='attika'?({attika:14.4,buero:19.88,technik:22.46})[id]:-.04
    if(base>0) site.base=base
    site.draw=type==='dach'?customs(site,p,axis):model(site,p,{id,edge,floors,h,color,type,depth,shutters,base})
    site.extent=p.concat(...site.solids.map(s=>s.p),site.footprint??[])
    house.frontage=site
  }
}
