import { PlaneGeometry, MeshLambertMaterial, DoubleSide } from 'three'
import { elevation } from './landmarks.js'
import { board } from './bahnhofFacades.js'
import { sheet } from './hauptFacades.js'
import { instances } from './kreiselDetails.js'
import { trafficSign } from './loewenStreet.js'

const iron=0x383638,zinc=0x898f91,white=0xf6f4e8,wood=0x986942,yellow=0xffce40

// Die Glasscheiben teilen eine Instanzgruppe je Unterstand. placeDetails
// setzt ihre Mittelpunkte auf das Gelände, der Abschnitt gibt sie wieder frei.
function glazing(parent,lod,e) {
  if(lod===2) return
  const material=new MeshLambertMaterial({color:0x90b8bf,side:DoubleSide,transparent:true,opacity:.23,depthWrite:false})
  const [x,z]=e.point(0,0),[u,v]=e.point(1,0)
  const yaw=-Math.atan2(v-z,u-x)
  instances(parent,'Karussell · Wartehäuschen',new PlaneGeometry(),material,5,(pose,i)=>{
    const side=i>=3
    const [a,b]=side?e.point(i===3?-2.86:2.86,0):e.point(1.91*(i-1),-.72)
    pose.position.set(a,1.19,b)
    pose.scale.set(side?1.43:1.91,1.91,1)
    pose.rotation.y=yaw+(side?Math.PI/2:0)
  })
}

function schedule(c) {
  c.fillStyle='#f7f7f1'
  c.fillRect(0,0,512,96)
  c.fillStyle='#17618e'
  c.fillRect(0,0,512,15)
  c.fillStyle='#adb6b7'
  for(let j=0;j<3;j++) for(let i=0;i<15;i++) c.fillRect(18+j*164,21+i*4.4,143,2)
  c.fillStyle='#edc550'
  c.fillRect(18,21,34,63)
}

// Nur die auf den Aufnahmen sichtbaren Haltestellen. Keine neue Linie,
// Halteposition oder zusätzliche Buslogik.
export function schuetzenStops({at,across,plot,object,owner,line}) {
  for(const [x,k] of [[544,-1],[534,1]]) {
    const d=k*5.81
    const e=elevation(at(x,d),at(x+k,d))
    const cell=owner(...at(x,d))
    cell.details??=[]
    cell.details.push((mesh,lod)=>glazing(mesh,lod,e))
    plot({p:e.rect(0,.38,13.6,3.59),color:'#b0a99e',roadway:false})
    const item=object(e,0,0,0,(f,lod)=>{
      // Drei gekoppelte Giebel mit dunklem Stirnprofil.
      for(let i=0;i<6;i++) {
        const a=i*.98-2.94,b=a+.98,h=i%2?2.72:2.32,t=5.04-h
        sheet(f,[[a,-.86,h],[a,.91,h],[b,.91,t],[b,-.86,t]],0xcac4b6)
        for(const v of [-.86,.91])
          sheet(f,[[a,v,h],[b,v,t],[b,v,t-.13],[a,v,h-.13]],iron)
      }
      for(const j of [-1,1]) {
        const v=j*.72
        f.box(0,v,2.2,5.82,.081,.1,iron)
        for(const u of [-2.86,2.86]) f.box(u,v,1.12,.082,.082,2.31,iron)
        f.box(j*2.86,0,.21,.058,1.48,.068,iron)
      }
      f.box(0,-.72,.21,5.79,.064,.068,iron)
      for(const j of [-1,1]) {
        f.box(j*.955,-.72,1.12,.07,.07,2.28,iron)
        f.box(j*1.44,-.37,.23,.1,.43,.49,iron)
      }
      f.box(0,-.39,.47,3.83,.49,.082,wood)
      f.box(0,-.62,.8,3.83,.073,.22,wood)
      if(lod===2) return
      f.box(0,-.63,1.54,3.65,.064,1.09,white)
      f.face(0,-.588,1.54,3.51,.98,k>0?0x41352e:0xdac581)
      for(let i=0;i<3;i++) {
        f.oval(.2+.48*i,-.564,1.52+(i%2)*.18,.36,.29,.044,i===1?0xf3b650:0xc27032)
        f.face(-.93,-.567,1.77-i*.157,1.08-i*.08,.055,white)
      }
      if(!lod) for(const j of [-1,1]) f.box(0,-.39+j*.12,.514,3.83,.013,.008,0x6a4c33)
    })
    item.solids.push({p:e.rect(0,-.72,5.78,.08),top:2.21},
      {p:e.rect(0,-.39,3.83,.51),top:.55},{p:e.rect(0,0,5.88,1.8),base:2.15,top:2.72})
    for(const j of [-1,1]) item.solids.push({p:e.rect(j*2.86,0,.076,1.52),top:2.25})
    const stop=across(x+3.92*k,4.79*k,-k)
    object(stop,.13,.13,2.94,f=>f.pole(0,0,1.47,.054,2.95,zinc))
    const sign=board(stop,0,0,2.65,.99,.49,'Karussell','#165a7e','#fff')
    const times=board(stop,0,0,1.45,.51,.82,'Fahrplan')
    times.labels[0].paint=schedule
    owner(sign.x,sign.z).signs.push(sign,times)
    for(let j=-3;j<3;j++) line(e.point(j*2,j%2?5:2.87),e.point((j+1)*2,j%2?2.87:5),.135,yellow)
  }
}

