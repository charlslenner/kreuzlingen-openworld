import { createHalden,createHaldenModel } from './halden.js'
import { createBernegg } from './bernegg.js'
import { berneggVehicleModels } from './berneggVehicles.js'
import { createUnus,createUnusModel } from './unus.js'
import { createEgelsee,createEgelseeModel } from './egelsee.js'
import { egelseeBoundary } from './egelseeSite.js'
import { createDreispitz } from './dreispitzHall.js'
import { dreispitzBoundary } from './dreispitzBoundary.js'
import { electricScooterModels } from './electricScooterModel.js'
import { aviationModel } from './aviationModel.js'
import * as T from 'three'
import { playIntro } from './intro.js'
import { Session } from './session.js'
import { Interactions } from './interactions.js'
import { InteractionNpc } from './interactionNpc.js'
import { NpcEncounters } from './npcEncounters.js'
import { NpcSocial } from './npcSocial.js'
import { createNpcDebug } from './npcDebug.js'
import { sportsCar } from './sportsCar.js'
import { setupViewport, ResolutionControl } from './viewport.js'
import { FollowCamera } from './camera.js'
import { characterModel } from './characterModel.js'
import { loadModelAssets } from './modelAssets.js'
import { advanceWind, configureFoliage, sightDistance } from './foliage.js'
import { treeModels } from './vegetation.js'
import { setupInput } from './input.js'
import { country, centre, rotation, shop, kreisel } from './area.js'
import { a7Position, motorwayName } from './a7.js'
import { grain, updateTunnelLight } from './a7Light.js'
import { createHills } from './a7Horizon.js'
import { terrain, worldY } from './terrain.js'
import { floorHeight } from './roadSurface.js'
import { CollisionWorld, contains } from './collision.js'
import { A7, COMBAT, FLIGHT, MELEE_TARGET, WORLD } from './config.js'
import { createFleet } from './fleet.js'
import { trafficModels } from './trafficModels.js'
import { loadVehicleModels } from './vehicleModels.js'
import { Traffic } from './traffic.js'
import { Pedestrians } from './pedestrians.js'
import { stepTraffic } from './city.js'
import { shadowPoint,sunDirection } from './shadowFade.js'
import { setupSunShadows } from './sunShadows.js'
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
import { createMeleeDebug } from './meleeDebug.js'
import { GameAudio } from './audio.js'
import { VehicleEffects } from './vehicleEffects.js'
import { createDoldenhof } from './doldenhof.js'
import { createDoldenModel } from './doldenModel.js'

