import { elevation } from './landmarks.js'

const asphalt='#706e69',paving='#ada99f',kerb='#d0c9bb',grass='#98ac61'
const steel=0x939c99,iron=0x394247,white=0xf8f7ec,blue=0x185596,red=0xc93832
const frame=(a,s,d=0)=>elevation(a.at(s,d),a.at(s+.4,d))
const parkingFrame=lane=>elevation(lane.points[1],lane.points[5])

// Nur die Stämme in den neuen Randstreifen und im Parking neu setzen.
// Die drei geschnittenen Reihen auf der Terrasse bleiben separat.
export function avenueTrees({park,school,south,drive,lane,approach,sand},trees) {
  const lot=parkingFrame(lane)
  const corridors=[]
  for(const [a,l,r] of [[park,-7.7,7.4],[school,-10,7.6],[south,-6,11],
    [approach,-4,4],[sand,-4,4],[drive,-4,4]]) {
    for(let s=a===park||a===school||a===south?16:0;s<a.length;s+=3) {
      const [x,z]=a.at(s,(l+r)/2)
      corridors.push([x,z,((r-l)/2+.14)**2])
    }
  }
  const [u,v]=school.at(105)
  for(let i=trees.length-1;i>=0;i--) {
    const [x,z]=trees[i]
    if(Math.abs(x-u)>200||Math.abs(z-v)>200) continue
    const [s,d]=lot.local([x,0,z])
    if(s>-6&&s<102&&d>-8&&d<42||corridors.some(([a,b,r])=>(x-a)**2+(z-b)**2<r))
      trees.splice(i,1)
  }
  function plant(pt,h,slender=false,species='Maple3') {
    if(!trees.some(([x,z])=>Math.hypot(x-pt[0],z-pt[1])<2.8))
      trees.push(Object.assign(pt,{species,height:h,avenue:true,slender}))
  }
  for(let s=55;s<180;s+=7.35) if(Math.abs(s-126)>7)
    plant(park.at(s,s<123?-6.5:-8.25),10.2+s%2.3)
  for(const s of [129,136,144,165,173,182,189]) plant(park.at(s,8.55),12+s%4,false,s===165?'Pine1':'Maple1')
  for(const s of [193,198,214,220]) plant(school.at(s,-8.12),8.8)
  for(const s of [133,141,170,184]) plant(park.at(s,13.3),12.6,false,'Pine1')
  for(let s=47;s<178;s+=7.75) if(Math.abs(s-84)>4&&Math.abs(s-134)>4)
    plant(school.at(s,7.43),8.3+s%2.7)
  for(const s of [67,76,84,92,101,109,121]) plant(school.at(s,-8.44),9.4,s===67)
  for(const s of [25,34,44,54,64,91,101,111]) plant(south.at(s,7.24),10.2+s%3,false,'Maple1')
  for(const s of [43,49]) plant(park.at(s,-12.6),8.3)
  for(const [s,d] of [[-4,4],[-3,31],[52,5],[52,29],[68,7],[94,27]]) plant(lot.point(s,d),8.55)
}

