import { elevation, survey } from './landmarks.js'
import { randomSequence } from './geometry.js'

const white = 0xf1f0ea
const glass = 0x647c87
const metal = 0x859093
const dark = 0x343b40
const paving = '#b5afa5'

function property(building, draw, solids, pavingAreas, groundCut, localDefault = false) {
  const colliders = solids.map(([frame, u, v, width, depth, top, base, local = localDefault]) =>
    ({p: frame.rect(u, v, width, depth), top, base, local}))
  return {
    draw, groundCut,
    extent: [...building.p, ...colliders.flatMap(o => o.p),
      ...pavingAreas.flatMap(([frame, u, v, width, depth]) => frame.rect(u, v, width, depth))],
    obstacles(world, release) {
      for (const {p, top, base, local} of colliders) release.push(world.add(p, top, base, local))
    },
    paint(ctx) {
      for (const [frame, u, v, width, depth, blocks = true] of pavingAreas) {
        const left = u - width / 2, front = v - depth / 2
        ctx.beginPath()
        frame.rect(u, v, width, depth).forEach(([x, z], i) =>
          i ? ctx.lineTo(x, z) : ctx.moveTo(x, z))
        ctx.closePath()
        ctx.fillStyle = blocks ? paving : '#9d9b95'
        ctx.fill()
        if (!blocks) continue
        ctx.save()
        ctx.clip()
        ctx.beginPath()
        function joint(a, b, c, d) {
          ctx.moveTo(...frame.point(a, b))
          ctx.lineTo(...frame.point(c, d))
        }
        for (let row = 0; row * .25 < depth; row++) {
          const z = front + row * .25
          joint(left, z, left + width, z)
          for (let x = left + (row % 2) * .21; x < left + width; x += .42)
            joint(x, z, x, z + .25)
        }
        ctx.strokeStyle = '#8a84795c'
        ctx.lineWidth = .027
        ctx.stroke()
        ctx.restore()
      }
    }
  }
}

function glazing({box, face}, u, v, y, w, h, {panes = 2, store = 0, shutters = false, near} = {}) {
  face(u, v + .018, y, w + .06, h + .06, dark)
  face(u, v + .024, y, w, h, white)
  face(u, v + .034, y, w - .105, h - .105, glass, true)
  for (let i = 1; i < panes; i++)
    face(u + w * (i / panes - .5), v + .043, y, .052, h - .09, white)
  box(u, v + .063, y - h / 2, w + .13, .17, .061, white)
  if (store) {
    const top = y + h / 2 - .06
    face(u, v + .052, top - store / 2, w - .09, store, 0x878b86)
    if (near) for (let n = .076; n < store; n += .076)
      face(u, v + .061, top - n, w - .1, .016, 0x5e665f)
  }
  if (shutters) for (const side of [-1, 1]) {
    const x = u + side * (w / 2 + .21)
    box(x, v + .041, y, .39, .055, h, white)
    if (near) for (let n = .12; n < h - .06; n += .09)
      face(x, v + .074, y + h / 2 - n, .31, .022, 0xbfc3bd)
  }
}

function bars(box, u, v, y, width, height, color, near) {
  box(u, v, y + height, width, .063, .055, color)
  box(u, v, y + .09, width, .042, .038, color)
  const count = Math.ceil(width / (near ? .145 : .39))
  for (let i = 0; i <= count; i++)
    box(u + width * (i / count - .5), v, y + height / 2, .025, .027, height, color)
}

function hedge({hedge:trimmed, foliage}, u, v, width, depth, height, near) {
  trimmed(u, v, height * .41, width, depth * .86, height * .82, 0x4c6536)
  const count = Math.ceil(width / (near ? .34 : .68))
  const random = randomSequence(count * 14)
  for (let i = 0; i < count; i++) {
    const x = u + width * ((i + .5) / count - .5)
    foliage(x, v, height * (.72 + random() * .06), width / count * .88,
      height * (.21 + random() * .027), depth * .53, [0x58733a, 0x627e40, 0x526b37][i % 3])
    if (near) for (const side of [-1, 1])
      foliage(x, v + side * depth * .39, height * (.5 + random() * .17),
        width / count * .7, height * .19, depth * .18, [0x506735, 0x6c8147, 0x5b733c][i % 3])
  }
}

