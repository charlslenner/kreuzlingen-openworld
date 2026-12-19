import { elevation } from './landmarks.js'

const iron=0x424a50,silver=0x9ba2a3,concrete=0xc6c4ba,white=0xf8f6ea,yellow=0xffcf33
const paving='#ada99f',parking='#888680'
const beds=[27,37,138,162,249,278,345,372,446]
// Anfang, Anzahl, Seite und Abstand von der Achse.
export const perpendicular=[[46,3,1,4.36],[308,5,1,4.8],[456,8,-1,5.22],[484,4,-1,5.22],
  [475,6,1,4.75],[493,3,1,4.74],[524,2,-1,3.65],[535,3,-1,3.66]]
export const parallelBays=[[29,1,1],[56,4,-1],[68,2,1],[204,6,-1],[349,3,1]]
const taper=(s,a,b)=>Math.max(0,Math.min(1,(s-a)/(b-a)))
function radius(s) {
  if(s<12) return 2.72+2.25*(1-taper(s,5,12))**2
  if(s<305) return 2.72
  if(s<383) return 2.72+.32*taper(s,305,324)
  if(s<406) return 3.04+.78*taper(s,383,389)+1.32*taper(s,396,400)**2
  return 2.84+1.52*(1-taper(s,414,420))**2
}

// Die Doppelreihe steht bereits in der Basiskarte. Nur die Kronen anheben
// und einzelne Stämme aus Parkfeldern oder der Haltestelle versetzen.
export function brueckenTrees({at},trees) {
  const positions=[]
  for(let s=6;s<563;s+=2) {
    if(s>391&&s<425) continue
    const [x,z]=at(s),[u,v]=at(s,1)
    positions.push({s,x,z,dx:u-x,dz:v-z})
  }
  const xs=positions.map(p=>p.x),zs=positions.map(p=>p.z)
  const left=Math.min(...xs)-16,right=Math.max(...xs)+16
  const near=Math.min(...zs)-16,far=Math.max(...zs)+16
  for(let i=trees.length-1;i>=0;i--) {
    const p=trees[i]
    if(p[0]<left||p[0]>right||p[1]<near||p[1]>far) continue
    let nearest=16,station,d
    for(const {x,z,s,dx,dz} of positions) {
      const a=p[0]-x,b=p[1]-z
      if(Math.abs(a)>nearest||Math.abs(b)>nearest) continue
      const r=Math.hypot(a,b)
      if(r>=nearest) continue
      const t=a*dz-b*dx
      if(Math.abs(t)>1.1) continue
      nearest=r
      station=s+t
      d=a*dx+b*dz
    }
    if(station===undefined) continue
    const s=station
    if(s>104&&s<289&&d<-3.5&&d>-14) {
      p.species=d>-9?'Maple3':'Maple1'
      p.height=(d<-9?9.3:11.7)+i%5*.67
      if(d>-7.5) {
        const side=s>199&&s<245?-6.26:s>124&&s<147?-5.92:Math.max(-6.76,Math.min(-5.47,d))
        const [x,z]=at(s,side)
        p[0]=x
        p[1]=z
      }
    } else if(s>324&&s<390&&d<0&&d>-8) {
      p.species='Maple3'
      p.height=7.75+(i%4)*.63
      p.treeGrate=true
    } else if(Math.abs(d)<7.4 || (s>453&&s<509&&Math.abs(d)<10.8)) {
      trees.splice(i,1)
    } else if(s>115&&s<181&&d>7.4) {
      p.height=8+i%5
      p.species=i%2?'Pine1':'Maple3'
    }
  }
  function plant(s,d,height,species='Maple3') {
    const [x,z]=at(s,d)
    if(!trees.some(([a,b])=>Math.abs(a-x)<1.8&&Math.hypot(a-x,b-z)<1.8))
      trees.push(Object.assign([x,z],{height,species}))
  }
  for(const s of beds) plant(s,3.81,5.6+s%3*.41)
  for(const [s,d,h] of [[14,-7,5.7],[34,-10.9,7],[53,-7,6],[83,-6,7],[99,-6.34,12],[119,6.4,7],
    [127,7.63,11],[144,8.25,9],[157,7.45,8],[179,6.27,9],[185,5.72,7],[204,6.42,9],
    [246,6.86,8],[266,7.27,5],[303,-6.7,10],[322,5.36,7],[432,-5.9,8],[444,-6.1,9],
    [491,6,11],[508,-6.9,6],[517,7.83,13],[545,-5.9,7],[557,-6.26,8],[562,6.24,9.6],[554,6.94,6.5],[324,11,9],[314,14,7]]) plant(s,d,h,s%2?'Maple1':'Maple3')
}