export function parkStreet(axes,helpers) {
  const {park,school,south,approach,sand,lane,drive}=axes
  const {plot,band,legend,splitter,line}=helpers
  const paint=(p,color)=>plot({p,color,roadway:true})
  const rect=(e,s,d,w,t,c)=>paint(e.rect(s,d,w,t),c)
  const strip=(a,b,t=.15,c='#f5f2e5')=>{
    const e=elevation(a,b)
    rect(e,e.length/2,0,e.length,t,c)
  }
  const edge=(a,s,t,d,c,w=.16)=>band(a,s,t,d-w/2,d+w/2,c,true)
  const walk=(a,s,t,l,r,color=paving)=>band(a,s,t,l,r,color,true)
  const lot=parkingFrame(lane)
  // Flächen, Gassen und Parkmarkierungen werden in derselben Bodenkachel
  // gemalt. Keine über der Fahrbahn liegenden Parkplatzplatten.
  paint([[-5,-2],[56,-4],[61,2],[97,6],[103,30],[59,38],[48,36],
    [43,43],[23,47],[8,40],[-5,36]].map(p=>lot.point(...p)),'#87857f')
  paint([[60,5],[96,8],[102,29],[60,36]].map(p=>lot.point(...p)),'#a19d94')
  paint([[3,38],[23.5,49],[46.3,45.2],[60,37],[60,29],[5,30]].map(p=>lot.point(...p)),'#898984')
  const post=elevation(lot.point(23.5,48.9),lot.point(46.2,45))
  rect(post,11.5,-1.13,23,2.35,paving)
  for(let i=0;i<6;i++) rect(post,16.9,-3-i*.91,2.68,.42,'#ffcc35')
  paint([school.at(64,-7),school.at(125,-7),school.at(130,-56),school.at(83,-55),school.at(83,-33),school.at(64,-33)],grass)
  walk(park,14,69,-13,12.7)
  walk(park,69,114,3,13)
  walk(park,122,194,-8,6.6)
  // Die Öffnungen der Hecken mit den bestehenden Kieswegen verbinden.
  walk(park,122,131,-11.2,-5.63,'#d6c8af')
  for(const [s,d] of [[41,12],[83,12],[134,11]]) walk(school,s-1.6,s+1.6,5.86,d,'#d6c8af')
  paint([park.at(192,-3.4),park.at(192,-6),school.at(183,5.96),school.at(183,3.6),
    school.at(189,3.6),park.at(199,-3.4)],paving)
  walk(school,198,216,-10,-5)
  walk(park,51,122,-9,-3,grass)
  walk(school,16,187,3.2,9,grass)
  walk(school,13,59,-9.7,8.1)
  walk(school,124,184,-11,-3)
  walk(south,14,93,-13,7.22)
  walk(south,23,114,5,9.13,'#b4af72')
  walk(south,23,112,9.13,11.15)
  for(const a of [approach,drive,sand]) {
    walk(a,0,a.length,-4.8,4.8)
    walk(a,0,a.length,-3.14,3.14,asphalt)
  }
  walk(lane,0,12,-2.85,2.85,'#85837d')
  walk(lane,62.5,lane.length,-2.85,2.85,'#85837d')
  // Die beiden Enden der inneren Gasse und die Zufahrt Oberer Schulweg
  // münden offen in den gleichen Vorplatz.
  walk(south,69,88,4.4,14.2,'#87857f')
  walk(south,47.8,53,-13,-4,asphalt)
  walk(park,65.8,71.7,3.1,13,asphalt)
  walk(park,20,51,-11,-4,'#85827b')
  walk(park,77,110,3.6,6.45,'#797873')
  for(const [a,w,t] of [[park,3.54,park.length],[school,3.81,226],[south,4.71,115]]) {
    const width=s=>w+Math.max(0,23-s)*.117
    band(a,8,t,s=>-width(s),width,asphalt,true)
    if(a!==park) band(a,t,a.length,s=>-w+(s-t)*(w-2.25)/(a.length-t),
      s=>w-(s-t)*(w-2.25)/(a.length-t),asphalt,true)
  }
  // Randsteine unterbrechen die Zufahrten. Am Übergang wird die Rinne
  // flach in den Belag gezeichnet.
  function verge(a,lo,hi,d,width,gaps=[]) {
    const sign=Math.sign(d)
    let from=lo
    for(const [l,r] of gaps.concat([[hi,hi]])) {
      if(width) walk(a,from,l,d,d+sign*width)
      edge(a,from,l,d,kerb,.235)
      edge(a,from,l,d-sign*.19,'#545555',.11)
      from=r
    }
  }
  verge(park,22,193,3.57,2.42,[[65.8,71.7],[77,110],[116.9,125]])
  verge(park,51,122,-3.57,0)
  verge(park,122,194,-3.57,2.06)
  verge(school,22,220,3.84,2.16,[[185.8,199.1]])
  verge(school,22,220,-3.84,2.21,[[52.1,60.3],[72,93],[144,174]])
  for(const [l,r] of [[72,93],[144,174]]) walk(school,l,r,-8.1,-3.82)
  verge(south,22,109,4.73,0,[[69,88]])
  verge(south,22,109,-4.73,2.4,[[47.7,53.1]])
  verge(sand,5,23,3.15,1.74)
  verge(sand,5,23,-3.15,1.74)
  function dashes(a,start,end,d=0,c=white,period=6) {
    for(let s=start;s<end-1;s+=period) line(a.at(s,d),a.at(Math.min(s+period*.45,end),d),.145,c)
  }
  dashes(park,37,115)
  dashes(park,117,125,3.54,undefined,2)
  dashes(park,134,182)
  dashes(school,24,185)
  dashes(school,211,226)
  dashes(south,35,73)
  dashes(south,80,115)
  dashes(south,32,69,4.19,0xffca34,5)
  dashes(south,88,110,4.19,0xffca34,5)
  edge(school,23,50,-3.4,'#ffbb27')
  for(const [a,s,d,dir] of [[park,56,-1.78,1],[park,109,1.8,-1],[school,98,1.85,-1]])
    legend(30,a.at(s,d),a.at(s+dir,d))
  legend('ZONE',park.at(58.33,-1.78),park.at(59.33,-1.78))
  for(const [a,s,n,split] of [[park,19,4],[park,130,4],[school,19,4],[school,205,3,true],
    [south,28,4,true],[south,76,5]]) {
    for(const side of [-1,1]) for(let j=0;j<n;j++) {
      const d=side*((split?1.38:.44)+.89*j)
      line(a.at(s-1.8,d),a.at(s+1.8,d),.47,0xffcc35)
    }
  }
  for(const [a,s,t,w] of [[park,21.5,29,.79],[school,13.95,16.8,.73],
    [school,198,202.91,.83],[school,207.1,211.8,.83],[south,16.6,25.65,.81],[south,30.35,34,.78]])
    splitter(a,s,t,w,a===south)
  for(const side of [-1,1]) strip(park.at(28,side*.63),park.at(36,0),.15)
  for(let j=0;j<5;j++) strip(park.at(29+j*1.32,-.51+j*.095),park.at(29.65+j*1.32,.45-j*.094),.24)
  for(const [a,l,r,d,n,color] of [[park,77,110,3.66,5,'#4086ce'],[school,72,93,-3.55,3],[school,144,174,-3.55,5]]) {
    const side=Math.sign(d)
    for(let j=0;j<=n;j++) {
      const s=l+(r-l)*j/n
      strip(a.at(s,d),a.at(s,d+side*2.02),.15,color)
      if(j<n&&color) strip(a.at(s,d),a.at(l+(r-l)*(j+1)/n,d),.18,color)
      if(!color) strip(a.at(s-.51,d),a.at(s+.51,d),.15)
    }
  }
  for(const [a,s,d] of [[park,37,-2.54],[park,99,2.48],[school,93,2.36],[south,55,3.2]]) {
    const e=frame(a,s,d)
    for(const [r,c] of [[.35,'#474846'],[.286,'#63635e']])
      paint(Array.from({length:16},(_,i)=>e.point(Math.cos(i*Math.PI/8)*r,Math.sin(i*Math.PI/8)*r)),c)
  }
  for(let j=0;j<=10;j++) strip(park.at(22+j*2.67,-6.06),park.at(22+j*2.67,-10.82),.143)
  for(const [x,y,n] of [[6,6,9],[22,6,9],[38,6,9],[85,9,7]]) {
    const color=x===6?'#f6cd59':'#eeebdc'
    rect(lot,x,y+n*1.31,.15,n*2.62,color)
    for(let j=0;j<=n;j++) rect(lot,x,y+j*2.62,9.71,.14,color)
  }
  // Einseitige erste Reihe am Oberen Schulweg innerhalb der Spielgrenze.
  for(let j=0;j<=7;j++) rect(lot,64.65,9+j*2.62,4.92,.15,'#eeebdc')
  rect(lot,67.11,18.17,.15,18.34,'#eeebdc')
  for(const [x,d,w,h] of [[-3,30,4,6],[52,5,4,5],[52,29,4,6],[68,7,5,4],[94,27,2,5]]) {
    rect(lot,x,d,w+.41,h+.41,kerb)
    rect(lot,x,d,w,h,grass)
  }
  gardens(axes,helpers,lot)
  furniture(axes,helpers,lot)
}

