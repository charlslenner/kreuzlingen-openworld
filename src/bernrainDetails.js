import { elevation } from './landmarks.js'
import { sheet } from './hauptFacades.js'

export const weiss=0xfaf8f1,stein=0xbebbb0,eisen=0x42484a,rot=0x853e37,holz=0x725341
const grau=0x8b9291

// Alle Texte sind gesetzte Schrift im bestehenden, abschnittsweisen Schilderatlas.
export function schrift(e,u,v,y,w,h,name,ink='#273033',bg=null,vertical=false) {
  const sign=e.label(u,v,y,w,h,name,'bernrain')
  Object.assign(sign.labels[0],{decal:true,vertical,paint(ctx){
    if(bg) {ctx.fillStyle=bg;ctx.fillRect(0,0,512,96)}
    ctx.fillStyle=ink
    ctx.font='bold 72px Arial'
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.fillText(name,256,52,493)
  }})
  return sign
}

export function fenster(f,x,y,w,h,lod,farbe,zu=false,modern=false) {
  const rahmen=modern?eisen:weiss
  f.face(x,.032,y,w+.24,h+.24,modern?grau:stein)
  f.face(x,.056,y,w+.106,h+.116,rahmen)
  f.face(x,.08,y,w,h,0x47606b,true)
  if(farbe) for(const k of [-1,1]){
    const u=x+k*(zu?w*.261:w*.76+.124)
    f.face(u,.135,y,w*.482,h+.14,farbe)
    if(lod===0){
      f.face(u,.153,y,w*.39,h*.85,0x413a35)
      for(let j=-3;j<=3;j++) f.face(u,.168,y+j*h*.118,w*.38,h*.11,farbe)
    }
  }
  if(lod===0){
    if(!modern||w>1.5) f.face(x,.097,y,.058,h,rahmen)
    if(!modern) f.face(x,.099,y+h*.2,w,.057,rahmen)
    f.box(x,.117,y-h/2-.098,w+.33,.26,.092,modern?grau:stein)
  }
}

export function portal(f,x,b,w,lod,rund=false) {
  f.face(x,.032,b+1.24,w+.4,2.51,stein)
  f.face(x,.065,b+1.21,w,2.42,0x563a2a)
  if(rund){
    const arc=(i,r)=>[x+r*Math.cos(i*Math.PI/14),.097,b+2.4+.72*r*Math.sin(i*Math.PI/14)]
    for(let i=0;i<14;i++){
      const a=arc(i,w/2),q=arc(i+1,w/2)
      sheet(f,[a,q,arc(i+1,w/2+.2),arc(i,w/2+.2)],stein)
      sheet(f,[[x,.097,b+2.4],a,q],0x493a30)
    }
  }
  if(lod) return
  for(const k of [-1,1]){
    f.box(x+k*(w/2+.11),.08,b+1.17,.178,.21,2.47,stein)
    f.face(x+k*w*.243,.111,b+.66,w*.382,.97,holz)
    f.face(x+k*w*.243,.113,b+1.79,w*.382,.99,0x394752)
  }
  f.box(x+.11,.142,b+1.13,.04,.083,.35,0xd6b272)
}

// Nur der Fassadenschmuck wechselt. Die Wand- und Dachdreiecke der
// CityGML-Modelle werden weiterhin von neighbourhood.house gezeichnet.
const measured={
  190240770:['redingBernrain',0xf3f4f2,0x8e918f,0],
  665713:['baechliweg',weiss,0x63574e,0x43584d],
  665718:['seeschauSued',weiss,0x605950,rot],
  190202336:['schulhausRot',0x954736,0x565961,0],
  400070319:['scheune',0xf4f1e8,0x695e51,0],
  665720:['holzhaus',0x715442,0x5f5548,0xc9ad77],
  665722:['boeschung',0xf1e4cf,0x704e44,0x51624c],
  665672:['gartenNord',0xe5dfcd,0x837d74,0],
  665673:['gartenMitte',0xece9dd,0x847b6e,0],
  665674:['gartenSuedBernrain',0xf0eadc,0x74695b,0]
}

