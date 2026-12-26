import { MathUtils, Vector3 } from 'three'
import { handRig } from './playerHands.mjs'

const { smoothstep } = MathUtils
const mix = (a,b,t) => [[a,1-t],[b,t]]

// Koordinaten in der Standpose des ersten Idle-Bilds, vor der Drehung im Spiel.
// Blender zeigt nach -Y, der Spieler im GLB nach +Z. Die linke Hand liegt auf +X.
function vertex(kind,x,y,z) {
  const side = Math.sign(x), width = Math.abs(x)
  const s = side>0?'L':'R'
  const p = new Vector3(x,y,z+.045)
  let weights
  switch(kind) {
    case 'Kopf':
      weights = [['Head',1]]
      break
    case 'Hals': {
      // Der Ausschnitt bleibt am Brustkorb, der Nacken dreht bis zum Kiefer mit.
      const bend = smoothstep(y,1.55,1.632)
      p.x *= 1-.19*bend
      p.z -= z*.22*bend
      weights = [['Chest',1-bend],['Neck',bend*.42],['Head',bend*.58]]
      break
    }
    case 'Shirt': {
      const sleeve = width>.159 && y>1.225 && y<1.30
      const shoulder = smoothstep(width,.112,.216)*smoothstep(y,1.23,1.39)
      const arm = sleeve?1:shoulder*(1-smoothstep(y,1.432,1.528))
      const top = smoothstep(y,1.27,1.48)
      p.y += .038*arm*(1-top)
      p.z -= .01*arm
      // Der Saum bleibt auch beim Vorbeugen am Hosenbund. Der Ärmel
      // bleibt oberhalb der Beuge, wenn sich der Unterarm dreht.
      const spine = y<1.096 ? mix('Body','Abdomen',smoothstep(y,.886,1.096))
        : y<1.255 ? mix('Abdomen','Torso',smoothstep(y,1.096,1.255))
        : mix('Torso','Chest',smoothstep(y,1.255,1.432))
      const seam = (1-arm)*shoulder
      weights = [...spine.map(([name,w])=>[name,w*(1-arm-seam)]),
        ['Shoulder'+s,seam],['UpperArm'+s,arm]]
      break
    }
    case 'Jeans': {
      const knee = smoothstep(y,.421,.628)
      const boot = 1-smoothstep(y,.122,.333)
      const leg = (1-smoothstep(y,.762,.977))*(.48+.52*smoothstep(width,0,.128))
      const hip = 1-leg
      p.z += .031*(1-smoothstep(y,.52,.87))+.03*smoothstep(y,.17,.5)*(1-smoothstep(y,.52,.735))
      p.x -= side*.007*(1-smoothstep(y,.15,.4))
      p.x += (x-side*.129)*.045*boot
      p.z += z*.04*boot
      // Die Schuhe hängen unabhängig vom Knie am Root. Am Saum darf das
      // Hosenbein beim Abrollen und beim Aufsteigen nicht vom Schuh abreissen.
      weights = [['Foot'+s,boot],['LowerLeg'+s,(1-boot)*(1-knee)],
        ['UpperLeg'+s,knee*leg],['Body',knee*hip]]
      break
    }
    case 'Schuh':
      p.x -= side*.008
      p.z += .036
      p.y -= .014*smoothstep(y,.092,.139)
      weights = [['Foot'+s,1]]
      break
    default: throw new Error('Unbekannter Modellteil '+kind)
  }
  return {position:p,weights}
}

// Ärmel und Ellenbeuge haben verschiedene Längen im Standmodell und im Rig.
// Entlang der beiden Armachsen abbilden, ohne die Querschnitte zu skalieren.
const sections = [
  // Vorlage: Höhe, Abstand zur Mitte, Tiefe. Ziel: Höhe, Abstand, Tiefe (mm).
  [1350,207,0,   1334,218,35], [1290,213,4,   1312,223,32],
  [1242,216,9,   1294,226,32], [1203,222,17,  1273,224,31],
  [1182,227,21,  1255,227,28], [1162,229,20,  1234,228,31],
  [1130,233,13,  1205,229,36], [1101,237,4,   1179,228,41],
  [1060,240,-13, 1136,226,51], [1010,246,-36, 1085,221,62],
  [979,249,-49,  1055,217,68]
]
function arms(xyz,bones) {
  const side = Math.sign(xyz[0]), s = side>0?'L':'R'
  const ids = Array.from({length:xyz.length/3},(_,i)=>i)
  const hand = handRig(side,ids,xyz,bones)
  return ids.map(i=>{
    const digit = hand(i)
    if(digit) return digit
    const section = Math.floor(i/20)
    const [cz,cx,cy,h,w,d] = sections[section]
    const p = new Vector3().fromArray(xyz,i*3)
    // Die beiden unter dem Stoff endenden Ringe nach innen führen.
    const radius = [.28,.66,.91][section] ?? 1
    p.set(side*w*.001+(p.x-side*cx*.001)*radius,p.z+(h-cz)*.001,
      d*.001-(p.y-cy*.001)*radius)
    const weights = p.y<1.132 ? mix('Wrist'+s,'LowerArm'+s,smoothstep(p.y,1.005,1.067))
      : mix('LowerArm'+s,'UpperArm'+s,smoothstep(p.y,1.194,1.283))
    return {position:p,weights}
  })
}

export function skin(kind,xyz,bones) {
  if(kind==='Arm') return arms(xyz,bones)
  const result=[]
  for(let i=0;i<xyz.length;i+=3) result.push(vertex(kind,xyz[i],xyz[i+2],-xyz[i+1]))
  return result
}