function encounter(c) {
  c.fillStyle='#fffef7'
  c.fillRect(0,0,512,96)
  c.fillStyle='#373736'
  c.textAlign='center'
  c.font='bold 25px Arial'
  c.fillText('ZONE',256,22)
  c.fillStyle='#164e89'
  c.fillRect(56,29,400,60)
  c.fillStyle='white'
  c.fillRect(156,53,94,17)
  c.fillRect(171,46,63,10)
  c.fillRect(275,47,43,24)
  c.strokeStyle='white'
  c.lineWidth=5
  c.stroke(new Path2D('M264 47 L296 37 L328 47 M112 52 L112 64 L85 79 M112 64 L131 81 M83 56 L112 52 L137 56'))
  c.fillRect(103,40,16,8)
  c.fillStyle='#ba3932'
  c.beginPath()
  c.ellipse(392,70,70,19,0,0,2*Math.PI)
  c.fill()
  c.fillStyle='white'
  c.beginPath()
  c.ellipse(392,70,59,16,0,0,2*Math.PI)
  c.fill()
  c.fillStyle='#21252b'
  c.font='bold 24px Arial'
  c.fillText('20',392,78)
}

export function streetFurniture({object,across,owner,along}) {
  // Schlanke Tellerleuchten beim Einkauf, Bogenleuchten im Wohnquartier.
  for(const [x,d] of [[668,-3.39],[657,3.52],[646,-3.47],[635,-3.41],[622,3.54],
    [612,-4.76],[591,4.84],[560,3.59],[526,-4.86],[489,3.58],[454,-3.59],
    [421,3.58],[390,-3.56],[370,3.57],[337,-3.59],[306,3.59],[266,-3.52],
    [232,3.54],[208,-3.59],[181,3.57],[161,-3.58],[115,-6.18],[95,-6.18],
    [72,-6.19],[20.8,3.56],[-19,3.54],[-39,-3.52]]) {
    const urban=x>600,modern=x<140
    const h=urban?4.74:modern?6.24:6.5
    const e=across(x,d,-Math.sign(d))
    object(e,.16,.16,h,(f,lod)=>{
      f.pole(0,0,h/2,.071,h,urban?iron:zinc)
      if(lod===2) return
      if(urban) {
        f.pole(0,0,h,.47,.073,zinc)
        f.pole(0,0,h-.09,.32,.105,white)
        f.pole(0,0,h-.26,.159,.27,iron)
      } else {
        if(!modern) for(let i=0;i<4;i++) {
          const a=(i+.5)*Math.PI/8
          f.box(1-Math.cos(a),0,h+Math.sin(a),.092,.088,.414,zinc,a)
        }
        const y=modern?h:h+1
        f.box(.83,0,y,modern?1.78:0.14,.112,.094,zinc)
        f.box(1.43,0,y,.91,.33,.149,iron)
        f.box(1.46,0,y-.09,.74,.26,.049,white)
      }
    })
  }
  for(const [x,d] of [[296.6,-4.85],[279,4.85]])
    object(across(x,d,-Math.sign(d)),.17,.17,3.24,(f,lod)=>trafficSign(f,lod,'ring',true))
  for(const [x,d] of [[570.48,3.58],[458.4,-3.57],[365.6,3.6]]) {
    const e=across(x,d,1)
    object(e,.14,.14,2.93,(f,lod)=>{
      f.pole(0,0,1.43,.059,2.86,zinc)
      if(lod===2) return
      f.box(0,0,2.48,.78,.08,.78,0x23588f)
      for(const k of [-1,1]) {
        sheet(f,[[-.335,.048*k,2.18],[0,.048*k,2.8],[.335,.048*k,2.18]],white)
        f.box(0,.061*k,2.46,.078,.018,.15,iron,.12)
        f.box(0,.062*k,2.57,.066,.019,.061,iron)
        for(const j of [-1,1]) f.box(.047*j,.063*k,2.33,.036,.022,.154,iron,j*.54)
      }
    })
  }
  for(const [x,d] of [[553,4.7],[473,4.78],[402,4.71],[367,4.72],[217,4.72],[157,4.77]]) {
    const e=across(x,d)
    object(e,.15,.15,2.81,(f,lod)=>{
      f.pole(0,0,1.39,.055,2.8,zinc)
      if(lod===2) return
      for(const [r,v,color] of [[.339,.06,0xb63435],[.272,.074,0x245186]]) {
        const pt=i=>[r*Math.cos(i*Math.PI/8),v,2.44+r*Math.sin(i*Math.PI/8)]
        for(let i=0;i<16;i++) sheet(f,[pt(i),pt(i+1),[0,v,2.44]],color)
      }
      f.box(0,.087,2.44,.56,.015,.061,0xb63435,.8)
    })
  }
  const sign=across(602,-4.84,-1)
  object(sign,.65,.54,3.32,f=>{
    f.box(0,0,.24,.65,.54,.53,0xb6afa4)
    f.pole(0,0,1.7,.064,3.35,zinc)
    f.box(0,0,1.05,1,.075,.29,white)
    for(let i=-1;i<=1;i++) for(const k of [-1,1]) f.box(.31*i,.052,1.05+k*.063,.2,.018,.068,iron,k*.69)
  })
  const zone=board(sign,0,0,1.84,1.03,.82,'Begegnungszone')
  zone.labels[0].paint=encounter
  owner(zone.x,zone.z).signs.push(zone)
  // Auf die bestehenden Vortrittszähne und den Wegweiser am Westende ausrichten.
  object(across(-46.3,-4.87),.14,.14,2.95,(f,lod)=>{
    f.pole(0,0,1.46,.055,2.93,zinc)
    if(lod===2) return
    for(const [r,v,c] of [[.53,.056,0xb02f28],[.397,.08,white]])
      sheet(f,[[-r,v,2.61+r*.55],[r,v,2.61+r*.55],[0,v,2.61-r*1.13]],c)
  })
  const e=along(-30,-4.83)
  object(e,.18,.18,2.62,f=>f.pole(0,0,1.31,.062,2.62,zinc))
  const exit=board(across(-30,-4.83),0,0,2.42,.76,.65,'Zone 30')
  exit.labels[0].paint=c=>{
    c.fillStyle='#f6f6ef'
    c.fillRect(0,0,512,96)
    c.fillStyle='#555655'
    c.font='bold 32px Arial'
    c.textAlign='center'
    c.fillText('ZONE',256,33)
    c.font='bold 54px Arial'
    c.fillText('30',256,84)
    c.strokeStyle='#31353a'
    c.lineWidth=8
    for(let i=0;i<4;i++) c.stroke(new Path2D('M'+(70+i*29)+' 93 L'+(388+i*29)+' 3'))
  }
  owner(exit.x,exit.z).signs.push(exit)
}
