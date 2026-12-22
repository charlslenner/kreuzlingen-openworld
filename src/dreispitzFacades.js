import { elevation, stairway } from './landmarks.js'
import { historic, roof, shops, sign, pane, sheet } from './hauptFacades.js'

const trim=0xecece6,iron=0x384348,steel=0x879395,stone=0xb6b4aa,glass=0x44585e
const cladding=0xa5b6c1,grey=0x949fa7,blue=0x4365ab
const lots=[
  [836.09,280.64,12,15,'parkhaus',15.8],
  [896.99,299.78,5,13,'gartenhaus',13],
  [930.01,279.76,4,14,'schulhaus',14],
  [960.47,326.11,9,14,'villa',14],
  [935.11,345.97,10,9,'zentrum',9.3],
  [869.17,427.01,4,5,'post',5],
  [838.01,531.01,9,19,'parkhof',18.6],
  [841.92,525.29,4,20,'kern',20]
]

export function dreispitzFacades(buildings,project) {
  function find([x,z,n,h]) {
    const [u,v]=project([x,z])
    const b=buildings.find(b=>b.p[0][0]===u&&b.p[0][1]===v&&b.h===h&&b.p.length===n)
    if(!b||b.frontage||b.site||b.v) throw Error('Grundriss Dreispitz prüfen '+x)
    return b
  }
  for(const row of lots) {
    const house=find(row),[,,,,id,top]=row
    const site={street:'Dreispitz',id,top,solids:[],labels:[]}
    let p=house.p
    if(id==='villa') {
      // Der mittlere Erker ist ein eigenes Kartenpolygon mit drei
      // gemeinsamen Kanten. Ein Dach und ein Sockel für beide Teile.
      const bay=find([957.29,328.19,5,14])
      for(let i=0;i<4;i++) if(String(bay.p[3-i])!==String(p[5+i])) throw Error('Erker Schulstrasse prüfen')
      p=house.p=p.slice(0,5).concat([p[5],bay.p[4],p[8]])
      buildings.splice(buildings.indexOf(bay),1)
    }
    const faces=p.map((a,i)=>elevation(a,p[(i+1)%p.length]))
    if(id==='zentrum') centre(site,p,faces)
    else if(id==='parkhaus'||id==='parkhof') ribbon(site,p,faces,id==='parkhaus')
    else if(id==='post'||id==='kern') service(site,p,faces)
    else villa(site,p,faces)
    site.extent=p.concat(...site.solids.map(s=>s.p))
    house.frontage=site
  }
}

// Jedes Stück bleibt mit seiner Stufe verankert. Der geneigte Griff
// reicht auf beiden Seiten leicht in den nächsten Abschnitt hinein.
export function handrail(b,e,{u,v,w,d,top},side,rise) {
  const x=u+side*(w/2-.08)
  const f=elevation(e.point(x,v),e.point(x,v+1)).draw(b)
  f.box(0,0,top+.46,.045,.052,.93,steel)
  f.box(0,0,top+.93,Math.hypot(d,rise)+.019,.062,.064,steel,Math.atan2(rise,d))
}

function flight(site,e,x,w,n,h,depth) {
  const pitch=depth/n
  const stairs=stairway(site.solids,e,n,j=>[x,(j+.5)*pitch,w,pitch,(n-j)*h/n])
  for(const side of [-1,1]) site.solids.push({p:e.rect(x+side*(w/2+.14),depth/2,.28,depth),top:h+.96})
  return (b,lod)=>{
    const f=e.draw(b)
    stairs(f,0xbcbcb3,step=>{
      const {u,v,w,d,top}=step
      if(!lod) f.box(u,v+d/2,top-.032,w,.018,.044,0xe2dfd3)
      if(lod<2) for(const side of [-1,1]) handrail(b,e,step,side,.182)
    })
    for(const side of [-1,1]) {
      const u=x+side*(w/2+.14)
      f.box(u,depth/2,h/2+.23,.272,depth,h+.46,0xaaaead)
      f.box(u,depth/2,h+.46,.29,depth,.06,stone)
      for(const v of [.15,depth-.15]) f.pole(u,v,h+.7,.033,.49,iron)
      f.box(u,depth/2,h+.95,.068,depth,.065,iron)
    }
  }
}

