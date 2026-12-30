import { MathUtils,Quaternion,Vector3 } from 'three'

const {clamp,lerp,smoothstep}=MathUtils
const {sin,cos,PI}=Math

// Das Becken ist der gemeinsame Bezugspunkt. Alle Ziele sind in Metern,
// +Z nach vorn. Die Spielfigur blickt lokal nach −Z, die anderen nach +Z.
// Die Versätze zur Sitzfläche stammen von den jeweiligen Hosennetzen.
export const playerRestRig={stand:.852,seat:.106,thigh:.099,ankle:.121,leg:.843,shoulder:.565,arm:.182}
export const citizenRestRig={stand:.941,seat:.12,thigh:0,ankle:.084,leg:.861,shoulder:.438,arm:.287}
export const employeeRestRig={stand:.92,seat:.122,thigh:-.012,ankle:.071,leg:.84,shoulder:.521,arm:.283}
export const riderRestRig={stand:.95,seat:.109,thigh:-.029,ankle:.065,leg:.836,shoulder:.389,arm:.26}
export const simpleRestRig={stand:.913,seat:.122,thigh:0,ankle:.075,leg:.848,shoulder:.4,arm:.3}

// Nur für das laufende Zeichnen einer Figur gültig. Keine Reservierung
// und kein Zustand am Modell, auch beim Wechsel der Detailstufe.
const pose={legs:[{},{}],arms:[{},{}]}

