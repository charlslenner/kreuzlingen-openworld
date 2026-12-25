import { MathUtils } from 'three'
import { COMBAT } from './config.js'

// Zeitangaben ab Tastendruck. Beide Berechnungen verwenden dieselbe
// Faustbahn in Körperkoordinaten, auch wenn ein Bild übersprungen wird.
const {smoothstep,lerp}=MathUtils
export const punches=[
  {name:'Linke Gerade',peak:COMBAT.impact,reach:.766,height:1.36,step:.128,turn:.44},
  {name:'Rechte Gerade',peak:.194,reach:.779,height:1.42,step:.13,turn:.55},
  {name:'Linker Haken',peak:.196,reach:.7,height:1.39,step:.06,turn:.64,hook:true},
  {name:'Rechter Haken',peak:.198,reach:.71,height:1.35,step:.07,turn:.66,hook:true},
  {name:'Kurze Gerade',peak:.157,reach:.68,height:1.25,step:.069,turn:.37},
  {name:'Schrittgerade',peak:.197,reach:.83,height:1.37,step:.14,turn:.57}
]

export function punchWeight(age,id=0) {
  const {peak}=punches[id]
  return smoothstep(age,peak*.41,peak)*(1-smoothstep(age,peak+.035,peak+.283))
}

export function fist(out,age,id) {
  const move=punches[id],side=id%2?1:-1
  const push=punchWeight(age,id)
  const hook=move.hook?Math.sin(Math.PI*push):0
  return out.set(side*(lerp(.235,move.hook?.026:.096,push)+.215*hook),
    lerp(1.22,move.height,push),-lerp(.32,move.reach,push)+.036*hook)
}
