import { plantInstances } from './foliage.js'
import { fadeSunShadows } from './shadowFade.js'
import { BoxGeometry, MeshLambertMaterial } from 'three'
import { elevation } from './landmarks.js'
import { instances } from './kreiselDetails.js'
import { randomSequence } from './geometry.js'

const stone=0xaaa496,cap=0xd2caba,iron=0x3a4444,wood=0x976742
const gravel='#d6c8af',grass='#89aa56'
const tau=2*Math.PI
const circle=(e,s,d,r,n=40)=>Array.from({length:n},(_,i)=>
  e.point(s+r*Math.cos(tau*i/n),d+r*Math.sin(tau*i/n)))

// Die drei Reihen folgen den Stammpositionen der Karte. Die äusseren
// Stämme auf die Terrasse zurücknehmen und die Treppen freihalten.
export function parkTrees(frame,pt,s,d,trimmed) {
  if(s>22&&s<94&&d>13&&d<33) {
    const row=d<19?0:d<26?1:2
    const col=Math.max(0,Math.round((s-26)/7))
    const seat=frame.point(27.65+col*6.1,18.35+row*6.32)
    if(!trimmed.some(p=>p[0]===seat[0]&&p[1]===seat[1])) trimmed.push(seat)
    return true
  }
  if(d<35||d>171||s<5+.24*d||s>104-.24*d) return false
  if(Math.hypot(s-57,d-53)<12 || Math.hypot(s-74,d-80)<1.5) return true
  const border=s>90-.24*d || s<15+.24*d
  pt.species=border?'Maple3':d>74&&d<102?'Pine1':'Maple1'
  pt.height=border?6.8:11+s%4
  return false
}

