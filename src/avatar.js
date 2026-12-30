import { MOVEMENT } from './config.js'
import { worldY } from './terrain.js'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { attacks,crouch,punchAlignment,punchWeight,stagger } from './strike.js'
import { fallbackRide } from './motorcyclePose.js'
import { interactionPose, jointRestPose, simpleRestRig } from './interactionPose.js'
import { gestureJoint,gestureTorso,playerGesture } from './npcGesturePose.js'

// Linker Sitz im MH-6M. Im Figurensystem zeigt −Z, in der Zelle +Z nach vorn.
export function pilotSeat(root,h) {
  root.position.copy(h.position)
  root.position.y=worldY(h.position)
  root.rotation.set(h.pitch,h.yaw,h.roll,'YXZ')
  root.translateX(.291).translateZ(.49).rotateY(Math.PI)
}

// Der Gurt verschiebt sich mit der Figur um die Hüfte. Beim Strecken der
// Leinen zieht die Kappe den Körper aus der Bauchlage in den Sitz.
export function positionJumper(root,player) {
  const {age,bank,open}=player.parachute
  const dive=T.MathUtils.smoothstep(age,0,.46)*(1-T.MathUtils.smoothstep(open,0,.53))
  root.rotation.set(-.97*dive,player.yaw,bank,'YXZ')
  root.position.copy(player.position)
  root.position.y=worldY(player.position)+.93
  root.translateY(-.93)
}

