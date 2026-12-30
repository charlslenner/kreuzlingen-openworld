import { Group, Vector3 } from 'three'
import { WORLD } from './config.js'
import { terrain, worldY } from './terrain.js'

export function enterableHouse(scene,world,load,refresh,plan) {
  const {site,local,project,houseColliders,createDoors,createLift,names,landings}=plan
  function localPose(subject) {
    const p=subject.position
    const [x,z]=local(p.x,p.z)
    return {x,z,y:worldY(p)-site.y,yaw:subject.yaw-site.yaw}
  }
  const root=new Group()
  root.name=plan.title
  root.position.set(site.x,site.y,site.z)
  root.rotation.y=site.yaw
  root.visible=false
  const movable=new Group()
  root.add(movable)
  scene.add(root)
  const eye=new Vector3(),ray=new Vector3()
  function visible(p,q,owner) {
    const [x,z]=project(p.x,p.z),[u,v]=project(q.x,q.z)
    eye.set(x,site.y+p.y+1.37,z)
    ray.set(u,site.y+q.y,v).sub(eye)
    const d=ray.length()
    return world.sight(eye,ray.normalize(),d,owner)>=d-.09
  }
  let model,colliders,doors,lift,inside=false,location='',panel=null,action=null
  let saved
  function unload() {
    if(doors) saved={doors:doors.save(),stop:lift?.stop}
    doors?.dispose()
    lift?.dispose()
    colliders?.dispose()
    model?.dispose()
    model=colliders=doors=lift=null
    root.visible=false
  }
  function update(dt,session) {
    const {subject,player,driving,input}=session
    const {x,z}=subject.position
    const distance=plan.distance?.(x,z)??Math.hypot(x-site.x,z-site.z)
    action=panel=null
    inside=false
    location=''
    if(distance>WORLD.buildingView+WORLD.hysteresis) {
      if(model) unload()
      return false
    }
    if(!model) {
      if(distance>WORLD.buildingView) return false
      root.visible=true
      model=load(root)
      model.ready.then(refresh).catch(e=>console.error(plan.title+' konnte nicht geladen werden',e))
    }
    const p=localPose(subject)
    model.update(p.x,p.y,p.z,dt,player)
    movable.visible=distance<=WORLD.near+16
    if(!movable.visible) return false
    if(!colliders) {
      colliders=houseColliders(world)
      doors=createDoors?.(movable,colliders.add,visible,model)
      lift=createLift?.(movable,colliders.add)
      if(saved) {
        doors.reset(saved.doors)
        lift?.reset(saved.stop)
        saved=null
      }
    }
    const vehicles=[]
    if(!plan.pedestrian) for(const v of session.vehicles) {
      if(!v.spec || Math.abs(v.position.x-site.x)>46 || Math.abs(v.position.z-site.z)>46) continue
      const q=localPose(v)
      vehicles.push({...q,active:v===subject,width:v.spec.halfWidth*2,length:v.spec.halfLength*2})
    }
    const changing=doors?.update(dt,driving || player.parachute?null:p,vehicles)??false
    const onFoot=!driving && !player.crash && !player.down && player.grounded
    if(input.liftFloor!=null) {
      if(onFoot) lift?.select(input.liftFloor,p)
      input.liftFloor=null
    }
    const carried=lift?.riding
    const lifting=lift?.update(dt)??false
    if(carried) {
      player.position.y=lift.height+site.y-terrain(x,z)
      p.y=lift.height
      player.speed=0
      player.velocity.set(0,0,0)
      player.grounded=true
      player.moveIntent=false
      input.jump=input.punch=false
    }
    if(onFoot) {
      // Auch bei stehender Figur lässt sich das Ziel mit Kamera oder Finger wählen.
      if(Number.isFinite(session.follow?.yaw)) p.yaw=session.follow.yaw-site.yaw
      // Im knappen Vorraum liegen Wohnungstüren und Liftruf in Griffweite.
      // Der Blick zur Kabine hat Vorrang, sonst die Tür vor der Figur.
      const cabin=lift?.action(p)
      action=cabin && (lift.riding || lift.inside(p) || plan.facing(p))
        ? cabin : doors?.action(p) ?? cabin
      if(lift && !lift.busy && lift.inside(p)) panel=lift.stop
    }
    inside=plan.inside(p)
    if(plan.location) location=plan.location(p,player)
    else if(inside) {
      const index=landings.findLastIndex(h=>h<p.y+.38)
      location=plan.name+' · '+(lift.riding?'Lift':names[Math.max(0,index)])
    } else location=plan.outside(p,distance)
    return changing || lifting
  }
  return {
    root,names,update,get location(){return location},get inside(){return inside},
    get riding(){return !!lift?.riding},get panel(){return panel},get action(){return action},
    interact() { if(!action) return false;action.run();return true },
    reset() { saved=null;doors?.reset();lift?.reset();action=panel=null },
    dispose() { unload();root.removeFromParent() }
  }
}
