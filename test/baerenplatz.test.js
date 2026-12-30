import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, PerspectiveCamera, Raycaster, Vector3 } from 'three'
import { kreisel } from '../src/area.js'
import { baerenplatz } from '../src/baerenplatz.js'
import { Batch } from '../src/geometry.js'
import { conform, placeDetails } from '../src/conform.js'
import { terrain } from '../src/terrain.js'
import { baerenBuses, baerenRoute, edges } from '../src/baerenBus.js'
import { busDoors } from '../src/postBus.js'
import { Session } from '../src/session.js'
import { FollowCamera } from '../src/camera.js'
import { CollisionWorld, contains } from '../src/collision.js'
import { createIndex } from '../src/spatial.js'
import { registerObstacles } from '../src/neighbourhood.js'
import { elevation } from '../src/landmarks.js'
import { Player } from '../src/player.js'

const {platform,main}=kreisel
const frame=elevation(main.at(0),main.at(main.length))
const index=createIndex()

function perron(lod) {
  const cell={signs:[]},b=new Batch(),scene=new Group()
  baerenplatz(kreisel,{
    owner:()=>cell,plot(){},line(){},legend(){},
    add(pt,draw){draw(b,lod)},
    detail(pt,build,e){build(scene,lod,e)}
  })
  placeDetails(scene)
  const mesh=b.flush(scene)
  conform(mesh,[])
  scene.updateMatrixWorld()
  return {mesh,glass:scene.getObjectByName('Glas der Wartehalle'),
    clock:scene.getObjectByName('Perronuhr'),signs:cell.signs}
}

test('Glasdach und Windschutz folgen dem Gefälle und lassen den mittleren Durchgang offen',()=>{
  const down=new Vector3(0,-1,0)
  const [a,b]=platform.point(0,0),[c,d]=platform.point(0,1)
  const across=new Vector3(c-a,0,d-b)
  for(const lod of [0,1,2]) {
    const {glass,mesh}=perron(lod)
    assert.ok(glass.material.transparent&&!glass.material.depthWrite&&!glass.castShadow)
    assert.ok(glass.geometry.attributes.color.array.every(Number.isFinite))
    for(let s=43;s<67;s+=2) for(const t of [.04,1.96]) for(const v of [-1.88,1.88]) {
      const [x,z]=platform.point(s+t,v),h=terrain(x,z)
      const ray=new Raycaster(new Vector3(x,h+4,z),down)
      const hit=ray.intersectObject(glass)[0]
      assert.ok(hit&&Math.abs(hit.point.y-h-3.249)<.002,[lod,s,t,v].join())
    }
    for(const s of [46,48,51,53,55,57,59,62,64]) {
      const [x,z]=platform.point(s,-1)
      const ray=new Raycaster(new Vector3(x,terrain(x,z)+1.55,z),across,0,2)
      assert.equal(ray.intersectObject(glass).length>0,s!==55)
    }
    // Die Fachwerkträger sitzen über der Dachfläche, nicht an den Haltekanten.
    const [x,z]=platform.point(55,.468)
    const hit=new Raycaster(new Vector3(x,terrain(x,z)+4,z),down).intersectObject(mesh)[0]
    assert.ok(Math.abs(hit.point.y-terrain(x,z)-3.643)<.01)
  }
})

test('Fahrpläne, Fahrtziele und Digitaluhr sind auf beiden Seiten ablesbar',t=>{
  t.mock.timers.enable({apis:['Date'],now:new Date(2026,5,1,8,8).getTime()})
  const {clock,signs}=perron(0)
  for(const name of ['Bärenplatz','Fahrplan',...edges.map(e=>e.destination)]) {
    const boards=signs.filter(s=>s.labels[0].name===name&&(name!=='Bärenplatz'||s.kind==='streetName'))
    assert.equal(boards.length,2)
    for(const {labels:[a,b]} of boards) {
      assert.ok(a.decal&&b.decal&&Math.abs(b.yaw-a.yaw-Math.PI)<1e-8)
      assert.ok(typeof a.paint==='function'&&a.paint===b.paint)
    }
  }
  const version=clock.instanceMatrix.version
  assert.equal(clock.count,56) // 08:08, zweimal 26 Segmente und je zwei Punkte
  t.mock.timers.tick(59000)
  clock.onBeforeRender()
  assert.equal(clock.instanceMatrix.version,version)
  t.mock.timers.tick(1000)
  clock.onBeforeRender()
  assert.equal(clock.count,54)
  assert.equal(clock.instanceMatrix.version,version+1)
})