// Auch während des Ladens und bei einem Lesefehler dasselbe Outfit zeigen.
export function createAvatar(scene) {
  const shirt = 0x333447, collar = 0x232432, jeans = 0x95a3b6, white = 0xf6f4f2
  const hair = 0xd6b186, roots = 0x916f56, skin = 0xd2967e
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
  oval(hips, jeans, 0, 0, 0, .185, .125, .134)
  suit(torso, shirt, .228, .194, .19, .488, .77)
  suit(torso, shirt, .509, .194, .194, .081, .77)
  suit(torso, shirt, .581, .078, .194, .069, .79)
  suit(torso, skin, .66, .057, .067, .15, 1.04)
  suit(torso, collar, .611, .078, .093, .026, 1)
  const head = joint(torso, 0, .57, -.018)
  oval(head, skin, 0, .209, -.009, .074, .111, .098)
  oval(head, roots, 0, .248, .012, .075, .079, .086)
  oval(head, hair, 0, .296, -.007, .069, .036, .081, .09)
  oval(head, skin, 0, .195, -.103, .014, .021, .017)
  block(head, 0x904841, 0, .162, -.096, .041, .005, .004)
  const limbs = [-1, 1].map(side => {
    oval(head, skin, .072 * side, .19, .008, .012, .029, .018)
    block(head, 0x424653, .03 * side, .217, -.099, .018, .009, .007)
    block(head, roots, .03 * side, .232, -.097, .032, .006, .006)
    const thigh = joint(hips, side * .104, -.015, 0)
    const shin = joint(thigh, 0, -.415, 0)
    const arm = joint(torso, side * .193, .465, 0)
    const wrist = joint(arm, 0, -.306, 0)
    suit(thigh, jeans, -.192, .098, .07, .44, 1.19)
    suit(shin, jeans, -.18, .072, .062, .404, 1.13)
    oval(shin, jeans, 0, 0, 0, .073, .08, .085)
    oval(shin, white, 0, -.415, -.05, .062, .066, .15)
    block(shin, white, 0, -.458, -.051, .113, .038, .27)
    arm.rotation.z = side * .11
    oval(arm, shirt, 0, 0, 0, .073, .095, .098)
    suit(arm, shirt, -.087, .073, .068, .212, 1.16)
    suit(arm, skin, -.232, .051, .046, .17, 1.04)
    suit(wrist, skin, -.121, .049, .028, .246, 1.13)
    oval(wrist, skin, 0, 0, 0, .048, .047, .05)
    oval(wrist, skin, 0, -.319, -.007, .033, .09, .048)
    return { thigh, shin, arm, wrist, forearm:wrist, side }
  })
  root.traverse(p => {
    if (!p.userData.shapes?.length) return
    const mesh = new T.Mesh(mergeGeometries(p.userData.shapes), material)
    mesh.receiveShadow = true
    p.add(mesh)
    delete p.userData.shapes
  })
  const drawRide=fallbackRide(root,head,hips,torso,limbs)
  let gait = 0,clock=0
  return (player, dt, close) => {
    root.position.copy(player.position)
    root.position.y=worldY(player.position)
    const align=punchAlignment(player.punch)
    root.rotation.set((player.incline??0)*(1-align),player.yaw+(player.punch?.aim??0)*align,0,'YXZ')
    root.visible = !close
    clock+=dt
    const t = player.phase-Math.PI/2, air = !player.grounded
    gait = T.MathUtils.damp(gait, Math.min(1, player.speed / 2), 14, dt)
    const run = T.MathUtils.smoothstep(player.speed,MOVEMENT.walk,MOVEMENT.run)
    hips.position.x=0
    torso.rotation.z=head.rotation.z=0
    hips.position.y = .934 + gait * (.03 + run*.035) * Math.abs(Math.cos(t))
    const load=Math.sin(Math.PI*player.landing)*player.landing
    hips.position.y-=.068*load
    hips.rotation.y=.055*gait*Math.sin(t)
    torso.rotation.x = air ? -.22 : -.04-.16*run-.14*load+.085*player.brace+.012*Math.sin(clock*2.25)
    torso.rotation.y = .125 * gait * Math.sin(t)
    head.rotation.x = -.6 * torso.rotation.x
    if(player.swimming) {
      const {swimPhase:k,swimPace:pace}=player
      const pull=(1-Math.cos(k))*.5
      hips.rotation.y=torso.rotation.y=0
      torso.rotation.x=-.18-pace*(1.04-.18*pull)
      head.rotation.set(-torso.rotation.x,0,0)
      hips.position.y=player.immersion-.05-.57*Math.cos(torso.rotation.x)+.033*pull
      for(const {thigh,shin,arm,wrist,side} of limbs) {
        thigh.rotation.x=pace*(-1.27+.72*pull)+.23*side*Math.sin(2*k)
        shin.rotation.x=-.37-.92*pull
        arm.rotation.x=1.12+pace*(1.6-1.37*pull)
        arm.rotation.z=side*(.44+.59*Math.sin(k))
        wrist.rotation.x=.52+.79*pull
      }
      return
    }
    for (const { thigh, shin, arm, wrist, side } of limbs) {
      arm.rotation.set(0,0,side*.11)
      thigh.rotation.set(0,0,0)
      shin.rotation.set(0,0,0)
      wrist.rotation.set(0,0,0)
      const swing = Math.sin(t) * side
      const lift = Math.max(0, Math.cos(t) * side)
      thigh.rotation.x = air ? .33 + side*.55 : gait * (swing*(.53+.41*run)+.12+.21*lift)
      shin.rotation.x = air ? -.88 : -.07 - gait * (.14 + lift*(.65+.68*run))
      arm.rotation.x = air ? -.34-side*.92 : -.14 - swing*gait*(.44+.5*run)-.21*run
      wrist.rotation.x = air ? .83 : .29 + gait*(.21+.83*run)
    }
    head.rotation.y=(player.glance||0)*(1-(player.guard||0))
    hips.position.y-=.09*(player.takeoff||0)+.045*(player.pivot||0)
    root.rotation.z=.16*player.turnLean+.1*(player.shoulder||0)
    if(player.ride?.helicopter || player.parachute) {
      drawRide(null)
      const pilot=player.ride?.helicopter
      const open=player.parachute?.open??0
      if(pilot) pilotSeat(root,pilot)
      else positionJumper(root,player)
      hips.position.y=pilot?1.06:.928
      hips.rotation.y=torso.rotation.y=0
      torso.rotation.x=pilot?-.16:.12*open
      head.rotation.x=-torso.rotation.x
      for(const {thigh,shin,arm,wrist,side} of limbs) {
        thigh.rotation.x=pilot?1.98:.16+.49*open
        shin.rotation.x=pilot?-1.55:-.74
        arm.rotation.z=side*(pilot?.09:1.31-.83*open)
        arm.rotation.x=pilot?.47:2.12*open
        wrist.rotation.x=pilot?1.08:.56
      }
      return
    }
    drawRide(player.ride)
    const rest=!player.ride && !player.down && !player.punch && interactionPose(simpleRestRig,player.interaction)
    if(rest) jointRestPose(rest,hips,torso,head,limbs,-1)
    const social=playerGesture(player,root,root.position.y+hips.position.y+.787)
    if(social) {
      gestureTorso(social,torso.rotation,head.rotation,-1)
      for(const {side,arm,wrist} of limbs) gestureJoint(social,-side,arm,wrist,null,undefined,.319,-1)
    }
    if(rest) return
    if(!player.ride && (player.hurt || player.down)) {
      const hurt=stagger(player),fold=crouch(player)
      hips.position.y-=.39*fold
      torso.rotation.x+=.29*hurt-.72*fold
      torso.rotation.y+=player.hitSide*.23*hurt
      head.rotation.x+=.24*hurt-.27*fold
      for(const {thigh,shin,arm,wrist} of limbs) {
        thigh.rotation.x+=fold
        shin.rotation.x-=2*fold
        arm.rotation.x+=.54*fold
        wrist.rotation.x+=.44*fold
      }
    }
    if(!player.ride && (player.guard || player.punch)) {
      const {age=0,side=-1,id=0,hit=false}=player.punch??{}
      const weight=punchWeight(age,id),move=attacks[id]
      const guard=Math.max(player.guard||0,T.MathUtils.smoothstep(age,0,.1))
      const turn=side*move.turn*weight*(hit?.84:1)
      hips.rotation.y-=turn*.35
      torso.rotation.y-=turn*.65
      torso.rotation.x+=(move.leg?.21:-.16)*weight
      hips.position.y-=.042*guard
      for(const limb of limbs) {
        const active=limb.side===side
        const {arm,wrist,thigh,shin}=limb
        const drive=active && !move.leg?weight:0
        arm.rotation.x=T.MathUtils.lerp(arm.rotation.x,.59+drive*.95,guard)
        arm.rotation.z=limb.side*(.11+.17*guard+(move.hook?.64:0)*drive)
        wrist.rotation.x=T.MathUtils.lerp(wrist.rotation.x,1.85-1.76*drive,guard)
        thigh.rotation.x+=.29*guard*(1-gait)
        shin.rotation.x-=.58*guard*(1-gait)
        if(move.leg && active) {
          const chamber=punchAlignment(player.punch)
          thigh.rotation.x+=1.49*chamber
          shin.rotation.x+=-.85*chamber+(id===7?1.24:.17)*weight
        }
      }
    }
  }
}
