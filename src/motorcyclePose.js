import * as T from 'three'
import { Batch } from './geometry.js'
import { worldY } from './terrain.js'

// Lokales Motorradkoordinatensystem, +Z nach vorne. Beide Fahrer benutzen
// dieselben Gelenkpunkte am Motorrad, unabhängig vom Skelett der Spielfigur.
export const riderSeatZ=-.232
export const seatY=.793
export const peg={x:.244,y:.321,z:-.225}
export const column=.505
export const scooterGrip={x:.294,y:1.014,z:.397}
const {smoothstep,lerp}=T.MathUtils

const sport={grip:scooterGrip,peg,column,seatZ:riderSeatZ,seatY,pitch:.68}

export function gripPoint(out,side,steer,{grip,column,seatZ}=sport) {
  const x=side*grip.x, z=grip.z-column
  const c=Math.cos(steer),s=Math.sin(steer)
  return out.set(x*c+z*s,grip.y,column+z*c-x*s-seatZ)
}

export function footPoint(out,side,speed=0,step=0,phase=0,{peg,seatZ}=sport) {
  if(speed<0) {
    const weight=smoothstep(-speed,0,.55), wave=side*Math.sin(phase)
    return out.set(side*(.324+.025*weight),
      lerp(side===-1?.098:peg.y+.085,.096+.084*Math.max(0,wave),weight),
      .052+side*Math.cos(phase)*weight*.19)
  }
  const support=side===-1?1-smoothstep(Math.abs(speed),.08,1.28):0
  return out.set(side*(lerp(peg.x,.324,support)+.14*step),
    lerp(peg.y+.085,.098,support)+(.65+.31*support)*step,
    lerp(peg.z-.084-seatZ,.052,support)-.47*step)
}

// Geschlossene Helmschale mit dunklem Visier und zwei Lüftungsöffnungen.
export function helmetShell(parent) {
  const b=new Batch(),black=0x10141d,coat=0x252e3d
  const shell=new T.SphereGeometry(1,14,8).toNonIndexed()
  const detail=new T.SphereGeometry(1,8,5).toNonIndexed()
  b.shape(shell,0,.012,-.017,.151,.175,.169,coat)
  b.shape(shell,0,-.096,.029,.133,.073,.154,coat)
  b.shape(shell,0,-.135,.018,.128,.047,.14,black)
  b.shape(shell,0,.011,.031,.156,.101,.154,black)
  b.shape(shell,0,.013,.042,.156,.086,.152,0x365469)
  b.shape(shell,0,.044,.044,.155,.047,.151,0x668294)
  for(const s of [-1,1]) {
    b.shape(detail,s*.148,.006,.017,.012,.032,.032,black)
    b.shape(detail,s*.157,.006,.017,.004,.018,.018,0x929da7)
    b.box(.031*s,-.103,.175,.057,.015,.013,black,s*.22)
    b.box(.045*s,-.118,.164,.046,.007,.015,black,s*.37)
  }
  b.shape(detail,0,-.015,-.173,.074,.016,.013,0xec3432)
  shell.dispose()
  detail.dispose()
  const helmet=b.flush(parent,false)
  helmet.visible=false
  helmet.name='Integralhelm'
  return helmet
}

export function motorcyclePose(root,model,target,reach) {
  const bone=name=>model.getObjectByName(name)
  const body=bone('Body'),hips=bone('Hips'),neck=bone('Neck'),head=bone('Head'),chest=bone('Chest')
  const helmet=helmetShell(head)
  helmet.position.set(0,.111,.02)
  const limbs=[-1,1].map(side=>{
    const suffix=side===-1?'L':'R'
    const joint=name=>bone(name+suffix)
    return {side,arm:joint('UpperArm'),elbow:joint('LowerArm'),hand:joint('Wrist'),
      thigh:joint('UpperLeg'),knee:joint('LowerLeg'),foot:joint('Foot'),
      fingers:['Index','Middle','Ring','Pinky'].flatMap(name=>[2,3].map(i=>joint(name+i)))}
  })
  const changed=[body,...limbs.flatMap(({foot,hand,fingers})=>[foot,hand,...fingers])]
  const saved=changed.map(()=>({q:new T.Quaternion(),p:new T.Vector3()}))
  const turn=new T.Quaternion(),euler=new T.Euler(),parent=new T.Quaternion(),local=new T.Vector3()
  let applied=false
  function orient(joint,x,y,z,weight) {
    joint.parent.getWorldQuaternion(parent).invert()
    turn.setFromEuler(euler.set(x,y,z,'YXZ')).premultiply(root.quaternion).premultiply(parent)
    joint.quaternion.slerp(turn,weight)
  }

  return {
    restore() {
      if(!applied) return
      changed.forEach((joint,i)=>{
        joint.quaternion.copy(saved[i].q)
        joint.position.copy(saved[i].p)
      })
      helmet.visible=false
      applied=false
    },
    draw({blend,lift,side:mountSide,steer,speed,pushPhase,lean=0,accel=0,rider=sport,
      impactForward=0,impactSide=0,yawRate=0}) {
      changed.forEach((joint,i)=>{
        saved[i].q.copy(joint.quaternion)
        saved[i].p.copy(joint.position)
      })
      applied=true
      helmet.visible=blend>.74
      const curve=lean*blend
      const brace=T.MathUtils.clamp(-accel*.004-impactForward*.009,-.04,.09)
      const pitch=(rider.pitch+.12*Math.abs(steer)+.075*Math.abs(curve)+brace-.14*smoothstep(-speed,0,1))*blend
      const look=T.MathUtils.clamp(.53*steer-.41*curve+.22*yawRate,-.52,.52)*blend
      body.position.lerp(local.set(-.055*curve,rider.seatY+.021,-.094),blend)
      body.position.y+=.055*lift
      hips.quaternion.premultiply(turn.setFromEuler(euler.set(pitch,.21*steer*blend+.1*look,
        .12*curve,'YXZ')))
      chest.quaternion.premultiply(turn.setFromEuler(euler.set(.48*brace*blend,.18*look,
        .08*curve+T.MathUtils.clamp(impactSide*.01,-.12,.12)*blend,'YXZ')))
      neck.quaternion.premultiply(turn.setFromEuler(euler.set(-.84*pitch,look,-.66*curve,'YXZ')))
      for(const {side,arm,elbow,thigh,knee,foot,hand,fingers} of limbs) {
        // Die lokale Vorwärtsachse der Spielfigur ist -Z. Die Handfläche
        // liegt vor dem Gelenk und dreht sich mit dem Lenker um die Hochachse.
        gripPoint(local,-side,steer,rider)
        target.set(-local.x+.126*Math.sin(steer),local.y+.051,-local.z+.126*Math.cos(steer))
        reach(arm,elbow,.182,.235,side*.68,-1,.59,smoothstep(blend,0,.53))
        orient(hand,-1.73,steer,0,blend)
        for(const finger of fingers) finger.rotateX(-1.08*blend)

        const swing=side===mountSide?lift**2:0
        const weight=Math.max(blend,swing)
        footPoint(local,-side,speed,swing,pushPhase,rider)
        target.set(-local.x,local.y,-local.z)
        reach(thigh,knee,.433,.41,side*(.26+1.8*swing),-.12,-1,weight)
        // Die Füsse dieses GLB hängen separat am Root-Knochen. Erst nach
        // der Zweigelenklösung den Fuss an den tatsächlichen Knöchel setzen.
        knee.localToWorld(local.set(0,.41,0))
        foot.parent.worldToLocal(local)
        local.y-=.067
        foot.position.lerp(local,smoothstep(weight,0,.18))
        orient(foot,Math.PI/2+.075*blend,Math.PI-side*.095,0,weight)
      }
    }
  }
}