export function brueckenStreet({at},owner,emit,plot,trees) {
  function add(point,draw,solids=[]) {
    const cell=owner(...point)
    cell.streetObjects??=[]
    cell.streetObjects.push({draw,solids})
  }
  function band(a,b,l,r,color,roadway=false) {
    const side=(s,d)=>at(s,typeof d==='function'?d(s):d)
    const steps=Math.ceil((b-a)/1.25)
    const points=Array.from({length:steps+1},(_,i)=>a+(b-a)*i/steps)
    plot({p:points.map(s=>side(s,l)).concat(points.reverse().map(s=>side(s,r))),color,roadway})
  }
  function strip(a,d,b,e,width=.12,color=white) {
    const [x,z]=at(a,d),[u,v]=at(b,e),length=Math.hypot(u-x,v-z)
    emit({x:(x+u)/2,z:(z+v)/2,ux:(u-x)/length,uz:(v-z)/length,length,width,color,y:-.007})
  }
  function line(a,b,d,width,color) {
    for(let s=a;s<b;s+=2) strip(s,d,Math.min(s+2,b),d,width,color)
  }
  // Gehwege und Vorplätze unter den verbleibenden Querverbindungen.
  for(const [a,b,l,r] of [[5,92,-10,5],[6,57,4,9],[90,289,2,5.12],[160,165,4.62,5.63],[246,252,4.68,5.8],[96,145,-4.39,-2],
    [185,199,-5,-2],[286,328,2,6],[298,332,5.5,17.8],[296,329,-5,-2],[427,441,-8,8],[323,395,-11,10],[415,447,-9,9],[444,562,2,4.48],
    [446,498,-4.73,-2],[520,526,3.67,9.64],[498,563,-3.54,-2],[31,55,-15,-7],[54,64,-18,-5],
    [117,127,4,14],[156,161,4,17],[199,208,4,12],[244,253,4,13],[438,453,-12,-4],
    [494,503,-11,-4],[506,516,4,12],[544,551,-10,-3]])
    band(a,b,l,r,paving)
  for(const s of beds) band(s-2,s+2,3.6,5.33,paving)
  band(503,511,-5.64,-3,paving)
  band(528,561,5.66,10.6,'#d0ccc0')
  band(452,497,-12.6,-10.1,paving)
  for(const [a,n,side,d] of perpendicular) {
    const b=a+n*2.5
    band(a,b,side*2.48,side*(d+4.99),parking)
    for(let i=0;i<=n;i++) strip(a+i*2.5,d*side,a+i*2.5,(d+4.75)*side,.097,yellow)
  }
  for(const [a,n,side] of parallelBays) {
    const b=a+n*6,d=side*(radius(a)+.03)
    band(a,b,d-side*.2,d+2.19*side,parking)
    line(a,b,d,.119,a===29?yellow:white)
    for(let i=0;i<=n;i++) strip(a+i*6,d,a+i*6,d+2.11*side,.098,a===29?yellow:white)
  }
  for(const [a,b] of [[4.95,399.6],[414.45,567.54]]) {
    band(a,b,s=>-radius(s),radius,undefined,true)
    band(a,b,s=>-radius(s),radius,a<10?'#b4ab9857':'#c5b9a977',true)
  }
  // Runde Mündungen mit zurücklaufendem Randstein.
  const mouths=[[171,1],[193.6,-1],[291,1],[297,-1],[462.2,1]]
  for(const [s,sign] of mouths) for(const k of [-1,1]) {
    const r=radius(s),corner=[]
    for(let i=0;i<=8;i++) {
      const t=i*Math.PI/16
      corner.push(at(s+k*(5.05-2.8*Math.sin(t)),sign*(r+2.8*(1-Math.cos(t)))))
    }
    const p=[at(s,0),at(s+k*5.05,0),...corner,at(s,sign*(r+2.8))]
    plot({p,color:'#79766e',roadway:true})
    add(corner[0],(b,lod)=>{
      if(lod<2) for(let i=1;i<corner.length;i++) b.wall(corner[i-1],corner[i],.019,.078,.18,concrete)
    })
  }
  for(const side of [-1,1]) {
    const gaps=[...mouths.filter(([,k])=>k===side).map(([s])=>[s-5,s+5]),
      ...parallelBays.filter(([,,k])=>k===side).map(([s,n])=>[s,s+6*n]),
      ...(side<0?[[41,46],[51,56],[95,100],[305,313],[324,329],[445,454],[476,485],[501,508],[544,552]]:
        [[41,54],[117,127],[156,161],[199,209],[244,253],[297,322],[382,387],[506,516]])]
    for(const [a,b] of [[5,399],[415,563]]) for(let s=a;s<b;s++) {
      if(gaps.some(([l,r])=>s>=l&&s<r)) continue
      const edge=t=>at(t,side*(radius(t)+.08)),p=edge(s),q=edge(s+1)
      add(p,(batch,lod)=>{
        if(lod===2) return
        batch.wall(p,q,.014,.068,.17,concrete)
        if(!lod&&s%17===0) {
          const e=elevation(p,q).draw(batch)
          e.box(.5,.17*side,.004,.51,.28,.04,iron)
          for(let j=0;j<6;j++) e.box(.31+.076*j,.17*side,.028,.028,.27,.01,silver)
        }
      })
    }
  }
  for(let i=-3;i<=3;i++) strip(7.51,.98*i,11.12,.85*i,.49,yellow)
  for(const [a,b] of [[11,22],[157,183],[281,310]]) for(let s=a;s<b;s+=3.45) line(s,s+1.6,0,.134)
  for(const [s,side] of mouths.slice(0,4)) {
    for(let j=0;j<4;j++) strip(s-2.16+j*1.18,2.76*side,s-1.51+j*1.18,2.76*side,.125)
    for(let j=0;j<3;j++) strip(s-2.67+j*1.13,.49*side,s-2.12+j*1.13,1.02*side,.128)
  }
  for(let i=0;i<9;i++) strip(129+i*.091,-4.14,129+i*.091,-2.97,.053)
  line(127,143,-2.98,.115)
  line(382,388,0,.135)
  strip(382,0,388,1.04,.14)
  line(388,391.55,1.04,.135)
  const island=[[387.6,-.39],[388,-.61],[391.56,-.61],[392,-.37],[392,.37],[391.56,.61],[388,.61],[387.6,.39]].map(p=>at(...p))
  add(at(390),b=>b.prism(island,-.025,.135,concrete,0x90918d),[{p:island,top:.135}])
  for(const s of [388.22,391.43]) {
    const e=elevation(at(s,-1),at(s,1))
    add(at(s),b=>{
      const f=e.draw(b)
      f.pole(1,0,.78,.127,1.38,iron)
      for(let i=0;i<4;i++) f.pole(1,0,.32+.32*i,.13,.157,yellow)
    },[{p:e.rect(1,0,.26,.26),top:1.48}])
  }
  for(const p of trees) if(p.treeGrate) {
    const [x,z]=p
    add(p,(b,lod)=>{
      if(lod===2) return
      b.pole(x,-.006,z,.69,.026,0x666560)
      b.pole(x,.012,z,.38,.018,0x554c3b)
      if(!lod) for(let i=0;i<18;i++) {
        const a=i*Math.PI/9
        b.box(x+.52*Math.sin(a),.014,z+.52*Math.cos(a),.033,.017,.235,iron,a)
      }
    })
  }
  streetFurniture({at,owner,add})
  gardens(at,add)
}

