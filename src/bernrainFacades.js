import { elevation } from './landmarks.js'
import { roof } from './hauptFacades.js'
import { measuredFinish, fenster, portal, schrift, weiss, stein, eisen, rot } from './bernrainDetails.js'

// Erster Grundrisspunkt, Anzahl Ecken und Kartenhöhe identifizieren
// die TLM-Teile. Traufen, Läden und Farben sind Bildannäherungen.
// Die Frontkante gibt die Firstrichtung vor, der Grundriss bleibt erhalten.
const weissgrau=0xf0efe8,schiefer=0x55504b,zink=0x93958e
const plots=[
  [-238.5,346.95,7,14,'gruss',6,3,9.43,0xf8f6f2,0xadb3af,'giebel'],
  [-240.98,362.28,4,9,'grussAnbau',3,2,6.31,weissgrau,0xadb3af],
  [-269.86,369.35,9,13,'esprit',8,3,9.46,0xefe7d7,rot,'walm'],
  [-258.78,377.95,6,7,'espritHof',0,2,6.6,0xefe7d7,rot],
  [-328.14,395.55,12,11,'pfarrei',5,2,6.78,0xe8e1c5,0],
  [-298.79,483.73,6,9,'rosgarten',5,2,6.71,0x888781,0],
  [-289.57,499.61,4,8,'rosgartenHof',1,2,6.7,0x83837f,0],
  [-309.88,492.82,5,13,'rosgartenEcke',4,2,7.37,weiss,rot,'walm'],
  [-305.4,494.73,12,13,'rosgartenKern',0,0,7.1,weiss,0],
  [-307.29,518.89,12,6,'klinikHof',0,1,5.65,0x9b9b90,0],
  [-310.95,517.76,6,7,'klinikLamellen',5,1,5.25,0x807e76,0],
  [-308.48,520.12,4,7,'klinikAnbau',3,1,5.34,0x85817c,0],
  [-299.85,527.17,4,6,'klinikFuge',1,1,5.37,zink,0],
  [-258.36,599.01,17,11,'seeschau',4,2,8.41,0xf2f2e9,0],
  [-291.85,561.16,7,16,'seeschauTechnik',6,3,10.31,0xe6e8e5,0],
  [-353.11,507.03,4,6,'schulzugang',1,1,4.51,0x8d5140,0],
  [-355.65,519.95,4,9,'schulfluegel',1,2,6.72,0xebdfce,0],
  [-375.91,515.57,4,6,'schultrakt',1,1,5.7,0xe1ddcd,0],
  [-377.59,530.88,13,16,'emmishofen',1,3,11.6,0xf1ecdc,0,'walm'],
  [-361.52,619.77,5,7,'holzgiebel',1,1,3.53,0x886046,0,'giebel'],
  [-382.66,667.26,5,9,'schmitten',0,2,6.15,0xb57b56,0,'giebel'],
  [-368.82,672.98,6,6,'schmittenAnbau',1,1,3.68,0x89867e,0],
  [-360.67,768.87,5,10,'hornacker',1,2,6.67,weiss,0xc5c7bc,'giebel'],
  [-357.24,759.96,5,11,'hornackerMitte',0,2,6.62,weiss,0xc5c7bc],
  [-352.36,761.86,5,10,'hornackerOst',0,2,6.54,weiss,0xc5c7bc],
  [-353.77,770.73,6,7,'hornackerAnbau',3,1,4.06,weiss,0x89908b],
  [-379.68,839.64,5,11,'hanghaus',4,2,6.87,0xeee0cd,0x777263,'walm'],
  // Fernansicht jenseits des Gleises, auf dem bestehenden Grundriss.
  [-356.84,979.83,5,11,'schoko',1,2,10.76,0xe3d5c0,0]
]

