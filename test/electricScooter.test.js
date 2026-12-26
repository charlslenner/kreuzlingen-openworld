import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import test from 'node:test'
import {Box3,Scene,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {bahnhof,kreisel} from '../src/area.js'
import {GameAudio} from '../src/audio.js'
import {baerenBuses} from '../src/baerenBus.js'
import {characterModel} from '../src/characterModel.js'
import {CollisionWorld} from '../src/collision.js'
import {E_SCOOTER as spec} from '../src/config.js'
import {electricScooterModel} from '../src/electricScooterModel.js'
import {registerObstacles} from '../src/neighbourhood.js'
import {Session} from '../src/session.js'
import {createIndex} from '../src/spatial.js'

function setup() {
  const world=new CollisionWorld()
  const input={setMode(drive,twoWheels){this.twoWheels=drive&&twoWheels},drive(){return this.keys??{}}}
  return new Session(world,{reset(){},switchMode(){}},input)
}
function tick(game,keys,seconds,hz=60,chunks) {
  game.input.keys=keys
  for(let i=0;game.driving && i<Math.round(seconds*hz);i++) game.update(1/hz,chunks)
}
function mount(game,kick,side=-1) {
  game.player.reset({...kick.point(side*.8),yaw:kick.cameraYaw})
  assert.ok(game.entry()===kick && game.interact())
  tick(game,{},.6)
  assert.ok(game.vehicle===kick && game.kicking && !game.scootering && game.input.twoWheels)
  assert.ok(game.player.ride.electric && !game.transition)
}

test('Je drei Roller am Bahnhof und Bärenplatz sind von beiden Seiten zugänglich und lassen beide Busse passieren',()=>{
  const game=setup(),{world,kicks}=game
  assert.equal(new Set(kicks).size,6)
  for(const cell of createIndex().cells.values()) {
    if(kicks.some(k=>Math.hypot(k.x-cell.left,k.z-cell.top)<140)) registerObstacles(cell,world)
  }
  const owners=k=>world.nearby(k).filter(o=>o.owner===k).length
  const places=kicks.map(k=>k.position.clone())
  for(const [i,k] of kicks.entries()) {
    if(i<3) {
      const [s,d]=bahnhof.local([k.x,k.z])
      assert.ok(s>140 && s<149 && d>5 && d<11)
    } else assert.equal(kreisel.location(k.x,k.z),'Bärenplatz')
    assert.equal(owners(k),1)
    assert.ok(world.clearBox(k.x,k.z,k.yaw,spec.halfWidth,spec.halfLength,spec.riderHeight,k))
    for(const side of [-1,1]) {
      mount(game,k,side)
      assert.equal(owners(k),0)
      tick(game,{gas:true},.82)
      assert.ok(k.speed>1 && !game.interact())
      tick(game,{},2)
      assert.ok(game.interact())
      tick(game,{},.6)
      assert.ok(!game.driving && !game.player.ride && !game.input.twoWheels)
      assert.equal(owners(k),1)
      const after=k.position.clone()
      assert.ok(after.distanceTo(places[i])>.4 && game.entry()===k)
      assert.ok(game.interact())
      tick(game,{},.6)
      assert.ok(k.position.equals(after))
      game.reset()
      assert.ok(kicks[i]===k && k.position.equals(places[i]) && owners(k)===1)
    }
  }
  const buses=baerenBuses(world,kreisel)
  const visits=[0,0]
  for(let i=0;i<2400;i++) for(const [j,bus] of buses.entries()) {
    bus.update(.05,{buses,kicks})
    if(bus.wait===8) visits[j]++
  }
  assert.ok(visits.every(n=>n>=3))
})

test('E-Scooter fahren 20 km/h, lenken, bremsen und lassen sich bis 3 km/h zurückschieben',()=>{
  let previous
  for(const hz of [30,60,120]) {
    const game=setup(),k=game.kicks[0]
    mount(game,k)
    tick(game,{gas:true},4,hz)
    assert.equal(k.speed,20/3.6)
    const yaw=k.yaw
    tick(game,{gas:true,steer:1},.47,hz)
    assert.ok(k.yaw<yaw && k.lean>0 && k.steer<0)
    tick(game,{gas:true,steer:-1},.7,hz)
    assert.ok(k.yaw>yaw && k.lean<0 && k.steer>0)
    tick(game,{brake:true},3,hz)
    assert.equal(k.speed,-3/3.6)
    assert.equal(k.rpm,0)
    if(previous) assert.ok(previous.distanceTo(k.position)<.21)
    previous=k.position.clone()
    tick(game,{gas:true},.6,hz,{ready:()=>false})
    assert.equal(k.speed,0)
    assert.ok(k.position.equals(previous))
  }
})

test('Wand, blockierter Ausstieg und abgebrochenes Aufsteigen behalten den richtigen Roller',()=>{
  const game=setup(),k=game.kicks[0],world=game.world
  mount(game,k)
  const p=k.point(0,3)
  world.box(p.x,p.z,.09,.09,2)
  tick(game,{gas:true},2)
  assert.ok(k.position.distanceTo(new Vector3(p.x,0,p.z))>.59)
  tick(game,{},1)
  const walls=[-1,1].map(side=>{
    const q=k.point(side*.78)
    return world.box(q.x,q.z,.13,.13,2)
  })
  assert.ok(!game.interact())
  walls[0]()
  assert.ok(game.interact())
  tick(game,{},.6)
  assert.ok(game.interact())
  tick(game,{},.23)
  game.cancelTransition()
  assert.ok(!game.driving && !game.player.ride)
  assert.equal(k.state,'PARKED')
  assert.equal(world.nearby(k).filter(o=>o.owner===k).length,1)
})

test('Klingel reagiert einmal pro Tastendruck. Ein E-Scooter belegt keine Motorquelle',()=>{
  const game=setup(),kick=game.kicks[0]
  mount(game,kick)
  const sound=new GameAudio({getElementById:()=>({})})
  sound.ctx={state:'running',currentTime:2}
  sound.paused=false
  const hits=[]
  sound.shot=(...args)=>hits.push(args)
  game.vehicles=game.kicks
  kick.horn=.16
  sound.motors(game,kick.position,0,.02,false)
  assert.equal(hits.length,3)
  assert.ok(hits.every(([,duration,level])=>duration<.4 && level<.09))
  sound.motors(game,kick.position,0,.02,false)
  assert.equal(hits.length,3)
  assert.equal(sound.engines.size,0)
})

test('Roller-GLB behält beide Radachsen, Griffe und Trittbrett beim Lenken und im Stand',async()=>{
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const load=async name=>loader.parseAsync(Uint8Array.from(await readFile(
    new URL('../src/models/'+name+'.glb',import.meta.url))).buffer,'')
  const {scene:source}=await load('roller')
  const box=new Box3().setFromObject(source,true)
  assert.ok(Math.max(-box.min.x,box.max.x)<spec.halfWidth)
  assert.ok(Math.max(-box.min.z,box.max.z)<spec.halfLength)
  assert.ok(Math.abs(box.min.y)<.001 && box.max.y<spec.height)
  const game=setup(),kick=game.kicks[0],scene=new Scene()
  const avatar=characterModel(scene)
  avatar.install(await load('spielfigur'))
  const draw=electricScooterModel(scene,source,kick)
  const node=name=>scene.getObjectByName(name)
  const frame=node('E-Scooter')
  const feet=[]
  scene.traverse(m=>{if(m.isSkinnedMesh) feet.push(m)})
  mount(game,kick)
  for(const [speed,steer,lean] of [[0,0,0],[5,-.18,.15],[2,.51,-.1]]) {
    Object.assign(kick,{speed,steer,lean,roll:1.1,frontOffset:.3})
    game.syncRider()
    avatar.draw(game.player,.03,false)
    draw(kick.position)
    scene.updateMatrixWorld(true)
    assert.equal(node('Hinten').rotation.x,1.1)
    assert.ok(Math.abs(node('Vorne').rotation.x-1.4)<1e-6)
    const p=new Vector3()
    for(const [i,side] of ['L','R'].entries()) {
      const grip=node('Gabel').localToWorld(p.set(i?-spec.grip:spec.grip,
        spec.handleHeight-spec.tyreRadius,-spec.rake*(spec.handleHeight-spec.tyreRadius)))
      assert.ok(node('Middle2'+side).getWorldPosition(new Vector3()).distanceTo(grip)<.032)
      let low=Infinity
      for(const mesh of feet) {
        const indices=mesh.geometry.attributes.skinIndex
        for(let j=0;j<indices.count;j++) {
          if(mesh.skeleton.bones[indices.getX(j)].name!=='Foot'+side) continue
          mesh.getVertexPosition(j,p).applyMatrix4(mesh.matrixWorld)
          low=Math.min(low,frame.worldToLocal(p).y)
        }
      }
      assert.ok(Math.abs(low-(speed || !i ?spec.deck:0))<.006)
    }
  }
  draw(kick.position.clone().addScalar(18))
  assert.ok(node('Fern').visible && !node('Rahmen').parent.visible)
  draw(game.car.position)
  assert.ok(!frame.visible)
})