function gardens({park,school,south}, {object,add},lot) {
  function hedge(a,l,r,d,h=.94,width=.89) {
    const n=Math.ceil((r-l)/3.25)
    for(let j=0;j<n;j++) {
      const p=a.at(l+j*(r-l)/n,d),q=a.at(l+(j+1)*(r-l)/n,d)
      const e=elevation(p,q),w=e.length
      add(p,(b,lod)=>{
        const f=e.draw(b)
        f.hedge(w/2,0,h*.427,w+.027,width,h*.924,0x4a692f)
        if(lod===2) return
        for(let k=0;k<4;k++) {
          const x=w*(k+.5)/4
          f.foliage(x,0,h*.79,w*.208,h*.298,width*.653,[0x597735,0x648441,0x658538,0x547433][(j+k)%4])
        }
      },[{p:e.rect(w/2,0,w,width),top:h}])
    }
  }
  for(const [a,l,r,d,h] of [[park,51,119,-4.28],[park,133,181,-6.41],[park,181,191,-6.41],
    [school,47,80,6.58],[school,87,130,6.58],[school,138,181,6.58],
    [park,126,143,6.87,1.54],[park,162,178,7.26,1.72],[school,24,48,-8.91,1.51],
    [school,112,118,-8.74,1.09]]) hedge(a,l,r,d,h)
  for(let s=143;s<177;s+=2) {
    if(s===151||s===153) continue
    object(frame(park,s+1,6.46),2,.34,1.54,(f,lod)=>{
      f.box(0,0,.273,2,.35,.59,0xaaa394)
      f.box(0,0,.58,2,.397,.067,0xc1bcad)
      f.box(-.96,0,1.08,.062,.068,.96,iron)
      for(const y of [.72,1.51]) f.box(0,0,y,2,.045,.045,iron)
      if(!lod) for(let j=0;j<10;j++) f.box(-.89+.2*j,0,1.1,.021,.02,.79,iron)
    })
  }
  for(const [a,s,d,w] of [[park,77,9.75,6.4],[park,86,9.75,4],[park,93.8,9.75,3.4],
    [park,98.5,9,4.7],[park,111,8,5.2],
    [school,29,7.28,8],[south,80,-8.91,2.18],[south,87,-8.91,2.18],
    [south,94,-8.91,2.18],[south,101,-8.91,2.18]]) planter(frame(a,s,d),w)
  for(const x of [-3,.3,3.6]) planter(elevation(lot.point(x,35.25),lot.point(x+1,35.25)),2.81)
  // Velobügel am Rand zur Post, ausserhalb der Fahrgasse.
  for(let i=0;i<5;i++) {
    const x=21.4+i*.93
    object(elevation(lot.point(x,45.72),lot.point(x,46.72)),1.4,.084,.84,f=>{
      for(const u of [-.65,.65]) f.pole(u,0,.39,.042,.84,iron)
      f.box(0,0,.81,1.37,.081,.082,iron)
    })
  }
  for(const [a,start,end,d] of [[park,162,183,8.6],[park,126,143,8.3],[school,26,49,-10.6],
    [school,192,198,-8.54],[school,211,220,-8.48]]) {
    for(let s=start;s<end;s+=2.15) object(frame(a,s,d),2.2,1.89,1.54,(f,lod)=>{
      f.foliage(0,0,.7,1.61,.98,1.06,0x506b34)
      if(lod<2) f.foliage(.11,.18,1.31,1.09,.84+.41*Math.sin(s),1.08,s%3<1?0x638138:0x547436)
    })
  }
  for(const [l,r] of [[198,203.2],[206.6,215]]) {
    const e=frame(school,(l+r)/2,-6.84),w=r-l
    object(e,w,.33,1.53,(f,lod)=>{
      f.box(0,0,.22,w,.34,.49,0xa59d8b)
      for(const y of [.57,1.39]) f.box(0,0,y,w,.055,.055,iron)
      for(let x=-w/2;x<=w/2;x+=lod?.64:.18) f.box(x,0,.95,.032,.037,1.04,iron)
    })
  }
  function planter(e,w) {
    object(e,w,1,.92,(f,lod)=>{
      f.box(0,0,.255,w,1,.57,0xaaa69a)
      f.box(0,0,.55,w+.07,1.04,.082,0xccc6b8)
      f.box(0,0,.593,w-.16,.87,.047,0x554938)
      for(let j=.5;j<w;j+=.8) {
        f.foliage(j-w/2,0,.73,.59,.37,.47,j%2<1?0x567536:0x728943)
        if(!lod) f.foliage(j-w/2,.31,.91,.21,.13,.17,j%2<1?0xb8768b:0xe4cb83,'flower')
      }
    })
  }
  for(const s of [28,38,47,56,66,95,104]) {
    object(frame(south,s,8.27),2.61,1.26,.94,(f,lod)=>{
      for(let j=-1;j<=1;j++) f.foliage(j*.79,0,.43,.81,.54+.14*Math.sin(j+s),.72,j?0x537238:0x769143)
    })
  }
}