function scheune(f,i,w,h,lod,base){
  if(i===1){
    f.box(w/2,.049,4.35,w,.122,2.73,0x634d3e)
    if(!lod) for(let x=.13;x<w;x+=.244) f.face(x,.118,4.34,.035,2.69,0x42372d)
    return
  }
  if(i!==2||lod===2) return
  const x=w*.59
  f.box(x,.058,(3.43+base)/2,3.34,.144,3.43-base,rot)
  f.face(x,.144,1.52,.061,3.77,eisen)
  for(const d of [-1,1]) {
    f.face(x+4.1*d,.076,1.43,.99,1.68,rot)
    for(let y of [1.21,2.54]) f.face(x+.86*d,.157,y,.68,.062,eisen)
  }
  for(const q of [.18,.4,.62,.84]){
    f.face(w*q,.048,h-.99,.71,1.1,stein)
    f.face(w*q,.075,h-.99,.59,.98,rot)
  }
}

function holzfront(f,w,lod){
  f.box(w/2,.596,2.78,w,1.22,.18,holz)
  f.box(w/2,1.134,3.18,w,.079,.78,0x695346)
  if(lod) return
  for(let y=2.87;y<3.74;y+=.159) f.box(w/2,1.196,y,w,.094,.092,0x9c8060)
  for(let x=.18;x<w;x+=1.27) f.pole(x,1.14,3.28,.034,.97,eisen)
  for(let y=.24;y<5.18;y+=.185) f.face(w/2,.017,y,w,.022,0x4c382d)
}

export function measuredFinish(building) {
  const spec=measured[building.egid]
  if(!spec||building.surveyLevel===undefined) return
  const [id,wall,tile,shade]=spec
  const {p,facades}=building,solids=[],labels=[]
  const walls=p.map((a,i)=>elevation(a,p[(i+1)%p.length]))
  if(id==='redingBernrain') labels.push(schrift(walls[5],2.61,.042,17.81,3.61,.62,'REDING'))
  if(id==='holzhaus') for(const i of [7,8]){
    const e=walls[i]
    solids.push({p:e.rect(e.length/2,.59,e.length,1.23),base:2.69,top:3.66})
  }
  function draw(batch,{foot,ground},lod){
    for(const [i,e] of walls.entries()){
      const h=facades[i],w=e.length
      if(h<2.55||w<1.72) continue
      const f=e.draw(batch)
      if(id==='scheune'&&(i===1||i===2)){
        scheune(f,i,w,h,lod,foot-ground+.11)
        continue
      }
      if(id==='holzhaus'&&(i===7||i===8)) holzfront(f,w,lod)
      if(lod===2) continue
      const office=id==='redingBernrain',school=id==='schulhausRot'
      const n=Math.max(1,Math.floor(w/(shade?2.64:2.92)))
      const levels=Math.max(1,Math.round(h/(office?3.65:3.19)))
      const dy=h/levels
      if(!lod){
        f.box(w/2,.046,h-.185,w,.132,.147,stein)
        if(!office) f.pole(.096,.103,h/2,.057,h,grau)
      }
      if(id==='baechliweg'&&i===1) f.box(w/2,.057,3.21,w,.143,.192,stein)
      if(school&&!lod) for(let y=.34;y<h;y+=.22) f.face(w/2,.012,y,w,.021,0x603427)
      for(let row=0;row<levels;row++) for(let j=0;j<n;j++){
        const x=(j+.5)*w/n
        if(!row&&id==='baechliweg'&&i===1&&j===2){
          portal(f,x,foot-ground+.24,1.39,lod)
          continue
        }
        const width=Math.min(office?1.83:school?2.15:1.32,w/n*(shade?.39:.64))
        fenster(f,x,dy*(row+.46),width,Math.min(1.84,dy*.5),lod,shade,false,office)
        if(row===0&&id==='baechliweg'&&i===1&&!lod){
          f.box(x,.191,.584,width+.02,.273,.209,holz)
          f.foliage(x,.18,.756,width*.48,.139,.135,0x51713e)
        }
      }
    }
  }
  building.finish={id,street:'Bernrainstrasse',wall,tile,solids,labels,draw}
}
