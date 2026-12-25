import { MathUtils } from 'three'
import { COMBAT } from './config.js'

// Zeitangaben ab Tastendruck. Beide Berechnungen verwenden dieselbe
// Faustbahn in Körperkoordinaten, auch wenn ein Bild übersprungen wird.
const {smoothstep,lerp}=MathUtils
export function stagger(player) {
  const t=player.hurt||0
  return smoothstep(t,0,.29)*(1-smoothstep(t,.29,.38))
}

export function crouch(player) {
  const t=player.down||0
  return smoothstep(t,0,.72)*smoothstep(COMBAT.recoverStanding-t,.04,.56)
}

export const punches=[
  {name:'Linke Gerade',peak:COMBAT.impact,reach:.766,height:1.36,step:.128,settle:.21,turn:.44},
  {name:'Rechte Gerade',peak:.194,reach:.779,height:1.42,step:.13,settle:.26,turn:.55},
  {name:'Linker Haken',peak:.196,reach:.7,height:1.39,step:.06,settle:.245,turn:.64,hook:true},
  {name:'Rechter Haken',peak:.198,reach:.71,height:1.35,step:.07,settle:.27,turn:.66,hook:true},
  {name:'Kurze Gerade',peak:.157,reach:.68,height:1.25,step:.069,settle:.19,turn:.37},
  {name:'Schrittgerade',peak:.197,reach:.83,height:1.37,step:.14,settle:.28,turn:.57}
]

export const attacks=[...punches,
  {name:'Kniestoss',leg:true,peak:.225,reach:.445,height:1.03,step:0,settle:.35,turn:.21},
  {name:'Frontkick',leg:true,peak:.293,reach:.97,height:.94,step:0,settle:.405,turn:.32}
]

// Die Kontaktbahn ist bis zum Schliessen des Fensters für Physik und
// Skelett gleich. Erst danach schwingt ein Fehlschlag weiter durch.
export const opens=id=>attacks[id].peak-.019
export const closes=id=>attacks[id].peak+.045

// Nur die Pose bremst. Das Integral der weich auslaufenden Bremse
// ergibt den Zeitversatz direkt, unabhängig von der Grösse der Zeitschritte.
export function visualPunchAge(age,hitAge,cooldown=COMBAT.cooldown) {
  const {slowRate,slowHold,slowRelease}=COMBAT
  const slowSync=COMBAT.slowSync+cooldown-COMBAT.cooldown
  if(hitAge==null || age<=hitAge || age>=slowSync) return age
  const elapsed=age-hitAge
  const u=MathUtils.clamp((elapsed-slowHold)/slowRelease,0,1)
  const delay=(1-slowRate)*(Math.min(elapsed,slowHold)+slowRelease*(u-u**3+.5*u**4))
  // Erst beim Rückzug aufholen. An beiden Enden der Überblendung
  // läuft die Pose wieder genau mit der logischen Zeit.
  return age-delay*(1-smoothstep(age,hitAge+slowHold+slowRelease,slowSync))
}

export function punchReach(id,distance) {
  const move=punches[id]
  if(distance===Infinity) return move.reach
  const extra=move.hook?.04:id===4?.06:.105
  return MathUtils.clamp(distance-.16,.45,move.reach+extra)
}

// Nur beim Ausholen eindrehen. Während des ganzen Kontaktfensters
// gilt der einmal gewählte Winkel, auch bei übersprungenen Bildern.
export function punchAlignment(punch) {
  if(!punch) return 0
  const {id,age}=punch
  const {peak,settle}=attacks[id]
  return smoothstep(age,0,opens(id))*(1-smoothstep(age,closes(id),peak+settle))
}

export function punchWeight(age,id=0) {
  const {peak,settle,hook}=attacks[id]
  return smoothstep(age,peak*(hook?.32:.41),peak)*(1-smoothstep(age,closes(id),peak+settle))
}

export function fist(out,age,id,hit=false,reach=punches[id].reach) {
  const move=punches[id],side=id%2?1:-1
  const push=punchWeight(age,id)
  const hook=move.hook?Math.sin(Math.PI*push):0
  const after=smoothstep(age,closes(id),closes(id)+.085)*push
  return out.set(side*(lerp(.202,move.hook?.026:.096,push)+.215*hook-
      (hit?0:move.hook?.196:.035)*after),
    lerp(1.32,move.height,push),-lerp(.29,reach,push)+.036*hook+(hit?.094:-.061)*after)
}

// Jede Hand hat drei Varianten. Ein Richtungswechsel, kurze Distanz,
// sitzende Ziele und ein Nachsetzen ändern die Wahl innerhalb einer Serie.
export function choosePunch(side,last,distance,across,forward,low,turn) {
  const hand=side>0?1:0
  let type=distance<.78 || low && distance<.97 ? (hand?1:2)
    : forward>1.1 ? (hand?2:0)
    : Math.abs(across)>.18 || Math.abs(turn)>.23 ? 1 : 0
  if(last===type) type=(type+(across*side<0 || forward<-.5 ? 2:1))%3
  return 2*type+hand
}
