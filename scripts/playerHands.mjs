import { Vector3 } from 'three'

// Das Standmodell hat bereits leicht gebeugte Finger. Die Querschnitte
// zunächst auf die Ruheachsen legen, damit die Clips und playerPose die
// Beugung nur einmal ausführen. Alle Längen hier in mm am Handgelenk.
const digits = ['Index', 'Middle', 'Ring', 'Pinky', 'Thumb']
const handStart = 220, fingerStart = 362, fingerSize = 88

export function handRig(side, indices, positions, bones) {
  if (indices.length !== fingerStart + digits.length * fingerSize)
    throw new Error('Unerwartete Topologie der Spielfigur am Handgelenk')
  const suffix = side > 0 ? 'L' : 'R'
  const matrix = name => bones.get(name + suffix).matrixWorld
  const wrist = matrix('Wrist')
  const inverse = wrist.clone().invert()
  const joint = name => inverse.clone().multiply(matrix(name))
  const centre = name => new Vector3().setFromMatrixPosition(joint(name)).multiplyScalar(1000)
  const source = i => new Vector3().fromArray(positions, 3 * indices[i]).multiplyScalar(1000)
  const out = new Map()
  function set(i, point, ...links) {
    const weights = links.filter(([, w]) => w > 0).map(([name, w]) => [name + suffix, w])
    out.set(indices[i], {position: point.multiplyScalar(.001).applyMatrix4(wrist), weights})
  }

  // Ring 11 bis 16. Die Drehung der Handfläche aus der Standpose zum
  // lokalen Handrücken (+Z) verteilen. Am Daumenballen fehlt ein Punkt.
  const rows = [
    //  Mitte im Standmodell      Abstand    Breite   Drehung  Anteil Hand
    [250, -54, 963,  -14, 1.00,  8, .21],
    [250, -58, 948,    0, 1.00, 17, .50],
    [250, -60, 937,   25, 1.02, 26, .86],
    [248, -61, 920,   59, 1.10, 32, 1],
    [248, -60, 901,   89, 1.18, 32, 1],
    [252, -59, 882,  121, 1.22, 32, 1]
  ]
  for (let i = handStart; i < 339; i++) {
    const r = Math.floor((i + (i >= 299 ? 1 : 0)) / 20) - 11
    const [cx, cy, cz, distance, width, roll, weight] = rows[r]
    const point = source(i)
    const x = side * point.x - cx, y = point.y - cy
    const angle = roll * Math.PI / 180
    const radial = -(x * Math.sin(angle) + y * Math.cos(angle)) * width
    const dorsal = x * Math.cos(angle) - y * Math.sin(angle)
    const u = Math.max(0, distance / 150)
    const thumb = Math.max(0, Math.min(1, (radial - 18) / 28)) * (r === 3 || r === 4 ? .36 : 0)
    const p = new Vector3(side * (radial - 12 * u * u),
      distance + cz - point.z + Math.min(0, radial + 20) * .34 * u, dorsal)
    if (r === 5 && dorsal < -8) p.z += 2.4
    set(i, p, ['LowerArm', 1 - weight], ['Wrist', weight - thumb], ['Thumb1', thumb])
  }

  // Mittelhand. Die Zwischenräume bleiben mit beiden angrenzenden
  // Fingerwurzeln verbunden. Der mittlere Knöchel liegt auf Middle2.
  const anchors = digits.slice(0,4).map(f => centre(f + '2'))
  const webs = [339, 359, 360, 361, 349]
  for (let i = 339; i < fingerStart; i++) {
    const j = i - 339
    const col = j >= 20 ? (j - 20) * 2 + 3 : Math.min(j, 20 - j)
    const f = Math.max(0, Math.min(2, Math.floor((col - 2) / 2)))
    const t = (col - 2) / 2 - f
    const p = anchors[f].clone().lerp(anchors[f + 1], Math.max(-.41,Math.min(1.46,t)))
    const web = webs.includes(i)
    p.z += web ? 0 : j < 10 ? 14 - (col % 2) * 3 : -13
    p.y += web ? 5 : col % 2 ? -4 : 0
    // Die Beugefalte am kurzen Kleinfinger beginnt näher am Handgelenk.
    if (j >= 11 && j <= 13) p.y -= 4
    const a = Math.max(0, Math.min(1, t))
    const bend = web ? .55 : .32
    set(i, p, ['Wrist', 1 - bend], [digits[f] + '2', (1 - a) * bend], [digits[f + 1] + '2', a * bend])
  }

  // Die neun Querschnitte pro Finger laufen über Grund-, Mittel- und
  // Endglied. Die fünf Nagelreihen und die Kuppe liegen am letzten Glied.
  for (const [f, name] of digits.entries()) {
    const thumb = f === 4
    const start = fingerStart + f * fingerSize
    const bonesOfFinger = [1,2,3].map(n => name + (thumb ? n : n + 1))
    const axis = bonesOfFinger.map(centre)
    const last = joint(bonesOfFinger[2])
    const tip = [23, 21, 21, 17, 29][f]
    axis.push(new Vector3(0,tip * .001,0).applyMatrix4(last).multiplyScalar(1000))
    if (thumb) {
      // Daumen zwischen der geöffneten Hand des Clips und der bereits
      // abgespreizten Vorlage halten. Die Gelenke drehen weiterhin um
      // die tatsächlichen Achsen der beiden unterschiedlich offenen Hände.
      axis[1].set(55*side,90,-16)
      axis[2].set(64*side,116,-22)
      axis[3].set(54*side,146,-36)
    }
    // Lage in Gliedlängen, dann Anteil des nächsten Glieds.
    const path = thumb
      ? [[.88,.25],[1,.48],[1.28,.90],[1.76,.14],[2,.48],[2.2,.91],[2.77,1],[2.91,1],[2.97,1]]
      : [[.34,.91],[.76,.09],[1,.50],[1.29,.94],[1.80,.12],[2,.54],[2.71,1],[2.87,1],[2.96,1]]
    const stable = thumb ? .46 + (side < 0 ? .16 : 0) : 0
    const rings = path.map(([t, blend], k) => {
      const i = start + 8*k
      const a = source(i), b = source(i+4)
      const origin = a.clone().lerp(b,.5)
      const wide = b.sub(a).normalize()
      const back = source(i+2).sub(source(i+6)).normalize()
      const length = wide.clone().cross(back).multiplyScalar(side)
      const segment = Math.floor(t)
      const centreline = axis[segment].clone().lerp(axis[segment+1], t-segment)
      centreline.x += side * [0,-1,3.5,-3.5,0][f] * Math.min(t * .65, 1)
      const target = joint(bonesOfFinger[segment])
      const angle = thumb ? .11 + .73*k/8 : 0
      const width = new Vector3(-side*Math.cos(angle),0,Math.sin(angle)).transformDirection(target)
      const normal = new Vector3(side*Math.sin(angle),0,Math.cos(angle)).transformDirection(target)
      const forward = new Vector3(0,1,0).transformDirection(target)
      if (thumb) {
        // Den Querschnitt über dem Daumengelenk schrittweise drehen.
        // Ein abrupter Achsenwechsel würde die Haut an der Beugeseite falten.
        const dir = i => axis[i+1].clone().sub(axis[i]).normalize()
        forward.copy(dir(0)).lerp(dir(1), Math.min(1, .4 + .27*k))
          .lerp(dir(2), Math.max(0, Math.min(1, (k-2)/4))).normalize()
        width.crossVectors(normal,forward).multiplyScalar(side).normalize()
        normal.crossVectors(forward,width).multiplyScalar(side).normalize()
      }
      const transform = p => {
        p.sub(origin)
        return centreline.clone().addScaledVector(width, p.dot(wide)*1.10)
          .addScaledVector(normal, p.dot(back)*1.08).addScaledVector(forward,p.dot(length))
      }
      const prev = k === 0 && !thumb ? name+'1' : bonesOfFinger[k < 4 ? 0 : 1]
      const next = bonesOfFinger[k === 0 && !thumb ? 0 : k < 4 ? 1 : 2]
      for (let j=0; j<8; j++) set(i+j, transform(source(i+j)), [prev,(1-blend)*(1-stable)], [next,blend*(1-stable)], ['Wrist',stable])
      return transform
    })
    set(start+72, rings[8](source(start+72)), [bonesOfFinger[2],1-stable], ['Wrist',stable])
    for (let i = start+73; i < start + fingerSize; i++) {
      const p = source(i)
      const along = [.10,.30,.75,.86,.94][Math.floor((i-start-73)/3)]
      const a = rings[5](p.clone()), b = rings[6](p)
      set(i, a.lerp(b,along), [bonesOfFinger[1],.46*(1-along)*(1-stable)], [bonesOfFinger[2],(.54+.46*along)*(1-stable)], ['Wrist',stable])
    }
  }
  return i => out.get(i) ?? null
}
