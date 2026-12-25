import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { buildings, country, centre, roads, trees, project, emmishofen, kreisel } from '../src/area.js'
import { terrain, datum, worldY } from '../src/terrain.js'
import { groundGeometry } from '../src/terrainMesh.js'
import { createIndex } from '../src/spatial.js'
import { CollisionWorld } from '../src/collision.js'
import { BODY, Player } from '../src/player.js'
import { BUS, CAR, SCOOTER, WORLD } from '../src/config.js'
import { Car } from '../src/car.js'
import { Scooter, VEHICLE_STATE } from '../src/scooter.js'
import { PostBus } from '../src/postBus.js'
import { baerenBuses } from '../src/baerenBus.js'
import { floorHeight } from '../src/roadSurface.js'
import { bridgeRoads, deckOffset } from '../src/bridges.js'
import { frame, entry, exit } from '../src/underpass.js'
import { neighbourhood } from '../src/neighbourhood.js'
import { conform } from '../src/conform.js'
import { NpcHealth } from '../src/combat.js'

const index=createIndex()
const ch=(x,z)=>country.inside(x,z)||country.nearest(x,z).d<.0002
const walk={axes:()=>({forward:1,right:0,running:true})}
const gas={gas:true,steer:0}

test('LV95, LN02 und Achsendrehung stimmen mit Kontrollpunkten aus den XYZ-Kacheln überein',()=>{
  assert.equal(datum,406.892)
  assert.equal(terrain(0,0),0)
  assert.ok(Math.abs(terrain(...centre)+datum-406.649)<.3)
  for(const [point,y] of [[[-555.79,-443.48],402.7],[[-565.13,822.4],455.6],[[47.96,-82.98],405.1]])
    assert.ok(Math.abs(terrain(...project(point))+datum-y)<1.1,point.join())
  for(const [s,h] of [[0,403.05],[50,400.72],[80,398.75],[200,398.2],[250,400.14],[280,400.56]]) {
    const f=frame(s)
    assert.ok(Math.abs(worldY(f)+datum-h)<.14)
  }
  for(const house of buildings) if(house.site?.groundCut) {
    const ys=house.site.groundCut.map(q=>terrain(...q))
    assert.ok(Math.max(...ys)-Math.min(...ys)<.02)
  }
  for(let i=entry;i<=exit;i++) {
    const f=frame(i)
    assert.ok(Math.abs(datum+terrain(f.x,f.z)-402.93)<.12)
    assert.equal(floorHeight(f.x,f.z,0)-floorHeight(f.x,f.z,f.y),5.9)
  }
})

test('2-m-Netz und Fahrfläche teilen Diagonalen, Kanten und LOD-Anschlüsse',()=>{
  const {chunk:n}=WORLD
  const cell=index.cell(3,-4),other=index.cell(4,-4)
  const mesh=groundGeometry(cell),far=groundGeometry(other,2)
  assert.ok(far.index.count<mesh.index.count/2)
  const points=(g,c)=>{
    const v=g.attributes.position
    return Array.from({length:v.count},(_,i)=>[c.left+n/2+v.getX(i),c.top+n/2-v.getY(i),v.getZ(i)])
  }
  const all=points(mesh,cell)
  for(let i=0;i<mesh.index.count;i+=3) {
    const p=[0,1,2].map(j=>all[mesh.index.getX(i+j)])
    const [x,z,y]=[0,1,2].map(k=>(p[0][k]+p[1][k]+p[2][k])/3)
    assert.ok(Math.abs(y-terrain(x,z))<1e-5)
  }
  const edge=pts=>pts.filter(q=>q[0]===other.left).sort((a,b)=>a[1]-b[1])
  assert.equal(edge(all).length,33)
  assert.deepEqual(edge(all),edge(points(far,other)))
  mesh.dispose()
  far.dispose()
})