function setup() {
  const world=new CollisionWorld()
  for(const cell of index.cells.values())
    if(Math.hypot(cell.left-kreisel.fountain.x,cell.top-kreisel.fountain.z)<225)
      registerObstacles(cell,world)
  return world
}

test('Bank, Glas und Uhr sperren nur ihren Bereich, beide Türzugänge bleiben frei',()=>{
  const world=setup()
  function clear(s,d,y=.16,height=1.82,r=.03) {
    return world.clearBox(...platform.point(s,d),0,r,r,height,null,y)
  }
  assert.ok(!clear(46,0)&&!clear(47,-.5)&&!clear(63,.5))
  assert.ok(clear(47,.5)&&clear(63,-.5)&&clear(55,0))
  assert.ok(!clear(55,0,2.5,.05)&&!clear(55,1.56,3.09,.05))
  assert.ok(clear(55,1.56,3.4,.05)&&!clear(55,.47,3.5,.05))
  for(const {s,d} of edges) for(const v of busDoors)
    assert.ok(clear(s+v*Math.sign(d),Math.sign(d)*1.22,.16,1.82,.31))
})

test('Bärenplatz – beide 12-m-Busse fahren vorwärts, halten gleichzeitig und passieren beide Kreisel',()=>{
  const world=setup(),buses=baerenBuses(world,kreisel)
  const visits=[[],[]]
  let simultaneous=0
  for(let i=0;i<3400;i++) {
    for(const [j,bus] of buses.entries()) {
      const old=bus.pose
      bus.update(.05,{buses})
      const {x,z,yaw}=bus.pose
      const step=Math.hypot(x-old.x,z-old.z)
      assert.ok(step<.28 && (x-old.x)*Math.sin(yaw)+(z-old.z)*Math.cos(yaw)>=-1e-7)
      assert.ok(world.clearBox(x,z,yaw,1.26,6,3.24,bus),String([i,j,x,z]))
      if(bus.wait===8) {
        const {s,d,id}=bus.stop
        assert.equal(bus.speed,0)
        assert.equal(bus.doorOpen,0)
        visits[j].push(id)
        const [a,b]=platform.local([x,0,z])
        assert.ok(Math.hypot(a-s,b-d)<.001)
        for(const v of busDoors) {
          const door=bus.doorPoint(v,1.42)
          const [u,w]=platform.local([door.x,0,door.z])
          assert.ok(Math.abs(w-2*Math.sign(d))<.001)
          assert.ok(Math.abs(u-s-v*Math.sign(d))<.001)
        }
      }
    }
    if(buses.every(b=>b.accessible)) {
      simultaneous++
      assert.notEqual(buses[0].destination,buses[1].destination)
    }
  }
  assert.ok(simultaneous>400)
  for(const [j,ids] of visits.entries()) assert.deepEqual(ids,Array.from({length:5},(_,i)=>edges[(i+j)%2].id))
})

test('Bei blockierter Einmündung wartet der nachfolgende Bus mit Abstand und fährt wieder an',()=>{
  const world=setup(),buses=baerenBuses(world,kreisel)
  const [lead,following]=buses
  const player={position:lead.route.pose(45)}
  for(let i=0;i<2200;i++) {
    for(const bus of buses) {
      bus.update(.05,{buses,player})
      const {x,z,yaw}=bus.pose
      assert.ok(world.clearBox(x,z,yaw,1.26,6,3.24,bus))
    }
  }
  assert.ok(lead.speed===0 && following.speed===0 && lead.distance-following.distance>=16)
  let visits=0
  for(let i=0;i<1300;i++) {
    for(const bus of buses) bus.update(.05,{buses})
    if(following.wait===8) visits++
  }
  assert.ok(visits>0)
})

