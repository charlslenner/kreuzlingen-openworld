import { MathUtils } from 'three'
import { worldY } from './terrain.js'
import { NPC_STATE } from './melee.js'

// Vorwärts ist −Z. Positive Winkel drehen die Figur nach links.
const sectors=['front','frontLeft','backLeft','back','backRight','frontRight']
export function meleeSector(angle) {
  const sector=Math.ceil(Math.abs(angle)/(Math.PI/3)-.5-1e-9)
  return sectors[(Math.sign(angle)*sector+6)%6]
}

// Ein Getter kann beim Einsteigen oder beim Wechsel aufs Motorrad null
// liefern. NpcHealth.active bezeichnet eine Reaktion, auch ruhige Personen
// im Zustand NORMAL sind angreifbar.
export function attackable(npc) {
  return npc?.hp>0 && !npc.impulse && !npc.disabled && npc.attackable!==false &&
    npc.state!==NPC_STATE.UNCONSCIOUS && npc.state!==NPC_STATE.RESPAWNING &&
    (npc.fall??0)<.6 && Number.isFinite(npc.pose?.x) && Number.isFinite(npc.pose.z)
}

// Die beiden Sichtstrahlen und der Schutz durch Dritte sind dieselben
// wie beim Kontakt. Die Wahl allein eröffnet keinen Kampf.
export function targetVisible(combat,p,npc,dx,dz,nearby) {
  const floor=worldY(p),y=worldY(npc.pose)+npc.targetHeight-floor
  combat.origin.set(p.x,floor+1.32,p.z)
  return Math.abs(y-1.32)<=combat.settings.maxHeight &&
    combat.clearLine(dx,y-1.32,dz) && !combat.screened(npc,dx,dz,y,nearby)
}

export function findMeleeTarget(combat,player,remembered,out) {
  const cfg=combat.settings
  out.get=null
  out.angle=out.across=0
  out.distance=Infinity
  out.sector='front'
  if(!cfg.enabled) return
  const p=player.position,s=Math.sin(player.yaw),c=Math.cos(player.yaw)
  const nearby=combat.nearby(p,cfg.searchRadius)
  let best=Infinity
  for(const get of nearby) {
    const npc=get()
    if(!attackable(npc)) continue
    const dx=npc.pose.x-p.x,dz=npc.pose.z-p.z,d2=dx*dx+dz*dz
    if(!d2 || d2>cfg.searchRadius**2+1e-9) continue
    const across=c*dx-s*dz,front=-s*dx-c*dz
    const angle=Math.atan2(-across,front),abs=Math.abs(angle)
    const attacking=npc.state===NPC_STATE.COUNTERING && npc.encounter?.player===player &&
      d2<=cfg.attackerRange**2
    const limit=attacking?Math.max(cfg.autoAimAngle,cfg.attackerAngle):cfg.autoAimAngle
    if(abs>MathUtils.degToRad(limit)+1e-9) continue
    const d=Math.sqrt(d2)
    // Ein bewusstes Abdrehen zu einer anderen Person löst die Bevorzugung
    // des bisherigen Gegners. Ein seitlicher Konter bleibt auswählbar.
    const ahead=abs<=MathUtils.degToRad(cfg.autoAimAngle)+1e-9
    const score=d+abs*cfg.angleCost-(attacking?cfg.attackerBonus:0)-
      (ahead && get===remembered?cfg.memoryBonus:0)
    if(score>=best || !targetVisible(combat,p,npc,dx,dz,nearby)) continue
    best=score
    out.get=get
    out.angle=angle
    out.distance=d
    out.across=across
    out.sector=meleeSector(angle)
  }
}
