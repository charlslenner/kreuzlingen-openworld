import { elevation } from './landmarks.js'

const iron=0x394046, silver=0xa4aaab, concrete=0xc6c3b8, blue=0x195495
const white=0xf4f1df, yellow=0xffce26, wood=0x957452
const crossings=[304,397,546]
const edge=s=>4.05+.95*Math.min(1,Math.max(0,(s-263)/30))
const avenues=[407,416,425,434,443,452,461,470,479,488,497,506,515]
// Beginn, Anzahl, Seite, Abstand des vorderen Randes (nur Querparkfelder).
export const transverse=[[285,6,-1,5.35],[557,11,-1,13],[268,4,1,5.6]]
export const parallel=[[411,3,-1],[506,4,-1],[550,2,1],[560,4,-1]]

// Die Stämme in der Geschäftsstrasse stehen in den Beeten. Vorhandene
// Baumgruppen abseits der beiden Trottoirs bleiben am Kartenpunkt.
export function emmishofenTrees({at},trees) {
  const points=[]
  for(let s=274;s<=529;s+=2) points.push(at(s,6.6))
  for(let i=trees.length-1;i>=0;i--) {
    const [x,z]=trees[i]
    if(points.some(([u,v])=>Math.abs(x-u)<2.35 && Math.hypot(x-u,z-v)<2.35)) trees.splice(i,1)
  }
  function row(stations,d,h,slender=false) {
    for(const s of stations) {
      const [x,z]=at(s,d)
      if(trees.some(([u,v])=>Math.abs(u-x)<2.4 && Math.hypot(u-x,v-z)<2.4)) continue
      trees.push(Object.assign([x,z],{height:h+s%4*.55,species:s%3?'Maple3':'Maple1',slender}))
    }
  }
  row([31,39,46,55,68,79,91,104,113,121,129,141,154,165,176,189,202,214],-8.6,10)
  row([37,61,85,115,136,158,184,197],-11.5,12)
  row([24,38,52,68,80,95,151,224],8.1,6.4)
  row([248,260],-8.1,8)
  // Baumreihe hinter der offenen Rampe, ausserhalb der Stützmauer.
  row([285,293,301],17.6,7.5)
  row([400,417,447],-7.6,10)
  row(avenues,6.65,6.5)
  row([565,578],-22.5,13,true)
  const rowPoints=[325,332,340,346,354,361].map(s=>at(s,-7.5))
  for(const p of trees)
    if(rowPoints.some(([x,z])=>Math.abs(p[0]-x)<1.5&&Math.hypot(p[0]-x,p[1]-z)<1.5)) p.height=8.2
}

