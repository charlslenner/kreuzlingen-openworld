import { tyreEdge } from './kerbProfile.js'
import { elevation } from './landmarks.js'
import { nationalGardens } from './nationalGardens.js'
import { trafficSign } from './loewenStreet.js'
import { board } from './bahnhofFacades.js'

const white=0xf5f1e3,yellow=0xffcf34,blue=0x498bd6,kerbstone=0xbab8ad
const paving='#b6b1a8',asphalt='#73716e',parking='#85817a',green='#8e9c57'
const bays=[
  // südliches Ende, nördliches Ende, Strassenseite
  [383,355,1],[351,321,-1],[328,292,1],[310,296,-1],[267,243,1],
  [21,-12,1],[-17,-26,1]
]
const crossings=[289,140]
const openings=[
  // Durchgehende Einfahrten, Einmündungen und abgesenkte Querungen.
  [400,387,-1],[386,379,1],[349,341,1],[321,306,-1],[293,275,-1],[285,271,1],
  [244,236,-1],[233,225,1],[211,199,-1],[228,205,1],[184,178,-1],
  [161,140,0],[119,103,-1],[115,107,1],[92,78,-1],[84,78,1],[70,63,1],
  [54,48,1],[35,17,-1],[31,22,1],[17,9,-1],[-6,-20,-1],[-30,-38,1],
  [-32,-41,-1],[-58,-130,1],[-67,-82,-1],[-84,-130,-1]
]
function halfWidth(u) {
  if(u>386) return 3.22
  if(u>290) return 3.16
  if(u>155) return 2.99
  if(u>26) return 2.81
  if(u> -105) return 2.94
  return 3.16
}

