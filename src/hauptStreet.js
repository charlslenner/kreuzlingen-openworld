import { elevation } from './landmarks.js'

const iron=0x42484b,zinc=0x939e9f,cream=0xf7f4e9,stone=0xc6c1b6
const yellow=0xffd03a,wood=0x9a7350,blue=0x4197cf
export const zoneStart=389
// Stationen auf der Kartenachse, rechts positiv. Lücken für Einmündungen,
// Trottoirüberfahrten, Restaurantterrassen und die Haltestelle freihalten.
const west=[68,83,106,119,146,167,179,190,218,313,362,398,431,449,467,487,501,516,546,571,587,604,621,637,662,681,696,710,732,755,771,789,805]
const east=[34,77,108,133,176,211,230,308,321,331,364,399,426,441,454,468,483,501,518,535,550,568,584,601,619,641,655,671,694,710,728,741,757,774,792,807]
const plantings=[]
for(const side of [-1,1]) for(const s of side>0?west:east) {
  const d=s<zoneStart?(s===34?8.55:s===362||s===364?6.15:6.27):s===399||s===426||s===441?9.22:4.67
  plantings.push([s,side*d])
}

export function hauptTrees({at,length},trees) {
  // Nur die Stämme im bearbeiteten Strassenraum durch die Baumgruben ersetzen.
  const frames=[]
  for(let s=3;s<length-2;s+=4) {
    const [x,z]=at(s),[u,v]=at(s,1)
    frames.push({s,x,z,dx:u-x,dz:v-z})
  }
  const xs=frames.map(p=>p.x),zs=frames.map(p=>p.z)
  const left=Math.min(...xs)-13,right=Math.max(...xs)+13,top=Math.min(...zs)-13,bottom=Math.max(...zs)+13
  for(let i=trees.length-1;i>=0;i--) {
    const [x,z]=trees[i]
    if(x<left||x>right||z<top||z>bottom) continue
    if(frames.some(p=>{
      const a=x-p.x,b=z-p.z
      return Math.abs(a)<13&&Math.abs(b)<13&&Math.abs(a*p.dz-b*p.dx)<2.1&&
        Math.abs(a*p.dx+b*p.dz)<(p.s>=zoneStart&&p.s<450?10.9:8.3)
    })) trees.splice(i,1)
  }
  for(const [s,d] of [[134,13],[169,13.6],[212,-12.3],[221,-12],[304,-11],[318,-13],[330,-13],
    [384,-13],[392,-14],[408,-13.1],[420,-14.5],[434,-14.1]]) {
    const [x,z]=at(s,d)
    if(!trees.some(([u,v])=>Math.abs(u-x)<3&&Math.hypot(u-x,v-z)<3))
      trees.push(Object.assign([x,z],{height:11+s%4,species:'Maple3'}))
  }
  for(const [s,d] of plantings) {
    const height=(s<zoneStart||Math.abs(d)>8?9.15:7.9)+s%5*.48
    trees.push(Object.assign(at(s,d),{height,species:s%3?'Maple3':'Maple1',avenue:s>=zoneStart}))
  }
}

export const bays=[
  [70,2,-1],[115,1,1],[113,3,-1],[138,1,1],[158,3,-1],[192,2,1],[214,2,-1],[220,2,1],
  [262,3,1],[290,2,1],[319,2,1],
  [401,6,-1],[454,2,1],[473,1,1],[485,2,-1],[504,1,1],[511,1,-1],[520,2,-1],
  [552,1,-1],[574,1,1],[587,2,-1],[590,1,1],[604,1,-1],[607,2,1],[625,1,1],
  [643,1,-1],[661,1,-1],[663,1,1],[684,1,1],[698,1,1],[721,1,-1],[734,1,1],
  [758,2,1],[776,1,-1],[791,2,1],[794,1,-1]
]
const thresholds=[88,155,207,284]
const radius=s=>s<55?3.58+2.66*Math.min(1,(55-s)/29):s<365?3.58:s<389?3.84:s>806?3.2+(s-806)*.119:3.2