function furniture({park,school,south,sand}, {object,owner},lot) {
  const facing=(a,s,d,dir=1)=>elevation(a.at(s,d),a.at(s,d+dir))
  function label(e,y,w,h,name,bg='#185596',fg='#fff') {
    const item=e.label(0,0,y,w,h,name,'wegweiser')
    item.labels[0].paint=ctx=>{
      ctx.fillStyle=bg
      ctx.fillRect(0,0,512,96)
      ctx.fillStyle=fg
      ctx.textAlign='center'
      ctx.font='bold 71px Arial'
      ctx.fillText(name,256,73,478)
    }
    const face=item.labels[0]
    item.labels.push({...face,yaw:face.yaw+Math.PI,decal:true})
    owner(...e.point(0,0)).signs.push(item)
  }
  for(const [a,s,d,dir,names] of [[park,17,-7.38,1,['Löwenplatz','Parkstrasse']],
    [school,182,6.62,1,['Bärenplatz','ceha!','Parkstrasse']],
    [sand,6,-3.76,1,['Sandbreitestrasse']]]) {
    const e=facing(a,s,d,dir)
    object(e,.156,.156,3.76,f=>f.pole(0,0,1.86,.047,3.76,steel))
    names.forEach((name,i)=>label(e,3.53-i*.434,2.33,.363,name,name==='Löwenplatz'?'#6a4335':undefined))
  }
  for(const [a,s,d] of [[park,48,4.02],[park,94,-4.47],[park,139,5.67],[park,174,-5.76],
    [school,46,5.71],[school,67,-6.86],[school,102,5.71],[school,137,-4.41],[school,176,5.74],
    [south,39,5.55],[south,61,-5.33],[south,90,5.57]]) {
    object(facing(a,s,d),.19,.19,8.05,(f,lod)=>{
      const side=-Math.sign(d)
      f.pole(0,0,3.32,.089,6.72,steel)
      f.pole(0,0,.39,.146,.8,iron)
      const bend=t=>[side*1.34*(1-Math.cos(t)),6.64+1.34*Math.sin(t)]
      for(let j=0;j<5;j++) {
        const [x,y]=bend(j*Math.PI/10),[u,v]=bend((j+1)*Math.PI/10)
        f.box((x+u)/2,0,(y+v)/2,.46,.123,.125,steel,-side*(4.5-j)*Math.PI/10)
      }
      f.box(side*1.95,0,7.98,1.34,.27,.121,iron)
      if(!lod) f.box(side*2.09,0,7.904,.96,.21,.049,white)
    })
  }
  for(const [a,s,dir] of [[park,27.73,1],[school,15.82,-1],[school,201.34,1],[school,209.05,-1]]) {
    object(facing(a,s,0,dir),.227,.227,1.15,(f,lod)=>{
      for(let j=0;j<6;j++) f.pole(0,0,.21+j*.169,.112,.17,j%2?iron:0xffce23)
      if(lod===2||a===park||s<17) return
      f.pole(0,0,1.43,.045,.81,steel)
      f.box(0,.053,1.66,.59,.08,.59,blue)
      f.box(0,.107,1.66,.47,.025,.074,white,-.78)
      f.box(-.133,.112,1.59,.055,.027,.18,white)
      f.box(-.073,.112,1.52,.18,.027,.055,white)
    })
  }
  // Piktogramme aus farbigen Flächen, ohne externe Bilder.
  for(const [a,s,d,kind] of [[park,74,7.06,'frei'],[park,111,6.23,'P'],[park,127,4.07,'weg'],
    [park,116,-4.11,'kinder'],[park,177,-4.04,'verbot'],[school,208,-4.26,'weg'],
    [school,61,-6.39,'P'],[south,72.9,-5.14,'weg'],[south,87.9,7.32,'P'],
    [park,49,-11.53,'P']]) {
    const e=facing(a,s,d,a===school||a===park&&s===127?-1:1)
    object(e,.128,.128,2.91,(f,lod)=>{
      f.pole(0,0,1.33,.047,2.76,steel)
      if(lod===2) return
      const y=2.47
      if(kind==='P'||kind==='frei') {
        f.box(0,.045,y,.68,.087,.81,white)
        f.face(0,.096,y,.63,.75,blue)
        f.face(.129,.111,y,.086,.51,white)
        f.face(-.013,.111,y+.216,.23,.078,white)
        f.face(-.121,.111,y+.105,.08,.225,white)
        f.face(-.013,.111,y+.015,.23,.074,white)
      } else if(kind==='weg'||kind==='kinder') {
        const cross=kind==='weg'
        if(cross) f.box(0,.056,y,.76,.089,.76,blue)
        for(const [r,v,c] of [[.426,.109,cross?white:red],[.326,.12,white]])
          f.surface([[-r,v,y-r*.74],[r,v,y-r*.74],[0,v,y+r*.87]],[0,2,1],c)
        for(const x of cross?[0]:[-.096,.079]) {
          f.box(x,.141,y+.074,.068,.03,.064,iron)
          f.box(x,.141,y-.041,.066,.03,.15,iron,-.21)
          for(const k of [-1,1]) f.box(x+.045*k,.14,y-.164,.038,.03,.157,iron,k*.55)
        }
        if(cross) for(let j=-2;j<=2;j++) f.face(j*.104,.146,y-.267,.079,.034,iron)
      }
      if(kind==='verbot'||kind==='kinder') {
        const h=kind==='kinder'?1.79:y
        for(const [r,v,c] of [[.272,.087,red],[.215,.094,blue]]) for(let j=0;j<16;j++) {
          const p=t=>[Math.cos(t*Math.PI/8)*r,v,h+Math.sin(t*Math.PI/8)*r]
          f.surface([[0,v,h],p(j),p(j+1)],[0,2,1],c)
        }
        f.box(0,.11,h,.52,.023,.044,red,-.79)
      }
    })
    if(kind==='frei') label(e,1.82,.98,.35,'FREI','#202b2b','#83ed71')
  }
  for(const s of [113.4,116.7,120]) {
    object(frame(school,s,-6.56),.155,.155,9.3,(f,lod)=>{
      f.pole(0,0,4.61,.069,9.28,white)
      for(let i=0;i<4;i++) {
        const x=i*.32+.195,d=.019*Math.sin(i*1.44)
        f.box(x,d,6.76,.32,.036,4.36,0xf1efe7)
        f.box(x,d,7.96+i*.18,.32,.05,.58,0xd58551)
        if(!lod) f.box(x,d,5.21+i*.115,.336,.046,.064,0x808c92)
      }
    })
  }
  for(const s of [140,144,171,176]) object(frame(school,s,-7.41),1.04,1.04,.92,(f,lod)=>{
    f.pole(0,0,.18,.34,.38,iron)
    f.pole(0,0,.44,.51,.21,steel)
    f.foliage(0,0,.68,.55,.38,.57,0x5f783e)
    if(!lod) for(let i=0;i<7;i++) f.foliage(Math.cos(i)*.38,Math.sin(i)*.38,.84,.16,.16,.16,i%2?0xbb80ac:white,'flower')
  })
  for(const [a,s,d] of [[park,21,-12.04],[school,25,-6.72],[school,174,-6.46],[south,68,7.39]]) {
    const info=s>60,h=info?2.34:1.47,w=info?.84:1.81
    object(frame(a,s,d),w,.62,h,(f,lod)=>{
      f.box(0,0,h/2,w,.61,h,info?iron:0xb0b3aa)
      f.box(0,0,h,w+.045,.68,.068,steel)
      if(!lod) for(const side of [-1,1]) {
        f.box(0,side*.311,h*.61,w*.72,.02,h*.39,info?0xeee9da:steel)
        for(let j=0;j<6;j++) f.box(0,side*.327,h*.75-j*.064,w*.6,.016,.012,iron)
      }
    })
  }
  for(const [x,d] of [[-3,7],[52,8],[69,7],[-3,28]]) object(elevation(lot.point(x,d),lot.point(x+1,d)),.62,.62,1.11,f=>{
    f.pole(0,0,.456,.288,.97,steel)
    f.pole(0,0,.97,.245,.12,iron)
    f.pole(0,0,1.08,.31,.094,steel)
  })
}
