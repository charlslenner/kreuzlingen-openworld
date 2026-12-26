import { HALDEN, haldenLocal } from './haldenSite.js'
import { terrain } from './terrain.js'

export const landings=[-3.5,0,2.85,5.7]
export const names=['UG','EG','OG','DG']
const ramp=[[-7,-.55],[-2,-.8],[0,-1.02],[13.6,-3.06],[15.6,-3.30],[17.75,-3.43],[20.5,-3.5]]
export function rampHeight(x) {
  for(let i=1;i<ramp.length;i++) {
    const [u,h]=ramp[i-1],[v,k]=ramp[i]
    if(x<v) return h+(k-h)*Math.max(0,(x-u)/(v-u))
  }
  return -3.50
}

export function localFloor(x,z,y) {
  const t=-z
  if(t>=10 && t<=13.51 && x>=-7 && (x<=17.75 || y< -1 && x<=27.51))
    return rampHeight(x)
  if(t>=8.5 && t<10 && x>=-7 && x<=12.38 && y>=-1 && y<2.4)
    return x<0?-.24+x*.286/7:-.24+x*.227/12.38
  // Alle drei Läufe steigen nach Osten. Die letzte Stufe liegt jeweils
  // erst auf dem Podest. Beim Abstieg bleibt der untere Lauf erreichbar.
  if(t>=8.2 && t<=9.5 && x>=12.85 && x<18.15) {
    for(let i=2;i>=0;i--) {
      const a=i?13.65:12.85, n=i?18:21
      const f=(1+(x-a)*(n-1)/(18.15-a))/n
      const h=landings[i]+(landings[i+1]-landings[i])*f
      if(x>=a && h<=y+.38 && y-h<1.5) return h
    }
  }
  if(y< -1 && x>=-5.85 && x<=36.65 && t>=-7.4 && t<=10.02) return -3.5
  if(x>=0 && x<=31.53 && t>=0 && t<=10 ||
    x>=25.13 && x<=31.73 && t>=-3 && t<=4.71 ||
    x>=(y>2.4?-2.07:-4.15) && x<=2.2 && t>=-.2 && t<=8.5)
    return landings.findLast(h=>h<=y+.38)??0
}

export function haldenFloor(x,z,y) {
  if(Math.abs(x-HALDEN.x)>19 || Math.abs(z-HALDEN.z)>40) return
  const [u,v]=haldenLocal(x,z)
  const delta=HALDEN.y-terrain(x,z)
  const h=localFloor(u,v,y-delta)
  if(h!==undefined) return h+delta
}