export function nationalStreet(axis,owner,emit,plot,legend) {
  const {at,centre}=axis
  function object(e,w,d,h,draw) {
    const cell=owner(...e.point(0,0))
    cell.streetObjects??=[]
    cell.streetObjects.push({
      draw:(b,lod)=>draw(e.draw(b),lod),
      solids:h?[{p:e.rect(0,0,w,d),top:h}]:[]
    })
  }
  const along=(u,d)=>elevation(at(u,d),at(u-1,d))
  const across=(u,d,dir=1)=>elevation(at(u,d),at(u,d+dir))
  function line([x,z],[a,b],width=.115,color=white) {
    const length=Math.hypot(a-x,b-z)
    emit({x:(x+a)/2,z:(z+b)/2,ux:(a-x)/length,uz:(b-z)/length,length,width,color})
  }
  // Farbflächen im vorhandenen Geländenetz. Kurze Teilstücke begrenzen
  // die Arbeit pro Kachel und lassen die Biegung beim Bahnhof durchlaufen.
  function band(a,b,left,right,color,roadway=false) {
    function edge(d,start,end) {
      const n=Math.ceil((start-end)/2)
      return Array.from({length:n+1},(_,i)=>{
        const u=start+(end-start)*i/n
        return at(u,typeof d==='function'?d(u):d)
      })
    }
    for(let u=a;u>b;u-=32) {
      const end=Math.max(u-32,b)
      plot({p:edge(left,u,end).concat(edge(right,u,end).reverse()),color,roadway})
    }
  }
  // Gärten und befestigte Flächen vor den Häusern, von Süden nach Norden.
  for(const [a,b,l,r,c] of [
    [428,401,-22,-3,paving],[416,339,-8.6,11,paving],[363,318,-14,-5.5,'#738542'],[338,287,5.1,12,green],
    [310,288,-13,-4.4,'#a6a062'],[291,272,-36,-5,parking],[286,256,5,22,parking],
    [273,209,-12,-4,green],[239,205,4,13,parking],[200,159,-15,18,green],
    [144,84,-37,8,green],[143,91,-34,-7.2,'#b7ad96'],[140,111,5,9,green],
    [110,26,4.4,11,'#9b9e5b'],[88,28,-36,-4.7,'#b8aa64'],[85,68,-25,-4.6,parking],
    [21,-58,4,11,green],[18,-32,-12,-5,parking],[-32,-68,-11,-4.6,green],
    [-59,-90,4.5,15,parking],[-78,-100,-10,-3,paving],[-86,-109,4.6,10,'#8e995d'],
    [-101,-131,-22,-3,parking],[-108,-128,4,17,parking],[-128,-148,-11,12,'#c1bdb2']
  ]) band(a,b,l,r,c)
  for(const [a,b,k] of openings) if(k&&a> -57&&a!==92&&a!==119) band(a,b,4*k,11*k,paving)
  band(117,105,-9,-4.3,'#b7ad96')
  band(84,77,-6,-2.8,parking)
  band(-81,-100,-8.14,-3,parking)
  band(-56,-72,4,13,parking)
  band(-60,-68,-9,-4.5,paving)
  band(318.5,315,5,12,paving)
  for(const [a,b,k] of bays) band(a,b,3*k,5.3*k,parking,true)
  // Das Trottoir wandert hinter die Längsparkplätze. Kein Randstein
  // vor einer Einfahrt, einer Seitenstrasse oder dem Fussgängerstreifen.
  for(const k of [-1,1]) {
    const park=u=>bays.some(([a,b,side])=>side===k&&u<=a&&u>=b)
    const edge=u=>k*(park(u)?5.33:halfWidth(u)+.04)
    const sidewalk=u=>edge(u)+k*(u< -129?5.25:u>285?2.07:u<143&&k===1?2.88:1.92)
    band(403,-146,k*2.15,sidewalk,paving)
    let previous
    for(let u=402;u>= -146;u--) {
      const mid=u-.5,d=edge(mid)
      const blocked=u===-146||openings.some(([a,b,s])=>(!s||s===k)&&mid<a&&mid>b)||
        crossings.some(z=>Math.abs(z-mid)<2.6)
      if(!blocked&&d===previous?.d&&u>previous.u-3) continue
      if(previous) kerb(at(previous.u,previous.d),at(u,previous.d))
      previous=blocked?null:{u,d}
    }
  }
  function kerb(a,b) {
    const profile=tyreEdge(owner,a,b,.017,.078,.162)
    const cell=owner(...a)
    cell.streetObjects??=[]
    cell.streetObjects.push({draw:(batch,lod)=>{if(lod<2) batch.wall(...profile,kerbstone)}})
  }
  band(405,-147,u=>-halfWidth(u),halfWidth,asphalt,true)

  // Die TLM-Knoten am Marktweg liegen um 5,61 m versetzt. Die
  // Einmündungen bis zur bestehenden Fahrbahnbreite aufweiten.
  for(const [z,side,dz,width] of [[393.09,-1,1.35,2.35],[313.68,-1,2.96,2.35],
    [283.21,-1,-.1,2.46],[277.6,1,-.63,2.78],[205.01,-1,.37,2.27],
    [24.56,-1,.93,2.41],[-72.88,-1,.88,2.3]]) {
    const e=elevation(at(z),at(z+dz,side*10))
    const edge=k=>[[1,width+1.8],[3,width+1.45],[4,width+.6],[5.5,width+.18],[8,width],[12,2.25]]
      .map(([s,d])=>e.point(s,d*k))
    plot({p:edge(-1).concat(edge(1).reverse()),color:asphalt,roadway:true})
    if(z===277.6||z===24.56) yieldLine(e,4.25,4)
    if(z===277.6) line(e.point(4.8,0),e.point(9.3,0))
  }
  function yieldLine(e,s,n) {
    for(let i=0;i<n;i++) {
      const d=.41+i*.67
      emit({p:[e.point(s,d-.27),e.point(s,d+.27),e.point(s+.57,d)],color:white})
    }
  }
  const radial=(a,r)=>[centre[0]+Math.cos(a)*r,centre[1]+Math.sin(a)*r]
  const disk=r=>Array.from({length:40},(_,i)=>radial(i*Math.PI/20,r))
  plot({p:disk(8.8),color:paving,roadway:false})
  plot({p:disk(6.55),color:asphalt,roadway:true})
  plot({p:disk(2.04),color:'#817f77',roadway:true})
  for(let i=0;i<32;i++) line(radial(i*Math.PI/16,2.11),radial((i+1)*Math.PI/16,2.11),.146)
  for(const [u,d] of [[163,0],[139,0],[150.17,12],[151.59,-12]]) {
    const e=elevation(centre,at(u,d))
    const side=k=>[[3,5.7],[4.6,4.55],[5.3,3.87],[6.25,3.28],[7.7,3.01],[10.5,Math.abs(d)>5?2.25:2.98]]
      .map(([s,v])=>e.point(s,k*v))
    plot({p:side(-1).concat(side(1).reverse()),color:asphalt,roadway:true})
    for(const k of [-1,1]) {
      const p=side(k)
      for(let i=2;i<p.length-(u===139?1:0);i++) kerb(p[i-1],p[i])
    }
    yieldLine(e,6.21,5)
    for(let i=0;i<4;i++) line(e.point(6.27,-.4-i*.86),e.point(6.27,-.77-i*.86),.22)
    if(u!==139) line(e.point(6.34,0),e.point(10.87,0),.14)
  }
  // Blaue Zone und Privatplätze. Kein durchgehender Mittelstrich.
  for(const [a,b,k] of bays) {
    const count=Math.floor((a-b)/5.85)
    for(let i=0;i<=count;i++) {
      const u=a-i*(a-b)/count
      line(at(u,3.13*k),at(u,(i&&i<count?3.86:5.22)*k),.105,blue)
      if(i<count) line(at(u,3.13*k),at(u-(a-b)/count,3.13*k),.105,blue)
    }
  }
  for(const [a,n,d,depth,c] of [[84,6,-6.2,-4.8,yellow],[84,6,-21,4.8,yellow],
    [136,9,-31,4.8,white],[134,7,-8,-4.8,white],[-62,3,4.13,5,blue],
    [-86,5,-3.08,-4.65,blue],[-109,4,-14,-4.65,yellow]]) {
    for(let i=0;i<=n;i++) line(at(a-2.5*i,d),at(a-2.5*i,d+depth),.11,c)
    if(c===blue) for(let i=0;i<n;i++) line(at(a-2.5*i,d),at(a-2.5*(i+1),d),.11,c)
  }
  for(const u of crossings) {
    for(let i=-2.5;i<=2.5;i++) line(at(u-1.83,.93*i),at(u+1.83,.93*i),.51,yellow)
  }
  for(const u of [383,18,-101]) legend('30',at(u,1.43),at(u-2,1.43))
  for(const u of [95,94.12,93.24]) line(at(u,-2.72),at(u,-.25),.24)
  for(let i=0;i<5;i++) line(at(20+i*1.22,-3),at(20.55+i*1.22,-3),.19)

  function sign(u,d,name,w,h,paint,dir=1) {
    const e=across(u,d,-dir)
    object(e,.15,.15,2.91,f=>{
      f.pole(0,0,1.41,.061,2.84,0x919596)
    })
    const mark=board(e,0,0,2.41,w,h,name,'#16569a','white')
    if(paint) mark.labels[0].paint=paint
    owner(mark.x,mark.z).signs.push(mark)
  }
  sign(389,4.1,'Zone 30',.82,1.21,zone)
  sign(291.2,3.71,'Fussgängerstreifen',.79,.79,pedestrian)
  sign(286.5,-4.45,'Fussgängerstreifen',.79,.79,pedestrian,-1)
  for(const [u,d,dir] of [[158.8,4.27,1],[142.9,-4.28,-1]])
    object(across(u,d,-dir),.17,.17,3.2,(f,lod)=>trafficSign(f,lod,'ring',true))
  sign(85.6,-5.36,'Privat',.64,.93,privateParking)
  sign(-60,4.13,'P',.64,.76)
  sign(-84,-3.54,'P',.64,.76)
  nationalGardens({at,object,along,across,plot,line})
}

