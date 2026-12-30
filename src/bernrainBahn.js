import { roads,project as scenePoint } from './area.js'
import { elevation } from './landmarks.js'
import { terrain } from './terrain.js'

// Die einzige Gleiskante durch die Bernrainstrasse. Ihre beiden Nachbarn
// bleiben bei den normalen Bodenmarkierungen, auch an der Verzweigung.
const ends=[[-410.76,893.38],[-469.73,870.15]]
const keys=ends.map(p=>String(scenePoint(p)))
const match=roads.filter(r=>r.kind==='rail'&&keys.every(key=>r.p.some(p=>String(p)===key)))
if(match.length!==1) throw Error('Gleisquerung der Bernrainstrasse nach Kartenimport prüfen')
export const bernrainRail=match[0]

const zinc=0x889292,iron=0x505c60,dark=0x282d30,concrete=0xb7b7ad
const white=0xf7f4e8,red=0xc62f25,head=.072,gauge=1.435
const quad=[0,1,2,0,2,3]

function register(owner,point,draw,solids=[],absolute=false) {
  const cell=owner(...point)
  cell.streetObjects??=[]
  cell.streetObjects.push({draw,solids,absolute})
}

function track(frame,owner,emit,plot,a,b) {
  // Die Platten liegen als Farbe direkt im 2-m-Geländeraster. Nur die
  // beiden Stahlköpfe kommen darüber. Keine harte Schwelle im Radkontakt.
  const left=-6.45,right=7.86
  const band=(h,w)=>frame.rect((left+right)/2,h,right-left,w)
  plot({p:band(0,3.22),color:'#676968',roadway:true})
  for(const sign of [-1,1]) {
    emit({p:band(sign*.705,.237),color:0x353a39})
    emit({p:band(sign*1.56,.062),color:0x494c49})
  }
  for(let i=1;i<11;i++) emit({p:frame.rect(left+(right-left)*i/11,0,.038,3.14),color:0x494c49})

  // Die sichtbaren Schienen laufen an beiden Kartenenden in die
  // vorhandene flache Markierung aus. Die Spurweite bleibt über dem
  // Strassenbelag dieselbe wie am Bahnhof. Im Gleisbett auch Schwellen.
  const edge=u=>Math.min(u-a,b-u)
  const lift=u=>Math.min(1,edge(u)/2.5,Math.max(0,left-u,u-right)/1.8)
  const profile=(u,k)=>{
    const join=Math.min(1,edge(u)/2.5)
    const v=k*(.72+join*((gauge+head)/2-.72))
    const w=.07+join*(head/2-.07),h=.012+.118*lift(u)
    return [[u,v-w,h],[u,v+w,h],[u,v-w,.003],[u,v+w,.003]]
  }
  const cuts=[a,left-1.8,left,right,right+1.8,b]
  for(let i=1;i<cuts.length;i++) {
    const start=cuts[i-1],end=cuts[i]
    for(let l=start;l<end;l+=5) {
      const r=Math.min(l+5,end)
      register(owner,frame.point((l+r)/2,0),(batch,lod)=>{
        const f=frame.draw(batch)
        const n=Math.ceil((r-l)/1.25)
        for(const k of [-1,1]) for(let j=0;j<n;j++) {
          const [p,q,m,t]=profile(l+(r-l)*j/n,k)
          const [x,y,v,w]=profile(l+(r-l)*(j+1)/n,k)
          f.surface([p,x,y,q],quad,lod===2?0x655f57:0xc8ccc8)
          if(lod<2&&(p[2]>.013||x[2]>.013)) {
            f.surface([m,v,x,p],quad,0x62493e)
            f.surface([q,y,w,t],quad,0x62493e)
          }
        }
        if(lod===2)return
        for(let j=Math.ceil(l/.625);j*.625<r;j++) {
          const u=j*.625,t=lift(u)
          if(t<.35)continue
          f.box(u,0,.023*t,.218,2.52,.078*t,j%2?0x62574c:0x736457)
          if(!lod&&t>.86) for(const k of [-1,1]) f.box(u,k*.75,.071*t,.17,.285,.038*t,0x424344)
        }
      })
    }
  }
}