export function emmishofenStreet({at,frame,length},owner,emit,project,plot) {
  function add([x,z],draw,solids=[]) {
    const cell=owner(x,z)
    cell.streetObjects??=[]
    cell.streetObjects.push({draw,solids})
  }
  const post=([x,z],top,r=.09)=>({p:[[x-r,z-r],[x+r,z-r],[x+r,z+r],[x-r,z+r]],top})
  function strip(a,d,b,e,width,color=white) {
    const [x,z]=at(a,d),[u,v]=at(b,e),len=Math.hypot(u-x,v-z)
    emit({x:(x+u)/2,z:(z+v)/2,ux:(u-x)/len,uz:(v-z)/len,length:len,width,color,y:-.009})
  }
  function line(a,b,d,width=.13,color) {
    for(let s=a;s<b;s+=2) strip(s,d,Math.min(s+2,b),d,width,color)
  }
  function band(a,b,left,right,color,roadway=false) {
    const points=[]
    for(let s=a;s<b;s+=1.5) points.push(s)
    points.push(b)
    const side=(s,d)=>at(s,typeof d==='function'?d(s):d)
    plot({p:points.map(s=>side(s,left)).concat(points.reverse().map(s=>side(s,right))),color,roadway})
  }
  // Ein einziger Belag anstelle der breiten, abgerundeten Einzelsegmente.
  // Der äussere Rand weitet sich im Übergang zur Geschäftsstrasse auf.
  const paving='#aca99e', bays='#85837d'
  band(123,145,5,10,'#aea892')
  band(263,282,4,16,bays)
  band(278,315,9,19,paving)
  band(280,312,-11,-4,bays)
  band(296,613,-7.5,7.5,paving)
  for(const [a,b,l,r] of [[315,375,-12,-6],[315,377,5,13],[390,455,-15,-6],
    [391,526,6,15],[455,496,-10,-6],[500,550,-12,-6],[525,611,6,11],[590,613,-11,-6]])
    band(a,b,l,r,paving)
  band(555,591,-28,-5,bays)
  band(578,610,-8,7,bays)
  band(364,392,5,18,paving)
  for(const [s,side] of [[312,-1],[315,1],[381,-1],[386,1],[498,-1],[553,-1]]) {
    const mouth=[[s-6,5],[s+6,5],[s+3.3,7.2],[s+2.6,13],[s-2.6,13],[s-3.3,7.2]]
    plot({p:mouth.map(([t,d])=>at(t,d*side)),color:'#827f79',roadway:true})
  }
  for(let s=0;s<length;s+=24) {
    const stop=Math.min(length,s+24.06)
    band(s,stop,t=>-edge(t),edge,undefined,true)
    band(s,stop,t=>-edge(t),edge,'#b9b4a95c',true)
    if(s>=288) band(s,stop,0,edge,'#2b303a44',true)
  }
  // Bordsteinunterbrüche an den Einmündungen und Parkfeldern.
  const breaks=[
    [[268,307],[308,317],[375,389],[409,432],[490,504],[506,531],[546,594]],
    [[259,285],[302,320],[373,395],[523,536],[548,564],[577,613]]
  ]
  for(const side of [-1,1]) {
    for(let s=6;s<612;s+=2) {
      if(breaks[side===1?1:0].some(([a,b])=>s>=a&&s<b)) continue
      const a=at(s,side*(edge(s)+.09)),b=at(s+2,side*(edge(s+2)+.09))
      add(a,(batch,lod)=>{
        if(lod<2) batch.wall(a,b,.013,.064,.18,s<285?0xa19f96:concrete)
        if(!lod&&s%22===0) batch.wall(a,at(s+.52,side*(edge(s+.52)+.09)),.049,.009,.18,iron)
      })
    }
    for(let s=319;s<592;s+=5) {
      if(crossings.some(t=>Math.abs(s+1-t)<5)) continue
      line(s,s+1.9,side*3.5,.145,yellow)
    }
    for(const s of [381,386]) {
      const dir=s===381?-1:1
      if(dir!==side) continue
      for(let j=-3;j<=3;j++) {
        const v=s+j*.65
        const tri=[[v-.25,5.35],[v+.25,5.35],[v,6.04]].map(([u,d])=>{
          const [x,z]=at(u,side*d)
          return [x,-.006,z]
        })
        add(at(s,5*side),b=>b.triangles(tri,[0,1,2],white,side>0))
      }
      for(let i=0;i<7;i++) strip(s-1.8,side*(7.2+i*.95),s+1.8,side*(7.2+i*.95),.48,yellow)
    }
  }
  for(let s=5;s<595;s+=8) {
    if(crossings.some(t=>Math.abs(t-s-1)<10)||s>322&&s<348||
      s>=13&&s<=32||s>240&&s<266||s>518&&s<538||s>563&&s<583) continue
    line(s,s+3,0)
  }
  for(const [a,b] of [[14,32],[243,266],[518,536],[563,583]]) line(a,b,0)
  strip(323,0,344,-1.45,.13)
  line(323,344,0)
  strip(344,0,344,-1.45,.13)
  line(591,610,0,.17)
  for(let s=593;s<610;s+=3) line(s,s+1.42,3.65,.13)
  for(let s=566;s<=581;s+=2) strip(s,4,s+1.2,5.24,.15)
  for(const [s,n,side,d] of transverse) {
    for(let i=0;i<=n;i++) {
      const t=s+i*2.55
      strip(t,d*side,t,(d+4.75)*side,.105)
    }
    line(s,s+n*2.55,d*side,.105)
  }
  for(const [s,n,side] of parallel) {
    for(let j=0;j<=n;j++) strip(s+6*j,5*side,s+6*j,7.05*side,.12)
    line(s,s+n*6,7.05*side,.12)
  }
  for(const s of crossings) {
    for(const side of [-1,1]) for(let j=0;j<4;j++)
      line(s-1.84,s+1.84,side*(1.23+1.08*j),.55,yellow)
    const shape=[[-4,-.25],[-3.56,-.67],[3.56,-.67],[4,-.25],[4,.25],[3.56,.67],[-3.56,.67],[-4,.25]]
    const p=shape.map(([u,v])=>at(s+u,v))
    add(at(s),b=>b.prism(p,-.022,.12,0x95948c,concrete),[{p,top:.12}])
    for(const side of [-1,1]) {
      const [x,z]=at(s+side*3.1),{dx,dz}=frame(s)
      add([x,z],b=>{
        b.pole(x,.69,z,.146,1.15,iron)
        for(let i=0;i<3;i++) b.pole(x,.37+i*.32,z,.149,.154,yellow)
      },[post([x,z],1.26,.15)])
      const [u,v]=at(s+side*2.4,side*5.7),yaw=Math.atan2(-dx*side,-dz*side)
      add([u,v],(b,lod)=>{
        if(lod===2) return
        b.pole(u,1.24,v,.047,2.48,silver)
        b.box(u,2.55,v,.77,.77,.073,blue,yaw)
        for(const angle of [yaw,yaw+Math.PI]) {
          const point=(w,y,d)=>[u+w*Math.cos(angle)+d*Math.sin(angle),y,v-w*Math.sin(angle)+d*Math.cos(angle)]
          b.triangles([point(-.34,2.25,.05),point(.34,2.25,.05),point(0,2.87,.05)],[0,1,2],white)
          for(const [x,y,tilt,h] of [[0,2.65,0,.07],[0,2.53,-.23,.16],[.05,2.39,.6,.17],[-.05,2.39,-.6,.17]])
            b.box(...point(x,y,.064),.053,h,.02,iron,angle,tilt)
        }
      },[post([u,v],2.95)])
    }
  }
  railway(at,project,add,post)
  furnishings(at,frame,add,post)
}

