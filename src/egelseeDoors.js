import { Vector3 } from 'three'
import { houseDoors,glass,handle,offset } from './houseDoors.js'
import { familyAngle,fromFamily } from './egelseeSite.js'

const turn=Math.PI/2,metal=0x343d44,silver=0xb5bec2
function layout({box,solid,fixed,leaf}) {
  function frame(x,z,y=0,yaw=0,family=false) {
    if(family) {
      ;[x,z]=fromFamily(x,z)
      yaw+=familyAngle
    }
    return {x,z,y,yaw}
  }
  function panel(door,color=glass) {
    const {width:w,height:h}=door
    box(door,w/2,h/2,0,w,h,color===glass?.014:.045,color)
    const paint=color===glass?metal:silver
    for(const u of [.025,w-.025]) box(door,u,h/2,0,.05,h,.062,paint)
    for(const y of [.04,h-.04]) box(door,w/2,y,0,w,.08,.062,paint)
    if(color===glass) {
      const n=Math.round(w/.13)
      for(let k=0;k<n;k++) box(door,(k+.5)*w/n,1.38,0,.074,.055,.022,0xf6faf4)
    }
  }
  // Beide Blätter benutzen dieselbe Öffnungszeit und prüfen gemeinsam
  // den freien Durchgang. Die Flügel liegen geöffnet vor dem Seitenglas.
  function pair(name,f,w,h,travel=w/2) {
    const a=leaf(name,f,w/2,h,{slide:-travel})
    const b=leaf(name,offset(f,w/2),w/2,h,{slide:travel})
    a.partner=b
    b.partner=a
    panel(a)
    panel(b)
  }
  function single(name,f,w,h,color=glass,angle=turn) {
    const d=leaf(name,f,w,h,{angle})
    panel(d,color)
    handle(box,d)
  }
  function surround(f,w,h,top) {
    fixed.push(f)
    box(f,w/2,(top+h)/2,0,w,top-h,.09,glass)
    for(const u of [0,w]) box(f,u,top/2,0,.06,top,.115,metal)
    box(f,w/2,h+.055,0,w,.11,.122,metal)
    solid(f,w/2,0,w,.09,h,top)
  }

  pair('Eingang',frame(3.22,-4.85,3.8,turn),2.84,2.48,1.39)
  single('Galerie',frame(-10.30,.56,3.8),1.36,2.22)
  single('Theorieraum',frame(-12.74,25.57,3.8),1.34,2.28,glass,-turn)
  single('Geräteraum',frame(-3.12,-.17,0,turn),1.25,2.24,silver)
  single('Rettungsraum',frame(-3.12,27.52,0,turn),1.28,2.24,silver)
  for(const x of [.1,11.1]) {
    const f=frame(x,-3.11)
    surround(f,1.8,2.33,2.59)
    pair('Glastür',f,1.8,2.33)
  }
  const gang=frame(-14,36.24)
  surround(gang,4,2.44,3.03)
  for(const u of [.5,3.5]) {
    box(gang,u,1.22,0,1,2.44,.021,glass)
    solid(gang,u,0,1,.09,0,2.44)
    box(gang,u<2?.98:3.02,1.22,0,.04,2.44,.065,metal)
  }
  pair('Verbindungsgang',offset(gang,1,-.075),2,2.44)
  single('Dampfbad',frame(-24.16,62.75,0,-turn),1.54,2.43,glass,-turn)
  const hall=frame(-2.7,-17.5,0,0,true)
  surround(hall,4.35,2.4,2.65)
  for(const u of [.54,3.81]) {
    box(hall,u,1.2,0,1.08,2.4,.02,glass)
    solid(hall,u,0,1.08,.07,0,2.4)
    box(hall,u<2?1.06:3.29,1.2,0,.04,2.4,.07,metal)
  }
  pair('Familienbad',offset(hall,1.08,-.08),2.19,2.4)
  single('Nebenraum',frame(2.17,-17.14,0,0,true),1.16,2.32,silver)
  const school=frame(35.85,18,.72,-turn,true)
  surround(school,3,2.38,3.12)
  pair('Schulzugang',offset(school,0,.18),3,2.38)
}

export function createEgelseeDoors(parent,add,visible) {
  return houseDoors(parent,add,visible,'Bad Egelsee',new Vector3(0,2,50),layout,68)
}
