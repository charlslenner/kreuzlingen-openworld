import * as T from 'three'
import { MELEE_TARGET } from './config.js'
import { worldY } from './terrain.js'

// Horizontale Messflächen auf Fusshöhe. Auch an einer Stufe oder hinter
// der Spielfigur bleiben die Umrisse im Debug-Modus ablesbar.
export function createMeleeDebug(scene) {
  const {searchRadius,attackRange,autoAimAngle}=MELEE_TARGET
  const half=T.MathUtils.degToRad(autoAimAngle)
  const root=new T.Group(),view=new T.Group(),target=new T.Group()
  root.add(view,target)
  root.visible=false
  scene.add(root)
  function mark(parent,geometry,color,opacity=1) {
    const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({
      color,opacity,transparent:true,depthTest:false,depthWrite:false,fog:false
    }))
    mesh.renderOrder=100+opacity
    parent.add(mesh)
    return mesh
  }
  const ring=(parent,r,color)=>mark(parent,
    new T.RingGeometry(r-.022,r+.022,96).rotateX(-Math.PI/2),color)
  ring(view,searchRadius,0xffdc26)
  ring(view,attackRange,0x36ff74)
  mark(view,new T.CircleGeometry(searchRadius,32,Math.PI/2-half,2*half)
    .rotateX(-Math.PI/2),0x6feaff,.2)
  for(const yaw of [-half,half]) {
    const edge=new T.PlaneGeometry(.024,searchRadius).rotateX(-Math.PI/2)
    mark(view,edge.translate(0,0,-searchRadius/2),0x6feaff).rotation.y=yaw
  }
  const red=0xff302c
  ring(target,.34,red)
  const arrow=mark(target,new T.ConeGeometry(.105,.17,6).rotateX(Math.PI),red)
  const line=mark(root,new T.BoxGeometry(.025,.025,1).translate(0,0,.5),red)

  const label=document.createElement('div')
  label.id='meleeDebug'
  label.className='glass'
  label.hidden=true
  label.style.cssText=`
    position:absolute;right:var(--right);top:calc(max(var(--pad),env(safe-area-inset-top)) + 60px);
    max-width:calc(100% - var(--left) - var(--right) - 146px);text-align:right;
    padding:7px 11px;border-radius:12px;font-weight:600;font-size:12px;font-variant-numeric:tabular-nums`
  document.getElementById('hud').append(label)

  function update(player,combat,hidden) {
    root.visible=!hidden
    if(label.hidden!==!!hidden) label.hidden=!!hidden
    if(hidden) return
    const p=player.position
    const floor=worldY(p)
    root.position.set(p.x,floor+.04,p.z)
    view.rotation.y=player.yaw
    const npc=combat.opponent?.()
    target.visible=line.visible=!!npc?.hp && !npc.impulse
    let text='Kein Ziel'
    if(target.visible) {
      const q=npc.pose,dx=q.x-p.x,dz=q.z-p.z,dy=worldY(q)-floor
      const distance=Math.hypot(dx,dz)
      target.position.set(dx,dy,dz)
      arrow.position.y=npc.targetHeight+.66
      line.scale.z=Math.hypot(distance,dy)
      line.rotation.set(-Math.atan2(dy,distance),Math.atan2(dx,dz),0,'YXZ')
      const angle=Math.round(T.MathUtils.radToDeg(combat.strike.angle))
      const side=angle>0?' links':angle<0?' rechts':''
      text=`${distance.toFixed(2)} m · Startwinkel ${Math.abs(angle)}°${side}`
    }
    if(label.textContent!==text) label.textContent=text
  }

  function dispose() {
    label.remove()
    root.removeFromParent()
    root.traverse(node=>{
      node.geometry?.dispose()
      node.material?.dispose()
    })
  }
  return {update,dispose}
}