function streetFurniture({at,owner,add}) {
  function object(s,d,w,depth,h,draw,across=false) {
    const e=elevation(at(s,d),across?at(s,d-1):at(s+1,d))
    add(at(s,d),(b,lod)=>draw(e.draw(b),lod),[{p:e.rect(0,0,w,depth),top:h}])
    return e
  }
  function sign(e,y,w,h,name,paint) {
    const label=e.label(0,.04,y,w,h,name,'roadside')
    label.labels[0].paint=ctx=>{
      ctx.fillStyle='#faf9ee'
      ctx.fillRect(0,0,512,96)
      ctx.scale(512/96*h/w,1)
      ctx.textAlign='center'
      ctx.fillStyle='#22282e'
      paint(ctx)
    }
    owner(label.x,label.z).signs.push(label)
  }
  for(const s of [18,49,76,110,144,182,214,245,283,314,338,368,436,460,482,507,534,559]) {
    const d=s>420?-3.31:s>310?-3.65:s===214?4.54:s===76?-5.54:-4.63
    object(s,d,.16,.17,7.7,(f,lod)=>{
      if(lod===2) return
      f.pole(0,0,3.74,.067,7.48,iron)
      f.box(0,Math.sign(d)*.32,7.49,.19,1.05,.142,iron)
      f.box(0,Math.sign(d)*.61,7.41,.17,.61,.062,white)
    })
  }
  for(const s of [13,175,302]) {
    const d=s===13?-5.07:s===175?-4.1:4.74
    const e=object(s,d,.16,.16,2.8,(f,lod)=>{
      if(lod<2) f.pole(0,0,1.32,.052,2.64,silver)
    },true)
    const name=s===302?'Dufourstrasse':'Brückenstr.'
    const label=e.label(0,0,2.59,1.64,.33,name,'roadside')
    label.labels[0].paint=ctx=>{
      ctx.fillStyle='#155592'
      ctx.fillRect(0,0,512,96)
      ctx.fillStyle='white'
      ctx.font='bold 68px Arial'
      ctx.textAlign='center'
      ctx.fillText(name,256,71,490)
    }
    owner(label.x,label.z).signs.push(label)
  }
  const pole=(f,lod)=>{
    if(lod<2) f.pole(0,0,1.17,.05,2.36,silver)
  }
  const crossing=object(391,-4.32,.16,.16,3.06,(f,lod)=>{
    if(lod<2) f.pole(0,0,1.37,.048,2.75,silver)
  },true)
  sign(crossing,2.65,.82,.82,'Fussgängerstreifen',ctx=>{
    ctx.fillStyle='#1b5493'
    ctx.fillRect(0,0,96,96)
    ctx.fillStyle='white'
    ctx.beginPath()
    ctx.moveTo(48,8)
    ctx.lineTo(89,82)
    ctx.lineTo(7,82)
    ctx.fill()
    ctx.fillStyle='#1e2629'
    ctx.beginPath()
    ctx.arc(45,37,5,0,Math.PI*2)
    ctx.fill()
    ctx.strokeStyle='#1e2629'
    ctx.lineWidth=5
    for(const [x,y,u,v] of [[46,43,50,57],[50,57,39,71],[50,57,62,71],[46,44,36,54],[46,44,60,48]])
      { ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(u,v); ctx.stroke() }
    for(let i=0;i<5;i++) ctx.fillRect(23+i*11,74,7,4)
  })
  const zone=object(446,3.15,.76,.21,2.8,(f,lod)=>{
    pole(f,lod)
    if(lod<2) {
      f.box(0,0,.76,.88,.14,.61,white)
      for(const k of [-1,1]) f.box(0,.085,.76+k*.134,.49,.05,.18,iron,k*.67)
    }
  },true)
  sign(zone,2.14,.79,1.14,'Zone 30',ctx=>{
    ctx.font='bold 13px Arial'
    ctx.fillText('ZONE',33,18)
    ctx.strokeStyle='#b72c36'
    ctx.lineWidth=6
    ctx.beginPath()
    ctx.arc(33,54,23,0,Math.PI*2)
    ctx.stroke()
    ctx.font='bold 24px Arial'
    ctx.fillText('30',33,62)
  })
  const tower=object(337,-7.5,.81,.36,2.68,(f,lod)=>{
    f.box(0,0,1.32,.81,.36,2.64,white)
    f.box(0,0,.09,.94,.45,.18,iron)
    if(lod<2) f.box(0,.162,1.36,.78,.16,2.46,white)
  },true)
  const label=tower.label(0,.25,1.36,.75,2.36,'medbase','roadside')
  label.labels[0].vertical=true
  label.labels[0].paint=ctx=>{
    ctx.fillStyle='#eef1ee'
    ctx.fillRect(0,0,512,96)
    ctx.fillStyle='#1b3c55'
    ctx.font='italic bold 69px Arial'
    ctx.scale(1.58,1)
    ctx.fillText('medbase',13,72,298)
  }
  owner(label.x,label.z).signs.push(label)
  object(133,-4.19,.24,.19,3.25,(f,lod)=>{
    if(lod===2) return
    f.pole(0,0,1.6,.041,3.2,silver)
    f.box(0,0,2.86,.63,.11,.64,0xe48024)
    f.face(0,.071,2.95,.06,.27,white)
    f.face(0,.071,2.71,.068,.069,white)
    f.box(0,0,1.86,.46,.12,.85,0x375d89)
    f.face(0,.068,1.86,.41,.72,white)
    f.face(0,.078,2.14,.41,.13,yellow)
    for(let i=0;i<7;i++) f.face(0,.08,1.6+i*.062,.32,.017,silver)
    f.box(0,0,.76,.32,.24,.43,iron)
  },true)
  object(202.4,-4.4,.34,.35,1.63,(f,lod)=>{
    f.box(0,0,.67,.16,.18,1.35,silver)
    f.box(0,0,1.39,.36,.32,.67,iron)
    f.face(0,.17,1.51,.26,.16,0x466ba3)
    f.face(0,.17,1.26,.16,.093,white)
  },true)
  for(const [s,d] of [...beds.map(s=>[s,1]),[204,-1],[240,-1]]) {
    object(s+(s===240?1.35:-1.35),d*3.02,.15,.14,1.05,f=>{
      f.pole(0,0,.51,.062,1.03,white)
      f.pole(0,0,.81,.067,.32,iron)
      f.pole(0,0,.84,.069,.085,white)
    })
  }
  for(const [s,d] of [[31,-5.15],[304,6.76],[505,-4.66],[506.6,-4.66]]) object(s,d,1.38,.86,1.24,f=>{
    f.box(0,0,.66,1.34,.83,1.03,0x517649)
    f.box(0,0,1.23,1.42,.92,.12,0x658f55)
    for(const u of [-.57,.57]) f.box(u,0,.1,.13,.69,.2,iron)
  })
  for(const [s,d] of [[300,4.21],[301.3,4.21],[302.6,4.21],[509,-4.47],[510.2,-4.47]]) object(s,d,.79,.79,1.24,f=>{
    f.pole(0,0,.51,.39,1.03,silver)
    f.pole(0,0,1.04,.42,.13,iron)
    f.pole(0,0,1.16,.25,.14,silver)
  })
  for(const [s,d] of [[33,-6.2],[45.67,-6.88],[82,-8.1],[177,6.87],[300,-6.95],[315,-6.5],[444,-7.69],[454,-7.65],[514,6.67]]) {
    object(s,d,1.42,1.08,.87,(f,lod)=>{
      f.foliage(0,0,.44,.87,.68,.71,0x4c713a)
      if(lod<2) for(let j=0;j<5;j++) {
        const a=j*2.4
        f.foliage(.59*Math.cos(a),.49*Math.sin(a),.64+.17*Math.sin(s+j),.43,.47,.37,j%2?0x78904b:0x62813b)
      }
    })
  }
  for(let j=0;j<4;j++) {
    const s=35+j*2.78
    object(s,-7.65,2.81,4.16,1.8,(f,lod)=>{
      for(let i=0;i<10;i++) f.box(0,i*.38-1.72,.09*(i+1),2.85,.4,.18*(i+1),concrete)
    })
  }
}