function tree({pole, foliage}, u, v, height, near) {
  pole(u, v, height * .29, .11, height * .58, 0x716452)
  foliage(u, v, height * .72, height * .42, height * .28, height * .38, 0x567448)
  if (near) for (const [x, z, color] of [[-.48, -.34, 0x69814a], [.43, .4, 0x647e4a], [.31, -.44, 0x476637]])
    foliage(u + x, v + z, height * .8, height * .28, height * .2, height * .25, color)
}

function palm({pole, surface}, u, v, near) {
  pole(u, v, 1.72, .17, 3.44, 0x79644e)
  if (near) for (let y = .22; y < 3.38; y += .18)
    pole(u, v, y, .182, .034, 0x655444)
  const random = randomSequence(887)
  for (let i = 0; i < (near ? 15 : 9); i++) {
    const angle = i * 2.39996, x = Math.cos(angle), z = Math.sin(angle)
    const length = 1.09 + random() * .82
    const loft = random() * .76
    const points = [[u, v, 3.43],
      [u + x * length * .61 - z * .24, v + z * length * .61 + x * .24, 3.58 + loft],
      [u + x * length, v + z * length, 3.28 + loft],
      [u + x * length * .61 + z * .24, v + z * length * .61 - x * .24, 3.55 + loft]]
    const color = [0x405e35, 0x58763d, 0x69864c][i % 3]
    for (const reverse of [false, true]) surface(points, [0, 1, 2, 0, 2, 3], color, reverse)
    if (near) for (const side of [-1, 1]) for (const t of Array.from({length:14},(_,j)=>.17+j*.056)) {
      const x0 = u + x * length * t, z0 = v + z * length * t
      const y = 3.43 + Math.sin(Math.PI * t) * loft
      const tips = [[x0, z0, y], [x0 + x * .067, z0 + z * .067, y],
        [x0 + x * .29 + side * z * .38, z0 + z * .29 - side * x * .38, y - .11]]
      for (const reverse of [false, true]) surface(tips, [0, 1, 2], color, reverse)
    }
  }
}

function sunFence({box}, left, right, v, near) {
  const section = (right - left) / 4
  box((left + right) / 2, v, .21, right - left, .25, .42, white)
  for (let i = 0; i <= 4; i++)
    box(left + i * section, v, .65, .24, .3, 1.3, white)
  for (let i = 0; i < 4; i++) {
    const u = left + (i + .5) * section, w = section - .24
    for (const y of [.48, 1.18]) box(u, v, y, w, .06, .047, white)
    box(u, v, .83, .10, .075, .10, white)
    const end = w / 2
    for (const [x, y] of [[-end, -.35], [-end, 0], [-end, .35], [0, .35],
      [end, .35], [end, 0], [end, -.35], [0, -.35],
      ...(near ? [[-end, -.17], [-end, .17], [end, -.17], [end, .17]] : [])]) {
      box(u + x / 2, v, .83 + y / 2, Math.hypot(x, y), .024, .025, white, Math.atan2(y, -x))
    }
  }
}