function lightScene(scene) {
  const horizon=new T.Color(0xced7dc)
  scene.background=horizon
  scene.fog=new T.Fog(horizon,WORLD.hazeStart,WORLD.buildingView)
  const hills=createHills(horizon,grain)
  scene.add(hills)
  const sky=new T.Mesh(new T.SphereGeometry(WORLD.buildingView+8,32,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    uniforms:{
      horizon:{value:horizon},
      skyGrain:{value:grain},
      countryside:{value:0},
      zenith:{value:new T.Color(0x7499b8)},
      sunDirection:{value:sunDirection.clone().normalize()}
    },
    vertexShader:`varying vec3 dir;
      void main(){ dir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:`
      varying vec3 dir;
      uniform vec3 horizon, zenith, sunDirection;
      uniform float countryside;
      uniform sampler2D skyGrain;
      void main(){
        vec3 ray=normalize(dir);
        float height=smoothstep(-0.06,0.85,ray.y);
        float glow=pow(max(dot(ray,sunDirection),0.0),12.0);
        vec3 colour=mix(horizon,zenith,height)+glow*vec3(0.22,0.18,0.12);
        if(countryside>0.0 && ray.y>0.01){
          // Hohe, ortsfeste Wolken über dem Seerücken.
          vec2 cloud=(cameraPosition.xz+ray.xz*(2050.0-cameraPosition.y)/ray.y)/295000.0;
          float cover=texture2D(skyGrain,cloud).r*.50
            +texture2D(skyGrain,cloud*2.36).r*.26+texture2D(skyGrain,cloud*5.19).r*.16
            +texture2D(skyGrain,cloud*12.3).r*.08;
          float haze=countryside*smoothstep(.012,.19,ray.y);
          colour=mix(colour,vec3(.19,.39,.66),haze*.42);
          colour=mix(colour,vec3(.98,.975,.935),haze*.64*smoothstep(.49,.72,cover));
        }
        gl_FragColor=vec4(colour,1.0);
        #include <colorspace_fragment>
      }`
  }))
  sky.renderOrder=-10
  scene.add(sky)
  const hemi=new T.HemisphereLight(0xe8effa,0xc2bcb0,1.5)
  const sun=new T.DirectionalLight(0xfff3df,2.42)
  sun.position.copy(sunDirection)
  scene.add(hemi,sun,sun.target)
  function updateLight(position,camera,road,vehicle) {
    sky.position.copy(camera.position)
    hills.visible=!!road && Math.hypot(position.x-centre[0],position.z-centre[1])>A7.cityLimit
    sky.material.uniforms.countryside.value=hills.visible?1:0
    shadowPoint(position.x,worldY(position),position.z)
    updateTunnelLight(hemi,position,road,vehicle?.cameraYaw??vehicle?.yaw,vehicle?.spec)
  }
  return {updateLight}
}

async function start(intro) {
  const vehicleReady=loadVehicleModels()
  const assets=loadModelAssets()
  const canvas=document.getElementById('game')
  // Die Blattmaske nutzt Alpha für MSAA. Die Webseite darf an diesen
  // Kanten nicht durch den fertigen Frame scheinen.
  const options={antialias:true,alpha:false,powerPreference:'high-performance'}
  const context=canvas.getContext('webgl2',options)
  const renderer=new T.WebGLRenderer({canvas,context,...options})
  configureFoliage(renderer)
  const scene=new T.Scene()
  const {updateLight}=lightScene(scene)
  const world=new CollisionWorld()
  const landmark=new T.Group()
  scene.add(landmark)
  station(landmark,world)
  const outline=stationOutline(scene)
  const actors=new T.Group()
  scene.add(actors)
  const lady=createNPC(actors,world)
  const employee=createEmployeeNPC(actors,world)
  assets.employee.then(employee.setModel)
  await vehicleReady
  const scooterNPC=createScooterNPC(actors,world,employee.occupies)
  const bus=new PostBus(world)
  const drawBus=postBusModel(actors)
  let localBuses
  let busVisible=false
  const targets=[()=>lady.health,()=>scooterNPC.target,()=>employee.health]
  const fleet=createFleet()
  const traffic=new Traffic(fleet,world)
  const people=new Pedestrians(actors,world,fleet,targets)
  const drawFleet=trafficModels(actors,fleet)
  const combat=new Combat(world,[...targets,...people.targets],people)
  const meleeDebug=MELEE_TARGET.debug || new URLSearchParams(window.location.search).get('meleeDebug')==='1'
    ? createMeleeDebug(scene) : null
  const npcScreen=new T.Vector3()
  const camera=new T.PerspectiveCamera(58,1,.1,WORLD.buildingView)
  // Nur langlebige Materialien vorab kompilieren. Ein kurzlebiges
  // Detail kann schon vor dem ersten Zeichnen wieder entladen sein.
  let prepared=new WeakSet()
  const chunks=new ChunkManager(scene,world,{
    loadTrain:async()=>{
      const train=await assets.train()
      idleSeconds=0
      return train
    },
    multiDraw:renderer.extensions.has('WEBGL_multi_draw'),
    makeLabels:labelsFor,
    prepareInstances(mesh) {
      if(!mesh.userData.sharedPlant || prepared.has(mesh.material)) return
      renderer.compile(mesh,camera,scene)
      prepared.add(mesh.material)
    }
  })
  const refreshHouse=()=>{idleSeconds=0;redraw=true}
  const dolden=createDoldenhof(scene,world,createDoldenModel,refreshHouse)
  const halden=createHalden(scene,world,createHaldenModel,refreshHouse)
  const unus=createUnus(scene,world,createUnusModel,refreshHouse)
  const egelsee=createEgelsee(scene,world,createEgelseeModel,refreshHouse)
  const bernegg=createBernegg(scene,world,undefined,refreshHouse)
  const dreispitz=createDreispitz(scene,world,undefined,refreshHouse)
  const houses=[dolden,halden,unus,egelsee,bernegg,dreispitz]
  const shadows=setupSunShadows(scene,chunks,landmark,outline,actors,...houses.map(h=>h.root))
  const inkCell=Array.from(chunks.index.cells.values()).find(cell=>cell.legends.length)
  prepareRoadInk(renderer,camera,scene,inkCell)
  camera.far=chunks.cameraFar
  camera.updateProjectionMatrix()
  const carModel=sportsCar(actors)
  const avatar=characterModel(actors)
  const shadowMap=canvasTexture(64,64,ctx=>{
    const grad=ctx.createRadialGradient(32,32,0,32,32,32)
    grad.addColorStop(0,'#090b187a')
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
  // Modelle und Welt parallel zum Film vorbereiten. Keine Eingaben aus
  // dem Intro übernehmen und den Verkehr erst beim Spielstart bewegen.
  const [trees]=await Promise.all([assets.trees,intro.done])
  const sound=new GameAudio()
  const input=setupInput(canvas,follow,()=>{
    for(const house of houses) house.reset()
    session.reset()
    combat.reset()
    sound.resetVoice()
    chunks.warmStart(session.subject.position)
    shadows.invalidate()
    idleSeconds=0
  },sound)
  input.cancelPunch=()=>combat.cancelBuffer()
  const session=new Session(world,follow,input,scooterNPC.bike,bus,employee)
  const drawAviation=aviationModel(actors,session,refreshHouse)
  const drawKicks=electricScooterModels(actors,session.kicks)
  const drawGarage=berneggVehicleModels(actors,session,refreshHouse)
  const vehicles=[session.car,session.bike,...session.garage,...session.kicks,...fleet,bus]
  const effects=session.effects=new VehicleEffects(scene,world)
  for(const v of vehicles) if(v.spec?.mass) v.effects=effects
  Object.assign(session,{fleet,traffic,people,vehicles,dolden,halden,unus,egelsee,bernegg,dreispitz,lady,scooterNPC})
  session.interactions=new Interactions(session,chunks)
  session.rest=employee.rest=scooterNPC.rest=new InteractionNpc(session)
  session.memories=new NpcEncounters(session)
  session.social=new NpcSocial(session)
  const params=new URLSearchParams(window.location.search)
  const npcDebug=params.get('npcDebug')==='1'?createNpcDebug(scene,session,params.get('npcId')):null
  world.dynamicVehicles=true
  for(const car of fleet) car.syncFootprint(world)
  people.onSound=session.onSound=(kind,pose,strength)=>
    sound.event(kind,pose,strength,session.subject.position,follow.yaw)
  for(const npc of [lady,employee,scooterNPC]) npc.health.onSound=people.onSound
  let cityTime=0,trafficVisible=false
  function drawCity(position) {
    drawKicks(position)
    drawGarage(position,cityTime)
    trafficVisible=drawFleet(position,cityTime)
    people.draw(position)
    const distanceSq=session.car.position.distanceToSquared(position)
    carModel.draw(session.car,distanceSq<WORLD.view**2,distanceSq,cityTime)
  }
  const blocksPedestrian=(x,z)=>session.blocksPedestrian(x,z)
  const blocksRider=(x,z)=>blocksPedestrian(x,z) || employee.occupies(x,z,.29)
  const blocksEmployee=(x,z)=>blocksPedestrian(x,z) || scooterNPC.pedestrianAt(x,z) ||
    Math.hypot(x-lady.health.pose.x,z-lady.health.pose.z)<.6
  function updateNPCs(dt,subject,driving) {
    cityTime+=dt
    session.rest.update(dt)
    scooterNPC.update(dt,session,visible,blocksRider,chunks)
    busVisible=drawBus(bus,bus.update(dt,session),subject.position)
    const {x,z}=subject.position
    const nearSquare=Math.hypot(x-kreisel.fountain.x,z-kreisel.fountain.z)<WORLD.view+140
    if(nearSquare && !localBuses) {
      localBuses=baerenBuses(world,kreisel).map((vehicle,i)=>{
        session.buses.push(vehicle)
        vehicles.push(vehicle)
        return {vehicle,draw:postBusModel(actors,i?'rot':'blau')}
      })
    }
    if(localBuses) for(const {vehicle,draw} of localBuses)
      busVisible=draw(vehicle,vehicle.update(dt,session),subject.position)||busVisible
    if(session.passenger) player.position.copy(session.bus.position)
    lady.update(dt,subject.position,visible,blocksPedestrian,chunks,session)
    employee.update(dt,subject.position,driving || player.parachute?null:session.player.position,visible,blocksEmployee,chunks)
    stepTraffic(dt,session,chunks,visible)
    session.memories.update(dt)
    session.social.update(dt,input.greet)
    input.greet=false
    npcDebug?.()
    effects.update(dt,vehicles,subject.position,visible)
    if(!driving && !player.crash && !player.parachute) player.observe(dt,world,vehicles,people)
    for(const v of vehicles) {
      if(v.horn>0 && !v.hornActive) people.alert('horn',v.position,1,v.owner??v)
      if(v.impact>3 && !v.impactActive) people.alert('impact',v.position,v.impact,v.owner??v)
      v.hornActive=v.horn>0
      v.impactActive=v.impact>3
    }
  }
  const {car,player}=session
  // Schon das erste Bild verwendet die endgültigen Kronen. Die übrigen
  // Modelle können parallel und unabhängig fertig laden.
  assets.citizens.then(asset=>{ if(asset) people.model.install(asset); idleSeconds=0 })
  assets.player.then(asset=>{ if(asset) avatar.install(asset); idleSeconds=0 })
  if(trees) chunks.useTreeModels(treeModels(trees.scene),session.subject)
  chunks.warmStart(player.position)
  const dial=document.getElementById('dial'), edge=document.getElementById('edge')
  const radialLabel='Weltgrenze · '+WORLD.radius.toLocaleString('de-CH')+' m'
  const street=document.getElementById('street')
  const health=document.getElementById('health'),healthLabel=document.getElementById('healthLabel')
  const healthFill=document.getElementById('healthFill'),hud=document.getElementById('hud')
  let previousHP=COMBAT.health
  function displayHealth() {
    if(player.hp!==previousHP) {
      previousHP=player.hp
      health.hidden=player.hp===COMBAT.health
      hud.classList.toggle('down',!player.hp)
      healthFill.style.transform='scaleX('+player.hp/COMBAT.health+')'
      healthLabel.textContent=player.hp+' HP'
    }
    if(health.hidden) return
    health.classList.toggle('hit',player.hurt>.17)
    if(player.down) {
      const text='K. o. · '+Math.ceil(player.down)+' s'
      if(healthLabel.textContent!==text) healthLabel.textContent=text
    }
  }
  const quality=new ResolutionControl()
  let resolution=1, redraw=false
  document.getElementById('intro').remove()
  document.getElementById('stage').hidden=false
  const resize=setupViewport(canvas,renderer,camera,()=>{ idleSeconds=0; redraw=true })
  // Alte WebGL-Objekte gehören ausschliesslich zum verlorenen Kontext.
  // Vor dem Wiederaufbau freigeben und bis dahin keine Kacheln erzeugen.
  let contextLost=false
  canvas.addEventListener('webglcontextlost',()=>{
    contextLost=true
    input.pause()
    chunks.dispose()
  })
  canvas.addEventListener('webglcontextrestored',()=>{
    contextLost=false
    prepared=new WeakSet()
    prepareRoadInk(renderer,camera,scene,inkCell)
    chunks.warmStart(session.subject.position)
    shadows.invalidate()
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
    session.interactions.tick(dt)
    let buildingMoving=false
    for(const h of houses) buildingMoving=h.update(dt,session) || buildingMoving
    const house=houses.find(h=>h.action || h.location)??dolden
    session.house=house
    // Keep polling input, but let the GPU sleep after all damping has settled.
    if(input.interact) {
      input.interact=false
      if((!player.interaction && house.interact()) || session.interact()) idleSeconds=0
    }
    let {driving,subject}=session
    const axes=input.axes(), drive=input.drive()
    const rolling=driving && (subject.speed || subject.spin || subject.rebound || subject.lateral ||
      subject.settling || subject.collisionTime || session.transition)
    const moving=buildingMoving || session.helicopter.active || player.parachute || session.passenger || rolling || player.crash || combat.melee.active.size || player.hurt || player.down ||
      effects.active || player.interaction || input.greet || player.socialPose || (driving ? drive.gas || drive.brake || drive.steer || drive.handbrake || input.horn :
      axes.forward || axes.right || input.jump || input.punch || player.punch || player.approach || !player.grounded) ||
      follow.looking || follow.delay || follow.alignCar ||
      Math.abs(follow.targetYaw-follow.yaw)>.0001 ||
      Math.abs(follow.targetPitch-follow.pitch)>.0001
    idleSeconds=moving ? 0 : idleSeconds+dt
    if (idleSeconds>1.25 && !chunks.pending) {
      // Ein Halt zählt zur Fahrzeit, auch wenn das Bild unverändert bleibt.
      if(session.a7Progress.running) session.updateProgress(dt)
      updateNPCs(dt,subject,driving)
      sound.update(dt,session,follow.yaw,chunks.index,null,employee.health.pose,scooterNPC.target?.pose)
      const riderVisible=scooterNPC.needsRender(subject.position,camera,npcScreen)
      const ladyVisible=inRange(subject.position,lady.health.pose) && visible(lady.health.pose)
      const employeeVisible=employee.needsRender(subject.position,visible)
      input.display(session)
      const spray=kreisel.fountain
      const waterVisible=Math.hypot(subject.position.x-spray.x,subject.position.z-spray.z)<WORLD.near && visible(spray)
      const streetVisible=trafficVisible || people.needsRender(subject.position,visible) ||
        fleet.some(v=>v.position.distanceToSquared(subject.position)<WORLD.view**2 && visible(v.position))
      if(driving && !streetVisible && !busVisible && !riderVisible && !ladyVisible && !employeeVisible && !waterVisible) return
      idleAnimation+=dt
      if(idleAnimation<(streetVisible || busVisible || riderVisible || employeeVisible ? 1/30 : 1/15)) return
      advanceWind(idleAnimation)
      drawCity(subject.position)
      avatar.draw(player,idleAnimation,session.passenger || closeView)
      drawAviation(idleAnimation)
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
    if(!house.riding) session.update(dt,chunks)
    else session.helicopter.update(dt,session,chunks)
    driving=session.driving
    subject=session.subject
    combat.update(dt,player,input.punch,driving || !!player.crash || !!player.parachute)
    if(player.interaction && (player.down || player.hurt)) session.interactions.cancel(player)
    if(combat.struck) follow.punch(combat.side,combat.power)
    input.punch=false
    updateNPCs(dt,subject,driving)
    meleeDebug?.update(player,combat,driving || player.down || player.crash || player.parachute || player.swimming || house.riding)
    displayHealth()
    scooterNPC.draw(subject.position)
    employee.draw(subject.position)
    const {x,y,z}=subject.position
    const airborne=session.piloting || !!player.parachute
    const inside=!driving && !airborne && contains(shop.p,x,z)
    const aboard=!driving && !airborne && chunks.train.inside(subject.position)
    closeView=follow.update(dt,subject,inside || aboard || house.inside,driving,session.transition,combat.opponent?.(),house.riding,session)
    if(!driving && !airborne && house.inside && !player.interaction && follow.distance<1.25) closeView=true
    sound.update(dt,session,follow.yaw,chunks.index,combat,employee.health.pose,scooterNPC.target?.pose)
    sightDistance.value=Math.min(follow.distance,8)
    avatar.draw(player,dt,session.passenger || closeView)
    drawAviation(dt)
    lady.draw(dt,subject.position)
    shadow.visible=!driving && !house.riding && !player.water && !player.interaction?.lie &&
      player.interaction?.mode!=='edge' && (!player.parachute || player.parachute.altitude<7)
    const floor=floorHeight(x,z,y)
    shadow.position.set(x,terrain(x,z)+(player.grounded?y:floor)+.016,z)
    if(shadow.visible) {
      const height=(u,v)=>terrain(u,v)+floorHeight(u,v,y)
      shadow.rotation.set(-Math.PI/2+Math.atan(height(x,z-.5)-height(x,z+.5)),
        Math.atan(height(x-.5,z)-height(x+.5,z)),0)
    }
    shadow.material.opacity=1-Math.min(.76,(y-floor)*.53)
    advanceWind(dt)
    drawCity(subject.position)
    input.display(session)
    const route=a7Position(x,z)
    const onA7=!airborne&&route&&route.edge>=0&&Math.abs(route.h-worldY(subject.position))<3
    updateLight(subject.position,camera,onA7?route:null,driving?subject:null)
    dial.style.transform='rotate('+ (follow.yaw+rotation) +'rad)'
    const distance=Math.hypot(x-centre[0],z-centre[1])
    landmark.visible=distance<WORLD.buildingMedium+(landmark.visible?WORLD.hysteresis:0)
    outline.visible=!landmark.visible && distance<WORLD.buildingView+(outline.visible?WORLD.hysteresis:0)
    const margin=session.piloting?FLIGHT.radius:0
    const atBorder=distance+margin>country.safeRadius-4 && distance<=WORLD.radius && country.nearest(x,z).d<4+margin
    const edgeLabel=atBorder?'Landesgrenze Schweiz':onA7||distance+margin<WORLD.radius-2?'':
      airborne?radialLabel:dreispitzBoundary(x,z,driving)??egelseeBoundary(x,z,driving)??radialLabel
    edge.hidden=!edgeLabel
    if(!edge.hidden && edge.textContent!==edgeLabel) edge.textContent=edgeLabel
    const cell=onA7?null:chunks.index.cell(Math.floor(x/WORLD.chunk),Math.floor(z/WORLD.chunk))
    const name=onA7?motorwayName(route):aboard?'Thurbo · Gleis 3':inside?'avec. · Shop':house.location || (kreisel.location(x,z) ?? streetAt(cell,x,z,subject.velocity,location) ??
      (x>=-13 && x<=14 && z>=-1 && z<30?'Konstanzerstrasse 35':'Umgebung'))
    if (name!==location) { street.textContent=name; location=name }
    renderer.render(scene,camera)
    const next=quality.sample(frame)
    if(next!==resolution) {resolution=next; resize(next)}
  })
}

const intro=playIntro()
start(intro).catch(error=>{
  intro.finish()
  document.getElementById('intro')?.remove()
  document.getElementById('error').hidden=false
  console.error(error)
})