test('Die physischen Grundrisse und Achsen bleiben schweizerisch, der Boden geht durch',()=>{
  assert.ok(country.safeRadius>568 && country.safeRadius<570)
  for(const q of [[0,-850],[395,-440],[700,-500],[790,-355]]) assert.ok(country.inside(...project(q)),String(q))
  for(const q of [[0,-870],[370,-450],[700,-560],[790,-390]]) assert.ok(!country.inside(...project(q)),String(q))
  for(const p of trees) assert.ok(ch(...p))
  for(const {p} of [...buildings,...roads]) for(let i=0;i<p.length;i++) {
    const [x,z]=p[i],[u,v]=p[(i+1)%p.length]
    assert.ok(ch(x,z)&&ch((x+u)/2,(z+v)/2),[x,z].join())
  }
  let tiles=0,swiss=0,german=0,overhang=0
  for(let i=-17;i<=16;i++) for(let j=-17;j<=16;j++) {
    const c=index.cell(i,j),{left:x,top:z}=c
    if(!country.nearby(x,z,x+64,z+64).length) continue
    const g=groundGeometry(c,2),v=g.attributes.position
    for(let k=0;k<v.count;k++) {
      const u=x+32+v.getX(k),w=z+32-v.getY(k)
      assert.ok(Math.abs(terrain(u,w)-v.getZ(k))<1e-4)
      if(ch(u,w)) swiss++
      else german++
    }
    // Ohne eine echte Unterführung muss jeder Quadratmeter Boden
    // einmal vorkommen, auch wenn die Landesgrenze die Kachel teilt.
    if(!c.trench && !c.cuts.length && !c.sites.length) {
      let area=0
      for(let k=0;k<g.index.count;k+=3) {
        const [a,b,d]=[0,1,2].map(i=>g.index.getX(k+i))
        area+=((v.getX(b)-v.getX(a))*(v.getY(d)-v.getY(a))-
          (v.getY(b)-v.getY(a))*(v.getX(d)-v.getX(a)))/2
      }
      assert.ok(Math.abs(area-64**2)<.001,c.key)
    }
    if(v.count) tiles++
    g.dispose()
    const work=neighbourhood(c,1)
    let result
    do result=work.next()
    while(!result.done)
    const batch=result.value,mesh=batch.flush(new Scene())
    if(!mesh) continue
    conform(mesh,batch.anchors)
    const pos=mesh.geometry.attributes.position
    assert.ok(pos.array.every(Number.isFinite))
    for(let k=0;k<pos.count;k++) if(!ch(pos.getX(k),pos.getZ(k))) overhang++
    mesh.geometry.dispose()
  }
  assert.ok(tiles>20 && swiss>1000 && german>1000 && overhang>1000)
})

test('Zollgrenze stoppt Sprint, Flucht, Auto mit 100 km/h und Motorrad mit 90 km/h',()=>{
  const world=new CollisionWorld(),[x,z]=emmishofen.at(596)
  const {dx,dz}=emmishofen.frame(596),yaw=Math.atan2(-dx,-dz)
  const player=new Player()
  player.reset({x,z,yaw})
  const car=new Car()
  car.position.set(x,0,z)
  car.yaw=yaw
  car.speed=CAR.topSpeed
  const bike=new Scooter(world,{x,z,yaw:yaw+Math.PI},{})
  bike.setState(VEHICLE_STATE.PARKED,VEHICLE_STATE.PLAYER_DRIVING)
  bike.speed=SCOOTER.playerTopSpeed
  const npc=new NpcHealth({x,z,yaw,phase:0,gait:0},{x,z,yaw})
  for(let i=0;i<180;i++) {
    player.update(.05,walk,yaw,world)
    car.update(.05,gas,world)
    bike.update(.05,gas)
    npc.move(.05,yaw+Math.PI,4,world)
    assert.ok(country.containsDisc(player.position.x,player.position.z,BODY))
    assert.ok(country.fits(npc.pose.x,npc.pose.z,0,.25,.25))
    for(const [u,v] of car.footprint()) assert.ok(ch(u,v))
    // Während der Spielerfahrt ist der parkierte Kollisionskörper ausgetragen.
    assert.ok(country.fits(bike.x,bike.z,bike.yaw,SCOOTER.halfWidth,SCOOTER.halfLength))
  }
  assert.equal(car.speed,0)
  assert.equal(bike.speed,0)
  assert.ok(country.nearest(player.position.x,player.position.z).d<.4)
  assert.ok(country.nearest(car.position.x,car.position.z).d<2.65)
})