export function dreispitz({main},{add,object,plot,detail,owner}) {
  const e=elevation(main.at(0),main.at(main.length))
  const at=e.point,rect=e.rect
  const along=(s,d)=>elevation(at(s,d),at(s+1,d))
  // Die lokalen Flächen überdecken die vereinfachten Wegstriche in
  // derselben Kacheltextur, ohne zusätzliche Boden-Meshes.
  const paint=(p,color)=>plot({p,color,roadway:true})
  function path(points,width) {
    const pts=points.map(p=>at(...p))
    for(let i=1;i<pts.length;i++) {
      const axis=elevation(pts[i-1],pts[i])
      paint(axis.rect(axis.length/2,0,axis.length+.12,width),gravel)
    }
    for(const [s,d] of points) paint(circle(e,s,d,width/2,14),gravel)
  }
  paint([[17,14],[16,29],[24,65],[39,123],[50,171],[57,171],[70,129],[82,81],
    [93,39],[98,16],[90,15],[65,14]].map(p=>at(...p)),grass)
  paint(rect(55,14.9,62,2.3),'#b1ada5')
  paint(rect(55,34.65,61,3.4),gravel)
  path([[21,13],[22.3,23.6],[22.8,33.3],[26.6,36.3],[31.9,37.7],[57.4,38.9],[86.1,39.3],[96,39.6]],6.25)
  path([[87.6,15],[89,29],[86.1,39.3],[76.6,79.9],[70.6,80.1],[70.1,86.4],[45,86.3],
    [36.5,85.7],[27.7,44.5],[26.6,36.3]],3.42)
  path([[76.6,79.9],[87,80.9]],2.8)
  path([[36.5,85.7],[34.3,93.1],[34,95.8],[39.4,120.5],[68.5,121.8],[71,123.8],[73,127]],3.05)
  path([[50,113],[50,129],[53,143],[55,152],[55,165]],2.55)
  path([[57.4,38.9],[57,45],[57,47.6]],4.9)
  path([[50,53],[48,53]],2)
  path([[64,53],[66,53]],2)
  path([[56,58],[54.4,61],[54,63],[54.6,64.6],[56.5,65.4],[58.5,65.1],[60.3,63.8]],3.18)
  paint(circle(e,57,53,6.85),gravel)
  paint(rect(75,51,5.2,5.2),'#b6b3a1')
  paint(rect(56,94,5,8),'#c2b9a6')
  for(const [s,d,w,t] of [[61,94,2,12],[63,88,6,2],[62,101,4,2],[56,98,3,1.6]]) {
    paint(rect(s,d,w,t),'#827445')
    add(at(s,d),(b,lod)=>{
      if(lod===2) return
      const f=e.draw(b),rand=randomSequence(d)
      for(let j=0;j<w*t;j++) {
        const x=s+(rand()-.5)*(w-.7),z=d+(rand()-.5)*(t-.7)
        f.foliage(x,z,.17,.52,.22,.54,j%2?0x718b3d:0x598237,'cover')
        if(!lod) f.foliage(x,z,.39,.14,.39,.14,j%3?0xbb7898:0xf8d76c,'perennial')
      }
    })
  }

  // Terrasse mit vier begehbaren Stufen je Zugang. Höhe und Trittfläche
  // werden aus denselben Rechtecken für Grafik und Physik abgeleitet.
  function slab(s,d,w,t,h) {
    const p=rect(s,d,w,t)
    add(at(s,d),b=>{
      b.prism(p,-.019,h,0x9c9486,h===.64?0xbab09c:cap)
    },[{p,top:h,step:true}])
  }
  slab(55,24.5,60,17,.64)
  for(let j=1;j<=3;j++) {
    const delta=(3.5-j)*.52
    slab(57,33+delta,10,.52,j*.16)
    slab(57,16-delta,10,.52,j*.16)
    slab(25-delta,24.5,.52,16,j*.16)
    slab(85+delta,24.5,.52,16,j*.16)
  }
  const seats=[],shrubs=[]
  function bench(s,d,y,side=1) {
    seats.push([s,d,y,side])
    add(at(s,d),b=>e.draw(b).box(s,d,y-.005,3.05,.53,.018,y?0x938d7e:0x847d6c),
      [{p:rect(s,d,3.22,.62),top:y+.93}])
  }
  for(const side of [-1,1]) for(const [a,b] of [[25,52],[62,85]]) {
    const d=24.5+side*8.32,w=b-a,m=(a+b)/2
    object(along(m,d),w,.46,.91,(f,lod)=>{
      f.box(0,0,.43,w,.45,.87,stone)
      f.box(0,0,.88,w,.54,.09,cap)
      if(!lod) {
        for(let x=-w/2+1;x<w/2;x+=1.45) f.box(x,0,.42,.023,.46,.84,0x837d72)
        f.box(0,0,.42,w,.46,.022,0x888174)
      }
    })
    if(side>0) {
      for(const s of [a+4,b-4]) bench(s,33.51,0)
      for(let s=a+1;s<b-1;s+=.85) shrubs.push([s,32.57,1.04,.61,.39,.55])
      add(at(m,32.57),()=>{},[{p:rect(m,32.57,w-1.3,.9),top:1.36}])
    }
  }
  for(const s of [31,43,68,80]) {
    bench(s,17.02,.64,1)
    bench(s,31.88,.64,-1)
  }
  for(const s of [30,44,69,80]) bench(s,15.43,0,-1)
  for(const [s,d] of [[32,41],[45,41.6],[64,42.4],[80,42],[38,84],[75,77],[50,148]]) {
    object(along(s,d),.16,.16,3.85,f=>{
      f.pole(0,0,1.73,.073,3.46,iron)
      for(let j=0;j<4;j++) f.pole(0,0,3.42+j*.09,.14+j*.095,.095,j===2?0xf7f0ce:iron)
    })
    if(s===45||s===80||s===38) object(along(s+.55,d),.47,.47,.89,f=>{
      f.pole(0,0,.43,.23,.86,steelGrey)
      f.pole(0,0,.87,.24,.042,iron)
    })
  }
  for(const [s,d,r] of [[48,44,1.28],[64,45,1.15],[39,56,1.34],[61.85,63,.96],[47,63,1.23],
    [72,65,1.45],[65,74,1.24],[40,102,1.44],[50,139,1.48]]) {
    shrubs.push([s,d,.73*r,r,r*.87,r])
    add(at(s,d),b=>e.draw(b).foliage(s,d,.09,r*.9,.18,r*.9,0x526e33),
      [{p:circle(e,s,d,r*.85,10),top:r*1.5}])
  }
  for(const [s,d,w] of [[49,93,8],[61,106,13],[66,115,8],[45.7,130,5],[59,150,5]]) {
    for(let j=0;j<w;j++) shrubs.push([s+j-w/2,d,.59,.79,.57,.62])
    add(at(s,d),b=>e.draw(b).hedge(s-.5,d,.25,w,.88,.53,0x526e33),
      [{p:rect(s-.5,d,w,1.1),top:1.12}])
  }
  function groups(items,make) {
    const cells=new Map()
    for(const item of items) {
      const cell=owner(...at(item[0],item[1]))
      if(!cells.has(cell)) cells.set(cell,[])
      cells.get(cell).push(item)
    }
    for(const group of cells.values()) detail(at(group[0][0],group[0][1]),make,{items:group,e})
  }
  groups(seats,benches)
  groups(shrubs,bushes)
  island(e,add,detail)
}
const steelGrey=0x747e7c

