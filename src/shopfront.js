import * as T from 'three'
import { canvasTexture } from './geometry.js'
import { fadeSunShadows } from './shadowFade.js'

const blue=0x0056b5,steel=0x566273,white=0xf5f6f7,ink=0x152739

function shopBand() {
  return canvasTexture(2048,128,ctx=>{
    ctx.fillStyle='#797773'
    ctx.fillRect(0,0,2048,128)
    ctx.fillStyle='#ffffff'
    ctx.font='bold 62px Arial'
    ctx.fillText('Your Favorite Shop',79,87)
    ctx.fillStyle='#fa263f'
    ctx.font='900 141px Arial'
    ctx.fillText('avec',1650,100,338)
  })
}

function freezerArt(blueBox) {
  return canvasTexture(320,176,ctx=>{
    ctx.fillStyle=blueBox?'#135399':'#faf4de'
    ctx.fillRect(0,0,320,176)
    ctx.fillStyle=blueBox?'#ffce65':'#8a4432'
    ctx.font='italic bold 46px Georgia'
    ctx.fillText(blueBox?'Eis':'Glacé',16,73)
    ctx.font='bold 18px Arial'
    ctx.fillText('G E N U S S',18,105)
    for(let j=0;j<2;j++) {
      const x=191+j*74,y=64+j*21
      ctx.fillStyle='#d38a42'
      ctx.beginPath()
      ctx.moveTo(x-34,y)
      ctx.lineTo(x+32,y)
      ctx.lineTo(x-4,y+84)
      ctx.fill()
      for(const r of [34,22]){
        ctx.beginPath()
        ctx.arc(x,y+8-r/2,r,0,7)
        ctx.fillStyle=(j===0?['#ee8274','#ffac93']:['#613a31','#8f5941'])[r===34?0:1]
        ctx.fill()
      }
    }
  })
}

function advert(scene) {
  const image=document.createElement('img')
  const map=new T.Texture(image)
  map.colorSpace=T.SRGBColorSpace
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.anisotropy=16 // Three.js begrenzt auf das Maximum des Geräts.

  // Mattes Papier im Schatten des Vordachs. Nur den Druck lokal aufhellen.
  const paper=new T.MeshLambertMaterial({map})
  paper.color.setScalar(2.4)
  paper.onBeforeCompile=fadeSunShadows
  const width=.813
  const poster=new T.Mesh(new T.PlaneGeometry(width,width*2304/1728),paper)
  poster.position.set(-1.853,1.315,.997)
  poster.receiveShadow=true
  poster.visible=false
  scene.add(poster)
  image.onload=()=>{
    map.needsUpdate=true
    poster.visible=true
  }
  image.src=new URL('./avec-januar-2027.jpg',import.meta.url).href
}

function kiosk() {
  return canvasTexture(320,512,ctx=>{
    ctx.fillStyle='#6aaddf'
    ctx.fillRect(0,0,320,512)
    ctx.fillStyle='#f5f2ef'
    ctx.fillRect(16,18,193,334)
    ctx.fillStyle='#e92140'
    ctx.font='bold 88px Arial'
    ctx.fillText('k',236,87)
    ctx.font='bold 44px Arial'
    ctx.fillText('k',25,402)
    ctx.fillStyle='white'
    ctx.fillText('kiosk',51,402)
    for(let i=0;i<5;i++) for(let j=0;j<8;j++){
      ctx.fillStyle=['#ac404b','#195db8','#dba036','#4ba8a1','#523e65','#bb6240','#84b847'][(i+j*4)%7]
      ctx.fillRect(24+36*i,27+40*j,31,34)
      ctx.fillStyle='#fff2dc'
      ctx.fillRect(27+36*i,32+40*j,23,5)
      ctx.fillRect(27+36*i,50+40*j,13,4)
    }
    ctx.fillStyle='#1c3355'
    ctx.fillRect(0,420,320,92)
    ctx.fillRect(232,167,60,84)
    ctx.fillStyle='#b4dcdd'
    ctx.fillRect(239,174,46,32)
    for(let i=0;i<3;i++) for(let j=0;j<3;j++) ctx.fillRect(241+i*15,213+j*12,10,7)
    ctx.fillStyle='#f6f4ef'
    ctx.fillRect(34,427,167,78)
    ctx.fillStyle='#141e30'
    ctx.fillRect(44,433,147,56)
  })
}