export function hauptStreet({at,length},owner,emit,plot) {
  function add(pt,draw,solids=[]) {
    const cell=owner(...pt)
    cell.streetObjects??=[]
    cell.streetObjects.push({draw,solids})
  }
  function band(a,b,l,r,color,roadway=false) {
    const count=Math.ceil((b-a)/2)
    const row=d=>Array.from({length:count+1},(_,i)=>{
      const s=a+(b-a)*i/count
      return at(s,typeof d==='function'?d(s):d)
    })
    plot({p:row(l).concat(row(r).reverse()),color,roadway})
  }
  function line(a,d,b,e,width=.12,color=cream,y=-.006) {
    const [x,z]=at(a,d),[u,v]=at(b,e),len=Math.hypot(u-x,v-z)
    emit({x:(x+u)/2,z:(z+v)/2,ux:(u-x)/len,uz:(v-z)/len,length:len,width,color,y})
  }
  band(-13,56,-14,15,'#aba9a1')
  band(-22,-5,-12,12,'#668e84',true)
  band(55,341,-8.9,9.2,'#aba69c')
  for(const [a,b,l,r] of [[58,126,6,17],[66,99,-12,-6],[137,163,7,19],[216,340,7,15],
    [244,298,-12,-6],[340,392,-8.6,8.6],[374,450,-17,10],[389,818,-12,12],[374,392,4,18],[552,572,8,21],
    [448,470,-14,0],[483,577,-15,0],[794,816,7,16]]) band(a,b,l,r,'#b3afa5')
  for(const side of [-1,1]) {
    for(const [a,b] of [[60,90],[98,234],[249,299],[313,338]]) {
      if(side<0&&a>240) continue
      band(a,b,side*3.5,side*5.78,'#907b6c')
      for(let s=a;s<b;s+=.85) line(s,side*3.6,s,side*5.76,.034,0xb69e90,-.012)
    }
  }
  band(0,zoneStart,s=>-radius(s),radius,'#797874',true)
  band(zoneStart,length,s=>-radius(s),radius,'#99958e',true)
  // Die bestehende Brückenstrasse trifft bei Querabstand 4,95 m auf die Hauptstrasse.
  band(47.6,58,-1,5.13,'#797874',true)
  for(const s of [53,241,370,375,441,474,527,561,671,682,705,748]) {
    const sides=s===53||s===441||s===561||s===671||s===705||s===375?[1]:
      s===474||s===527||s===682||s===370?[-1]:[-1,1]
    for(const k of sides) if(s!==53) band(s-2.36,s+2.36,0,k*6,s<389?'#797874':'#99958e',true)
  }
  for(const [a,b] of [[25,43],[62,86],[91,150],[159,203],[211,232],[250,279],[288,309]])
    for(let s=a;s<b;s+=6.4) line(s,0,s+2.55,0,.145)
  // Versetzte Bahnhofstrasse und Hafenstrasse münden am bestehenden Knoten ein.
  band(364,371,-9,0,'#797874',true)
  band(373,381,0,8,'#797874',true)
  const cross=elevation(at(377,5),at(377,8.36))
  for(let i=-3;i<=3;i++) {
    const [x,z]=cross.point(0,i*.89),[u,v]=cross.point(3.4,i*.89)
    emit({x:(x+u)/2,z:(z+v)/2,ux:(u-x)/3.4,uz:(v-z)/3.4,length:3.4,width:.47,color:yellow})
  }
  for(let i=-3;i<=3;i++) {
    const pts=[[388,i*.86-.39],[388,i*.86+.39],[387.17,i*.86]].map(([s,d])=>{
      const [x,z]=at(s,d)
      return [x,-.004,z]
    })
    add(at(388),b=>b.triangles(pts,[0,2,1],cream))
  }
  for(const s of [7,46,235]) {
    const n=s===7?6:s===46?4:3
    for(let i=-n;i<=n;i++) line(s-1.78,i*.96,s+1.78,i*.96,.5,yellow)
  }
  for(const side of [-1,1]) {
    line(10,.13*side,25,.13*side,.138)
    const d=1.69*side,a=18+side*2
    line(a+side*2.57,d,a-side*2.57,d,.176)
    for(const k of [-1,1]) {
      line(a+side*2.57,d,a+side*1.36,d+k*.47,.173)
      line(a,d,a,d+side*1.08,.137)
      line(a,d+side*1.08,a+k*.32,d+side*.64,.145)
    }
    for(let s=11;s<29;s+=5) line(s,3.36*side,s+2.4,3.36*side)
    line(11,6.25*side,28,6.25*side,.13,yellow)
    for(const s of [11,19,28]) line(s,6.25*side,s,8.4*side,.13,yellow)
    for(let s=60;s<339;s+=2) {
      if(s>89&&s<98||s>231&&s<249||side>0&&s>124&&s<136) continue
      line(s,3.58*side,s+2,3.58*side,.108)
    }
  }
  for(const [s,n,side] of bays) {
    const city=s>zoneStart,d=(city?3.18:3.59)*side,end=s+6*n
    band(s,end,d,d+2.11*side,city?'#758ca2':'#77736d',true)
    for(let t=s;t<end;t+=2) line(t,d,t+2,d,.13,city?blue:cream)
    for(let j=0;j<=n;j++) line(s+j*6,d,s+j*6,d+2.07*side,.105,city?blue:cream)
  }
  for(const [s,k] of [[446,1],[497,1],[540,-1],[579,-1],[632,-1]]) {
    band(s-3,s+2,k*3.22,k*5.38,'#d1ae4e',true)
    line(s-3,k*3.26,s+2,k*3.26,.13,yellow)
  }
  for(const [s,t,k] of [[101,114,1],[304,310,1],[332,338,1],[642,657,1]]) {
    for(let a=s;a<t;a+=2.2) line(a,k*3.69,a+1.38,k*3.69,.124,yellow)
    for(const a of [s,t]) line(a,k*3.63,a,k*5.62,.13,yellow)
  }
  for(const s of thresholds) {
    band(s-1.88,s+1.88,-3.33,3.33,'#605f5d',true)
    for(const k of [-1,1]) for(let j=-1;j<=1;j++) {
      const t=s-k*1.78,d=k*1.72+j*.73
      const p=[at(t,d-.333),at(t,d+.333),at(t+k*.76,d)].map(([x,z])=>[x,-.004,z])
      add(at(t,d),b=>b.triangles(p,[0,1,2],cream))
    }
  }
  for(const s of [389,472,556,602,683,746,788]) {
    band(s-.74,s+.74,-6,6,'#bab8ae',true)
    for(let i=-18;i<=18;i++) line(s-.73,i*.31,s+.73,i*.31,.025,0x888980)
  }
  for(const [s,d,n] of [[17,4.58,30],[31,-2.12,30],[75,1.6,30],[122,-1.7,30],[222,-1.68,30],
    [267,1.62,30],[355,-1.56,30],[411,.6,20],[772,-.4,20]]) speed(s,d,n)
  function speed(s,d,n) {
    const dir=Math.sign(d)
    for(let i=0;i<2;i++) {
      const glyph=i?'abcdef':n===20?'abged':'abgcd'
      const u=d+dir*(i-.5)*.99
      for(const [j,[x,y,a,b]] of [[-.35,1,.35,1],[.35,1,.35,0],[.35,0,.35,-1],
        [.35,-1,-.35,-1],[-.35,-1,-.35,0],[-.35,0,-.35,1],[-.35,0,.35,0]].entries())
        if(glyph.includes('abcdefg'[j])) line(s+dir*y,u+dir*x,s+dir*b,u+dir*a,.15)
    }
  }
  for(const k of [-1,1]) {
    const gaps=k>0?[[46,61],[124,135],[235,248],[366,388],[435,447],[554,568],[665,677],[700,710],[741,754]]:
      [[89,101],[235,248],[365,388],[468,481],[522,532],[675,689],[741,754]]
    for(let s=9;s<817;s+=2) {
      if(gaps.some(([a,b])=>s>=a&&s<=b)) continue
      const edge=t=>at(t,k*(t<55?radius(t)+2.27:t<341?5.84:t<389?4.7:radius(t)+.02))
      const a=edge(s),b=edge(s+2),city=s>=zoneStart
      add(a,(batch,lod)=>{
        if(lod===2) return
        batch.wall(a,b,city?-.011:.012,city?.036:.074,city?.124:.172,city?0x787773:stone)
        if(!lod&&s%24===1) {
          const f=elevation(a,b).draw(batch)
          f.box(1,.23*k,.002,.53,.31,.024,iron)
          for(let j=0;j<6;j++) f.box(.8+j*.078,.23*k,.02,.035,.29,.018,zinc)
        }
      })
    }
  }
  furniture(at,owner,add)
}

