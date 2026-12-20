import { MOVEMENT } from './config.js'
import { worldY } from './terrain.js'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { punchWeight } from './combat.js'

// Each joint has one vertex-coloured mesh, including its clothing.
export function createAvatar(scene) {
  const blue = 0x1251d0, light = 0x1762e9, navy = 0x112956, white = 0xfcfcff
  const hair = 0x291e20, skin = 0xbc7850
  const material = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.84 })
  const root = new T.Group()
  scene.add(root)
  function joint(parent, x, y, z) {
    const part = new T.Group()
    part.position.set(x, y, z)
    parent.add(part)
    part.userData.shapes = []
    return part
  }
  function shape(parent, geometry, color, x, y, z, tilt = 0) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry
    g.rotateX(tilt).translate(x, y, z)
    const colors = new Float32Array(g.attributes.position.count * 3)
    const c = new T.Color(color)
    for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i)
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    parent.userData.shapes.push(g)
  }
  function suit(p, color, y, top, bottom, height, depth, z = 0) {
    shape(p, new T.CylinderGeometry(top, bottom, height, 12).scale(1, 1, depth), color, 0, y, z)
  }
  function oval(p, color, x, y, z, w, h, d, tilt) {
    shape(p, new T.SphereGeometry(1, 10, 7).scale(w, h, d), color, x, y, z, tilt)
  }
  function block(p, color, x, y, z, w, h, d, tilt) {
    shape(p, new T.BoxGeometry(w, h, d), color, x, y, z, tilt)
  }
  const hips = joint(root, 0, 0.92, 0)
  const torso = joint(hips, 0, 0, 0)
  oval(hips, blue, 0, 0, 0, .185, .125, .134)
  suit(torso, light, .235, .229, .176, .45, .68)
  suit(torso, blue, .47, .125, .23, .077, .68)
  suit(torso, blue, .041, .182, .177, .057, .73)
  block(torso, navy, 0, .264, -.142, .014, .455, .012, -.078)
  suit(torso, skin, .56, .079, .079, .17, .96)
  suit(torso, blue, .525, .114, .119, .078, .89)
  const head = joint(torso, 0, .57, -.018)
  oval(head, skin, 0, .121, -.009, .125, .163, .132)
  oval(head, hair, 0, .184, .019, .135, .138, .145)
  oval(head, 0x392829, -.008, .248, -.025, .133, .088, .14, .17)
  oval(head, skin, 0, .095, -.135, .023, .03, .023)
  block(head, hair, 0, .047, -.123, .046, .006, .005)
  const limbs = [-1, 1].map(side => {
    oval(head, skin, .123 * side, .112, .008, .019, .037, .024)
    block(head, hair, .047 * side, .132, -.132, .022, .013, .009)
    block(head, hair, .047 * side, .155, -.13, .041, .009, .008)
    const thigh = joint(hips, side * .104, -.015, 0)
    const shin = joint(thigh, 0, -.415, 0)
    const arm = joint(torso, side * .239, .415, 0)
    const wrist = joint(arm, 0, -.306, 0)
    suit(thigh, blue, -.192, .098, .08, .44, 1.19)
    suit(shin, blue, -.18, .082, .059, .404, 1.13)
    oval(shin, blue, 0, 0, 0, .081, .085, .091)
    suit(shin, navy, -.373, .06, .06, .046, 1)
    oval(shin, white, 0, -.415, -.05, .08, .071, .159)
    block(shin, white, 0, -.458, -.051, .143, .038, .27)
    block(shin, navy, 0, -.419, .086, .105, .035, .022)
    arm.rotation.z = side * .125
    oval(arm, light, 0, 0, 0, .087, .091, .101)
    suit(arm, light, -.149, .084, .068, .316, 1.12)
    suit(wrist, blue, -.121, .073, .051, .28, 1)
    oval(wrist, blue, 0, 0, 0, .071, .065, .073)
    suit(wrist, navy, -.256, .055, .052, .041, 1)
    oval(wrist, skin, 0, -.32, -.007, .049, .078, .054)
    for (const [bone, radius, end, length] of [
      [thigh,.098,.08,.41], [shin,.082,.059,.356],
      [arm,.084,.068,.304], [wrist,.073,.051,.242]
    ]) {
      const depth = bone===thigh ? 1.19 : bone===wrist ? 1 : 1.13
      for (const offset of [-.32, 0, .32]) {
        const angle = side*(.81+offset)
        const stripe = new T.CylinderGeometry(radius+.004,end+.004,length,2,1,true,angle-.09,.18)
        stripe.scale(1,1,depth)
        shape(bone, stripe, white, 0, -length/2, 0)
      }
    }
    for(const z of [-.032,0,.032]) {
      block(torso,white,side*.165,.488,z,.143,.012,.017)
    }
    return { thigh, shin, arm, wrist, side }
  })
  root.traverse(p => {
    if (!p.userData.shapes?.length) return
    const mesh = new T.Mesh(mergeGeometries(p.userData.shapes), material)
    mesh.receiveShadow = true
    p.add(mesh)
    delete p.userData.shapes
  })
  let gait = 0
  return (player, dt, close) => {
    root.position.copy(player.position)
    root.position.y=worldY(player.position)
    root.rotation.set(player.incline??0,player.yaw,0,'YXZ')
    root.visible = !close
    const t = player.phase, air = !player.grounded
    gait = T.MathUtils.damp(gait, Math.min(1, player.speed / 2), 14, dt)
    const run = T.MathUtils.smoothstep(player.speed,MOVEMENT.walk,MOVEMENT.run)
    hips.position.y = .934 + gait * (.03 + run*.035) * Math.abs(Math.cos(t))
    torso.rotation.x = air ? -.22 : -.04 - .16 * run
    torso.rotation.y = .125 * gait * Math.sin(t)
    head.rotation.x = -.6 * torso.rotation.x
    for (const { thigh, shin, arm, wrist, side } of limbs) {
      const swing = Math.sin(t) * side
      const lift = Math.max(0, Math.cos(t) * side)
      thigh.rotation.x = air ? .33 + side*.55 : gait * (swing*(.53+.41*run)+.12+.21*lift)
      shin.rotation.x = air ? -.88 : -.07 - gait * (.14 + lift*(.65+.68*run))
      arm.rotation.x = air ? -.34-side*.92 : -.14 - swing*gait*(.44+.5*run)-.21*run
      wrist.rotation.x = air ? .83 : .29 + gait*(.21+.83*run)
    }
    root.rotation.z=0
    if(player.ride) {
      const {x,z,yaw,blend,lift,lean,side:mountSide}=player.ride
      root.position.set(x,worldY(player.ride)+.06*lift,z)
      root.rotation.set(player.ride.pitch,yaw,-lean,'YXZ')
      hips.position.y-=.13*blend
      torso.rotation.x=.60*blend
      torso.rotation.y=0
      for(const {thigh,shin,arm,wrist,side} of limbs) {
        thigh.rotation.x=-1.05*blend-(side===mountSide?0:.85*lift)
        shin.rotation.x=1.55*blend
        arm.rotation.x=-1.55*blend
        wrist.rotation.x=.33*blend
      }
    } else if(player.punch) {
      const {age,side}=player.punch,weight=punchWeight(age)
      torso.rotation.y-=side*.42*weight
      torso.rotation.x+=.12*weight
      hips.position.y-=.025*weight
      const {arm,wrist}=limbs[side<0?0:1]
      arm.rotation.x=T.MathUtils.lerp(arm.rotation.x,-1.48,weight)
      wrist.rotation.x=T.MathUtils.lerp(wrist.rotation.x,.10,weight)
    }
  }
}