function gardens(at,add) {
  // Die flache Böschung bleibt vor dem separaten kartierten Weg.
  for(const [a,b,d] of [[104,126,2.86],[126,144,4.5],[144,189,2.86],[199,204,2.86],[204,240,4.99],[240,288,2.86]]) {
    for(let s=a;s<b;s+=3) {
      const next=Math.min(s+3,b)
      const row=(t,h)=>[[d,-.014],[(d+7.34)/2,h],[7.34,-.014]].map(([v,y])=>{
        const [x,z]=at(t,-v)
        return [x,y,z]
      })
      const height=t=>.29*Math.min(1,(t-a)/3,(b-t)/3)
      const p=row(s,height(s)).concat(row(next,height(next)))
      add(at(s,-5),batch=>{
        batch.triangles(p,[0,3,4,0,4,1],0x80994e)
        batch.triangles(p,[1,4,5,1,5,2],0x768f4f)
      })
    }
  }
  for(const s of beds) {
    const e=elevation(at(s-1.6,3.81),at(s+1.6,3.81))
    const p=[[0,-.37],[3.2,-.37],[3.2,.48],[2.8,.94],[.45,.94],[0,.49]].map(q=>e.point(...q))
    add(at(s,3.56),(b,lod)=>{
      b.prism(p,-.025,.14,concrete,0x5c583f)
      if(lod===2) return
      const f=e.draw(b)
      for(const k of [-1,1]) {
        f.pole(1.6+k*.56,0,1.25,.052,2.5,0x937353)
        f.box(1.6,k*.067,2.27,1.4,.083,.09,0x91764f)
      }
      for(let i=0;i<6;i++) f.foliage(.38+i*.47,.34,.29,.39,.29,.39,i%2?0x617f38:0x799843)
    },[{p,top:.16}])
  }
  for(const [a,b,d,h,kind] of [
    [30,33,-6.6,1.16],[57,79,-7.19,.76],[84,93,-6.23,1.34],
    [95,99,-12.32,1.4],[85,89,4.96,1,'metal'],[102,115,5.23,1,'metal'],[126,155,5.81,1.4,'metal'],
    [176,191,5.26,1.86],[196,200,5.2,1.47],[208,221,5.25,1.57,'metal'],
    [222,226,5.14,1.35],[228,244,5.26,1.85,'metal'],[253,282,5.52,1.06,'wood'],
    [215,236,-13.6,2.17],[255,282,-13.54,1.7],[305,323,-8.43,1.24],[307,328,15.9,1.2],[323,328,7.62,.8],
    [448,456,5.48,.97],[449,455,-10.11,.73],[477,483,-11.05,.8],[511,516,-6.1,1.16],[497,503,-7.61,1.19],[528,561,5.38,.61],[552,561,-4.92,1.38]
  ]) {
    for(let s=a;s<b;s+=2.5) {
      const e=elevation(at(s,d),at(Math.min(s+2.5,b),d)),w=e.length
      const hedge=kind!=='wood'&&a!==85
      const depth=hedge?.87:.11
      add(e.point(w/2,0),(batch,lod)=>{
        const f=e.draw(batch)
        if(hedge) {
          f.box(w/2,0,h*.43,w+.038,.89,h*.86,h<.7?0x98a83c:0x446635)
          for(let j=0;j<(lod===2?1:4);j++) {
            const x=w*(j+.5)/(lod===2?1:4)
            f.foliage(x,.02,h*.77,lod===2?w*.72:.49,h*(.29+.08*Math.sin(s+j)),.53,
              h<.7?0x9eaf47:[0x517638,0x628539,0x476f36][j%3])
          }
        }
        if(kind&&lod<2) {
          const wood=kind==='wood',v=hedge?.61:0
          f.box(w/2,v,.09,w,.18,.18,concrete)
          for(const y of [.35,1]) f.box(w/2,v,y,w,.048,.05,iron)
          f.box(0,v,.59,.095,.1,1.22,wood?iron:concrete)
          if(!lod) for(let x=.07;x<w;x+=wood?.151:.218)
            f.box(x,v,.65,wood?.103:.029,.055,1.04,wood?0x765b3e:iron)
        }
      },[{p:e.rect(w/2,0,w,depth),top:h}])
    }
  }
  // Gestufte Betoneinfassung beim Zugang zum Baumweg.
  for(let i=0;i<12;i++) {
    const s=183+i*.32,e=elevation(at(s,-5.76),at(s+.32,-5.76)),h=.22+.043*i
    add(at(s,-5.76),b=>e.draw(b).box(.16,0,h/2,.309,.29,h,0x99968a),
      [{p:e.rect(.16,0,.32,.29),top:h}])
  }
  for(let s=530;s<561;s+=3.44) {
    const e=elevation(at(s,7.04),at(s+1,7.04))
    add(at(s,7.04),(b,lod)=>{
      if(lod===2) return
      const f=e.draw(b)
      for(let i=0;i<7;i++) {
        const a=i*2.4
        if(!lod) for(let j=0;j<3;j++) {
          const u=.54*Math.sin(a),v=.5*Math.cos(a)+j*.137
          f.box(u,v,.52,.046,.05,1.16,0x8d9c64,u)
        }
        f.foliage(.34*Math.sin(a),.38*Math.cos(a),.53,.26,.57+.16*Math.sin(i),.28,i%2?0x718344:0x95a15a)
      }
    })
  }
}
