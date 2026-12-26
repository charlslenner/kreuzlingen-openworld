import { Vector3 } from 'three'
import plan from './haldenPlan.json' with {type:'json'}
import { houseDoors,handle,number,glass } from './houseDoors.js'

const halfPi=Math.PI/2,wood=0xbf8f5c,metal=0x62656a
function layout({box,leaf}) {
  // Blattmasse und Öffnungen kommen direkt aus der Blender-Datei.
  // In den schmalen Gängen laufen die Zimmertüren in die Wandtasche.
  for(const [x,t,h,u,v,H,kind] of plan.doors) {
    const vertical=v-t>u-x,width=Math.max(v-t,u-x)
    const frame={x:vertical?(u+x)/2:x,z:vertical?-t:-(v+t)/2,y:h-.009,yaw:vertical?halfPi:0}
    const flat=kind==='Wohnung'?(h>5?5:(x<15?1:2)+(h>2?2:0)):0
    const label=flat?'Wohnung '+flat:kind
    const motion=h<0?{angle:(t<0 || kind==='Hauswart'?-1:1)*halfPi}:
      {slide:width,pocket:true}
    const d=leaf(label,frame,width,H-h+.009,motion)
    box(d,width/2,(H-h)/2+.009,0,width,H-h,.044,flat?wood:h<0?0xd8d6d1:0xf6f4ef)
    handle(box,d)
    if(flat) number(box,d,String(flat).padStart(2,'0'),flat===3?1:-1)
  }
  const entry=leaf('Haustür',{x:12.33,z:-9.52,y:0,yaw:-halfPi},1.03,2.29,{angle:halfPi,depth:.08})
  box(entry,.515,1.145,0,1.03,2.29,.08,wood)
  box(entry,.515,1.145,.047,.83,2.1,.025,metal)
  box(entry,.515,1.885,.064,.75,.37,.016,0x34434a)
  box(entry,.78,1.06,.14,.042,.86,.042,0xb7b4ab)
  for(const h of [.72,1.41]) box(entry,.78,h,.095,.032,.032,.08,metal)
  // Die Schiebefelder sind auf beiden Seiten von Holzprofilen gefasst.
  for(const [x,t,y,yaw,w,dir] of [
    [.4,2.241,0,halfPi,1.583,-1],[1.81,1.245,2.85,halfPi,1.955,1],
    [27.822,.22,0,0,1.035,-1],[27.822,.22,2.85,0,1.035,-1],
    [7.565,3.047,5.7,halfPi,1.953,1],[28.68,3.488,5.7,halfPi,1.512,1]
  ]) {
    const h=y>5?2.17:2.43
    const d=leaf(y===2.85?'Balkontür':'Terrassentür',{x,y,z:-t,yaw},w,h,{slide:dir*w})
    box(d,w/2,h/2,0,w,h,.018,glass)
    for(const a of [.027,w-.027]) box(d,a,h/2,0,.054,h,.069,wood)
    for(const a of [.05,h-.035]) box(d,w/2,a,0,w,.07,.069,metal)
    handle(box,d)
  }
  const gate=leaf('Garagentor',{x:17.72,z:-10.09,y:-3.43,yaw:halfPi},3.32,2.38,{rise:2.38,depth:.09})
  box(gate,1.66,1.19,0,3.32,2.38,.08,0x5c6369)
  for(let i=0;i<=4;i++) box(gate,.012+i*.824,1.19,-.06,.07,2.38,.064,metal)
  for(let i=0;i<12;i++) box(gate,1.66,2.30-i*.032,-.052,3.22,.014,.03,0x3e4243)
  return {gate}
}
export function createHaldenDoors(parent,add,visible) {
  return houseDoors(parent,add,visible,'Haldenstrasse 7',new Vector3(15,3,-3),layout)
}