function railway(at,project,add,post) {
  for(const [start,end,d] of [[21,277,-4.65],[51,118,4.65],[147,259,4.65],[281,301,5.45]]) {
    for(let t=start;t<end;t+=3) {
      const a=at(t,d),b=at(Math.min(end,t+3),d),e=elevation(a,b)
      add(a,(batch,lod)=>{
        batch.wall(a,b,.75,.17,.125,silver)
        if(lod===2) return
        batch.wall(a,b,.66,.04,.149,0x717878)
        batch.pole(a[0],.35,a[1],.066,.73,iron)
      },[{p:e.rect(e.length/2,0,e.length,.15),top:.84}])
    }
  }
  for(let t=122;t<231;t+=3) {
    const a=at(t,-5.55),b=at(t+3,-5.55)
    const e=elevation(a,b),w=e.length
    add(a,(batch,lod)=>{
      const f=e.draw(batch)
      f.box(w/2,0,1.06,w+.05,.23,2.15,t%2?0x99a2aa:0x939ea8)
      f.box(0,0,1.09,.135,.34,2.21,0x707981)
      if(lod===2) return
      for(let i=1;i<5;i++) f.box(w/2,0,i*.42,w,.25,.034,0x727d87)
      f.box(w/2,0,2.13,w,.29,.08,silver)
    },[{p:e.rect(w/2,0,w,.27),top:2.19}])
  }
  for(const [a,b,d] of [[8,53,7.19],[54,99,8.8],[29,129,-7.55],[130,225,-8.35],[230,266,-11]]) {
    for(let t=a;t<b;t+=3) {
      const [x,z]=at(t,d)
      add([x,z],(batch,lod)=>{
        const h=1.45+.4*Math.sin(t)
        batch.bush(x,.88,z,2,h,2,t%2?0x567437:0x65833b)
        if(lod<2) {
          batch.bush(x+.64,1.53,z-.43,1.55,h*.85,1.65,0x769344)
          if(!lod) for(let j=0;j<5;j++) {
            const [u,v]=at(t+j*.69,d-Math.sign(d)*(1.3+.25*Math.sin(j+t)))
            batch.bush(u,1.32+Math.sin(t*j)*.54,v,.65,.81,.68,j%2?0x58763c:0x6b8b43)
          }
        }
      },[post([x,z],1.52,1.05)])
    }
  }
  // Bestehende Portale am westlichen Ende der drei Schienenstränge fortsetzen.
  const track=elevation(project([87.56,-243.41]),project([-19.57,-275.21]))
  for(const s of [-58,-87,-116]) {
    const a=track.point(s,3.1),b=track.point(s,-21.8)
    add(a,(batch,lod)=>{
      for(const [x,z] of [a,b]) batch.pole(x,4.1,z,.108,8.2,iron)
      batch.wall(a,b,8,.16,.19,iron)
      if(lod===2) return
      const f=track.draw(batch)
      f.box(s,-9.35,7.53,.14,24.9,.1,iron)
      for(let j=-21;j<=3;j+=1.5) f.box(s,j,7.76,.1,.083,.48,iron)
      for(const d of [0,-5,-11,-17]) {
        f.box(s,d,7.06,.07,.07,1.23,iron)
        f.box(s+14.5,d,6.45,29,.035,.035,iron)
      }
    },[post(a,8.2),post(b,8.2)])
  }
}