test('West und Ost in einer Sitzung – beide Türen, Drohnenkamera und vorgemerkter Ausstieg auf dem Perron',()=>{
  const world=setup(),buses=baerenBuses(world,kreisel)
  const follow=new FollowCamera(new PerspectiveCamera(58,2,.05,225),world)
  const session=new Session(world,follow,{setMode(){}},null,buses)
  const tick=()=>{
    for(const bus of buses) bus.update(.05,session)
    if(session.passenger) {
      follow.update(.05,session.subject,false,true)
      session.update(.05)
    }
  }
  for(let i=0;i<120;i++) tick()
  for(const [j,edge] of edges.entries()) {
    const bus=buses.find(b=>b.stop===edge)
    assert.ok(bus.accessible)
    for(const v of busDoors) {
      session.player.reset(bus.doorPoint(v,-2.4))
      assert.equal(session.entry(),null)
      session.player.reset({...bus.doorPoint(v,2.4),y:.16})
      assert.equal(session.entry(),bus)
    }
    assert.ok(session.interact() && session.passenger && follow.passenger)
    assert.equal(session.subject,bus)
    for(let i=0;i<230;i++) tick()
    assert.ok(bus.speed>0 && follow.camera.position.y>9 && !session.exitPoint())
    assert.ok(session.interact() && session.exitRequested)
    for(let i=0;i<700&&session.passenger;i++) tick()
    assert.ok(!session.passenger && !follow.passenger && bus.accessible)
    assert.equal(bus.stop,edges[1-j])
    const {x,y,z}=session.player.position
    const [s,d]=platform.local([x,y,z])
    assert.ok(y===.16 && s>30 && s<80 && Math.abs(d)<1.69 && Math.sign(d)===Math.sign(bus.stop.d))
    assert.ok(world.clearBox(x,z,0,.31,.31,1.82,null,y))
  }
})

test('Perron, Querungen und Terrassenstufen sind ohne Sprung begehbar',()=>{
  const world=setup()
  function walk(a,b,y=0) {
    const player=new Player(),yaw=Math.atan2(a[0]-b[0],a[1]-b[1])
    player.reset({x:a[0],z:a[1],y,yaw})
    const heights=new Set(),distance=Math.hypot(a[0]-b[0],a[1]-b[1])
    for(let i=0;i<distance*9+2;i++) {
      player.update(1/30,{axes:()=>({forward:1,right:0})},yaw,world)
      if(player.grounded) heights.add(player.position.y)
    }
    assert.ok(Math.hypot(player.position.x-b[0],player.position.z-b[1])<.3,String([...a,...b,...heights]))
    return heights
  }
  for(const s of [21,88]) walk(main.at(s,-6),main.at(s,16))
  for(const side of [-1,1]) walk(platform.point(55+side*33,1.1),platform.point(55,1.1))
  const a=frame.point(56,38),b=frame.point(56,14)
  for(const heights of [walk(a,b),walk(b,a)])
    for(const y of [.16,.32,.48,.64]) assert.ok(heights.has(y),String([...heights]))
  assert.equal(world.clearBox(...frame.point(42,32.8),0,.31,.31,1.82),false)
})

test('Schleppkurven bleiben auf dem Asphalt und frei von Perron und Randsteinen',()=>{
  const world=setup(),route=baerenRoute(kreisel)
  const surfaces=new Set([...index.cells.values()].flatMap(c=>c.emmishofenPlots))
  const lanes=[...surfaces].filter(p=>p.roadway && ['#686764','#696865','#73716d'].includes(p.color))
  for(let d=0;d<route.length;d+=.1) {
    const {x,z,yaw}=route.pose(d),c=Math.cos(yaw),s=Math.sin(yaw)
    assert.ok(world.clearBox(x,z,yaw,1.26,6,3.24),String(d))
    for(const u of [-1.26,1.26]) for(const v of [-6,0,6]) {
      assert.ok(lanes.some(({p})=>contains(p,x+u*c+v*s,z-u*s+v*c)),String([d,u,v]))
    }
  }
})

test('Perron und Park sind im HUD lokal begrenzt und die Kieswege bleiben durchgängig',()=>{
  assert.equal(kreisel.location(...platform.point(55,0)),'Bärenplatz')
  assert.equal(kreisel.location(...frame.point(57,53)),'Dreispitz')
  assert.equal(kreisel.location(0,0),undefined)
  const world=setup()
  for(const path of [
    [[21,13],[22.3,23.6],[22.8,33.3],[26.6,36.3],[57.4,38.9],[86.1,39.3],[96,39.6]],
    [[86.1,39.3],[76.6,79.9],[70.6,80.1],[70.1,86.4],[36.5,85.7],[27.7,44.5]],
    [[50,113],[50,129],[53,143],[55,152],[55,165]],
    [[57.4,38.9],[57,47.6]]
  ]) {
    for(let i=1;i<path.length;i++) {
      const segment=elevation(frame.point(...path[i-1]),frame.point(...path[i]))
      for(let t=0;t<segment.length;t+=.2)
        assert.ok(world.clearBox(...segment.point(t,0),0,.32,.32,1.82),String([path[i-1],t]))
    }
  }
})
