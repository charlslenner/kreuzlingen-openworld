import { NPC_VOICE as voice } from './config.js'
import { voiceFiles } from './npcVoices.js'
import { sees } from './attention.js'
import { worldY } from './terrain.js'

export function canSpeak(npc) {
  return npc.hp>0 && !npc.impulse && npc.fall<.6 &&
    voiceFiles[npc.personality.voice]?.length>0 && !voice.silent.includes(npc.personality.index)
}

// Die fertig aufgelösten Fahrzeugkontakte haben Vorrang. Erst neben der
// Karosserie reagieren, auch wenn der Wagen rückwärts vorbeifährt.
function closePass(session,npc) {
  const p=npc.pose
  for(const {car,spec,s,c,vx,vz,speed} of session.people.vehicles) {
    if(speed<voice.passSpeed || car.rollover) continue
    const q=car.position,x=p.x-q.x,z=p.z-q.z
    if(Math.abs(x)>spec.halfLength+spec.halfWidth+voice.passGap ||
       Math.abs(z)>spec.halfLength+spec.halfWidth+voice.passGap) continue
    if(car!==session.car && car!==session.huracan && !session.fleet.includes(car)) continue
    if(Math.abs(vx*s+vz*c)<voice.passSpeed || Math.abs(x*s+z*c)>spec.halfLength) continue
    const gap=Math.abs(x*c-z*s)-spec.halfWidth
    if(gap<=.255 || gap>voice.passGap || Math.abs(worldY(p)-worldY(q))>1.25) continue
    if(sees(session.world,p,q,Math.hypot(x,z),car,npc.inSeat?1.17:1.49)) return true
  }
  return false
}

// Ein kurzer Kontakt beim Vorbeigehen oder blosses Danebenstehen genügt
// nicht. Beim Schieben gegen eine Person kann die Laufgeschwindigkeit null sein.
function crowding({player,people,driving,world}) {
  if(driving || !player.grounded || !player.moveIntent || player.down || player.punch ||
     player.crash || player.ride || player.righting || player.parachute) return
  const q=player.position,s=Math.sin(player.yaw),c=Math.cos(player.yaw)
  let nearest=voice.crowdDistance,target
  for(const npc of people.bodies) {
    const p=npc.pose,x=q.x-p.x,z=q.z-p.z
    if(x*x+z*z>nearest*nearest || npc.active || !canSpeak(npc)) continue
    const d=Math.hypot(x,z)
    if(x*s+z*c<.8*d || Math.abs(worldY(p)-worldY(q))>.45 ||
       !sees(world,p,q,d,null,npc.inSeat?1.17:1.49)) continue
    target=npc
    nearest=d
  }
  return target
}

export class NpcReactions {
  next=0
  cooldowns=new WeakMap()
  pressedFor=0

  update(dt,session,combat) {
    const {people,subject}=session,{time,bodies}=people
    const {triggers}=voice
    const pressed=triggers.crowd && crowding(session)
    if(pressed!==this.pressed) {
      this.pressed=pressed
      this.pressedFor=0
    }
    const before=this.pressedFor
    if(pressed) this.pressedFor+=dt
    if(time<this.next) return

    // Pro Ereignis nur eine Stimme. Der tatsächliche Treffer hat Vorrang
    // vor dem Ziel beim Ausholen und vor Umstehenden.
    let speaker,nearest=voice.radius**2
    const q=subject.position,y=worldY(q)
    for(const npc of bodies) {
      const p=npc.pose,horizontal=(p.x-q.x)**2+(p.z-q.z)**2
      if(horizontal>=voice.radius**2 || !canSpeak(npc) || time<(this.cooldowns.get(npc)??0)) continue
      const d=horizontal+(worldY(p)-y)**2
      if(d>=voice.radius**2) continue
      if(triggers.hit && combat?.struckNpc===npc) {
        speaker=npc
        break
      }
      if(npc.active || d>=nearest) continue
      const n=npc.notice
      // Die Hupe wurde bereits auf Sicht und Erholung geprüft. Erst beim
      // Beginn der sichtbaren Reaktion sprechen, nie bei jedem Bild.
      const horn=triggers.horn && n?.kind==='horn' && n.age>=0 && n.age<dt &&
        (n.x-p.x)**2+(n.z-p.z)**2<=voice.hornDistance**2
      const crowded=npc===pressed && before<voice.crowdTime && this.pressedFor>=voice.crowdTime
      if(horn || crowded || triggers.pass && closePass(session,npc)) {
        speaker=npc
        nearest=d
      }
    }
    if(!speaker) return
    this.next=time+voice.cooldown
    this.cooldowns.set(speaker,time+voice.personCooldown)
    return speaker
  }
}