// Gemeinsamer Rhythmus, mit durchgehender Ladenebene und versetzten Storen.
function ribbon(site,p,faces,park) {
  const e=faces[park?5:3],w=e.length
  const stairs=park&&flight(site,faces[3],4.9,3.3,6,.47,1.7)
  const awning=park?1.12:2.06
  site.solids.push({p:e.rect(w/2,awning/2,w,awning),base:3.41,top:3.75})
  if(!park) {
    for(let i=0;i<=8;i++) site.solids.push({p:e.rect(.48+i*(w-.96)/8,1.67,.38,.38),top:3.62})
    sign(site,e,w*.49,.19,4.21,5.2,.69,'PARKHOF','#e8e7df','#41484b')
  }
  site.draw=function* (b,house,lod) {
    const top=site.top
    b.prism(p,-.08,top-.18,park?cladding:0xe2e2d9,0x777772)
    b.prism(p,top-.18,top,steel,0x797974)
    if(park) stairs(b,lod)
    yield
    for(const [i,a] of faces.entries()) {
      const f=a.draw(b),l=a.length
      const front=park?i===3||i===5:i===3
      if(!park&&(i===2||i===4)) {
        f.box(l/2,.048,top/2-.11,l,.13,top-.22,0xb78c69)
        if(!lod) for(let y=.25;y<top-.25;y+=.235) {
          f.face(l/2,.12,y,l,.029,0x906953)
          for(let x=.4+(Math.floor(y/.235)%2)*.51;x<l;x+=1.02) f.face(x,.124,y+.113,.021,.206,0xa17a5f)
        }
        yield
        continue
      }
      if(l<4||(!front&&lod===2)) continue
      if(front) {
        shops(f,l,{id:'schaufenster'},lod)
        if(a===e) {
          f.box(l/2,awning/2,3.58,l,awning,.32,trim)
          f.box(l/2,awning-.02,3.43,l,.09,.074,steel)
          if(!park) for(let j=0;j<=8;j++) {
            const x=.48+j*(l-.96)/8
            f.box(x,1.67,1.73,.38,.38,3.46,stone)
            f.box(x,1.67,.19,.41,.41,.38,iron)
          }
        }
      }
      const n=Math.max(2,Math.round(l/2.09)),dx=(l-.85)/n
      for(let j=0;j<4;j++) {
        const y=(park?5.22:5.97)+j*(park?2.91:3.43),h=park?1.58:1.89
        f.face(l/2,.032,y,l-.78,h+.16,iron)
        if(lod===2) continue
        f.box(l/2,.085,y-h/2-.09,l-.65,.22,.098,trim)
        for(let k=0;k<n;k++) {
          const x=.425+(k+.5)*dx,accent=park&&k%5===1
          f.face(x,.048,y,dx-.072,h,accent?blue:[glass,0x546973,0x708488][(k+j)%3],!accent)
          f.face(x+dx/2,.061,y,.076,h+.08,trim)
          if(lod||accent) continue
          const count=(k*3+j*7)%9
          for(let m=0;m<count;m++) f.face(x,.081,y+h*.46-m*.158,dx-.08,.114,0xb9bdb9)
          f.face(x-.31,.072,y,.04,h,trim)
        }
      }
      if(park&&!lod) for(let y=3.84;y<top-.22;y+=.237)
        if(Math.abs(((y-3.765)%2.91)-1.455)> .98) f.face(l/2,.018,y,l,.019,0x7c919f)
      yield
    }
  }
}