function tellstrasse(building, project) {
  const {p} = building
  // Moving along this edge from south to north puts the street on the outside.
  const front = elevation(p[0], p[6])
  const south = elevation(p[9], p[0])
  const east = elevation(p[8], p[9])
  const north = elevation(p[6], p[8])
  const garage = elevation(project([288.58, 590.58]), project([290.07, 584.92]))
  const balconyU = 7.9, balconyWidth = 6.25
  const slabs = [3.62, 6.78]
  const posts = [balconyU - 2.94, balconyU + 2.94]
  const solids = [
    ...slabs.map(y => [front, balconyU, 1.18, balconyWidth, 2.53, y + 1.02, y - .15]),
    ...posts.map(u => [front, u, 2.28, .24, .24, 6.78]),
    [front, 6.35, 5.28, 11.4, .3, 1.3, 0, true],
    [front, 12, 4.67, 1.44, .91, 2.05, 0, true],
    [front, 6.27, 3.72, .34, .34, 3.45, 0, true],
    [front, -.93, 2.76, 3.45, 4.73, 2.57, 2.36],
    [front, -2.52, 4.96, .12, .12, 2.4], [front, .68, 4.96, .12, .12, 2.4],
    [front, -2.52, .59, .12, .12, 2.4], [front, .68, .59, .12, .12, 2.4],
    [garage, garage.length / 2, -2.83, garage.length, 5.66, 2.63, 0, true]
  ]
  function* draw(batch, lod) {
    const near = lod === 0, roof = 0x35363b
    survey(batch, building, 0xeae9e3, roof)
    const f = front.draw(batch), side = south.draw(batch), g = garage.draw(batch)
    // CityGML records the roof silhouette. Add the street and side dormers
    // above its sloping planes and keep the surveyed eaves visible.
    for (const [frame, u, width, v] of [[front, 7.14, 5.65, -2.55], [south, 5.1, 4.12, -2.96]]) {
      const dormer = frame.draw(batch)
      dormer.box(u, v - .74, 12.3, width, 1.52, 2.16, white)
      dormer.box(u, v - .73, 13.42, width + .34, 1.9, .14, roof)
      if (lod < 2) for (const offset of [-width * .25, width * .25])
        glazing(dormer, u + offset, v + .024, 12.61, 1.05, .86, {near})
    }
    f.box(4.45, -4.91, 13.87, .52, .55, 1.91, 0x60534d)
    f.box(4.45, -4.91, 14.88, .68, .7, .12, roof)
    const garageStart=batch.positions.length
    g.box(garage.length / 2, -2.83, 1.27, garage.length, 5.66, 2.54, 0xe0dfd9)
    g.box(garage.length / 2, -2.83, 2.55, garage.length + .12, 5.75, .17, 0x8d695b)
    batch.groundFrom(garageStart)
    for (const y of slabs) f.box(balconyU, 1.18, y, balconyWidth, 2.53, .30, white)
    if (lod === 2) return
    for (const [frame, xs] of [[front, [2.14, 6.27, 8.32, 11.82]],
      [south, [1.73, 5.07, 8.01]], [north, [2.12, 6.88]], [east, [2.5, 6.18, 10.05]]]) {
      const e = frame.draw(batch)
      e.box(frame.length / 2, .018, .37, frame.length, .066, .74, 0xa8a8a2)
      if (frame === front) e.box(6.73, .704, .37, 4.79, .045, .74, 0xa8a8a2)
      for (const [floor, y] of [2.0, 5.01, 8.13].entries()) for (const u of xs) {
        const door = frame === front && (u === 6.27 || u === 8.32) && floor > 0
        const projection = frame === front && u >= 4.4 && u < 9.18 ? .707 : 0
        glazing(e, u, projection, door ? y - .16 : y, door ? 1.44 : 1.18, door ? 2.35 : 1.44,
          {near, shutters: !door && frame !== east})
      }
      for (const u of [.13, frame.length - .13]) e.pole(u, .095, 5.03, .045, 10.06, dark)
      yield
    }
    for (const y of slabs) {
      bars(f.box, balconyU, 2.4, y + .15, balconyWidth - .13, .9, white, near)
      for (const u of posts) {
        const rail = elevation(front.point(u, 2.4), front.point(u, .03)).draw(batch)
        bars(rail.box, 1.185, 0, y + .15, 2.37, .9, white, near)
      }
    }
    for (const u of posts) f.pole(u, 2.28, 3.39, .12, 6.78, white)
    f.box(-.93, 2.76, 2.48, 3.45, 4.73, .072, 0xb4c7c0)
    for (const u of [-2.52, .68]) {
      f.box(u, 2.76, 2.42, .099, 4.73, .092, white)
      for (const v of [.59, 4.96]) f.box(u, v, 1.2, .12, .12, 2.4, white)
    }
    for (let v = .45; v < 5.11; v += .76) f.box(-.93, v, 2.53, 3.45, .054, .056, white)
    const outside=batch.positions.length
    for (const u of [garage.length * .26, garage.length * .75]) {
      g.face(u, .018, 1.08, 2.54, 2.14, dark)
      g.face(u, .025, 1.10, 2.39, 2.01, 0xd4d5d0)
      if (near) for (let y = .32; y < 2.08; y += .23) g.face(u, .033, y, 2.38, .013, 0xa2a5a2)
    }
    sunFence(f, .65, 12.05, 5.28, near)
    hedge(f, 12, 4.67, 1.44, .91, 2.05, near)
    palm(f, 6.27, 3.72, near)
    for (const [u, v, size] of [[2.3, 3.6, .71], [3.49, 3.29, .62], [10.75, 3.2, .81]])
      f.foliage(u, v, size * .64, size, size, size, 0x5e7745)
    batch.groundFrom(outside)
  }
  return property(building, draw, solids, [[front, 4.3, 2.8, 1.22, 5.6],
    [front, -1.26, 2.68, 4.05, 5.7, false], [garage, garage.length / 2 + .59, 2.29,
      garage.length + 1.18, 4.58, false]])
}

