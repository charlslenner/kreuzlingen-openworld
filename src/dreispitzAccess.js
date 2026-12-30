import { Group, MeshLambertMaterial } from 'three'
import { Batch } from './geometry.js'
import { fadeSunShadows } from './shadowFade.js'
import { galleryFlight, galleryHeight, landing, mainFlight, approachSteps } from './dreispitzLevels.js'
import { roomLight } from './dreispitzModel.js'

// Der Entwurf zeigt die Treppe hinter der Kasse nur als geschlossenen
// Baukörper. Den Antritt ins Foyer öffnen und den oberen Umgang bis zum
// Foyer Festwiese fortführen. Alle Masse im selben Bezug wie die GLB.
export function createDreispitzAccess() {
  const group=new Group(),b=new Batch()
  group.name='Dreispitz · Erschliessung'
  const birch=0xe2c5a4,slate=0x585855,steel=0x97a4aa,stone=0xc4c3be,light=0xffecc8
  const {left,right,start,count,depth}=galleryFlight
  const box=(x,t,u,v,lo,hi,colour)=>
    b.box((x+u)/2,(lo+hi)/2,-(t+v)/2,u-x,hi-lo,v-t,colour)
  const slab=(x,t,u,v,base)=>{
    box(x,t,u,v,base,galleryHeight-.039,stone)
    box(x,t,u,v,galleryHeight-.039,galleryHeight,slate)
  }
  slab(22.99,.32,32,10.6,3.04)
  slab(22.99,40.55,left,landing,3.336)
  slab(left,40.55,right,start,3.04)
  slab(22.99,landing,31.75,50.5,3.04)
  box(23,45.89,left,landing,3.04,3.337,stone)
  box(23,45.95,31.75,50.52,-.055,0,slate)
  box(23,50.43,32,50.6,0,6.94,birch)
  box(31.7,40.55,32,50.46,0,6.94,stone)
  box(right,40.55,31.76,landing,0,6.94,birch)
  box(23,45.65,left,45.82,0,3.04,stone)
  // Stufen mit schmaler Vorderkante und einer Holzleiste an der Wand.
  const rise=galleryHeight/count
  for(let i=0;i<count;i++) {
    const t=start+i*depth,h=rise*(i+1)
    box(left,t,right,t+depth,0,h-.025,stone)
    box(left,t-.009,right,t+depth,h-.025,h,slate)
    box(left,t,right,t+.037,h,h+.003,steel)
  }
  const pitch=Math.atan(rise/depth),run=landing-start
  b.box(right-.094,(galleryHeight+rise)/2+.93,-(start+landing)/2,
    Math.hypot(run,galleryHeight),.064,.067,birch,Math.PI/2,pitch)
  for(let i=0;i<count;i+=4)
    b.box(right-.054,(1+i)*rise+.907,-(start+(i+.5)*depth),.119,.035,.038,steel)
  // Einzelne Stäbe trennen Treppenlauf und Rückweg und lassen das
  // natürliche Licht aus dem Foyer bis in den Lauf fallen.
  for(let i=0;i<=36;i++) {
    const t=start+run*i/36
    b.box(left,2.271,-t,.065,4.542,.048,steel)
  }
  for(const h of [galleryHeight+.064,galleryHeight+1.121]) {
    b.box(left,h,-(start+landing)/2,.091,.066,run+.066,birch)
    b.box((left+right)/2,h,-start,right-left,.066,.081,birch)
  }
  for(let i=0;i<=15;i++) b.pole(left+(right-left)*i/15,galleryHeight+.57,-start,.018,1.12,steel)
  // Dieselbe Reihe von Deckenleuchten wie im Foyer der Vorlage.
  for(const x of [24.1,26.5,29.46]) for(const t of [42.3,44.8,47.3,49.8]) {
    b.pole(x,6.883,-t,.11,.065,steel)
    b.pole(x,6.847,-t,.083,.013,light)
  }
  const room=new MeshLambertMaterial({vertexColors:true})
  room.onBeforeCompile=roomLight
  b.flush(group,false,room).name='Dreispitz · Treppenhaus'

  // Die breite Freitreppe bis zum Gefälle der Strasse fortsetzen.
  const {left:a,right:c}=mainFlight
  for(const {edge,back,height} of approachSteps) {
    box(a,edge,c,back,-3.65,height,0xaaa79f)
    box(a,edge+.006,c,edge+.05,height,height+.006,stone)
    box(a,edge-.004,c,edge+.004,height-.193,height-.011,0x777773)
    box(a-.32,edge,a,back,-3.65,height+.61,stone)
    box(a-.331,edge-.006,a+.011,back,height+.61,height+.674,0xd0cfc7)
  }
  // Der Vorplatz steht über dem Schulweg. Auch hinten die freiliegende
  // Plattenkante so einfassen wie an der langen Seite der Esplanade.
  b.box(11.45,.19,-46,22.89,.396,.168,stone)
  for(const h of [.54,.92,1.006]) b.box(11.42,h,-46,22.83,.052,.052,steel)
  for(let i=0;i<16;i++) b.pole(.125+i*1.5,.704,-46,.021,.649,steel)
  const material=new MeshLambertMaterial({vertexColors:true})
  material.onBeforeCompile=fadeSunShadows
  b.flush(group,false,material).name='Dreispitz · Strassenanschluss und Geländer'
  return group
}
