import { MathUtils, Vector3 } from 'three'
import { COMBAT, MELEE } from './config.js'
import { attacks, closes, opens } from './strike.js'
import { worldY } from './terrain.js'
import { freeStep, step } from './meleePath.js'

const {clamp,smoothstep}=MathUtils

export function guardPose() {
  return {age:-1,id:0,side:-1,reach:0,guard:0,hit:false,forward:1,across:0,previous:new Vector3()}
}

// Dieselbe Körperkapsel für Vorschau und tatsächlichen Kontakt.
export function touchesBody(id,tip,dx,dz,y) {
  const height=id>=6?clamp(tip.y,y-.46,y-.18):clamp(tip.y,y-.17,y+.19)
  const radius=id===6?COMBAT.kneeRadius:id===7?COMBAT.footRadius:MELEE.fistRadius
  return dx*dx+dz*dz+(tip.y-height)**2<=radius**2
}

// Distanzklassen wie bei ChooseAttackAI. Der sichtbare Knöchel muss bis
// an die Körperkapsel kommen. Den Rest überbrückt nur ein echter Schritt.
export function chooseAttack(npc,combat,d,y,blocked) {
  const {encounter:e,personality:profile,pose:p}=npc
  const q=e.player.position,dx=q.x-p.x,dz=q.z-p.z
  const hand=e.hand
  let id=hand
  if(profile.legs && e.last<6 && Math.abs(y-1.34)<.13 &&
    (d<=MELEE.kneeDistance || d>=MELEE.kickDistance && d<=MELEE.kickReach+.166) &&
    combat.legRoom(p,dx,dz)) id=d<=MELEE.kneeDistance?6:7
  else if(d<=MELEE.hookDistance && e.last!==hand+2 && (e.last<2 || e.choice<.58)) id=hand+2
  else if(hand===0 && d<=.8 && (e.combo || e.choice>.45)) id=4
  else if(hand===1 && (d>.886 || e.last===4 || e.choice>.74)) id=5
  const {leg,peak,reach:max}=attacks[id]
  let advance=leg?0:clamp(d-MELEE.preferred,0,MELEE.step)
  // Auch neben dem Rollator kann die Faust das Ziel aus dem Stand
  // erreichen. Einen versperrten Schritt nie zur Reichweite addieren.
  if(advance && !freeStep(npc,combat.world,blocked,p.yaw,advance)) advance=0
  const reach=leg?(id===6?MELEE.kneeReach:MELEE.kickReach):
    clamp(d-advance-.09,.45,Math.min(COMBAT.counterReach,max))
  const side=hand?1:-1,s=Math.sin(p.yaw),c=Math.cos(p.yaw)
  // Vor dem Ausholen die tatsächliche Schlagseite prüfen. Ein kleiner
  // Restwinkel kann den Knöchel auf die falsche Seite der Schulter führen.
  combat.segment(id,reach,opens(id),peak,side)
  const tip=combat.end
  if(!touchesBody(id,tip,c*dx-s*dz-tip.x,s*dx+c*dz-advance+tip.z,y)) return
  return {id,side,reach,advance}
}

export function beginAttack(npc,{id,side,reach,advance},y) {
  const {encounter:e,counter:a,pose:p,personality:profile}=npc
  const q=e.player.position
  a.id=id
  a.age=0
  a.guard=1
  a.side=side
  a.hit=false
  a.step=advance
  a.travel=0
  a.reach=reach
  a.previous.set(q.x-p.x,y,q.z-p.z)
  e.hand=1-e.hand
  e.last=id
  e.action=e.combo?'combo':'strike'
  e.attempts++
  e.combo++
  e.nav.path=null
  // Die Pause läuft ab Angriffsbeginn und über eine Unterbrechung hinaus.
  const pause=(100-profile.aggression)*.002
  npc.attackIn=(id===7?COMBAT.kickCooldown:COMBAT.cooldown)+pause+e.choice*.065
}

export function advanceAttack(npc,combat,dt,blocked) {
  const {counter:a,encounter:e,pose:p}=npc
  const {player}=e,q=player.position
  const {id}=a,previous=a.age
  a.age+=dt
  const open=opens(id),close=closes(id),{peak,settle}=attacks[id]
  if(a.step && previous<open) {
    const progress=smoothstep(a.age,COMBAT.stepStart,open)
    const distance=Math.min(a.step*progress-a.travel,MELEE.stepSpeed*dt)
    a.travel+=step(npc,combat.world,blocked,p.yaw,distance,dt)
  }
  const dx=q.x-p.x,dz=q.z-p.z,y=worldY(q)+1.34-worldY(p)
  // Eine Bewegung nach Fensterschluss zählt auch im langen Bild nicht.
  const end=Math.min(close,a.age)
  for(let t=Math.max(previous,open);!a.hit && t<end;) {
    const to=Math.min(end,t<peak?peak:close)
    if(e.group.respite<=0 && combat.counterContact(npc,dx,dz,y,t,to,dt)) {
      e.contact=e.success=0
      e.group.contact()
      combat.counterHit(npc,player)
      if(!npc.encounter) return
    }
    t=to
  }
  a.previous.set(dx,y,dz)
  if(a.age<peak+settle) return
  const {aggression,stamina,type}=npc.personality
  const follow=a.hit && e.combo<(type==='aggressive'?3:2) &&
    type!=='cautious' && (type==='aggressive' || e.choice<aggression/135)
  if(!follow) {
    e.combo=0
    npc.attackIn+=MELEE.comboRest+(100-stamina)*.004+e.choice*.32+(a.hit?0:.13)
  }
  a.age=-1
  e.action='recover'
  e.until=follow?MELEE.recoverCombo:MELEE.recoverSingle
  e.think=0
}