function gottliebenstrasse(building) {
  const {p} = building
  const west = elevation(p[0], p[1])
  const drive = elevation(p[1], p[2])
  const link = elevation(p[5], p[6])
  const rear = elevation(p[11], p[12])
  const hedges = [[west, 5.08, 5.46, 12.13, .88, 1.59],
    [drive, -3.18, 4.65, 5.34, .92, 1.62], [drive, 1.1, 4.65, 3.14, .83, 1.5]]
  const stones = [[.3, 5.88, .55], [2.9, 5.88, .59], [5.2, 5.91, .64], [7.8, 5.93, .69]]
  const solids = [...hedges, [drive, -2.21, 3.49, .25, .25, 2.48],
    [west, 2.28, 3.02, .21, .21, 2.4], ...stones.map(([u, v, r]) => [west, u, v, r * 1.5, r, r])]
  function* draw(batch, lod) {
    const near = lod === 0
    const start = batch.positions.length
    survey(batch, building, triangle => triangle.every(pt => drive.local(pt)[0] > drive.length - .04)
      ? 0xe8e8e2 : 0xd8ccca, 0x858781)
    batch.plasterFrom?.(start)
    const f = west.draw(batch), d = drive.draw(batch), g = link.draw(batch)
    const gardens=batch.positions.length
    for (const [frame, u, v, w, depth, height] of hedges)
      hedge(frame.draw(batch), u, v, w, depth, height, near)
    batch.groundFrom(gardens)
    if (lod === 2) return
    for (const y of [1.32, 3.83, 6.57]) for (const u of [2.22, 6.62]) {
      const french = y === 3.83
      glazing(f, u, 0, y, french ? 2.84 : 2.63, french ? 1.89 : 1.07,
        {near, panes: 3, store: u > 4 ? (french ? 1.45 : .35) : .19})
      if (french) bars(f.box, u, .17, y - .91, 2.93, .85, metal, near)
    }
    glazing(d, 4.48, 0, 6.24, 1.18, .97, {near, panes: 1, store: .86})
    glazing(d, 4.48, 0, 3.81, 1.39, 1.14, {near, store: .17})
    glazing(d, 1.9, 0, 3.81, .79, .93, {near, panes: 1, store: .16})
    glazing(d, 5.94, 0, 1.23, 1.24, .92, {near})
    const entry = 7.48
    d.face(entry, .015, 1.14, 1.49, 2.27, 0x494342)
    d.face(entry + .12, .036, 1.14, .78, 2.15, 0x657275, true)
    d.box(entry - .7, .11, 1.16, .16, .25, 2.33, 0xbaa9a2)
    d.box(entry + .73, .12, 1.16, .14, .26, 2.33, 0xb3a4a1)
    d.box(entry, .12, 2.34, 1.59, .27, .15, 0xaea09e)
    d.box(entry + .39, .071, 1.08, .026, .048, .19, metal)
    g.face(link.length / 2, .014, 1.07, link.length - .36, 2.13, 0x535350)
    g.face(link.length / 2, .026, 1.10, link.length - .48, 2.0, 0xa7a8a3)
    if (near) for (let y = .18; y < 4.95; y += .21)
      g.face(link.length / 2, .034, y, y < 2.19 ? link.length - .5 : link.length - .07, .015, 0x8e8c85)
    glazing(g, link.length / 2, .048, 3.6, 1.68, .76, {near})
    for (const frame of [west, drive]) {
      const e = frame.draw(batch)
      e.pole(.19, .10, 3.85, .045, 7.7, metal)
    }
    const r = rear.draw(batch)
    for (const y of [1.48, 3.9, 6.34]) for (const u of [1.02, 3.68])
      glazing(r, u, 0, y, 1.43, 1.04, {near, store: .25})
    yield
    const outside=batch.positions.length
    tree(d, -2.21, 3.49, 4.32, near)
    tree(f, 2.28, 3.02, 3.37, near)
    for (const [u, v, s] of stones) {
      f.oval(u, v, s * .37, s, s * .59, s * .73, 0x777a72)
      if (near) f.foliage(u + .77, v - .33, .52, .64, .78, .52, 0x6c7c46)
    }
    f.foliage(8.95, 2.2, .65, .83, .69, .84, 0x667543)
    batch.groundFrom(outside)
  }
  return property(building, draw, solids, [[drive, 7.78, 3.04, 8.72, 8.43],
    [west, -.18, 2.88, 1.27, 5.76]], undefined, true)
}

