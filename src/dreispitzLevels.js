import { DREISPITZ, dreispitzLocal } from './dreispitzSite.js'
import { terrain } from './terrain.js'

// Planmasse in Metern. t = -z wächst von der Pestalozzistrasse zur Bühne.
// Die fertige Esplanade, das Foyer und das Parkett haben dieselbe Nullkote.
export const galleryHeight=3.39, stageHeight=.84
export const galleryFlight={left:28.185,right:30.695,start:42.6,depth:.289,count:21}
export const landing=galleryFlight.start+galleryFlight.depth*galleryFlight.count
export const stageFlight={left:44.43,right:45.65,start:38.875,depth:.288,count:5}
export const mainFlight={left:4.56,right:21.16,start:-3.36,depth:3.36/12,count:12}
// Die Pestalozzistrasse fällt zur linken Wange ab. Die unteren Stufen
// verschwinden am rechten Ende nach und nach im ansteigenden Trottoir.
const entry=4.88,tread=(entry+mainFlight.start)/7
export const approachSteps=Array.from({length:7},(_,i)=>({
  edge:mainFlight.start-tread*(i+1),back:mainFlight.start-tread*i,height:-1.54-.21*i
}))
export const foyerDoors=[[10.38,12.456],[31.14,33.216]]

export function dreispitzSeat(row,index) {
  return [39.7+(index<10?-1:1)*(.983+.562*(index%10)),-(13.44+row*.96+(row>=10?.86:0))]
}

function ascent(t,{depth,count,start}) {
  return Math.min(count,1+Math.floor((t-start)/depth))/count
}

// Die Laufhöhe wird am Standfuss abgetastet. Unter der Galerie bleibt
// der EG-Boden gültig, auch beim Sprung oder beim Blick durch die Tür.
export function dreispitzLocalFloor(x,z,y) {
  const t=-z
  if(t<0) {
    if(x>=mainFlight.left && x<=mainFlight.right) {
      if(t>=mainFlight.start) return -1.54*(1-ascent(t,mainFlight))
      for(const step of approachSteps) if(t>=step.edge) return step.height
    }
    if(t>=-2.32 && x>=39.98 && x<=47.64)
      return x>=43.607 ? 1.779 : -1.555+.256*(1+Math.floor((x-39.98)/.279))
    return
  }
  if(x<0 || x>47.7 || t>(x<22.7?46.1:56.2)) return
  if(x<22.7) return 0
  if(x>=galleryFlight.left && x<=galleryFlight.right && t>=galleryFlight.start) {
    return galleryHeight*ascent(t,galleryFlight)
  }
  if(x>=stageFlight.left && x<=stageFlight.right && t>=stageFlight.start)
    return t<40.43 ? stageHeight*ascent(t,stageFlight)+.018 : stageHeight
  if(x>=32 && t>=40.31 && t<=50.4)
    return t<40.43 ? .875 : stageHeight
  if((x<32 || t<10.66) && y>=galleryHeight-.38) return galleryHeight
  return 0
}

export function dreispitzFloor(x,z,y) {
  if(Math.abs(x-DREISPITZ.x)>74 || Math.abs(z-DREISPITZ.z)>74) return
  const [u,v]=dreispitzLocal(x,z)
  if(u<0 || u>47.7 || v>entry || v< -56.2) return
  const delta=DREISPITZ.y-terrain(x,z)
  const h=dreispitzLocalFloor(u,v,y-delta)
  if(h!==undefined) return Math.max(0,h+delta)
}
