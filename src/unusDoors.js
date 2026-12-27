import { Vector3 } from 'three'
import { glass, handle, houseDoors } from './houseDoors.js'
import { flats, landings } from './unusPlan.js'

const quarter=Math.PI/2,steel=0xb5b9ba,metal=0x434a50

function layout({box,leaf}) {
  // In den schmalen Küchen- und Laubengängen gleiten die Blätter in die
  // Wand. Zargen, Schilder und die festen Glasfelder bleiben im GLB.
  function sliding(label,frame,w,h,paint) {
    const door=leaf(label,frame,w,h,{slide:w,pocket:true})
    box(door,w/2,h/2,0,w-.004,h-.016,.045,paint)
    handle(box,door)
    return door
  }
  function glazing(door,base,top,paint) {
    const w=door.width,h=top-base
    box(door,w/2,base+h/2,0,w-.057,h-.057,.013,glass)
    for(const u of [.015,w-.015]) box(door,u,base+h/2,0,.03,h,.044,paint)
    for(const y of [base+.015,top-.015]) box(door,w/2,y,0,w-.06,.03,.044,paint)
  }
  for(const {id,point,y,yaw,depth} of flats) {
    function frame(a,b,angle) {
      const [x,t]=point(a,b)
      return {x,y,z:-t,yaw:yaw+angle}
    }
    sliding('Wohnung '+id,frame(-.072,3.42,-quarter),.93,2.096,0x413932)
    sliding('Bad',frame(1.64,2.342,Math.PI),.84,2.12,0xf3f0e8)
    // Das schmale Glasfeld läuft aussen vor dem festen Mittelpfosten.
    const balcony=leaf('Balkontür',frame(depth+.196,3.407,-quarter),.832,2.144,{slide:.832})
    glazing(balcony,.092,2.143,0x242b32)
    handle(box,balcony)
  }

  const [ug,eg]=landings
  const main=leaf('Haustür',{x:13.61,z:-13.163,y:eg,yaw:-quarter},1.086,2.092,{angle:quarter})
  glazing(main,.064,2.091,metal)
  for(const side of [-1,1]) {
    box(main,.978,1.085,side*.13,.038,.63,.038,steel)
    for(const h of [.8,1.37]) box(main,.978,h,side*.075,.028,.028,.12,steel)
  }
  for(const y of landings) {
    const door=sliding(y===ug?'Einstellhalle':'Treppenhaus',{x:20.61,z:-11.583,y,yaw:Math.PI},1.1,2.1,metal)
    box(door,.55,1.03,-.026,1,2.03,.009,0x90979b)
  }
  sliding('Waschküche',{x:17.98,z:-20.58,y:ug,yaw:0},1.06,2.16,metal)

  // Das Gitter verschwindet Lamelle für Lamelle in der Garagendecke.
  const gate=leaf('Garagentor',{x:-8.254,z:-13.23,y:ug,yaw:quarter},4.14,2.16,{rise:2.16,depth:.09})
  for(let j=0;j<27;j++) box(gate,2.07,.04+j*.08,0,4.14,.026,.054,steel)
  for(let j=0;j<6;j++) box(gate,.02+j*.82,1.08,.039,.036,2.16,.024,steel)
  return {gate}
}

export function createUnusDoors(parent,add,visible) {
  return houseDoors(parent,add,visible,'Schützenstrasse 34',new Vector3(18,3,-18),layout,34)
}
