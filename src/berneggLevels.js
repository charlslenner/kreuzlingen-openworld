import { BERNEGG,local,nearBernegg } from './berneggSite.js'
import { interiorFloor } from './berneggInterior.js'
import { berneggPool } from './berneggPool.js'
import { terrain } from './terrain.js'

export function parkFloor(x,y) {
  if(x>=-32.16 && x<=-25.6 && y>=7 && y<=42.6 && (x<=-30.6 || y>=22)) return -.17
  const a=Math.abs(x)
  if(y< -7 && y>=-32.85 && a<=17.5) {
    if(a<=4 && y> -9.31) return -.008
    if(Math.hypot(x,y+20)<4.25) return -.066
    return -.094
  }
  if(y>=7 && y<=11.05 && a<16) return -.039
  if(a<=14.15 && Math.abs(y-20)<=9.68) return berneggPool(x,y)?.floor??-.0455
  if(Math.abs(a-16.18)<=1.24 && x>=-16.98 && y>=11 && y<=29.9 ||
     x>17.4 && x<27.1 && Math.abs(y-12)<1.125 ||
     Math.abs(x-25.97)<1.105 && y>=13.2 && y<17.5 ||
     a<=1.6 && y>=29.78 && y<=39.79) return -.06
  const radius=Math.hypot(x-25,y-27)
  if(radius<10.41) return radius<=9.825?0:-.06
}

export function berneggFloor(x,z,y) {
  if(!nearBernegg(x,z)) return
  const [u,v]=local(x,z)
  const delta=BERNEGG.y-terrain(x,z)
  const h=interiorFloor(u,v,y-delta)??parkFloor(u,v)
  if(h!==undefined) return delta+h
}
