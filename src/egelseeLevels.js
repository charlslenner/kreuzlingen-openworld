import { EGELSEE,egelseeLocal,nearEgelsee,toFamily } from './egelseeSite.js'
import { terrain } from './terrain.js'
import { SWIM } from './config.js'

const clamp=n=>Math.min(1,Math.max(0,n))
const smooth=n=>n*n*(3-2*n)

// Abstand nach innen. Das Familienbecken hat eine zusätzliche
// Sprungbucht mit einer konkaven Rundung an der zehnten Metermarke.
function rounded(x,z,l,t,r,d,radius) {
  const u=Math.max(l+radius-x,x-r+radius),v=Math.max(t+radius-z,z-d+radius)
  return radius-(u>0 && v>0?Math.hypot(u,v):Math.max(u,v))
}

function water(name,level,depth,edge,rim=false) {
  // Die drei älteren Becken haben einen erhöhten, 27 cm breiten
  // Überlauf. Die Figur steigt auf den Rand, bevor sie ins Wasser tritt.
  const lip=Math.max(0,level+.018)
  if(edge<=0) {
    if(rim && edge>-.36) return {floor:lip*smooth(clamp((edge+.36)/.27))}
    return
  }
  // Am Rand stützt sich die Figur ab. Beim Hinausschwimmen führt
  // derselbe Verlauf aus dem Wasser auf die Platten zurück.
  const lift=smooth(clamp(edge/SWIM.rim))
  const floor=lip*(1-lift)+(level-Math.min(depth,SWIM.draft))*lift
  return {name,level,depth,floor}
}

export function poolAt(x,z) {
  if(z>0 && z<33 && x>0 && x<25) {
    const steps=z>31.72 && x<3.52
    const depth=steps?.124+.17*Math.floor(x/.32):2
    return water('Sportbecken',-.046,depth,Math.min(x,25-x,z,33-z))
  }
  if(z<74 || z>108) return
  return familyWater(...toFamily(x,z))
}

function familyWater(u,v,rim=false) {
  if(v<=.36) {
    const r=.62
    const edge=u<10+r && v< -11+r ?
      (u>10-r && v> -11-r ? Math.hypot(u-10-r,v+11+r)-r :
        rounded(u,v,0,-14.5,10,0,r)) : rounded(u,v,0,-11,25,0,r)
    return water('Familienbecken',.179,3.5-.1*Math.max(0,u-6),edge,rim)
  }
  if(u>=14.64 && v>=4.64) {
    const stairs=v<6.62?.048+.186*Math.max(0,Math.floor((v-5)/.54)):1.25
    return water('Erlebnisbecken',.218,Math.min(stairs,.206+.083*(u-15)),
      rounded(u,v,15,5,27.5,13,.43),rim)
  }
  if(u>=1.64 && u<=10.36 && v>5.64)
    return water('Planschbecken',.315,.40,rounded(u,v,2,6,10,13.2,.5),rim)
}

export function waterAt(x,z) {
  if(nearEgelsee(x,z)) return poolAt(...egelseeLocal(x,z))
}

function sportFloor(x,z,y) {
  if(z<=-3.3) {
    // Die Garderobe liegt unter dem Foyer und dem Eingangshof.
    if(x>=-11.94 && x<=-9.86 && z<=-6.99) return 3.8*clamp(1-(-z-6.99)/5.67)
    return y>2.4?3.8:0
  }
  if(x<=-3.15) {
    if(z>=.65 && z<=25.45 && x>=-8.94) {
      const rise=clamp((-3.15-x)/5.789)
      if(z<2 || z>24.13) return rise*3.8
      return Math.ceil(rise*7)*3.8/7
    }
    if(x< -8.93 && z<31.07 || y>2.5) return 3.8
  }
  return poolAt(x,z)?.floor??0
}

function familyFloor(u,v) {
  if(v>=18 && v<=21 && u>=36) return .72*clamp((37.4-u)/1.4)
  if(v>=16 || u>=29.44 && v>=7 || u>28 && v<.45) return .72
  if(u>=5 && u<=8.3 && v>14.61) return .72*clamp((v-14.61)/1.39)
  if(u>=28 && v>=10.92 && v<=13.71) return .72*clamp((u-28)/1.44)
  if(u>=30.92 && u<=32.53 && v<1.88) return .72*clamp((1.88-v)/1.43)
  if(v< -13.10 && v>=-16.53) {
    for(const [x,h] of [[3.96,1.579],[7.02,1.179]]) if(Math.abs(u-x)<=.63)
      return h*clamp((v+16.53)/.82)
  }
  return familyWater(u,v,true)?.floor??0
}

export function inFamily(x,z) {
  return x>=-6.6 && x<=13.8 && z>=-18 && z<=4 ||
    x>=0 && x<=28 && z>=-14 && z<=21 ||
    x>=28 && x<36 && z>=-5 && z<=21 || x>=7 && x<36 && z>=21 && z<=38
}

export function inPassage(x,z) {
  return x>=-14 && x<=-10 && z>=36.4 && z<=73 ||
    x<=-10 && z>=47.25 && z<=75.55 && x>=-35.5+(z-47.25)*.332 &&
    z<=72.72-(x+10)*.177
}

export function egelseeFloor(x,z,y) {
  if(!nearEgelsee(x,z)) return
  const [i,j]=egelseeLocal(x,z)
  const delta=EGELSEE.y-terrain(x,z)
  if(i>=-14 && i<=28.5 && j>=-14.3 && j<=36.5) return delta+sportFloor(i,j,y-delta)
  if(j>=70) {
    const [u,v]=toFamily(i,j)
    if(u>=36 && u<=37.4 && v>=18 && v<=21 || inFamily(u,v))
      return delta+familyFloor(u,v)
  }
  if(inPassage(i,j)) return delta
}