function details(id,f,i,w,h,lod) {
  if(id==='schoko'&&(i===1||i===2)){
    f.box(w/2,.08,5.51,w,.24,2.14,0x513a30)
    if(!lod) for(let x=.38;x<w;x+=.58) f.face(x,.207,5.51,.026,2.04,0x705143)
  }
  if(id==='esprit'&&i===8){
    for(let j=0;j<7;j++) f.face(w/2,.018,.36+j*.402,w,.024,0xc4baab)
  }
  if(id==='pfarrei'&&i===5) f.box(w*.5,.31,3.12,w,.68,.38,0xf4ecd4)
  if(id==='klinikLamellen'||id==='rosgarten'){
    if(!lod) for(let x=.1;x<w;x+=.265) f.face(x,.023,h*.54,.045,h*.91,0x53534f)
  }
  if(id==='holzgiebel'&&!lod) for(let x=.07;x<w;x+=.241)
    f.face(x,.014,h*.5,.027,h,0x5d422e)
  if(id==='seeschau'&&i===4){
    const u=w*.71
    for(let k=0;k<17;k++){
      f.box(u+k*.285,1.01,.16+k*.234,.313,1.68,.17,eisen)
      if(k%2===0&&!lod) f.pole(u+k*.285,1.81,.69+k*.234,.029,1.07,eisen)
    }
    f.box(u+2.28,1.81,3.09,6.05,.06,.08,eisen,-.687)
    f.box(u+5.38,.96,3.926,1.97,1.88,.193,eisen)
    for(const v of [.19,1.74]) f.pole(u+6.2,v,1.9,.069,4.03,eisen)
  }
}

// Der lange weisse Frontflügel mit Quergiebel ist in der generalisierten
// Karte zwischen Klinik und südlichem Haus offen. Beide geschätzten
// Baukörper stehen hinter der Klinikzufahrt. Der Fussweg zwischen
// Garten und Klinik bleibt auch nach dem Knick bei s=262,9 m offen.
function klinikFront(site,axis) {
  const front=elevation(axis.at(260.9,-24.6),axis.at(236.5,-24.6))
  const span=15.4
  const gable=elevation(front.point(span,.62),front.point(front.length,.62))
  const parts=[[front,span,8.1,8.02,12.07,'walm'],[gable,gable.length,9.1,8.17,12.49,'giebel']]
  const gallery=8.64
  for(const [e,w,depth,,top] of parts)
    site.solids.push({p:e.rect(w/2,-depth/2,w,depth),base:-3,top})
  site.solids.push({p:front.rect(gallery,1.18,6.12,2.43),base:-2.61,top:.39,step:true},
    {p:front.rect(gallery,1.2,6.32,2.49),base:3.73,top:5.12})
  for(const dx of [-2.92,2.92])
    site.solids.push({p:front.rect(gallery+dx,2.19,.15,.15),base:.36,top:3.94})
  return (batch,lod)=>{
    for(const [e,w,depth,h,top,type] of parts){
      const f=e.draw(batch)
      const start=batch.positions.length
      batch.prism(e.rect(w*.5,-depth/2,w,depth),-3,h,weiss,schiefer)
      batch.plasterFrom(start)
      roof(f,w,depth,h,top,type,weiss,lod)
      f.box(w*.5,.04,-1.29,w,.139,3.4,0xe2dfd2)
      if(lod===2) continue
      for(const face of [e,elevation(e.point(w,0),e.point(w,-depth)),elevation(e.point(0,-depth),e.point(0,0)),elevation(e.point(w,-depth),e.point(0,-depth))]){
        const wall=face.draw(batch),n=Math.max(3,Math.round(face.length/3.11))
        wall.box(face.length/2,.055,h-.19,face.length,.198,.23,0xebe8da)
        for(let j=0;j<n;j++){
          const x=(j+.5)*face.length/n
          for(const y of [2.09,5.76]) fenster(wall,x,y,1.26,1.89,lod,rot)
          if(!lod) {
            wall.face(x,.15,-.87,1.37,.84,stein)
            wall.face(x,.16,-.87,1.18,.68,0x576572,true)
            wall.face(x,.17,-.87,.048,.68,weiss)
          }
        }
      }
    }
    const f=front.draw(batch)
    f.box(gallery,1.18,-1.2,6.12,2.43,3.18,0xd9d6c8)
    f.box(gallery,1.19,3.86,6.32,2.49,.26,weiss)
    for(const dx of [-2.92,2.92]){
      f.pole(gallery+dx,2.19,2.09,.083,3.55,weiss)
      f.box(gallery+dx,1.2,5.04,.089,2.42,.092,weiss)
      if(!lod) for(let k=0;k<9;k++) f.pole(gallery+dx,.24+k*.264,4.49,.027,1.054,weiss)
    }
    for(const h of [4.1,5.04]) f.box(gallery,2.31,h,5.94,.081,.084,weiss)
    if(lod<2) for(let k=-7;k<=7;k++){
      f.pole(gallery+k*.399,2.31,4.57,.03,.94,weiss)
      if(!lod) for(const side of [-1,1]) f.box(gallery+k*.399+.095,2.31,4.56+side*.216,.037,.044,.5,weiss,side*.43)
    }
  }
}

