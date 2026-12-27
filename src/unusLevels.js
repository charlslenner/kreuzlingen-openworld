import { UNUS,unusLocal } from './unusSite.js'
import { landings } from './unusPlan.js'
import { terrain } from './terrain.js'

export { landings,names } from './unusPlan.js'

// Gerade, Viertelkreis und Auslauf vor dem Tor. Der letzte Abschnitt
// ist bereits horizontal, damit der Wagen unter dem Sturz Platz hat.
export function rampHeight(x,t) {
  const dx=-10.45-x,dt=t-8
  let distance
  if(dt<=0) {
    if(t< -6.2 || Math.abs(x+17.75)>2.2) return
    distance=t+6.2
  } else if(dx>0) {
    if(Math.abs(Math.hypot(dx,dt)-7.30)>2.2) return
    distance=14.2+7.30*Math.atan2(dt,dx)
  } else {
    if(x> -8.3 || Math.abs(t-15.3)>2.2) return
    distance=14.2+3.65*Math.PI-dx
  }
  const n=Math.min(1,distance/(15.05+3.65*Math.PI))
  return -2.98*n*(1.06-.06*n)
}

export const stairAngle=Math.asin(.704/1.67)
function flight(f,y,first=0) {
  for(let i=2;i>=first;i--) {
    const n=first?18:i?16:18
    const h=landings[i]+(landings[i+1]-landings[i])*(1+f*(n-1))/n
    if(h<=y+.38) return h
  }
}

export function localFloor(x,z,y) {
  const t=-z
  if(x<=-8.3) {
    const h=rampHeight(x,t)
    // An der Stützmauer getrennte Höhen abfragen. Wer auf Hofniveau
    // steht, darf nicht quer auf die tiefe Fahrbahn versetzt werden.
    if(h!==undefined && y-h<2.05) return h
    return
  }
  if(t>=13.04 && t<=14.34 && x>=15.43 && x<20.12) {
    const h=flight((x-15.43)/4.69,y)
    if(h!==undefined) return h
  }
  if(y< -1 && x<=44.5 && t>=-1 && t<=32) return landings[0]
  if(y<2.4) {
    if(t>=9.94 && t<=11.46 && x>=-.90 && x<=45.52 && (x<0 || x>44.62))
      return .32*(1-Math.max(-x,x-44.62)/.90)
    if(t>=11.50 && t<=12.40 && x>=40.20 && x<=41.77) return .32*(12.4-t)/.9
    if(x>=2.50 && x<=13.54 && t>=11.50 && t<=13.10) return .32*Math.min(1,(x-2.50)/9.34)
    if(x>=11.87 && x<=13.51 && t>13.10 && t<=14) return .32*(14-t)/.9
    if(x>=24.96 && x<=26.52 && t>=37.06 && t<=39.20) return .32-.82*(t-37.06)/2.14
  }
  // Das Podest unterbricht die Wendel im Westen. Den Lauf immer
  // relativ zur bisherigen Fusshöhe auswählen, auch beim Abstieg.
  if(t>34.16 && x>=26.46 && (x-28.22)**2+(t-35.99)**2<1.71**2) {
    const a=Math.atan2(t-35.99,x-28.22)+Math.PI
    if(a>=stairAngle && a<Math.PI*2-stairAngle)
      return flight((a-stairAngle)/(2*(Math.PI-stairAngle)),y,1)
    return landings.findLast(h=>h<=y+.38)
  }
  const floor=landings.findLast(h=>h<=y+.38)??.32
  if(x>=0 && x<=44.62 && t>=0 && t<=11.5 ||
    x>=13.54 && x<=26.54 && t>=11.5 && t<=14.50 ||
    x>=15.05 && x<=26.54 && t>=14.5 && t<=37.06 ||
    x>=26.54 && x<=33.17 && t>=11.5 && t<=34.16 ||
    x>=26.54 && x<=28.22 && t>=35.286 && t<=36.694) return Math.max(.32,floor)
  // Nur die begehbare Seite des geknickten Geländers hebt die Figur
  // auf die Balkonplatte. Im Hof bleibt das Gefälle erhalten.
  if(y>.15 && (x>=0 && x<=44.62 && t<0 && t>=-1.68 ||
    x>=13.37 && x<15.05 && t>=14.50 && t<=37.06 ||
    x>33.17 && x<=34.85 && t>=11.50 && t<=34.16)) return floor
}

export function unusFloor(x,z,y) {
  if(x<14 || x>67 || z< -84 || z> -13) return
  const [u,v]=unusLocal(x,z)
  const delta=UNUS.y-terrain(x,z)
  const h=localFloor(u,v,y-delta)
  if(h!==undefined) return h+delta
}
