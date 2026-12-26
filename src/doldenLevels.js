import { DOLDEN, doldenLocal } from './doldenSite.js'
import { terrain } from './terrain.js'

// Alle Hausmasse in Metern, Y relativ zum fertigen Boden des EG.
export const levels=[-3.32,0,2.80,5.60,8.585]
export const landings=[-3.27,.02,2.82,5.62,8.585]
export const ceilings=[-.57,2.41,5.21,8.105,10.975]
export const names=['UG','EG','1. OG','2. OG','Attika']

export function rampLeft(t) {
  return 8.22+.082*(t-10.66)-.0002*(t-10.66)**2
}

// Ausrundungen an beiden Enden der Rampe wie im Blender-Modell.
export function rampFloor(t) {
  const slope=3.09/(1.83+12.68+1.33)
  if(t<=8) return -3.32
  if(t<11.66) return -3.32+slope*(t-8)**2/7.32
  if(t<24.34) return -3.32+slope*(t-9.83)
  return -.23-slope*(27-t)**2/5.32
}

// Die Laufhöhe folgt der gewendelten Treppe. Jede Schnittlinie verbindet
// die innere mit der äusseren Stufenkante, auch an den schmalen Keilstufen.
const half=[[2.028,2.028,5.381],[2.308,2.308,5.381],[2.588,2.588,5.381],
  [2.868,2.868,5.381],[3.026,3.266,5.381],[3.146,3.703,5.381],
  [3.235,4.283,5.381],[3.309,4.555,4.896],[3.377,4.555,4.344]]
function progress(x,t) {
  const back=t<4.1255
  if(back) t=8.251-t
  let last=x-2.028
  for(let i=1;i<half.length;i++) {
    const [u,v,w]=half[i]
    const d=((x-u)*(w-4.172)-(t-4.172)*(v-u))/Math.hypot(w-4.172,v-u)
    if(d<=0) {
      const n=i-1+last/(last-d)
      return back?17-n:n
    }
    last=d
  }
  const n=8.5-.5*Math.min(1,(t-4.1255)/.2185)
  return back?17-n:n
}

export function stairHeight(x,t,y) {
  const n=progress(x,t)
  for(let i=3;i>=0;i--) {
    const u=(n+(i===0?1:0))/(i===0?18:17)
    const h=landings[i]+u*(landings[i+1]-landings[i])
    if(h<=y+.38) return h
  }
  return landings[0]
}

export function localFloor(x,z,y) {
  const t=-z
  if(t>=5.75 && t<=27 && x>rampLeft(t) && x<rampLeft(t)+4.304 &&
    (t>=10.66 || y< -1.08)) return rampFloor(t)
  if(x>=2.028 && x<4.575 && t>=2.85 && t<=5.4) return stairHeight(x,t,y)
  if(x< -22.91 || x>16.49 || t< -10.51 || t>9.92) {
    if(x>-.31 && x<2.65 && t>9.92 && t<=10.7) return -.21
    return
  }
  if(x>=1.91 && x<3.975 && t>1.006 && t<2.60) {
    // Schwelle, Schachttür und Kabine schliessen bündig ans Podest an.
    return landings.findLast(h=>h<=y+.38) ?? landings[0]
  }
  if(y< -1.08) {
    if(x>.12 && x<2.03 && t>.73 && t<5.74) {
      if(x>1.748 && t>4.172 && x<2.028) return -3.27+(x-1.748)*.65
      return landings[0]
    }
    return levels[0]
  }
  if(x>-.31 && x<2.65 && t>7.43) return -.012-(t-7.43)*.0611
  if(Math.abs(x)>13.58 || t< -8.03 || t>7.43) return
  let i=4
  while(i>1 && y<levels[i]-.35) i--
  if(x>.124 && x<2.03 && t>1 && t<5.4 ||
    i<4 && x> -1.92 && x<1.915 && t>-.456 && t<=1 ||
    i===1 && x>.124 && x<1.915 && t>=5.4 && t<6.16) return landings[i]
  const outside=i===4 ? (t< -2.6 || x< -10.75 || x>11.85 || t>2.6 && (x<-.25 || x>4.85 || t>5.66))
    : Math.abs(x)>11.86 || Math.abs(t)>5.57
  return levels[i]-(outside?(i===4?.003:.016):0)
}

export function doldenFloor(x,z,y) {
  if(Math.abs(x-DOLDEN.x)>34 || Math.abs(z-DOLDEN.z)>34) return
  const [u,v]=doldenLocal(x,z)
  const delta=DOLDEN.y-terrain(x,z)
  const h=localFloor(u,v,y-delta)
  if(h!==undefined) return h+delta
}
