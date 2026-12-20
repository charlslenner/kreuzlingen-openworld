import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera } from 'three'
import { kreisel } from '../src/area.js'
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
function setup() {
  const world=new CollisionWorld()
  for(const cell of index.cells.values())
    if(Math.hypot(cell.left-kreisel.fountain.x,cell.top-kreisel.fountain.z)<225)
      registerObstacles(cell,world)
  return world
}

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