// Ein gemeinsamer, absoluter Höhenbezug für Ausleger und Drahtenden.
// Zwischen zwei Masten hängt das Tragseil leicht durch. Die Kontakthöhe
// folgt der Geraden zwischen den Aufhängungen, unabhängig vom Kachelrand.
function catenary(frame,owner) {
  const side=3.08
  const posts=[-23.2,-10.9,11.8,37.8].map((u,i)=>({
    u,v:i%2?-.14:.14,ground:terrain(...frame.point(u,side))
  }))
  function rod(b,[u,v,h],[s,d,y],w,c) {
    const [x,z]=frame.point(u,v),[a,t]=frame.point(s,d)
    const run=Math.hypot(a-x,t-z)
    b.box((x+a)/2,(y+h)/2,(z+t)/2,Math.hypot(run,y-h),w,w,c,-Math.atan2(t-z,a-x),Math.atan2(y-h,run))
  }
  for(const [i,post] of posts.entries()) {
    const {u,v,ground:g}=post
    register(owner,frame.point(u,side),(b,lod)=>{
      const f=frame.draw(b)
      f.box(u,side,g+.13,.584,.61,.49,concrete)
      f.box(u,side,g+4,.203,.245,7.71,iron)
      f.box(u,1.36,g+6.72,.068,3.59,.068,zinc)
      rod(b,[u,side,g+5.28],[u,-.34,g+6.72],.085,zinc)
      if(lod===2)return
      f.box(u,side,g+7.34,.125,1.72,.115,iron)
      for(const k of [-1,1]) {
        f.box(u+k*.103,side,g+4.09,.048,.29,7.48,zinc)
        f.pole(u,side+k*.69,g+7.48,.072,.22,dark)
      }
      rod(b,[u,1.72,g+5.85],[u,v,g+5.72],.055,iron)
      if(lod)return
      f.box(u,side,g+2.29,.267,.301,.39,white)
      for(const y of [5.28,6.72]) for(let n=0;n<4;n++)
        f.box(u,side-.21-.074*n,g+y,.168,.046,.168,0x524b42)
    },[{p:frame.rect(u,side,.584,.61),top:.375},{p:frame.rect(u,side,.255,.29),top:7.855}],true)
    if(!i)continue
    const a=posts[i-1]
    register(owner,frame.point((a.u+u)/2,0),(b,lod)=>{
      rod(b,[a.u,a.v,a.ground+5.72],[u,v,g+5.72],.033,dark)
      if(lod===2)return
      for(const d of [side-.69,side+.69]) rod(b,[a.u,d,a.ground+7.59],[u,d,g+7.59],.028,iron)
      const hang=t=>[a.u+(u-a.u)*t,a.v+(v-a.v)*t,a.ground+(g-a.ground)*t+6.72-2.12*t*(1-t)]
      for(let j=0;j<5;j++) {
        const p=hang(j/5)
        rod(b,p,hang((j+1)/5),.027,dark)
        if(!lod&&j) rod(b,p,[p[0],p[1],a.ground+(g-a.ground)*j/5+5.72],.022,iron)
      }
    },[],true)
  }
}