function furniture(at,owner,add) {
  function object(s,d,w,depth,top,draw,across=false) {
    const p=at(s,d),e=elevation(p,across?at(s,d-1):at(s+1,d))
    add(p,(b,lod)=>draw(e.draw(b),lod),[{p:e.rect(0,0,w,depth),top}])
    return e
  }
  for(const [s,d] of plantings) {
    const e=elevation(at(s,d),at(s+1,d))
    add(at(s,d),(batch,lod)=>{
      if(lod===2) return
      const f=e.draw(batch)
      f.box(0,0,-.002,1.64,1.44,.044,0x76766c)
      f.box(0,0,.026,1.4,1.22,.027,0x594e39)
      if(s<zoneStart||Math.abs(d)>8) return
      for(const k of [-1,1]) {
        f.box(k*.47,0,1.17,.046,.95,.053,iron)
        f.box(0,k*.47,1.17,.96,.046,.053,iron)
        for(const j of [-1,1]) f.box(k*.47,j*.47,.59,.05,.05,1.19,iron)
      }
      if(!lod) for(let i=0;i<6;i++)
        f.foliage(.51*Math.cos(i),.43*Math.sin(i),.117,.19,.13+(s+i)%3*.059,.18,i%2?0x738840:0x4a773d)
    },[{p:e.rect(0,0,.96,.96),top:1.19}])
  }
  // Das zweite Schild markiert das Ende der nördlichen Zone.
  const end=object(384,-4.76,.17,.17,3.11,(f,lod)=>{
    if(lod<2) f.pole(0,0,1.54,.053,3.09,zinc)
  },true).label(0,.09,2.49,.86,1.17,'Ende Zone 30','roadside')
  end.labels[0].paint=ctx=>{
    ctx.scale(512/71,1)
    ctx.fillStyle='#faf9f0'
    ctx.fillRect(0,0,71,96)
    ctx.fillStyle=ctx.strokeStyle='#505151'
    ctx.textAlign='center'
    ctx.font='bold 14px Arial'
    ctx.fillText('ZONE',35,18)
    ctx.lineWidth=5
    ctx.beginPath()
    ctx.arc(35,55,23,0,2*Math.PI)
    ctx.moveTo(5,92)
    ctx.lineTo(66,3)
    ctx.stroke()
    ctx.font='bold 24px Arial'
    ctx.fillText('30',35,64)
  }
  owner(end.x,end.z).signs.push(end)
  for(const s of [7,9.12,11.24,13.36]) {
    object(s,10.81,2.02,.67,.93,(f,lod)=>{
      f.box(0,0,.28,2.02,.67,.59,iron)
      for(const j of [-1,0,1]) f.foliage(j*.68,0,.74,.48,.29,.41,0x59783b)
    })
  }
  for(const d of [-9,-7.1,-5.2,5.2,7.1,9]) object(-6.74,d,.79,.79,.76,f=>{
    f.foliage(0,0,.36,.42,.42,.42,zinc)
  })
  for(const [s,d] of [[13,8.77],[39,-7.7],[70,6.08],[96,6.21],[125,-6.12],[158,6.1],[187,-6.11],
    [223,6.24],[251,-6.04],[287,6.21],[314,-6.1],[337,5.18],[366,-4.85]]) {
    object(s,d,.17,.17,7.5,(f,lod)=>{
      if(lod===2) return
      f.pole(0,0,3.29,.076,6.58,iron)
      const k=Math.sign(d)
      for(let i=0;i<6;i++) {
        const a=i*Math.PI/12
        const pt=(t,r,u)=>[u,k*(1-r*Math.cos(t)),6.58+r*Math.sin(t)]
        const end=a+Math.PI/12
        for(const u of [-.067,.067]) {
          const q=[pt(a,.93,u),pt(a,1.07,u),pt(end,1.07,u),pt(end,.93,u)]
          f.surface(q,[0,1,2,0,2,3],iron,u*k<0)
        }
        for(const r of [.93,1.07]) {
          const q=[pt(a,r,-.067),pt(a,r,.067),pt(end,r,.067),pt(end,r,-.067)]
          f.surface(q,[0,1,2,0,2,3],iron,k*(r-1)>0)
        }
      }
      f.box(0,k*1.24,7.58,.32,.92,.135,iron)
      f.box(0,k*1.24,7.49,.26,.76,.073,cream)
    })
  }
  for(const side of [-1,1]) {
    object(21,side*8.35,.19,.19,8.36,(f,lod)=>{
      f.pole(0,0,4.16,.058,8.32,zinc)
      f.box(.53,0,6.06,1.08,.044,4.53,0xd02532)
      if(lod===2) return
      for(const k of [-1,1]) {
        f.box(.53,k*.031,7.78,.73,.026,.224,cream)
        f.box(.53,k*.031,7.78,.227,.024,.725,cream)
        f.face(.53,k*.034,5.51,.71,3.36,cream)
      }
    },true)
    for(const s of thresholds) flowerBox(s,side*4.58)
    for(const s of [386,388.2,390.4,392.6]) object(s,side*4.15,.19,.19,1,f=>{
      f.pole(0,0,.48,.088,.96,iron)
      f.pole(0,0,.86,.091,.073,cream)
    })
  }
  function flowerBox(s,d) {
    object(s,d,1.49,1.31,1,(f,lod)=>{
      f.box(0,0,.29,1.46,1.29,.59,0x514e4b)
      f.box(0,0,.57,1.55,1.38,.095,iron)
      for(const u of [-.76,.76]) for(const v of [-.54,.54]) f.box(u,v,.31,.031,.11,.42,0xe84f43)
      f.foliage(0,0,.83,.86,.44,.78,0x547936)
      if(lod===2) return
      for(let i=0;i<(lod?6:22);i++) {
        const x=Math.cos(i*2.4)*.71,z=Math.sin(i*2.4)*.56,y=1.08+Math.sin(i*4.1+s)*.26
        f.box(x,z,(y+.55)/2,.031,.032,y-.55,0x69852d)
        f.foliage(x,z,y,.127,.12,.119,i%5?0xffca22:0xf6e8cb)
      }
    })
  }
  // Die Seitenstrasse bei Laufmeter 128 bis zur Trottoirkante freihalten.
  for(const [a,b,d,h] of [[101,139,-8.99,2.3],[148,174,-8.91,2.2],[187,229,-9.2,2.04],
    [132,148,10.44,1.15],[160,178,10.21,1.01],[185,195,10.21,1.04],[401,444,-11.37,1.42]]) {
    for(let s=a;s<b;s+=3) {
      const w=Math.min(b-s,3)
      object(s+w/2,d,w,1,h,(f,lod)=>{
        f.box(0,0,h*.43,w+.05,.89,h*.87,0x537338)
        if(lod<2) for(let j=-2;j<=2;j++)
          f.foliage(j*w/5,0,h*.84,.58,.48+.088*Math.cos(j+s),.63,j%2?0x678b3a:0x80994b)
      })
    }
  }
  for(const [a,b,d] of [[338,360,5.82],[338,360,-7.8],[397,428,3.82]]) {
    const city=a>390
    for(let s=a;s<b;s+=2) object(s+1,d,2,.13,1.08,(f,lod)=>{
      f.box(0,0,1.04,2.04,.092,.072,iron)
      f.box(-1,0,.531,.11,.117,1.072,iron)
      if(!city&&!lod) for(let j=1;j<12;j++) f.box(j/6-1,0,.54,.027,.033,1,zinc)
      if(city) f.box(0,-.26,.026,1.99,.58,.084,stone)
    })
  }
  for(const [s,d] of [[402,5],[417,-6.3],[434,5.78],[446,-5.45],[461,5.97],[484,5.83],[490,-6.2],
    [513,-5.91],[522,5.35],[546,-5.89],[552,5.69],[566,-5.39],[579,5.79],[596,-5.9],[611,5.91],
    [628,-5.78],[639,5.1],[654,-5.87],[667,5.91],[678,-5.69],[689,5.89],[701,-5.82],
    [716,5.98],[736,-5.47],[750,5.74],[766,-5.68],[782,5.87],[800,-5.85]]) {
    object(s,d,.17,.17,4.72,(f,lod)=>{
      if(lod===2) return
      f.pole(0,0,2.04,.071,4.08,iron)
      f.pole(0,0,4.08,.135,.25,iron)
      f.pole(0,0,4.34,.153,.31,cream)
      f.pole(0,0,4.55,.51,.086,zinc)
      f.pole(0,0,4.48,.38,.052,cream)
    })
  }
  for(const [s,d] of [[451,-5],[461,-5.16],[493,4.79],[508,-5.61],[545,-4.67],[582,4.48],
    [614,-5.62],[633,4.84],[651,-4.48],[676,4.68],[701,-4.62],[727,4.75],[760,-4.75],[787,-4.7]]) {
    object(s,d,2.9,1.15,.86,(f,lod)=>{
      f.box(0,0,.204,2.82,1.07,.4,iron)
      f.box(0,0,.437,2.94,1.16,.093,wood)
      if(lod===0) for(let i=-4;i<=4;i++) f.box(0,i*.128,.49,2.94,.112,.04,0xc19a70)
      for(const k of [-1,1]) f.box(k,0,.641,.069,.065,.42,iron)
      f.box(0,0,.782,2.88,.105,.223,wood)
    })
    const t=s+1.96
    object(t,d,.58,.58,1.16,(f,lod)=>{
      if(lod===2) return
      f.pole(0,0,.533,.273,1.05,zinc)
      f.pole(0,0,1.06,.255,.063,iron)
      f.pole(0,0,1.13,.3,.077,zinc)
    })
  }
  for(const [s,d] of [[436,5.26],[481,4.87],[543,-6.04],[564,-5.75],[598,5.9],[658,-5.73],[733,-5.27]]) {
    object(s,d,2.59,.87,.82,(f,lod)=>{
      if(lod===2) return
      for(let i=-1;i<=1;i++) {
        for(const k of [-1,1]) f.pole(i*.94,k*.4,.389,.032,.78,zinc)
        f.box(i*.94,0,.78,.063,.86,.059,zinc)
      }
    })
  }
  const sign=object(393.6,4.63,.17,.16,3.25,(f,lod)=>{
    if(lod<2) f.pole(0,0,1.61,.052,3.22,zinc)
  },true).label(0,.1,2.52,.92,1.34,'Begegnungszone 20','roadside')
  sign.labels[0].paint=ctx=>{
    ctx.scale(512/66,1)
    ctx.fillStyle='#faf8ee'
    ctx.fillRect(0,0,66,96)
    ctx.fillStyle='#24589a'
    ctx.fillRect(3,3,60,42)
    ctx.fillStyle='white'
    ctx.font='bold 12px Arial'
    ctx.fillText('ZONE',16,29)
    ctx.strokeStyle='#d03235'
    ctx.lineWidth=4
    ctx.beginPath()
    ctx.arc(33,69,19,0,2*Math.PI)
    ctx.stroke()
    ctx.fillStyle='black'
    ctx.font='bold 21px Arial'
    ctx.fillText('20',21,76)
  }
  owner(sign.x,sign.z).signs.push(sign)

  // Wartehalle mit Glasrückwand, Bank und gelbem Haltekantenstrich.
  object(649,5.29,5.8,1.67,2.75,(f,lod)=>{
    f.box(0,0,2.64,6.27,2.19,.183,iron)
    for(const k of [-1,1]) f.box(k*2.84,-.78,1.31,.115,.116,2.63,iron)
    f.box(0,-.31,.46,4.68,.59,.114,wood)
    for(const k of [-1,1]) f.box(k*1.72,-.31,.2,.16,.53,.41,iron)
    if(lod===2) return
    for(let j=-1;j<=1;j++) {
      f.box(j*1.87,-.78,.74,1.8,.044,1.17,0x829b9f)
      f.box(j*1.87,-.78,1.34,1.87,.064,.067,cream)
      f.box(j*1.87-.91,-.78,1.36,.046,.065,2.4,iron)
    }
    f.box(2.42,-.69,1.63,.76,.09,1.23,cream)
    f.box(-2.85,.21,2.64,.69,.71,.064,0x83a2a7)
  })
  // Findling vor dem Steinweg
  object(517,-9.11,1.84,1.37,1.72,f=>{
    f.box(0,0,.18,2.16,1.77,.37,zinc)
    f.foliage(0,0,.92,.87,.78,.69,stone)
    f.foliage(.17,0,1.28,.56,.59,.5,0xe2ddd0)
  })
  for(const [s,d,n,parasol] of [[10,12.41,4,false],[424,5.56,2,false],[533,5.09,4,true],[589,8.04,3,false],
    [691,8.84,2,false],[716,-6.12,4,true],[709,8.38,1,false]]) {
    for(let i=0;i<n;i++) object(s+(i-(n-1)/2)*2.21,d,2.06,1.37,1,(f,lod)=>{
      f.pole(0,0,.387,.057,.76,iron)
      f.pole(0,0,.78,.474,.065,s===533?0x694533:cream)
      for(const k of [-1,1]) {
        f.box(k*.81,0,.466,.48,.51,.068,wood)
        f.box(k*1.01,0,.704,.054,.51,.475,iron)
        if(!lod) for(const u of [-.18,.18]) for(const v of [-.19,.19]) f.box(k*.81+u,v,.227,.041,.042,.46,iron)
      }
    })
    if(!parasol) continue
    for(const x of [-2.2,2.2]) object(s+x,d+Math.sign(d)*.82,.14,.14,3.04,(f,lod)=>{
      const color=s===533?0x923452:0xe7deba
      f.pole(0,0,1.45,.051,2.9,iron)
      for(let j=0;j<8;j++) {
        const q=i=>[2.24*Math.sin(i*Math.PI/4),1.73*Math.cos(i*Math.PI/4)-Math.sign(d)*.82,2.46]
        const p=[q(j),q(j+1),[0,0,3.01]]
        f.surface(p,[0,1,2],color)
        f.surface(p,[0,1,2],color,true)
      }
      if(lod<2) f.pole(0,0,3,.072,.2,zinc)
    })
    object(s,d-Math.sign(d)*1.28,8.86,.23,1.54,(f,lod)=>{
      f.box(0,0,.25,8.87,.24,.51,iron)
      for(let j=-2;j<=2;j++) {
        f.box(j*1.77,0,.84,1.73,.042,.67,0x8ba7a6)
        f.box(j*1.77-.87,0,1,.044,.061,1.28,zinc)
        f.box(j*1.77,0,1.62,1.78,.068,.061,zinc)
        if(!lod) f.box(j*1.77,0,1.13,1.77,.055,.037,cream)
      }
    })
  }
}