function benches(parent,lod,{items,e}) {
  if(lod===2) return
  const parts=[[-1.24,0,.22,.2,.53,.44,stone],[1.24,0,.22,.2,.53,.44,stone],
    [0,-.26,.78,3.22,.087,.28,wood]]
  if(lod) parts.push([0,0,.48,3.22,.61,.08,wood])
  else {
    for(let i=-2;i<=2;i++) parts.push([0,i*.123,.48,3.22,.108,.081,wood])
    for(const x of [-1.24,1.24]) parts.push([x,-.24,.65,.075,.08,.45,iron])
  }
  const [x,z]=e.point(0,0),[u,v]=e.point(1,0)
  const material=new MeshLambertMaterial()
  material.onBeforeCompile=fadeSunShadows
  const mesh=instances(parent,'Parkbänke',new BoxGeometry(),material,items.length*parts.length,(pose,i)=>{
    const [s,d,y,side]=items[Math.floor(i/parts.length)]
    const [a,b,h,w,t,k,c]=parts[i%parts.length],[px,pz]=e.point(s+a,d+side*b)
    pose.position.set(px,y+h,pz)
    pose.scale.set(w,k,t)
    pose.rotation.y=-Math.atan2(v-z,u-x)
    return c
  })
  mesh.receiveShadow=mesh.castShadow=true
}

function bushes(parent,lod,{items,e}) {
  plantInstances(parent,'Formschnitt','shrub',lod,
    items.length,(pose,i)=>{
      const [s,d,y,w,h,t]=items[i],[x,z]=e.point(s,d)
      pose.position.set(x,y,z)
      pose.rotation.y=i*2.4
      pose.scale.set(w,h,t)
      return [0x648437,0x638435,0x809840,0x557631][i%4]
    })
}

function island(e,add,detail) {
  const centre=e.point(57,53),rim=circle(e,57,53,4.37)
  const bed=elevation(centre,e.point(58,53))
  add(centre,(b,lod)=>{
    b.prism(circle(e,57,53,5.07),-.018,.009,stone,0xc2b59c)
    b.prism(rim,.008,.19,stone,cap)
    b.prism(circle(e,57,53,4.13),.18,.25,0x645d43,0x637534)
    const f=bed.draw(b)
    if(!lod) for(let i=0;i<80;i++) {
      const a=i*tau/80
      const pt=r=>bed.point(Math.cos(a)*r,Math.sin(a)*r)
      b.wall(pt(4.37),pt(5.05),.014,.01,.022,0x8e876f)
      if(i%2===0) b.wall(pt(4.13),pt(4.36),.192,.012,.022,0x918a78)
    }
    for(const [s,d,r] of [[-2.75,.82,1.08],[2.58,1.19,1.22],[.15,3.18,.73]]) {
      for(let i=0;i<3;i++) f.foliage(s,d,.79+r*i*.59,r*(1-i*.21),r*.85,r*(1-i*.21),0x648336)
    }
    // Frei modellierte, stehende Figur in Bronze, mit angewinkeltem Arm.
    f.pole(0,0,.54,.55,.65,0x65685d)
    const bronze=0x36483e,light=0x496054
    for(const side of [-1,1]) {
      f.oval(side*.18,-.07,.92,.123,.075,.205,bronze)
      f.box(side*.16,0,1.22,.185,.22,.61,bronze,side*.08)
      f.box(side*.125,0,1.69,.237,.27,.51,light,side*.045)
    }
    f.oval(0,0,1.97,.314,.31,.216,bronze)
    f.oval(0,0,2.32,.33,.45,.214,light)
    f.pole(0,0,2.74,.107,.25,bronze)
    f.oval(0,-.041,2.98,.193,.257,.212,light)
    f.oval(0,0,3.09,.212,.186,.22,bronze)
    f.box(-.343,0,2.35,.16,.18,.5,bronze,-.19)
    f.box(-.416,-.064,1.93,.124,.141,.435,light,-.11)
    f.box(.42,0,2.5,.49,.163,.175,bronze,-.24)
    f.box(.704,-.046,2.65,.133,.16,.55,light,.26)
    f.oval(.78,-.07,2.98,.095,.157,.087,bronze)
  },[{p:rim,top:.25},{p:bed.rect(0,0,.87,.87),top:3.27}])
  detail(centre,(parent,lod)=>{
    const n=[210,100,48][lod]
    for(const flower of [false,true]) {
      const rand=randomSequence(flower?8678:8457)
      plantInstances(parent,flower?'Blüten':'Blüten und Bodendecker',flower?'perennial':'cover',lod,
        Math.ceil(n*(flower?.25:.75)),(pose,i)=>{
          const a=i*2.4,r=3.86*Math.sqrt(rand())
          const [x,z]=bed.point(r*Math.cos(a),r*Math.sin(a))
          pose.position.set(x,flower?.64:.45,z)
          pose.rotation.y=a
          const w=(flower?.13:.46+rand()*.21)*(1+lod*.24)
          pose.scale.set(w,flower?.39:.29,w)
          return flower?[0xffdb59,0xffefe0,0xbf607d][i%3]:[0x687f30,0x7c9133,0x537528][i%3]
        })
    }
  })
}
