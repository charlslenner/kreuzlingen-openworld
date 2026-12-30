import { platformClock } from './kreiselDetails.js'
import { drawShelter, registerShelter, shelterGlass } from './baerenShelter.js'
import { drawBoards, registerBoards } from './baerenBoards.js'
import { edges } from './baerenStops.js'

const yellow=0xffcc35,white=0xf4f2e7,steel=0x858f90,dark=0x3e494e
export function baerenplatz({platform:e,main},{add,detail,owner,plot,line,legend}) {
  const at=e.point,rect=e.rect
  // Dieselbe Bodentextur wie die Hauptstrasse. Offene Zufahrten an
  // beiden Enden lassen Raum für die Schleppkurven der langen Fahrzeuge.
  plot({p:[[9,-10],[9,-.4],[12,.94],[18,6.33],[25,6.62],[31,5.65],
    [74,5.65],[82,6.85],[88,6.85],[95,2.55],[101,.08],[102,-10]]
    .map(p=>at(...p)),roadway:true,color:'#73716d'})
  for(const s of [21,88]) for(let i=0;i<11;i++) {
    const d=5.25+i*.94
    line(main.at(s-1.85,d),main.at(s+1.85,d),.49,yellow)
  }
  for(let s=32;s<73;s+=2) line(at(s,5.45),at(s+1.8,5.45),.15,white)
  for(let s=26;s<84;s+=5) line(at(s,-5.06),at(s+2.38,-5.06),.13,yellow)
  for(const {d} of edges) for(const s of [36,73]) {
    legend('BUS',at(s,d),at(s+Math.sign(d),d))
  }
  for(const side of [-1,1]) for(let j=0;j<2;j++) {
    const ramp=rect(55+side*(25.375+j*.75),0,.75,j?3.2:3.6),top=j ? .05 : .105
    add(ramp[0],b=>b.prism(ramp,-.018,top,steel,0xbdb9ae),[{p:ramp,top,step:true}])
  }
  const centre=at(55,0),p=rect(55,0,50,4)
  add(centre,(b,lod)=>{
    // Der Asphalt endet im Randstein. Eine zweite deckungsgleiche
    // Aussenwand würde beim Vorbeifahren auf der Busspur flimmern.
    b.prism(rect(55,0,49.99,3.54),-.02,.16,0x787770,0x99968f)
    const f=e.draw(b)
    for(const {d} of edges) {
      const side=Math.sign(d)
      f.box(55,side*1.881,.073,50,.238,.186,0xcecac1)
      if(lod===2) continue
      // Nur die Oberseiten der Rippen zeichnen. Die Querfelder treffen
      // jeweils die vordere Tür des an dieser Kante haltenden Busses.
      function rib(u,v,w,t) {
        const a=u-w/2,c=u+w/2,l=v-t/2,r=v+t/2
        f.surface([[a,l,.168],[c,l,.168],[c,r,.168],[a,r,.168]],[0,1,2,0,2,3],white)
      }
      if(lod) rib(55,side*1.534,49.98,.27)
      else for(let j=30;j<80;j++) {
        if(j>30) f.box(j,side*1.881,.166,.014,.237,.003,steel)
        for(let i=0;i<5;i++) rib(j+.5,side*(1.39+i*.072),.983,.037)
      }
      for(const stop of [31,side<0?49.04:60.96,79]) {
        if(lod) rib(stop,side*1.055,.95,.565)
        else for(let i=-6;i<=6;i++) rib(stop+i*.076,side*1.055,.037,.565)
      }
    }
  },[{p,top:.16,step:true}])

  const solids=[]
  const solid=(s,d,w,t,top,base=.16)=>solids.push({p:rect(s,d,w,t),top,base})
  registerShelter(solid)
  registerBoards(e,owner,solid)
  detail(centre,shelterGlass,e)
  detail(centre,platformClock,e)
  for(const s of [34,76]) {
    solid(s,0,.18,.18,8.174)
    solid(s+.78,0,.544,.45,1.387)
    solid(s-.48,0,.474,.474,.96)
  }
  add(centre,(b,lod)=>{
    const f=e.draw(b)
    drawShelter(b,lod,e)
    drawBoards(f,lod)
    for(const s of [34,76]) {
      f.pole(s,0,4.11,.078,7.96,steel)
      f.box(s,0,8.083,.322,1.526,.142,dark)
      f.box(s,0,8.007,.274,1.46,.022,white)
      f.box(s+.78,0,.484,.328,.224,.603,0x175797)
      f.box(s+.78,0,1.02,.544,.437,.694,0x1767ae)
      f.pole(s-.48,0,.59,.207,.675,dark)
      if(lod) continue
      f.box(s+.78,0,1.372,.558,.45,.029,steel)
      f.box(s+.78,0,.184,.471,.45,.048,steel)
      for(const side of [-1,1]) f.box(s+.78,side*.221,1.284,.446,.009,.061,0x192126)
      f.box(s-.15,0,.63,.3,.086,.086,steel)
      f.pole(s-.48,0,.935,.237,.036,steel)
      f.pole(s-.48,0,.954,.19,.012,dark)
      for(let i=0;i<16;i++) {
        const a=i*Math.PI/8
        f.box(s-.48+.207*Math.cos(a),.207*Math.sin(a),.604,.02,.02,.626,steel)
      }
    }
  },solids)
}