function zone(c) {
  c.scale(512/80,96/120)
  c.fillStyle='#fffef2'
  c.fillRect(0,0,80,120)
  c.textAlign='center'
  c.fillStyle='#252627'
  c.font='bold 22px Arial'
  c.fillText('ZONE',40,27)
  c.strokeStyle='#bd3229'
  c.lineWidth=6
  c.beginPath()
  c.arc(40,71,32,0,Math.PI*2)
  c.stroke()
  c.font='bold 38px Arial'
  c.fillText('30',40,84)
}
function pedestrian(c) {
  c.scale(512/96,1)
  c.fillStyle='#17559b'
  c.fillRect(0,0,96,96)
  c.fillStyle='#fffef4'
  c.beginPath()
  c.moveTo(48,6)
  c.lineTo(90,84)
  c.lineTo(6,84)
  c.fill()
  c.fillStyle='#24272a'
  c.beginPath()
  c.arc(48,37,5,0,2*Math.PI)
  c.fill()
  c.strokeStyle=c.fillStyle
  c.lineWidth=5
  const stroke=(a,b,x,y)=>{c.beginPath();c.moveTo(a,b);c.lineTo(x,y);c.stroke()}
  stroke(48,43,44,61)
  stroke(44,61,35,75)
  stroke(44,61,56,75)
  stroke(38,56,48,46)
  stroke(48,46,61,58)
}
function privateParking(c) {
  c.scale(512/70,96/100)
  c.fillStyle='#fffef7'
  c.fillRect(0,0,70,100)
  c.fillStyle='#262626'
  c.font='bold 20px Arial'
  c.textAlign='center'
  c.fillText('Privat',35,24)
  c.fillStyle='#ae2924'
  c.beginPath()
  c.arc(35,62,29,0,Math.PI*2)
  c.fill()
  c.fillStyle='white'
  c.fillRect(12,57,46,10)
}