export function shopfront(scene,b,world,sign,label) {
  const box=b.box.bind(b),trim=0xbc2432,frame=0x23242a,metal=0xb1b6b6
  const glass=new T.MeshBasicMaterial({color:0x7293a6,transparent:true,opacity:.19,
    depthWrite:false,side:T.DoubleSide})
  function pane(left,right) {
    const sheet=new T.Mesh(new T.PlaneGeometry(right-left,2.43),glass)
    sheet.position.set((left+right)/2,1.485,0)
    scene.add(sheet)
    const x=(left+right)/2,w=right-left
    box(x,.13,0,w,.26,.18,frame)
    box(x,.31,0,w,.09,.2,trim)
    box(x,2.69,0,w,.12,.2,trim)
    for(const edge of [left,right]) box(edge+(edge===left?.025:-.025),1.48,0,.05,2.44,.2,trim)
  }
  // Sturz und zurückgeschobene Schiebetürflügel. 2,5 m lichte Öffnung.
  box(0,3.465,0,18.74,1.43,.33,white)
  world.box(0,0,18.74,.33,4.18,2.75)
  box(-3.49,2.87,.128,11.68,.24,.13,frame)
  box(0,2.806,.227,2.75,.112,.091,frame)
  box(0,2.82,.288,.32,.091,.054,ink)
  box(-3.31,3.763,.216,12.12,.782,.164,0x817e79)
  sign(-3.31,3.763,.308,12.12,.775,shopBand())
  box(6.06,3.763,.216,6.62,.782,.164,blue)
  box(0,3.338,.23,18.74,.067,.187,white)
  for(const x of [-8.77,-4.43,-.35,8.84]) {
    box(x,3.2,.218,.14,.13,.18,metal)
    box(x,3.135,.348,.204,.135,.235,x===-.35?frame:white)
    box(x,3.132,.473,.143,.082,.025,ink)
  }
  for(const [left,right] of [[-9.35,-6.97],[-6.97,-4.66],[-4.66,-2.35],[-2.35,-1.25],[1.25,2.35]])
    pane(left,right)
  world.box(-5.3,0,8.1,.2,2.75,0,true)
  world.box(1.8,0,1.1,.2,2.75,0,true)
  for(const side of [-1,1]) {
    box(side*1.28,1.375,.117,.06,2.75,.086,frame)
    box(side*1.31,1.34,.165,.041,.48,.044,metal)
    box(side*1.8,.152,.111,1.09,.11,.04,0x121720)
  }
  box(5.85,1.375,0,7,2.75,.32,white)
  world.box(5.85,0,7,.32,2.75)
  box(5.85,.1,.17,7,.2,.035,0x737477)
  box(3.94,1.926,.194,1.87,1.194,.08,steel)
  box(3.94,1.926,.241,1.72,1.05,.035,0x95a7ac)
  for(let k=-5;k<=5;k++) box(3.94+k*.15,1.926,.27,.026,1.09,.033,frame)
  for(const [x,w] of [[6.21,.93],[7.98,1.6]]) {
    box(x,1.27,.197,w,2.54,.095,0x48494a)
    box(x,1.219,.246,w-.127,2.438,.046,0x2a2b2d)
    box(x-w*.34,1.1,.32,.045,.28,.104,metal)
    box(x,1.68,.278,.231,.078,.023,white)
    if(w>1) for(let k=0;k<4;k++) box(x,2.14+.07*k,.279,w-.24,.043,.026,0x151618)
    else box(x,2.06,.277,.29,.46,.023,ink)
    world.box(x,.237,w,.154,2.54)
  }

  // Linke Auslage. Die geneigten Klappen sitzen auf einem keilförmigen Korpus.
  const lidGeometry=new T.PlaneGeometry(.645,.82)
  const lid=lidGeometry.toNonIndexed().rotateX(-.378)
  lidGeometry.dispose()
  for(const x of [-8.8,-8.04]) {
    const side=[[.18,0],[1.1,0],[1.1,.53],[.73,1.46],[.18,1.46]]
    const points=[-.372,.372].flatMap(dx=>side.map(([z,y])=>[x+dx,y,z]))
    b.triangles(points,[0,1,2,0,2,3,0,3,4, 5,7,6,5,8,7,5,9,8],0xd6d7d0)
    b.triangles(points,[1,6,7,1,7,2,2,7,8,2,8,3,3,8,9,3,9,4,4,9,5,4,5,0],white)
    b.shape(lid,x,1,.93,1,1,1,0x91999e)
    box(x+.232,.92,1.005,.04,.16,.07,ink)
  }
  lid.dispose()
  world.box(-8.42,.64,1.51,.92,1.46)
  sign(-8.42,.282,1.11,1.385,.32,label('EISWÜRFEL','#ebece6','#525659'))
  for(let i=0;i<3;i++) {
    const x=-7.19+i*.857
    box(x,.76,.454,.85,1.52,.48,0x34383a)
    for(const d of [-1,1]) box(x+d*.397,.756,.71,.052,1.512,.755,metal)
    for(let j=0;j<=3;j++) {
      const y=.17+j*.44
      box(x,y,.71,.76,.054,.78,metal)
      if(j===3) break
      for(let k=-2;k<=2;k++) {
        const u=x+.143*k,color=[0xaabec2,0x4c6676,0x448269,0xaa493e][(j+i*2)%4]
        b.pole(u,y+.18,.944,.064,.31,color)
        b.face(u,y+.189,1.01,.118,.1,i?0xf2dfba:0x5094bb)
        box(u,y+.355,.944,.058,.048,.058,blue)
      }
    }
    world.box(x,.65,.85,.93,1.52)
  }
  for(const [x,w,first] of [[-4.29,1.47,true],[-2.935,1.15,false]]) {
    box(x,.462,.681,w,.924,.88,first?blue:white)
    box(x,.957,.68,w+.021,.086,.908,frame)
    for(const s of [-1,1]) box(x+s*w*.236,1.003,.68,w*.427,.022,.783,0xa7b1b0)
    sign(x,.493,1.133,w-.035,.76,freezerArt(first))
    world.box(x,.68,w+.021,.908,1.014)
  }
  for(const s of [-1,1]) {
    box(-1.853+s*.357,.244,.89,.058,.488,.06,frame)
    box(-1.853+s*.357,.04,.89,.116,.08,.584,frame)
  }
  box(-1.853,1.315,.89,.903,1.95,.192,frame)
  advert(scene)
  world.box(-1.853,.89,.903,.2,2.29)
  world.box(-1.853,.89,.833,.584,.08)

  // Automat neben der Tür mit Ausgabefach, Kartenleser und Metallbehälter.
  box(3.62,1.056,.665,1.262,2.112,.84,0x3b79b9)
  box(3.62,2.11,.684,1.315,.072,.899,ink)
  sign(3.62,1.068,1.096,1.238,1.975,kiosk())
  box(4.001,1.048,1.129,.14,.077,.084,frame)
  box(3.458,.158,1.14,.686,.044,.131,metal)
  world.box(3.62,.721,1.31,.971,2.146)
  box(4.752,.452,.764,.614,.904,.605,0x939794)
  box(4.752,1.036,.537,.606,.334,.088,metal)
  box(4.752,.911,.81,.631,.054,.545,0xc0c1bb)
  world.box(4.752,.764,.631,.64,1.203)
}
