import { MathUtils } from 'three'
import { attacks,closes } from './strike.js'

const {lerp,smoothstep}=MathUtils

// Erst das Gewicht über das Standbein verlagern, dann das Knie heben.
// Beim Frontkick zieht sich der Unterschenkel vor dem Absetzen zurück.
export function legLoad(age,id) {
  const {peak,settle}=attacks[id]
  return smoothstep(age,.01,peak*.55)*(1-smoothstep(age,peak+settle-.15,peak+settle))
}

export function legLift(age,id) {
  const {peak,settle}=attacks[id]
  return smoothstep(age,.035,id===6?peak:peak*.62)*
    (1-smoothstep(age,id===6?closes(id):peak+.16,peak+settle-.055))
}

export function legExtension(age,id) {
  const {peak}=attacks[id]
  return smoothstep(age,.16,peak)*(1-smoothstep(age,closes(id),peak+.21))
}

// Oberschenkel 43,3 cm. Am Kniestoss liegt die Hüfte so weit hinter
// dem Knie, wie die Knochenlänge bei der gewählten Höhe zulässt.
export function legHip(out,id,side,reach=attacks[id].reach) {
  const dy=attacks[id].height-.9
  return out.set(side*.06,.9,id===6?Math.sqrt(.433**2-dy**2)-reach:.004)
}

// Kontakt in Körperkoordinaten, ohne die gemeinsame Kampfausrichtung.
// Beim Kniestoss zählt das Gelenk, beim Frontkick der Schuhballen.
export function legPoint(out,age,id,side,reach=attacks[id].reach) {
  const lift=legLift(age,id)
  if(id===6) {
    const angle=lerp(side>0?.01:.38,Math.acos((.9-attacks[id].height)/.433),lift)
    legHip(out,id,side,reach)
    out.y-=.433*Math.cos(angle)
    out.z-=.433*Math.sin(angle)
    return out
  }
  const push=legExtension(age,id)
  return out.set(side*lerp(lerp(side>0?.234:.121,.124,lift),.06,push),
    lerp(lerp(.021,.44,lift),attacks[id].height,push),
    -lerp(lerp(side>0?.01:.23,.35,lift),reach,push))
}
