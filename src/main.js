import * as T from 'three'
import './style.css'
import { Session } from './session.js'
import { sportsCar } from './sportsCar.js'
import { setupViewport, ResolutionControl } from './viewport.js'
import { FollowCamera } from './camera.js'
import { characterModel } from './characterModel.js'
import { loadModelAssets } from './modelAssets.js'
import { configureFoliage } from './foliage.js'
import { treeModels } from './vegetation.js'
import { setupInput } from './input.js'
import { country, centre, rotation, shop, kreisel } from './area.js'
import { terrain, worldY } from './terrain.js'
import { floorHeight } from './roadSurface.js'
import { CollisionWorld, contains } from './collision.js'
import { WORLD } from './config.js'
import { ChunkManager } from './chunks.js'
import { prepareRoadInk } from './roadInk.js'
import { stationOutline } from './skyline.js'
import { station } from './station.js'
import { canvasTexture } from './geometry.js'
import { streetAt,labelsFor } from './orientation.js'
import { createNPC,inRange } from './npc.js'
import { createScooterNPC } from './scooterNpc.js'
import { createEmployeeNPC } from './employeeNpc.js'
import { baerenBuses } from './baerenBus.js'
import { PostBus } from './postBus.js'
import { postBusModel } from './postBusModel.js'
import { Combat } from './combat.js'