function frostedRail(frame, batch, width, height, near) {
  const {box} = frame.draw(batch)
  box(width / 2, 0, height + .49, width, .046, .82, 0xb1c9ce)
  for (const y of [.079, .928]) box(width / 2, 0, height + y, width, .075, .048, metal)
  const count = Math.ceil(width / (near ? 1.14 : 2.1))
  for (let i = 0; i <= count; i++)
    box(i * width / count, 0, height + .48, .047, .067, .9, metal)
}

function modernComplex(building, project) {
  const {p} = building
  const east = elevation(p[17], p[20])
  const plinth = elevation(p[17], p[18])
  const north = elevation(p[13], p[17])
  const ramp = elevation(project([34.75, -122.91]), project([33.07, -119.53]))
  const rampWidth = ramp.length, run = 10.35
  const middle = rampWidth / 2, mouth = .08
  const patios = [
    [elevation(p[20], p[21]), 4.32, 7.50, 1.90],
    [elevation(p[21], p[22]), 3.89, 6.72, 1.83],
    [elevation(p[27], p[28]), 1.90, 3.46, 1.66],
    [elevation(p[31], p[32]), 2.87, 4.82, 1.62]
  ]
  const levels = [4.26, 7.02, 9.76, 12.50]
  const grounds = [[east, 6.05, .96, 12.58, 1.88],
    [north, 13.38, 1.00, 3.71, 1.85], [ramp, middle, .62, rampWidth + .42, 1.35, false]]
  const solids = [
    ...patios.flatMap(([frame, u, width, depth]) => levels.map(y =>
      [frame, u, depth / 2 - .07, width, depth + .14, y + 1.05, y - .115])),
    [ramp, middle, -run / 2 + mouth, rampWidth + .34, run, 1.25, 0, true],
    [east, 13.38, 1.45, 2.85, .66, 1.18, 0, true]
  ]
  const groundCut = ramp.rect(middle, mouth - run / 2, rampWidth, run)
  function* draw(batch, lod) {
    const near = lod === 0, concrete = 0xb6b5ac
    const start = batch.positions.length
    survey(batch, building, 0xd4cdc2, 0x797670)
    batch.plasterFrom?.(start)
    const facade = east.draw(batch), side = north.draw(batch)
    for (const [frame, center, width, depth] of patios) {
      const balcony = frame.draw(batch)
      const left = center - width / 2, right = center + width / 2
      for (const y of levels) {
        balcony.box(center, depth / 2 - .07, y, width, depth + .14, .23, 0xd9d4c8)
        const rail = (a, b) => {
          const edge = elevation(frame.point(...a), frame.point(...b))
          frostedRail(edge, batch, edge.length, y + .105, near)
        }
        rail([left, depth - .09], [right, depth - .09])
        if (lod < 2) {
          rail([left + .025, .04], [left + .025, depth - .11])
          rail([right - .025, .04], [right - .025, depth - .11])
          glazing(balcony, center - width * .15, 0, y + 1.15, width * .43, 2.07, {near, store: .45})
          if (width > 5) glazing(balcony, center + width * .25, 0, y + 1.18, width * .21, 2.08, {near})
        }
      }
      for (const u of [left + .14, right - .14]) balcony.pole(u, depth - .22, 8.41, .046, 8.31, metal)
      if (width > 5)
        balcony.box(right - .16, .38, 8.33, .32, .96, 8.64, 0xd1c9bc)
      if (lod < 2) glazing(balcony, center, 0, 1.69, width > 5 ? 2.44 : 1.56, 1.62, {near, store:.57})
      yield
    }
    const rampStart=batch.positions.length
    const a = ramp.draw(batch), far = mouth - run
    // The ramp descends below the streamed ground. A short dark portal closes
    // the recess while collision keeps the flat player and vehicle physics safe.
    a.surface([[0, mouth, -.022], [rampWidth, mouth, -.022],
      [rampWidth, far, -2.13], [0, far, -2.13]], [0, 2, 1, 0, 3, 2], 0x8f8c83)
    a.box(middle, far, -1.05, rampWidth + .08, .14, 2.17, 0x25282a)
    a.box(middle, far + .62, .11, rampWidth + .39, 1.36, .24, concrete)
    for (const [u, sign] of [[0, -1], [rampWidth, 1]]) {
      const x = u + sign * .18
      a.surface([[u, mouth, -.023], [u, far, -2.15], [u, far, .52], [u, mouth, .66]],
        [0, 1, 2, 0, 2, 3], concrete, sign === -1)
      a.box(x, mouth - run / 2, .29, .36, run, .58, concrete)
      a.box(x, mouth - run / 2, .60, .40, run + .05, .085, 0xbab9b1)
    }
    a.box(middle, mouth + .026, .008, rampWidth, .11, .04, 0x5c605e)
    batch.groundFrom(rampStart)
    if (lod === 2) return
    const entranceWall = plinth.draw(batch)
    for (const u of [2.09, 5.06, 8.14])
      glazing(entranceWall, u, 0, 1.51, 2.15, 2.28, {near, store: u > 7 ? 1.99 : .15})
    glazing(side, 14.34, .015, 1.4, 2.17, 2.55, {near})
    side.box(14.34, .20, 2.79, 2.52, .48, .12, metal)
    for (const [frame, columns] of [[east, [[2.05, -2.15], [5.08, -1.67], [8.25, -1.61], [11.68, -.07]]],
      [north, [[2.23, 0], [5.49, -.02], [8.89, -.055], [12.9, -.095]]]]) {
      const f = frame.draw(batch)
      for (const [floor, y] of [5.54, 8.27, 11.02, 13.78].entries()) for (const [index, [u, v]] of columns.entries())
        glazing(f, u, v, y, index % 2 ? 1.64 : 1.18, .99,
          {near, store: (index + floor) % 3 === 1 ? .82 : .24})
      for (const [u, v] of [columns[0], columns[columns.length - 1]])
        f.pole(u + .86, v + .1, 9.63, .073, 11.16, metal)
      yield
    }
    const outside=batch.positions.length
    const [garden, u] = patios[1]
    hedge(garden.draw(batch), u, 3.72, 5.35, .77, 1.07, near)
    hedge(facade, 13.38, 1.45, 2.85, .66, 1.18, near)
    tree(patios[2][0].draw(batch), 2.91, 3.12, 3.64, near)
    for (const x of [3.07, 4.1, 5.26]) facade.foliage(x, 2.07, .48, .71, .63, .55, 0x5d7546)
    batch.groundFrom(outside)
  }
  solids.push([patios[1][0], patios[1][1], 3.72, 5.35, .77, 1.07, 0, true],
    [patios[2][0], 2.91, 3.12, .22, .22, 2.11, 0, true])
  return property(building, draw, solids, grounds, groundCut)
}

export function createResidentialLandmark(building, project) {
  switch (building.egid) {
    case '664887': return tellstrasse(building, project)
    case '190066213': return gottliebenstrasse(building)
    case '191351280': return modernComplex(building, project)
  }
}