export function bernrainFacades(buildings,project,axis) {
  const keys=new Map(plots.map(([x,z,n,h,...p])=>[[...project([x,z]),n,h].join(),p]))
  for(const house of buildings){
    if(house.frontage||house.site) continue
    if(house.v){measuredFinish(house);continue}
    const {p,h}=house
    const spec=keys.get([...p[0],p.length,h].join())
    if(!spec) continue
    const [id,front,levels,eave,color,shade,pitch]=spec
    const top=pitch?h:eave+.24
    const site={street:'Bernrainstrasse',id,solids:[],labels:[],top}
    const faces=p.map((a,i)=>elevation(a,p[(i+1)%p.length]))
    const e=faces[front],w=e.length
    const depth=id==='hornacker'?8.93:Math.max(...p.map(([x,z])=>-e.local([x,0,z])[1]))
    const campus=id==='seeschau'?klinikFront(site,axis):null
    if(campus){
      site.labels.push(schrift(e,w*.38,.057,7.99,5.64,.57,'KLINIK SEESCHAU'))
      site.solids.push({p:e.rect(w*.71+2.9,1.03,6.77,1.79),top:4.1})
    }
    if(id==='gruss') site.labels.push(schrift(e,w*.5,.09,6.47,6.87,.495,'ZUM ENGLISCHEN GRUSS','#bd9744'))
    if(id==='schoko') site.labels.push(schrift(e,w*.63,.18,5.51,9.1,1.65,'Schoko','#fff3dd'))
    if(id==='esprit') site.labels.push(schrift(e,w*.9,.098,1.81,1.3,.41,'esprit','#f4f0e3'))
    site.extent=p.concat(...site.solids.map(s=>s.p))
    site.draw=function* (b,{ground,foot},lod) {
      const start=b.positions.length
      b.prism(p,-.09,eave,color,schiefer)
      b.plasterFrom(start)
      if(pitch) roof(e.draw(b),w,depth,eave,top,pitch,color,lod)
      else b.prism(p,eave,top,zink,schiefer)
      if(campus) campus(b,lod)
      yield
      if(lod===2||!levels) return
      for(const [i,frame] of faces.entries()){
        const f=frame.draw(b),width=frame.length
        if(width<1.97) continue
        const modern=!shade
        const count=id==='esprit'&&i===front?5:Math.max(1,Math.round(width/(modern?3.81:2.91)))
        const step=width/count,row=(eave-.46)/levels
        const door=i===front&&['gruss','esprit','hornacker'].includes(id)
        f.box(width/2,.03,.193,width,.111,.423,stein)
        f.box(width/2,.038,eave-.13,width,.157,.177,modern?zink:weiss)
        if(levels>=2&&!modern) f.box(width/2,.04,row+.44,width,.145,.13,stein)
        if(!lod) f.pole(.091,.104,eave/2,.052,eave,0x736e64)
        details(id,f,i,width,eave,lod)
        for(let j=0;j<count;j++) for(let r=0;r<levels;r++){
          const x=step*(j+.5),y=.46+row*(r+.475)
          if(!r&&door&&j===Math.floor(count/2)){
            portal(f,x,(foot-ground)*.46,1.52,lod,id==='esprit')
            continue
          }
          if(id==='esprit'&&!r&&i===front&&j>=3) {
            f.face(x,.069,1.5,1.67,2.21,stein)
            f.face(x,.096,1.5,1.44,2.02,0x344755,true)
            continue
          }
          const closed=(id==='esprit'&&r===1&&j%3!==2)||(id==='gruss'&&r===2&&j%2===0)
          const win=Math.min(modern?2.16:1.31,step*(modern?.59:.391))
          fenster(f,x,y,win,Math.min(1.81,row*.557),lod,shade,closed,modern)
        }
        yield
      }
    }
    house.frontage=site
  }
}