function centre(site,p,faces) {
  const e=faces[9],h=1.54
  const stairs=flight(site,e,18,16.6,12,h,4.04)
  const second=flight(site,faces[7],4.1,3.9,10,h,2.75)
  for(const [x,l] of [[4.7,9.4],[32.2,11.2]])
    site.solids.push({p:e.rect(x,1.22,l,2.44),top:h+.44})
  site.draw=function* (b,house,lod) {
    b.prism(p,-.075,9,grey,0x868984)
    b.prism(p,9,9.14,0x677177,0xa2a29c)
    const f=e.draw(b)
    stairs(b,lod)
    second(b,lod)
    for(const [x,l] of [[4.7,9.4],[32.2,11.2]]) {
      f.box(x,1.22,h/2,l,2.44,h,0xa7aca9)
      f.box(x,2.34,h+.22,l,.2,.44,0xb2b6b2)
      f.box(x,2.34,h+.95,l,.062,.063,steel)
      for(let j=0;j<=5;j++) f.pole(x+l*(j/5-.5),2.34,h+.69,.031,.54,steel)
    }
    yield
    for(const [i,a] of faces.entries()) {
      const l=a.length,g=a.draw(b)
      if(l<2) continue
      const band=i===9||i===7||i===0||i===6
      if(band) {
        const length=i===0?7.6:l
        g.box(length/2,.039,2.91,length,.105,2.78,iron)
        const n=Math.ceil(length/2.2),pitch=length/n
        if(lod<2) for(let j=0;j<n;j++) {
          const x=(j+.5)*pitch,door=i===9&&Math.abs(x-18)<3.5
          g.face(x,.108,2.91,pitch-.053,2.69,[0x37484e,0x303f47,0x536369][j%3],true)
          g.face(x+pitch/2,.113,2.91,.055,2.78,0xbec5c6)
          if(door) {
            g.box(x,.143,2.91,.067,.082,2.76,trim)
            g.box(x+.17,.207,2.56,.046,.103,.62,steel)
            g.face(x,.144,3.86,pitch,.053,trim)
          }
        }
        g.box(length/2,.112,4.33,length,.28,.082,trim)
      }
      if(lod<2) for(let j=0;j<9;j++) {
        const y=8.78-j*1.105
        if(band&&y<4.3&&i!==0) break
        const start=i===0&&y<4.3?7.64:0
        g.face((l+start)/2,.018,y,l-start,.032,0x626f78)
        if(!lod) for(let x=start+1.45+j%2*2.7;x<l;x+=5.4)
          g.face(x,.021,y-.55,.024,1.064,0x727f88)
      }
      yield
    }
    // Auf dem langen Hallenflügel, ausgehend von der südlichen Stirnseite.
    const pv=faces[3].draw(b)
    pv.box(12.6,-31,9.205,19.7,45,.13,0x344456)
    if(lod<2) {
      for(let j=0;j<=10;j++) pv.box(2.75+j*1.97,-31,9.28,.05,45,.023,0x93a0ab)
      for(let j=0;j<=22;j++) pv.box(12.6,-8.5-j*45/22,9.295,19.7,.044,.019,0x8396a5)
      for(let j=0;j<4;j++) pv.box(3+j*5.5,-4,9.46,2.4,3,.64,0xc3c3ba)
      for(let i=0;i<8;i++) for(let j=0;j<3;j++)
        faces[0].draw(b).box(4+i*5.2,-4-j*6,9.23,2.6,1.18,.18,0xc8cbc5)
    }
  }
}