function barrier(frame,owner,d,s,approach) {
  const k=Math.sign(d),r=s+approach*.95
  register(owner,frame.point(d,s),(b,lod)=>{
    const f=frame.draw(b)
    f.box(d,s,.058,.548,.774,.177,concrete)
    f.box(d,s,.548,.399,.552,.892,0x939c98)
    f.box(d,s,1.023,.428,.608,.127,0xe1dfd3)
    const offset=s+approach*.344
    f.box(d,offset,.711,.219,.168,.67,iron)
    if(!lod) {
      f.box(d,offset,.479,.273,.231,.26,zinc)
      f.box(d,offset,1.022,.296,.224,.294,dark)
      f.box(d,offset,1.022,.146,.255,.142,zinc)
      for(let i=0;i<4;i++) f.box(d,s-approach*.283,.42+i*.045,.225,.022,.023,dark)
    }
    // Rot-weisse Arme bleiben offen. Am Kopf ist auch auf dem schmalen
    // südlichen Anschluss der volle Fahrbahnquerschnitt frei.
    const n=lod===2?3:9
    for(let i=0;i<n;i++) {
      const t=(i+.5)/n
      f.box(d-k*t*.19,offset,1.02+t*4.72,.176-.059*t,.114,4.726/n,i%2?red:white,-k*.04)
    }
    const u=d+.125*k
    f.pole(u,r,1.45,.062,2.92,zinc)
    if(!lod) for(let j=0;j<6;j++) f.pole(u,r,.358+j*.231,.066,.231,j%2?white:red)
    // Beide dunklen Blinklichter bleiben im offenen Zustand aus.
    function sign(size,y,c,back=false) {
      const z=r+y*approach
      f.surface([[u-size*.866,z,2.61-size*.5],[u+size*.866,z,2.61-size*.5],
        [u,z,2.61+size]],[0,1,2],c,(approach>0)!==back)
    }
    sign(.741,-.069,iron,true)
    sign(.741,.073,white)
    sign(.658,.087,0x1f262b)
    if(lod)return
    for(const x of [u-.22,u+.22]) {
      f.box(x,r+approach*.137,2.472,.256,.115,.248,0x16191b)
      f.box(x,r+approach*.203,2.472,.175,.022,.172,0x592c28)
      f.box(x,r+approach*.227,2.61,.27,.22,.026,dark)
    }
  },[
    {p:frame.rect(d,s,.548,.774),top:1.09},
    {p:frame.rect(d-k*.09,s+approach*.344,.319,.165),base:.34,top:5.74},
    {p:frame.rect(d+.125*k,r,.147,.147),top:3.35}
  ])
}

export function bernrainBahn(axis,owner,emit,plot,project) {
  const [l,r]=ends.map(project)
  const a=axis.local(l)[1],b=axis.local(r)[1]
  const cross=l.map((x,i)=>x-a*(r[i]-x)/(b-a))
  const rail=elevation(cross,r)
  const road=elevation(cross,axis.at(axis.length,0))
  const start=-Math.hypot(cross[0]-l[0],cross[1]-l[1])
  track(rail,owner,emit,plot,start,rail.length)
  catenary(rail,owner)
  // u der Querachse zeigt nach rechts, v bergauf. Die Schranken haben
  // beidseits denselben freien Abstand zum schräg verlaufenden Gleis.
  const across=elevation(cross,road.point(0,-1))
  for(const k of [-1,1]) {
    const d=k*4.695
    const [x,z]=rail.point(rail.length*d/b,0)
    const station=across.local([x,0,z])[1]
    for(const q of [-1,1]) barrier(across,owner,d,station+4.02*q,q)
  }
  register(owner,rail.point(-8.7,-2.88),(b,lod)=>{
    const f=rail.draw(b)
    f.box(-8.7,-2.88,.132,1.48,.74,.41,concrete)
    f.box(-8.7,-2.88,.952,1.3,.59,1.34,0xb6bebb)
    if(lod===2)return
    f.box(-8.7,-2.88,1.651,1.37,.69,.086,zinc)
    for(const u of [-9.01,-8.39]) {
      f.box(u,-3.181,.97,.594,.036,1.198,0xcbd1cc)
      if(!lod)f.box(u+.215,-3.217,.92,.042,.045,.172,iron)
    }
  },[{p:rail.rect(-8.7,-2.88,1.4,.67),top:1.694}])
}
