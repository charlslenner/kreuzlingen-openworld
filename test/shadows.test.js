import test from 'node:test'
import assert from 'node:assert/strict'
import { BoxGeometry, Group, Mesh, MeshLambertMaterial, PerspectiveCamera, Raycaster, Scene, ShaderLib, Vector2, Vector3 } from 'three'
import { haupt } from '../src/area.js'
import { Car } from '../src/car.js'
import { createCarShadow } from '../src/carModel.js'
import { CAR, WORLD, FLEET_SPECS, SCOOTER } from '../src/config.js'
import { alignVehicle, floorHeight } from '../src/roadSurface.js'
import { fadeSunShadows, shadowCentre, shadowPoint, shadowRange, sunDirection, sunHeight } from '../src/shadowFade.js'
import { setupSunShadows, SunLayer } from '../src/sunShadows.js'
import { terrain } from '../src/terrain.js'
import { frame } from '../src/underpass.js'

test('Der Kontaktschatten bleibt auch zwischen den Netzknoten über dem Belag',()=>{
  const scene=new Scene(),car=new Car()
  const ctx={fillRect(){},beginPath(){},ellipse(){},fill(){}}
  let draw
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  try { draw=createCarShadow(scene) }
  finally { delete globalThis.document }
  const shade=scene.getObjectByName('Fahrzeug-Kontaktschatten')
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0))
  function check(x,z,yaw,y=0) {
    car.position.set(x,floorHeight(x,z,y),z)
    car.yaw=yaw
    alignVehicle(car,CAR)
    draw(car,true)
    shade.updateMatrixWorld()
    for(let i=-5;i<=5;i++) for(let k=-10;k<=10;k++) {
      const [a,b]=car.point(i*.2,k*.22)
      const ground=terrain(a,b)+floorHeight(a,b,car.position.y)
      ray.ray.origin.set(a,ground+1,b)
      const gap=ray.intersectObject(shade)[0]?.point.y-ground
      assert.ok(gap>0 && gap<.04,JSON.stringify({a,b,gap}))
    }
  }
  check(-22.47,32.37,1.56)
  check(-52,32.7,1.56)
  const [x,z]=haupt.at(795,2),[u,v]=haupt.at(796,2)
  check(x,z,Math.atan2(x-u,z-v))
  for(const s of [67,122,142,174,215]) {
    const f=frame(s)
    check(...f.point(2),Math.atan2(-f.dx,-f.dz),f.y)
  }
  const points=shade.geometry.attributes.position
  const version=points.version
  draw(car,false)
  assert.equal(shade.visible,false)
  draw(car,true)
  assert.equal(points.version,version)
  assert.equal(shade.castShadow,false)
})

test('Alle Lichtstufen decken den Übergang auch bei Höchstgeschwindigkeit ab',()=>{
  const {Near,Mid,Far,Moving,Traffic}=WORLD.shadows
  for(const layer of [Near,Mid,Moving]) {
    const [start,end]=shadowRange(layer)
    assert.ok(start>0 && start<end)
    for(const spec of [CAR,SCOOTER,...FLEET_SPECS]) {
      const step=(spec.playerTopSpeed??spec.topSpeed)*.06
      assert.ok(end+layer.step+step+layer.extent/layer.size<layer.extent)
    }
  }
  assert.ok(shadowRange(Mid)[1]>WORLD.treeView+16)
  assert.ok(WORLD.treeShadow>WORLD.treeView+Mid.step+12)
  assert.ok(Far.extent-Far.step>WORLD.buildingView+WORLD.chunk)
  assert.ok(Traffic.extent>WORLD.view+WORLD.hysteresis)
})