export function interactionPose(rig,state,scale=1) {
  if(!state?.progress) return null
  const {mode,progress:p,height,variant=0,time=0,lie=0,glance=0}=state
  const edge=mode==='edge',rail=mode==='rail',shoulder=mode==='shoulder'
  const wall=shoulder || mode==='lean'
  const sitting=!wall && !rail
  const side=variant===1?-1:1
  const t=time+2.3*variant
  const breath=sin(2.08*t+.17*sin(.62*t))
  const shift=sin(.69*t)*smoothstep(sin(.41*t),-.7,.5)
  const turn=clamp(glance+.34*sin(.86*t)*smoothstep(sin(.64*t),.28,.89),-1.14,1.14)
  const settle=smoothstep(p,.67,1)
  const rest=smoothstep(lie,.1,.97)
  const relaxed=settle*(1-rest)
  const load=smoothstep(p,0,.41)*(1-settle)
  const lower=smoothstep(p,.13,.84)
  const enter=smoothstep(p,0,.21)
  const arm=smoothstep(p,.04,.72)
  const high=height/scale
  const pillow=state.rest?.pillow
  const angle=pillow==null?state.rest?.angle??(mode==='lounger'?.36:.12):
    Math.asin(clamp((pillow-.098)/.744,-.01,.78))
  const recline=(PI/2-angle)*rest
  const hanging=edge?1:smoothstep(high,.49,.63)
  // Am Spielernetz zieht die Oberschenkeldrehung den Stoff am Becken
  // mit. Bei tiefen Stufen liegt der Kontakt deshalb weiter hinten.
  const support=edge?.048:lerp(clamp(.106+(high-.465)*.51,-.004,.123),.052,hanging)
  const seat=high+(rig===playerRestRig?support:rig.seat)
  const lean=wall?-(shoulder?.178:.159):clamp(.6+(1.07-high)*.58,.34,.81)
  const brace=clamp(high+(rig===playerRestRig?.024:.05)+rig.arm-rig.shoulder*cos(lean),
    rig.stand-.235,rig.stand-.015)
  // Becken zuerst nach hinten, Gewicht über den Knien, dann aufrichten.
  // Beim Aufstehen verläuft dieselbe Kurve in umgekehrter Richtung.
  const hips=sitting?lerp(seat,high+.136-.081*sin(angle),rest):wall?rig.stand-.033:brace
  pose.y=(lerp(rig.stand,hips,lower)+(sitting?.13*load*smoothstep(high,.54,.83):0))*scale
  pose.x=sitting?.014*relaxed*shift:(wall?.054*side:.01*shift)*lower
  pose.blend=enter
  pose.arm=arm
  pose.recline=recline
  const stance=state.slot?.table?.185:variant===1?.159:variant===2?-.023:.078
  const alert=state.watchful??0
  pose.pitch=(sitting?.44*load+(lerp(stance,.005,alert)+.042*shift)*relaxed:
    lean*lower)+.012*breath*enter-recline
  pose.twist=((shoulder?.66*side:0)+(.068+.102*alert)*turn+.021*shift)*relaxed
  pose.roll=((shoulder?.069*side:0)+.031*shift)*relaxed
  pose.gaze=turn*settle*(1-.68*rest)-.58*pose.twist
  pose.nod=-.7*(pose.pitch+recline)+(.028*breath+(rail?.13:.03))*settle+(.08+.17*angle)*rest
  pose.fold=wall?arm:0
  pose.rail=rail
  pose.lap=sitting && !state.slot?.table?relaxed:0
  const stride=state.stride??lerp(.02,sitting?.415:wall?.15:0,lower)
  for(let i=0;i<2;i++) {
    const s=i?1:-1,leg=pose.legs[i],hand=pose.arms[i]
    const loose=s===side
    // Nur der entlastete Fuss darf die Position wechseln.
    const adjust=loose?shift*relaxed:0
    leg.x=s*(.116+(sitting?.021:wall?.037:0)*lower)
    leg.z=stride+(sitting?.055*adjust:wall && loose?(state.slot?.vehicle?.036:.098)*lower:0)
    leg.y=rig.ankle*scale
    leg.pitch=0
    leg.out=s*.08
    leg.cross=0
    if(sitting) {
      const swing=sin(2.73*t+s*1.7)*smoothstep(sin(.87*t),-.45,.6)
      // Hohe Hocker und Beckenränder haben keine Stützfläche für die
      // Sohlen. Das Knie bleibt vorne an der Kante, der Fuss pendelt frei.
      const drop=smoothstep(p,edge?.53:.29,.89)*hanging
      leg.z=lerp(leg.z,.418+.059*swing,drop)
      leg.y=lerp(leg.y,(seat+rig.thigh-.426+.021*swing*swing)*scale,drop)
      leg.pitch=(.27-.107*swing)*drop
      if(edge) {
        const lift=smoothstep(p,.1,.37)*(1-smoothstep(p,.46,.73))
        leg.y+=(height+.07)*lift
      }
      if(variant===2 && state.slot?.cross) {
        // Die hintere Ferse zuerst einziehen. Erst bei genügend Abstand
        // kreuzt das freie Bein darunter vor dem Stützbein.
        const tuck=smoothstep(sin(time*.48-1.8),-.1,.7)*relaxed
        const cross=smoothstep(tuck,.42,1)
        leg.cross=cross
        leg.z=lerp(leg.z,loose?.585:.251,tuck)
        leg.x=lerp(leg.x,-s*.049,cross)
        leg.y+=.068*sin(PI*tuck)*(loose?1:.48)
        leg.out-=s*.28*cross
      }
      if(lie) {
        // Erst beide Knie anziehen und die Fersen über die Bettkante
        // heben. Danach die Unterschenkel auf der Matratze ausstrecken.
        const clear=smoothstep(lie,0,.39),extend=smoothstep(lie,.37,.99)
        leg.z=lerp(leg.z,lerp(.34,rig.leg-.124,extend),clear)
        leg.y=lerp(leg.y,height+.106+(state.rest?.heel??0)+.108*sin(PI*extend),clear)
        leg.pitch=lerp(leg.pitch,-1.32,extend)
        leg.out+=.13*s*extend
      }
    }
    if(rail) {
      // Der Unterarm liegt quer über dem Holm. Auf der breiten Theke
      // bleiben die Fingerspitzen oberhalb der Platte.
      hand.x=s*.162
      hand.y=height+.048
      hand.z=.53
      hand.pitch=state.slot?.kind?.includes('geländer')?.29:-.065
      hand.yaw=s*.25
    } else if(wall) {
      // Arme mit unterschiedlicher Höhe vor der Brust verschränken.
      hand.x=pose.x+s*.01
      hand.y=pose.y+((rig===playerRestRig?.346:.24)+s*.042)*scale
      hand.z=.212
      hand.pitch=-.16
      hand.yaw=s*1.87
    } else if(state.slot?.table) {
      hand.x=s*.167
      hand.y=height+state.slot.table+.025+.073*load
      hand.z=.364
      hand.pitch=-.073
      hand.yaw=s*.16
    } else {
      const close=variant===1
      const distance=Math.hypot(leg.z,pose.y+rig.thigh*scale-leg.y)
      const knee=(pose.y+rig.thigh*scale+leg.y)*.5+
        Math.sqrt(Math.max(0,(rig.leg*scale)**2-distance**2))*.5*leg.z/Math.max(.01,distance)
      const lap=Math.max(knee+.133*scale,pose.y+(rig===playerRestRig?.13:.093)*scale)
      hand.x=s*lerp(close?.064:.143-.047*leg.cross,.144,rest)
      hand.z=lerp((rig===playerRestRig?.171:.224)+.155*load+.014*shift,-.048,rest)
      hand.y=lerp(lap+.033*load,pose.y+.202,rest)
      hand.pitch=lerp(close?.37:.26,.11,rest)
      hand.yaw=s*lerp(close?.197:.08,.44,rest)
    }
  }
  return pose
}