function furnishings(at,frame,add,post) {
  for(const s of [32,72,109,149,188,220,255,292,327,363,405,437,469,502,534,570,590]) {
    const side=s<265||s===570?-1:1
    const [x,z]=at(s,side*(s===570?7.64:s<265?4.96:5.46)),{dx,dz}=frame(s)
    const yaw=Math.atan2(dz*side,-dx*side)
    add([x,z],(b,lod)=>{
      if(lod===2) return
      b.pole(x,4.07,z,.073,8.15,iron)
      const arm=(d,y,w,h,l,c)=>b.box(x+d*Math.sin(yaw),y,z+d*Math.cos(yaw),w,h,l,c,yaw)
      arm(1,8.1,.094,.1,2,iron)
      arm(2,8.08,.35,.17,.89,iron)
      arm(2,7.98,.29,.045,.81,white)
    },[post([x,z],8.2)])
  }
  const [x,z]=at(26,5.1),{dx,dz}=frame(26)
  add([x,z],b=>{
    b.pole(x,1.2,z,.051,2.4,silver)
    for(const [d,w,color] of [[0,.84,iron],[.018,.79,white],[.036,.62,iron],[.054,.56,0xffa916]])
      b.box(x-d*dx,2.4,z-d*dz,w,w,.027,color,Math.atan2(-dx,-dz),Math.PI/4)
  },[post([x,z],2.95)])
  for(const s of avenues) {
    const e=elevation(at(s-1,6.65),at(s+1,6.65))
    add(at(s,6.65),(b,lod)=>{
      if(lod===2) return
      const f=e.draw(b)
      // Kleine, versetzte Blattgruppen im Inneren der instanzierten Krone.
      for(let i=0;i<(lod?2:6);i++) {
        const a=s+2.4*i
        f.foliage(1+.62*Math.sin(a),.58*Math.cos(a),3.71+.26*i+.3*Math.sin(s),
          .76,.92,.79,[0x586f37,0x68893f,0x435d32][i%3])
      }
      f.box(1,0,.04,2.64,1.65,.12,concrete)
      f.box(1,0,.112,2.44,1.48,.044,0x616139)
      for(const side of [-1,1]) {
        f.box(1+side*.66,0,1.27,.081,.1,2.54,wood)
        f.box(1,side*.065,2.33,1.56,.08,.112,wood)
        if(!lod) for(let i=0;i<4;i++) {
          f.foliage(.19+.53*i,.46*side,.21,.38,.22,.34,0x658447)
          f.foliage(.19+.53*i,.46*side,.39,.11,.097,.11,i%2?0xab83aa:0xe5ae4c)
        }
      }
    },[{p:e.rect(1,0,2.64,1.65),top:.12},...[-1,1].map(i=>post(e.point(1+.66*i,0),2.54))])
  }
  for(const s of [421,448,484,511]) {
    const e=elevation(at(s-1,6.4),at(s+1,6.4))
    add(e.point(1,0),(b,lod)=>{
      if(lod===2) return
      const f=e.draw(b)
      for(const u of [.24,1.76]) f.box(u,0,.22,.08,.47,.44,iron)
      for(let i=0;i<4;i++) {
        f.box(1,i*.138-.2,.475,2,.126,.066,wood)
        f.box(1,-.23,.65+i*.093,2,.072,.078,iron)
      }
      for(const u of [2.62,3.18,3.74]) {
        f.box(u,0,.77,.055,1,.052,silver)
        for(const d of [-.48,.48]) f.pole(u,d,.38,.027,.78,silver)
      }
    },[{p:e.rect(1,0,2,.52),top:.99}, ...[2.62,3.18,3.74].map(u=>({p:e.rect(u,0,.08,1),top:.8}))])
  }
  for(const d of [-7.63,7.63]) {
    const p=at(559,d)
    const e=elevation(p,at(559,d-1))
    add(p,(b,lod)=>{
      const f=e.draw(b)
      f.pole(0,0,4.9,.06,9.8,silver)
      f.box(.67,0,7.36,1.27,.055,4.6,0xd82132)
      f.box(.67,0,7.18,.7,.08,4.24,white)
      f.box(.67,0,9,1.12,.095,1.22,0xd82132)
      f.box(.67,0,9,.79,.12,.24,white)
      f.box(.67,0,9,.24,.12,.79,white)
    },[post(p,9.8)])
  }
}