test('Die Lichtkamera trifft denselben Sonnenstrahl in jeder Höhe und springt um ganze Texel',()=>{
  const start=new Vector3(57,terrain(57,39),39)
  const point=shadowPoint(...start.toArray(),new Vector2())
  for(const config of Object.values(WORLD.shadows)) {
    const layer=new SunLayer(config)
    assert.ok(layer.centre(point))
    for(const altitude of [-.3,0,.2,1]) {
      const p=start.clone().addScaledVector(sunDirection,altitude)
      const q=p.clone().project(layer.camera)
      assert.ok(Math.abs(q.z+p.y/sunHeight)<1e-10)
      assert.ok(Math.abs(q.x/2-(point.x-layer.area.x)*layer.area.z)<1e-10)
      assert.ok(Math.abs(q.y/2-(point.y-layer.area.y)*layer.area.z)<1e-10)
    }
    if(config.step) {
      const before=start.clone().project(layer.camera)
      assert.equal(layer.centre(point),false)
      assert.ok(layer.centre(point.clone().add(new Vector2(config.step+2,1.43))))
      const delta=start.clone().project(layer.camera).sub(before).multiplyScalar(config.size/2)
      for(const axis of [delta.x,delta.y]) assert.ok(Math.abs(axis-Math.round(axis))<1e-9)
    }
    layer.target.dispose()
  }
})

test('Statische Tiefen bleiben stehen, neue Abschnitte ergänzen sie und bewegte Modelle bleiben getrennt',()=>{
  const scene=new Scene(),actors=new Group(),station=new Group()
  const camera=new PerspectiveCamera(58,1,.1,500)
  const geometry=new BoxGeometry(),material=new MeshLambertMaterial()
  const actor=new Mesh(geometry,material)
  actor.position.z=-3
  actors.add(actor)
  scene.add(actors,station)
  scene.updateMatrixWorld()
  const chunks={active:new Map(),skylineGroup:new Group()}
  const shadows=setupSunShadows(scene,chunks,station,null,actors)
  const {Near,Mid,Far,Moving,Traffic}=shadows.layers
  const captures=[]
  const renderer={
    autoClear:true, getRenderTarget(){return this.target}, setRenderTarget(v){this.target=v},
    render(pass,camera){
      assert.equal(this.target.depthTexture.isDepthTexture,true)
      if(actor.layers.test(camera.layers)) {
        assert.ok(actor.material.isMeshDepthMaterial)
        assert.equal(this.target,Moving.target)
      }
      captures.push([this.target,this.autoClear])
    }
  }
  function frameAt(x) {
    captures.length=0
    shadowPoint(x,0,0)
    scene.onBeforeRender(renderer,scene,camera)
    assert.equal(renderer.autoClear,true)
    assert.equal(renderer.target,undefined)
    assert.equal(actor.material,material)
    assert.equal(actor.layers.mask,1)
  }
  frameAt(0)
  assert.deepEqual(captures.map(([target])=>target),[Far.target,Mid.target,Near.target,Moving.target,Traffic.target])
  frameAt(1)
  assert.deepEqual(captures,[[Moving.target,true]])
  const mesh=new Mesh(geometry,material)
  mesh.castShadow=true
  chunks.active.set('0,0',{mesh})
  frameAt(2)
  assert.deepEqual(captures,[[Far.target,false],[Mid.target,false],[Near.target,false],[Moving.target,true]])
  frameAt(3)
  assert.deepEqual(captures,[[Moving.target,true]])
  shadows.invalidate()
  frameAt(3)
  assert.ok(captures.length===5 && captures.every(([,clear])=>clear))
  const shader={uniforms:{},fragmentShader:ShaderLib.lambert.fragmentShader}
  fadeSunShadows(shader)
  assert.equal(shader.uniforms.sunCentre.value,shadowCentre)
  assert.equal(shader.uniforms.depthFar.value,Far.target.depthTexture)
  assert.match(shader.fragmentShader,/min\(staticShadow\(p,edge\),actorShadow\(p,edge\)\)/)
  assert.match(shader.fragmentShader,/directLight.color \*= sunlight\(geometryPosition\)/)
  // Beim Entladen einer individuellen Blattmaske darf das Schattenmaterial
  // keinen Verweis auf die frühere Textur behalten.
  const leaves=new MeshLambertMaterial({alphaTest:.5})
  let released=0
  actor.material=leaves
  renderer.render=()=>{
    if(actor.material.isMeshDepthMaterial)
      actor.material.addEventListener('dispose',onRelease)
  }
  function onRelease(){released++}
  scene.onBeforeRender(renderer,scene,camera)
  actor.material=material
  leaves.dispose()
  assert.equal(released,1)
  let disposed=0
  for(const layer of Object.values(shadows.layers))
    layer.target.addEventListener('dispose',()=>disposed++)
  shadows.dispose()
  assert.equal(disposed,5)
  geometry.dispose()
  material.dispose()
})