// Ersatzfigur während des Ladens der GLB-Datei.
export function fallbackRide(root,head,hips,torso,limbs) {
  const helmet=helmetShell(head)
  helmet.position.set(0,.148,-.016)
  helmet.rotation.y=Math.PI
  helmet.scale.setScalar(1.15)
  return ride=>{
    helmet.visible=!!ride && !ride.car && !ride.electric && ride.blend>.74
    hips.position.z=torso.rotation.z=head.rotation.y=0
    if(!ride) {
      for(const {thigh,shin} of limbs) thigh.rotation.z=shin.rotation.z=0
      return
    }
    const {x,z,yaw,blend,lift,lean,side:mountSide,steer,speed}=ride
    root.position.set(x,worldY(ride)+.06*lift,z)
    root.rotation.set(ride.pitch,yaw,-lean,'YXZ')
    if(ride.electric) {
      hips.position.y+=.11*blend
      torso.rotation.x=-.13*blend
      head.rotation.x=.1*blend
      for(const {thigh,shin,arm,wrist,side} of limbs) {
        thigh.rotation.set((.31-side*.126)*blend,0,-side*.135*blend)
        shin.rotation.set(-.49*blend,0,0)
        arm.rotation.x=-.38*blend
        wrist.rotation.x=(1.87+.42*side*steer)*blend
      }
      return
    }
    if(ride.car) {
      const low=ride.seatY<.46
      hips.position.y=lerp(hips.position.y,ride.seatY,ride.settle)-ride.duck*.155
      hips.position.z=low?-.18*blend:0
      torso.rotation.x=-.55*ride.duck-.64*ride.weight+(low?.79:.15)*blend
      torso.rotation.z=-.085*ride.steer*blend
      head.rotation.x=-.68*torso.rotation.x
      head.rotation.y=ride.steer*.66*blend
      for(const {thigh,shin,arm,wrist,side} of limbs) {
        const step=ride.active?ride.feet[side<0?0:1].step:blend
        thigh.rotation.set(1.7*step,0,0)
        shin.rotation.set(-1.19*step,0,0)
        arm.rotation.x=(.83+side*.42*ride.steer)*blend+.91*ride.handle*(side===mountSide)
        wrist.rotation.x=1.17*blend
      }
      return
    }
    const rider=ride.rider??sport
    hips.position.y=lerp(hips.position.y,rider.seatY+.105,blend)
    torso.rotation.set((.05-rider.pitch)*blend,.21*steer*blend,0)
    head.rotation.x=.75*rider.pitch*blend
    for(const {thigh,shin,arm,wrist,side} of limbs) {
      const support=speed<0?1:side===1?1-smoothstep(Math.abs(speed??0),.08,1.28):0
      const swing=side===mountSide?lift:0
      thigh.rotation.x=lerp(1.08,.31,support)*blend+1.22*swing
      shin.rotation.x=-lerp(1.82,.51,support)*blend-1.56*swing
      if(speed<0) {
        thigh.rotation.x+=.29*side*Math.cos(ride.pushPhase)
        shin.rotation.x-=.36*Math.max(0,side*Math.sin(ride.pushPhase))
      }
      thigh.rotation.z=side*(.38*blend+.82*swing)
      shin.rotation.z=-side*(.43*blend+.23*swing)
      arm.rotation.x=(.94+side*steer)*blend
      wrist.rotation.x=1.45*blend
    }
  }
}