function lightScene(scene,renderer) {
  const horizon=new T.Color(0xced7dc)
  const sunDirection=new T.Vector3(-38,56,36)
  scene.background=horizon
  const sky=new T.Mesh(new T.SphereGeometry(WORLD.buildingView+8,32,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    uniforms:{
      horizon:{value:horizon},
      zenith:{value:new T.Color(0x7499b8)},
      sunDirection:{value:sunDirection.clone().normalize()}
    },
    vertexShader:`varying vec3 dir;
      void main(){ dir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:`
      varying vec3 dir;
      uniform vec3 horizon, zenith, sunDirection;
      void main(){
        vec3 ray=normalize(dir);
        float height=smoothstep(-0.06,0.85,ray.y);
        float glow=pow(max(dot(ray,sunDirection),0.0),12.0);
        gl_FragColor=vec4(mix(horizon,zenith,height)+glow*vec3(0.22,0.18,0.12),1.0);
        #include <colorspace_fragment>
      }`
  }))
  sky.renderOrder=-10
  scene.add(sky)
  const hemi=new T.HemisphereLight(0xe8effa,0xc2bcb0,1.5)
  const sun=new T.DirectionalLight(0xfff3df,2.42)
  sun.position.copy(sunDirection)
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-62,right:62,bottom:-62,top:62,near:1,far:175})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(2048,2048)
  sun.shadow.bias=-.00028
  sun.shadow.normalBias=.045
  sun.shadow.radius=1.55
  scene.add(hemi,sun,sun.target)
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  // Reuse shadow depth between steps of the moving light volume.
  renderer.shadowMap.autoUpdate=false
  renderer.shadowMap.needsUpdate=true
  // Verschiebungen nur um ganze Texel in den beiden Achsen der
  // Schattenkarte. Dadurch behalten die Zweige ihre Abtastpunkte.
  const right=new T.Vector3().crossVectors(sun.up,sunDirection).normalize()
  const up=new T.Vector3().crossVectors(sunDirection,right).normalize()
  const texel=(sun.shadow.camera.right-sun.shadow.camera.left)/sun.shadow.mapSize.x
  function updateLight(position,camera) {
    sky.position.copy(camera.position)
    const {x,z}=position
    if(Math.hypot(x-sun.target.position.x,z-sun.target.position.z)>WORLD.shadowStep) {
      sun.target.position.set(x,worldY(position),z)
      for(const axis of [right,up]) {
        const offset=sun.target.position.dot(axis)
        sun.target.position.addScaledVector(axis,Math.round(offset/texel)*texel-offset)
      }
      sun.position.copy(sun.target.position).add(sunDirection)
      renderer.shadowMap.needsUpdate=true
    }
  }
  return {updateLight,sun}
}

async function start() {
  const canvas=document.getElementById('game')
  // Die Blattmaske nutzt Alpha für MSAA. Die Webseite darf an diesen
  // Kanten nicht durch den fertigen Frame scheinen.
  const options={antialias:true,alpha:false,powerPreference:'high-performance'}
  const context=canvas.getContext('webgl2',options)
  const renderer=new T.WebGLRenderer({canvas,context,...options})
  configureFoliage(renderer)
  const scene=new T.Scene()
  const {updateLight,sun}=lightScene(scene,renderer)
  const world=new CollisionWorld()
  const landmark=new T.Group()
  scene.add(landmark)
  station(landmark,world)
  const outline=stationOutline(scene)
  const lady=createNPC(scene,world)
  const employee=createEmployeeNPC(scene,world)
  const scooterNPC=createScooterNPC(scene,world,employee.occupies)
  const bus=new PostBus(world)
  const drawBus=postBusModel(scene)
  let localBuses
  let busVisible=false
  const combat=new Combat(world,[()=>lady.health,()=>scooterNPC.target,()=>employee.health])
  const npcScreen=new T.Vector3()
  const camera=new T.PerspectiveCamera(58,1,.1,WORLD.buildingView)
  // Nur langlebige Materialien vorab kompilieren. Ein kurzlebiges
  // Detail kann schon vor dem ersten Zeichnen wieder entladen sein.
  let prepared=new WeakSet()
  const chunks=new ChunkManager(scene,world,{
    multiDraw:renderer.extensions.has('WEBGL_multi_draw'),
    makeLabels:labelsFor,
    prepareInstances(mesh) {
      if(!mesh.userData.sharedPlant || prepared.has(mesh.material)) return
      renderer.compile(mesh,camera,scene)
      prepared.add(mesh.material)
    }
  })
  const inkCell=Array.from(chunks.index.cells.values()).find(cell=>cell.legends.length)
  prepareRoadInk(renderer,camera,scene,inkCell)
  camera.far=chunks.cameraFar
  camera.updateProjectionMatrix()
  scene.onBeforeRender=(renderer,_,camera)=>{
    const shadows=renderer.shadowMap.needsUpdate
    if(shadows) sun.shadow.updateMatrices(sun)
    chunks.treeLayer?.prepare(camera,shadows?sun.shadow.getFrustum():null)
  }
  const carModel=sportsCar(scene)
  const avatar=characterModel(scene)
  const shadowMap=canvasTexture(64,64,ctx=>{
    const grad=ctx.createRadialGradient(32,32,0,32,32,32)
    grad.addColorStop(0,'#090b18ac')
    grad.addColorStop(1,'#090b1800')
    ctx.fillStyle=grad
    ctx.fillRect(0,0,64,64)
  })
  const shadow=new T.Mesh(new T.PlaneGeometry(1.08,1.45),new T.MeshBasicMaterial({
    map:shadowMap,transparent:true,depthWrite:false
  }))
  shadow.rotation.x=-Math.PI/2
  scene.add(shadow)

  const follow=new FollowCamera(camera,world)
  const visible=({x,z})=>{
    npcScreen.set(x,terrain(x,z)+.9,z).project(camera)
    return Math.abs(npcScreen.x)<1.23 && Math.abs(npcScreen.y)<1.35 && Math.abs(npcScreen.z)<1
  }
  let idleSeconds=0,idleAnimation=0,closeView=false
  const input=setupInput(canvas,follow,()=>{
    session.reset()
    combat.reset()
    chunks.warmStart(session.subject.position)
    renderer.shadowMap.needsUpdate=true
    idleSeconds=0
  })
  const session=new Session(world,follow,input,scooterNPC.bike,bus)
  const blocksPedestrian=(x,z)=>session.blocksPedestrian(x,z)
  const blocksRider=(x,z)=>blocksPedestrian(x,z) || employee.occupies(x,z,.29)
  const blocksEmployee=(x,z)=>blocksPedestrian(x,z) || scooterNPC.pedestrianAt(x,z) ||
    Math.hypot(x-lady.health.pose.x,z-lady.health.pose.z)<.6
  function updateNPCs(dt,subject,driving) {
    scooterNPC.update(dt,session,visible,blocksRider,chunks)
    busVisible=drawBus(bus,bus.update(dt,session),subject.position)
    const {x,z}=subject.position
    const nearSquare=Math.hypot(x-kreisel.fountain.x,z-kreisel.fountain.z)<WORLD.view+140
    if(nearSquare && !localBuses) {
      localBuses=baerenBuses(world,kreisel).map((vehicle,i)=>{
        session.buses.push(vehicle)
        return {vehicle,draw:postBusModel(scene,i?'rot':'blau')}
      })
    }
    if(nearSquare) for(const {vehicle,draw} of localBuses)
      busVisible=draw(vehicle,vehicle.update(dt,session),subject.position)||busVisible
    if(session.passenger) player.position.copy(session.bus.position)
    lady.update(dt,subject.position,visible,blocksPedestrian,chunks)
    employee.update(dt,subject.position,driving?null:session.player.position,visible,blocksEmployee,chunks)
  }
  session.scooterBlocked=(x,z,yaw)=>{
    const c=Math.cos(yaw),s=Math.sin(yaw)
    for(const npc of [lady.health,scooterNPC.target,employee.health]) {
      if(!npc?.hp) continue
      const dx=npc.pose.x-x,dz=npc.pose.z-z
      if(Math.abs(dx*c-dz*s)<.65 && Math.abs(dx*s+dz*c)<1.24) return true
    }
    return false
  }
  const {car,player}=session
  // Schon das erste Bild verwendet die endgültigen Kronen. Die übrigen
  // Modelle können parallel und unabhängig fertig laden.
  await loadModelAssets({
    car:asset=>{ carModel.install(asset); idleSeconds=0 },
    player:asset=>{ avatar.install(asset); idleSeconds=0 },
    trees:asset=>chunks.useTreeModels(treeModels(asset.scene),session.subject)
  })
  chunks.warmStart(player.position)
  const dial=document.getElementById('dial'), edge=document.getElementById('edge')
  const radialLabel='Weltgrenze · '+WORLD.radius.toLocaleString('de-CH')+' m'
  const street=document.getElementById('street')
  const quality=new ResolutionControl()
  let resolution=1, redraw=false
  const resize=setupViewport(canvas,renderer,camera,()=>{ idleSeconds=0; redraw=true })
  // Alte WebGL-Objekte gehören ausschliesslich zum verlorenen Kontext.
  // Vor dem Wiederaufbau freigeben und bis dahin keine Kacheln erzeugen.
  let contextLost=false
  canvas.addEventListener('webglcontextlost',()=>{
    contextLost=true
    chunks.dispose()
  })
  canvas.addEventListener('webglcontextrestored',()=>{
    contextLost=false
    prepared=new WeakSet()
    prepareRoadInk(renderer,camera,scene,inkCell)
    chunks.warmStart(session.subject.position)
    renderer.shadowMap.needsUpdate=true
    resize(resolution)
  })
  let last=0, location=''
  renderer.setAnimationLoop(time=>{
    const frame=(time-last)/1000
    last=time
    if (contextLost || frame<=0) return
    if (input.paused) {
      // Resizing clears WebGL. Redraw the frozen scene once, without physics.
      if(redraw) renderer.render(scene,camera)
      redraw=false
      return
    }
    redraw=false
    const dt=Math.min(.06,frame)
    // Keep polling input, but let the GPU sleep after all damping has settled.
    if(input.interact) {
      input.interact=false
      if(session.interact()) idleSeconds=0
    }
    let {driving,subject}=session
    const axes=input.axes(), drive=input.drive()
    const moving=session.passenger || (driving ? drive.gas || drive.brake || drive.steer || subject.speed!==0 || session.transition :
      axes.forward || axes.right || input.jump || input.punch || player.punch || !player.grounded) ||
      follow.looking || follow.alignCar ||
      Math.abs(follow.targetYaw-follow.yaw)>.0001 ||
      Math.abs(follow.targetPitch-follow.pitch)>.0001
    idleSeconds=moving ? 0 : idleSeconds+dt
    if (idleSeconds>1.25 && !chunks.pending) {
      updateNPCs(dt,subject,driving)
      const riderVisible=scooterNPC.needsRender(subject.position,camera,npcScreen)
      const ladyVisible=inRange(subject.position,lady.health.pose) && visible(lady.health.pose)
      const employeeVisible=employee.needsRender(subject.position,visible)
      input.display(session)
      const spray=kreisel.fountain
      const waterVisible=Math.hypot(subject.position.x-spray.x,subject.position.z-spray.z)<WORLD.near && visible(spray)
      if(!busVisible && !riderVisible && !ladyVisible && !employeeVisible && !waterVisible) return
      idleAnimation+=dt
      if(idleAnimation<(busVisible || riderVisible || employeeVisible ? 1/30 : 1/15)) return
      avatar.draw(player,idleAnimation,(driving && !session.scootering) || closeView)
      lady.draw(idleAnimation,subject.position)
      scooterNPC.draw(subject.position)
      employee.draw(subject.position)
      idleAnimation=0
      renderer.render(scene,camera)
      return
    }
    idleAnimation=0
    chunks.plan(subject.position,subject.velocity,follow.yaw)
    chunks.pump()
    session.update(dt,chunks)
    driving=session.driving
    subject=session.subject
    combat.update(dt,player,input.punch,driving)
    input.punch=false
    updateNPCs(dt,subject,driving)
    scooterNPC.draw(subject.position)
    employee.draw(subject.position)
    const {x,y,z}=subject.position
    const inside=!driving && contains(shop.p,x,z)
    closeView=follow.update(dt,subject,inside,driving)
    avatar.draw(player,dt,(driving && !session.scootering) || closeView)
    lady.draw(dt,subject.position)
    shadow.visible=!driving
    const floor=floorHeight(x,z,y)
    shadow.position.set(x,terrain(x,z)+(player.grounded?y:floor)+.016,z)
    if(shadow.visible) {
      const height=(u,v)=>terrain(u,v)+floorHeight(u,v,y)
      shadow.rotation.set(-Math.PI/2+Math.atan(height(x,z-.5)-height(x,z+.5)),
        Math.atan(height(x-.5,z)-height(x+.5,z)),0)
    }
    shadow.material.opacity=1-Math.min(.76,(y-floor)*.53)
    carModel.draw(car,car.position.distanceToSquared(subject.position)<WORLD.view**2)
    input.display(session)
    updateLight(subject.position,camera)
    dial.style.transform='rotate('+ (follow.yaw+rotation) +'rad)'
    const distance=Math.hypot(x-centre[0],z-centre[1])
    landmark.visible=distance<WORLD.buildingMedium+(landmark.visible?WORLD.hysteresis:0)
    outline.visible=!landmark.visible && distance<WORLD.buildingView+(outline.visible?WORLD.hysteresis:0)
    const atBorder=distance>country.safeRadius-4 && country.nearest(x,z).d<4
    edge.hidden=!atBorder && distance<WORLD.radius-2
    const edgeLabel=atBorder?'Landesgrenze Schweiz':radialLabel
    if(!edge.hidden && edge.textContent!==edgeLabel) edge.textContent=edgeLabel
    const cell=chunks.index.cell(Math.floor(x/WORLD.chunk),Math.floor(z/WORLD.chunk))
    const name=inside?'avec. · Shop':streetAt(cell,x,z) ?? kreisel.location(x,z) ??
      (x>=-13 && x<=14 && z>=-1 && z<30?'Konstanzerstrasse 35':'Umgebung')
    if (name!==location) { street.textContent=name; location=name }
    renderer.render(scene,camera)
    const next=quality.sample(frame)
    if(next!==resolution) {resolution=next; resize(next)}
  })
}

start().catch(error=>{
  document.getElementById('error').hidden=false
  console.error(error)
})