test('Fussweg am Hang folgt dem Gelände, Sprung bleibt im Raum ballistisch',()=>{
  const world=new CollisionWorld(),p=new Player()
  const [x,z]=kreisel.platform.point(32,0),[u,v]=kreisel.platform.point(78,0)
  const yaw=Math.atan2(x-u,z-v)
  p.reset({x,z,yaw})
  const y=p.worldY
  for(let i=0;i<200;i++) {
    p.update(1/60,walk,yaw,world)
    assert.ok(p.grounded)
  }
  assert.ok(p.worldY-y>.4)
  const from=p.worldY
  for(let i=0;i<20;i++) p.update(1/60,{...walk,jump:i===0},yaw,world)
  assert.ok(Math.abs(p.worldY-from-(6.25/3-16.5*40*41/(2*120**2)))<1e-6)
  for(let i=0;i<35;i++) p.update(1/60,walk,yaw,world)
  assert.ok(p.grounded)
})

test('Brücke über der unteren Strasse trägt den Sportwagen in beiden Richtungen',()=>{
  const {p}=Array.from(bridgeRoads).find(r=>r.kind==='secondary')
  const world=new CollisionWorld()
  for(const [[x,z],[a,b]] of [p,p.slice().reverse()]) {
    const d=Math.hypot(a-x,b-z),dx=(a-x)/d,dz=(b-z)/d
    const mid=[(a+x)/2,(b+z)/2],deck=deckOffset(...mid)
    assert.ok(deck>5)
    assert.ok(world.clearBox(...mid,0,1,2,3.5))
    assert.ok(!world.clearBox(...mid,0,1,2,deck))
    assert.ok(world.clearBox(...mid,0,1,2,3.5,null,deck))
    const car=new Car()
    car.position.set(x-dx,0,z-dz)
    car.yaw=Math.atan2(-dx,-dz)
    let passed=false
    for(let i=0;i<650;i++) {
      car.update(1/60,{...gas,gas:car.speed<9},world)
      const t=(car.position.x-x)*dx+(car.position.z-z)*dz
      if(t>2 && t<d-2) assert.ok(Math.abs(worldY(car.position)+datum-402.4)<.45)
      if(t>d+1) { passed=true; break }
    }
    assert.ok(passed)
  }
})

test('Postauto und beide Stadtbusse folgen den Steigungen und bleiben in der Schweiz',()=>{
  const world=new CollisionWorld()
  const buses=[new PostBus(world),...baerenBuses(world,kreisel)]
  for(const bus of buses) {
    let pitch=0,low=Infinity,high=-Infinity
    for(let d=0;d<bus.route.length;d+=.5) {
      bus.distance=d
      bus.place()
      const {x,z,yaw}=bus.pose
      assert.ok(country.fits(x,z,yaw,BUS.halfWidth,BUS.halfLength))
      assert.ok(Math.abs(bus.contact-terrain(x,z))<.45,[x,z].join())
      assert.ok(Math.abs(bus.bank)<.08,'Querneigung bei '+[x,z])
      pitch=Math.max(pitch,Math.abs(bus.pitch))
      low=Math.min(low,bus.contact)
      high=Math.max(high,bus.contact)
    }
    assert.ok(pitch>.01 && pitch<.16 && high-low>1)
  }
})