const axis=new Vector3(),start=new Vector3(),joint=new Vector3(),end=new Vector3()
const down=new Vector3(0,-1,0),q=new Quaternion(),inverse=new Quaternion()

// Das Motorradmodell spannt seine Glieder zwischen Punkten auf. Dieselbe
// Beugeebene treibt beim Studiocharakter die verschachtelten Knochen an.
export function interactionJoint(out,from,to,a,b,x,y,z) {
  axis.subVectors(to,from)
  const d=clamp(axis.length(),Math.abs(a-b)+.001,a+b-.001)
  axis.normalize()
  const along=(d*d+a*a-b*b)/(2*d)
  out.set(x,y,z)
  out.addScaledVector(axis,-out.dot(axis)).normalize()
  out.multiplyScalar(Math.sqrt(Math.max(0,a*a-along*along))).addScaledVector(axis,along).add(from)
}

function bend(parent,upper,lower,length,px,py,pz,weight) {
  start.copy(upper.position).applyQuaternion(parent.quaternion)
  interactionJoint(joint,start,end,-lower.position.y,length,px,py,pz)
  inverse.copy(parent.quaternion).invert()
  q.setFromUnitVectors(down,axis.subVectors(joint,start).normalize()).premultiply(inverse)
  upper.quaternion.slerp(q,weight)
  inverse.premultiply(q.invert())
  q.setFromUnitVectors(down,axis.subVectors(end,joint).normalize()).premultiply(inverse)
  lower.quaternion.slerp(q,weight)
}

export function jointRestPose(pose,hips,body,head,limbs,forward) {
  const {x,y,pitch,twist,roll,blend,arm:arms,nod,gaze}=pose
  hips.position.lerp(start.set(x,y,0),blend)
  body.rotation.set(forward*pitch,twist,roll,'YXZ')
  head.rotation.set(forward*nod,gaze,-.5*roll,'YXZ')
  for(let i=0;i<2;i++) {
    const {side,thigh,shin,arm,forearm}=limbs[i]
    const leg=pose.legs[i],wrist=pose.arms[i]
    end.set(leg.x-x,leg.y-y,forward*leg.z)
    bend(hips,thigh,shin,.41,.08*side,.45,forward,blend)
    end.set(wrist.x-x-.073*Math.sin(wrist.yaw),wrist.y-y-.073*Math.sin(wrist.pitch),
      forward*(wrist.z+.073*Math.cos(wrist.yaw)))
    bend(body,arm,forearm,.292,.49*side,-1,-.22*forward,arms)
  }
}