function villa(site,p,faces) {
  const grand=site.id==='villa',e=grand?elevation(p[4],p[0]):faces[1]
  const w=e.length,depth=grand?12.65:faces[0].length
  const color=grand?0xeeeae0:0xefe6d4,h=site.top-3.81
  const bays=Math.round(w/3.57),door=w*(Math.floor(bays/2)+.5)/bays
  const stairs=stairway(site.solids,e,10,i=>[door,.135+.27*i,2.29,.27,(10-i)*.136])
  if(grand) site.solids.push({p:e.rect(w/2,.79,3.35,1.58),base:5.38,top:6.67})
  site.draw=function* (b,house,lod) {
    b.prism(p,-.08,h,color,stone)
    const f=e.draw(b)
    roof(f,w,depth,h,site.top,'villa',color,lod)
    stairs(f,stone)
    yield
    for(const a of grand?[e,...faces.slice(0,4)]:faces) {
      if(a.length<3) continue
      const g=a.draw(b)
      historic(g,a.length,h,2,{id:'villa',entry:a===e||!grand&&a===faces[1],shutters:grand?0x516758:0x7e8b89,color},lod,false)
      if(lod<2) for(const x of [.27,a.length-.27])
        for(let i=0;i<13;i++) g.box(x,.052,1.54+i*.64,.51,.159,.596,0xcac4b6)
      yield
    }
    if(!grand) return
    f.box(w/2,.74,5.53,3.4,1.69,.24,stone)
    f.box(w/2,1.52,6.63,3.33,.066,.062,iron)
    for(const side of [-1,1]) {
      f.box(w/2+side*1.64,.76,6.63,.058,1.55,.064,iron)
      f.box(w/2+side*1.23,.51,5.17,.29,.84,.57,stone)
    }
    if(lod<2) for(let i=-10;i<=10;i++) {
      f.box(w/2+i*.16,1.52,6.1,.034,.042,1.02,iron)
      if(!lod&&i%2===0) f.foliage(w/2+i*.146,1.57,6.47,.19,.14,.19,i%4?0xbf576b:0x557839,i%4?'flower':'shrub')
    }
  }
}

function service(site,p,faces) {
  const post=site.id==='post',h=site.top
  if(post) sign(site,faces[2],6,.19,3.61,4.6,.94,'Post','#ffcb07','#23262a')
  site.draw=function* (b,house,lod) {
    b.prism(p,-.05,h-.28,post?0xf0ece3:0xb6b5a8,steel)
    b.prism(p,h-.28,h,iron,post?0xd8dcd9:steel)
    if(!post) return
    for(const a of faces) {
      const f=a.draw(b)
      for(let x=2;x<a.length-1;x+=3.4) pane(f,x,0,2.02,2.6,1.72,!lod,steel)
      yield
    }
    faces[2].draw(b).box(6,.16,1.47,2.35,.34,2.96,iron)
    faces[2].draw(b).face(6,.346,1.55,2.1,2.69,glass,true)
  }
}

// Die gerundeten Brüstungen sitzen am bestehenden Eckhaus.
export function cornerBalconies(site,e) {
  const arc=(x,y)=>Array.from({length:9},(_,j)=>[x+2.95*Math.cos(j*Math.PI/8),.17+2.15*Math.sin(j*Math.PI/8),y])
  for(const [x,y] of [[3.3,3.8],[8.9,7.4]]) site.solids.push({p:arc(x,y).map(([u,v])=>e.point(u,v)),base:y,top:y+1.12})
  return (f,lod)=>{
    for(const [x,y] of [[3.3,3.8],[8.9,7.4]]) {
      const ring=arc(x,y)
      for(let i=0;i<8;i++) {
        const a=ring[i],b=ring[i+1],up=([u,v],h)=>[u,v,y+h]
        sheet(f,[a,b,up(b,1.05),up(a,1.05)],trim)
        sheet(f,[a,b,[x,0,y]],stone)
        sheet(f,[up(a,.16),up(b,.16),[x,0,y+.16]],stone)
        sheet(f,[up(a,1.05),up(b,1.05),up(b,1.12),up(a,1.12)],iron)
      }
      if(!lod) for(let i=-2;i<=2;i++) f.foliage(x+i*.53,1.58,y+1.01,.49,.33,.42,0x668343)
    }
  }
}
