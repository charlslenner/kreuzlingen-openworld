import test from 'node:test'
import assert from 'node:assert/strict'
import { Group,Vector3,PerspectiveCamera } from 'three'
import { createEgelsee } from '../src/egelsee.js'
import { EGELSEE,egelseeLocal,egelseeWorld,fromFamily,toFamily,egelseeFootprints,egelseeBoundary,egelseeCuts } from '../src/egelseeSite.js'
import { poolAt,egelseeFloor,inPassage,inFamily } from '../src/egelseeLevels.js'
import { centre,project,country,buildings } from '../src/area.js'
import { WORLD,SWIM } from '../src/config.js'
import { terrain } from '../src/terrain.js'
import { CollisionWorld,contains } from '../src/collision.js'
import { Player } from '../src/player.js'
import { FollowCamera } from '../src/camera.js'
import { GameAudio } from '../src/audio.js'
import { ChunkManager } from '../src/chunks.js'
import { point } from './houseAccess.js'

const radius=(x,z)=>Math.hypot(x-centre[0],z-centre[1])
const f=fromFamily

function visit(hz=60,withMap=false) {
  const scene=new Group(),world=new CollisionWorld(),player=new Player()
  const chunks=withMap?new ChunkManager(scene,world):null
  const house=createEgelsee(scene,world,()=>({ready:Promise.resolve(),update(){},dispose(){}}))
  const axes={right:0,forward:0,running:false}
  const input={axes:()=>axes}
  const session={player,subject:player,vehicles:[],input}
  let yaw
  function tick(n=1) {
    for(let i=0;i<n;i++) {
      house.update(1/hz,session)
      player.update(1/hz,input,yaw,world)
    }
  }
  function place(a,b,h,angle=0) {
    const [x,z]=egelseeWorld(a,b)
    yaw=angle+EGELSEE.yaw
    player.reset({x,z,y:h==null?0:h+EGELSEE.y-terrain(x,z),yaw})
    axes.forward=0
    chunks?.plan(player.position)
    house.update(0,session)
  }
  const pos=()=>[...egelseeLocal(player.position.x,player.position.z),player.worldY-EGELSEE.y]
  function walk(a,b) {
    let blocked=0
    for(let i=0;i<50*hz;i++) {
      const [x,z]=pos(),dx=a-x,dz=b-z,d=Math.hypot(dx,dz)
      if(d<.05) {
        axes.forward=0
        tick(Math.ceil(hz*.5))
        return
      }
      yaw=EGELSEE.yaw+Math.atan2(-dx,-dz)
      axes.forward=Math.min(1,d*(player.swimming?1.6:3.1))
      tick()
      if(player.speed<.012) {
        if(++blocked>hz/3) break
      } else blocked=0
    }
    assert.fail('Weg zu '+[a,b]+' gesperrt bei '+pos()+' · '+house.location+' · '+house.action?.label)
  }
  function open(label) {
    assert.equal(house.action?.label,label+' öffnen',pos().join(','))
    assert.ok(house.interact())
    tick(hz)
  }
  function height(y) {
    assert.ok(Math.abs(pos()[2]-y)<.059,'Höhe '+pos()+' statt '+y)
  }
  function dispose() {
    house.dispose()
    chunks?.dispose()
    assert.equal(world.cells.size,0)
  }
  return {tick,place,pos,walk,open,height,dispose,house,player,world,axes,input,session}
}

test('Egelsee · Lage, Gebäudeteile und ausschliesslich lokaler Fusszugang',()=>{
  assert.deepEqual(egelseeWorld(0,0),project([864.45,574.25]))
  assert.equal(WORLD.radius,1000)
  const entrance=egelseeWorld(3.22,-6.27)
  assert.equal(Math.round(radius(...entrance)),1041)
  assert.ok(country.containsDisc(...entrance,3))
  assert.match(egelseeBoundary(...egelseeWorld(-40,-45),true),/zu Fuss/)
  assert.equal(egelseeBoundary(...egelseeWorld(-40,-45),false),'')
  assert.match(egelseeBoundary(...egelseeWorld(-39,-21),false),/Hauptstrasse/)
  for(const p of egelseeFootprints)
    assert.ok(!buildings.some(h=>String(h.p)===String(p.map(project))))
  assert.ok(buildings.some(h=>String(h.p[0])===String(project([836.74,619.06]))))
  const world=new CollisionWorld()
  for(const [x,z] of [[4,-44],[6,-26],[12,15],[-12,42],f(14,-6),f(13,31)].map(p=>egelseeWorld(...p))) {
    assert.ok(!world.clearBox(x,z,0,.4,.75,1.5))
    const v=new Vector3(x,0,z)
    world.resolve(v,0,new Vector3())
    assert.ok(Math.hypot(v.x-x,v.z-z)<.001)
  }
  for(const [a,b] of [[1,0],[0,1],[-1,0],[0,-1]]) {
    const p=new Vector3(centre[0]+a*1050,0,centre[1]+b*1050)
    world.resolve(p,0,new Vector3())
    assert.equal(Math.round(radius(p.x,p.z)),1000)
  }
})

test('Egelsee · im Glasgang, im Bistro und in beiden Hallen bleibt das Gelände unter den Platten',()=>{
  for(const [left,right,top,bottom,inside,transform] of [
    [-14,28,-14,36,()=>true],[-36,-10,36,76,inPassage],[-7,36,-18,38,inFamily,f]
  ]) {
    for(let x=left+.125;x<right;x+=.25) for(let z=top+.125;z<bottom;z+=.25) {
      if(!inside(x,z)) continue
      const p=egelseeWorld(...(transform?transform(x,z):[x,z]))
      if(egelseeCuts.some(q=>contains(q,...p))) continue
      const floor=egelseeFloor(...p,EGELSEE.y-terrain(...p))
      assert.ok(floor>.02,'Gelände über Boden bei '+[x,z,floor])
    }
  }
})

test('Egelsee · an der örtlichen Grenze gleiten und nur beim Fussweg den Kreis verlassen',()=>{
  const {place,tick,world,pos,axes,player,dispose}=visit(60,true)
  place(-23.8,-49.8,undefined,-Math.PI/4)
  axes.forward=1
  axes.running=true
  tick(120)
  const [x,z]=pos()
  assert.ok(x>-13 && x< -11)
  assert.ok(Math.abs(z+51)<1e-6)
  assert.match(egelseeBoundary(player.position.x,player.position.z,false),/Eingang/)
  place(-21.1,-40,undefined,Math.PI)
  axes.forward=1
  tick(60)
  assert.ok(Math.abs(pos()[1]+37)<1e-6)
  // Die Einmündung der Nebenstrasse und der rechte Rand des Vorplatzes
  // dürfen keinen weiteren Zugang ins unbespielbare Quartier schaffen.
  place(10,-46,undefined,-Math.PI/2)
  axes.forward=1
  tick(60)
  assert.ok(Math.abs(pos()[0]-12)<1e-6)
  for(const [u,v] of [[-42,1],[-42,21],[-42,-55]]) {
    const [a,b]=egelseeWorld(u,v)
    const p=new Vector3(a,0,b)
    for(let i=0;i<190;i++) {
      p.x+=Math.cos(EGELSEE.yaw)*.045
      p.z-=Math.sin(EGELSEE.yaw)*.045
      world.resolve(p,p.y,new Vector3())
    }
    assert.ok(radius(p.x,p.z)<=WORLD.radius+.001)
  }
  dispose()
})

for(const hz of [30,60,120]) test('Egelsee · von der Hauptstrasse durch beide Hallen und zurück bei '+hz+' Hz',()=>{
  const {place,walk,open,height,player,dispose}=visit(hz,hz===60)
  place(-47,-45)
  assert.ok(radius(player.position.x,player.position.z)<1000)
  walk(7,-45)
  walk(7,-6.27)
  walk(4.36,-6.27)
  open('Eingang')
  walk(-10.91,-6.32)
  height(3.8)
  walk(-10.91,-13.05)
  height(0)
  walk(-8.5,-13.05)
  walk(-8.5,-5.38)
  walk(1,-5.38)
  walk(1,-4.22)
  open('Glastür')
  walk(1,-1.67)
  walk(-1.66,-1.67)
  walk(-1.66,13)
  walk(12,13)
  assert.ok(player.swimming && !player.grounded)
  assert.equal(player.water.name,'Sportbecken')
  height(-.046-SWIM.draft)
  walk(12,34.52)
  assert.ok(!player.swimming && player.grounded)
  height(0)
  walk(-12,34.52)
  walk(-12,35.15)
  open('Verbindungsgang')
  walk(-12,49)
  walk(-12,55.7)
  walk(-20.8,56.89)
  walk(-20.8,71.7)
  walk(...f(-.55,-18.49))
  open('Familienbad')
  walk(...f(-.55,-15.68))
  walk(...f(1.84,-15.68))
  walk(...f(1.84,-7.3))
  assert.ok(player.swimming)
  assert.equal(player.water.name,'Familienbecken')
  walk(...f(1.84,1.65))
  height(0)
  assert.ok(!player.swimming)
  walk(...f(1.84,-15.68))
  walk(...f(-.55,-15.68))
  walk(...f(-.55,-18.49))
  walk(-20.8,71.7)
  walk(-20.8,56.89)
  walk(-12,55.7)
  walk(-12,34.52)
  walk(-1.77,34.52)
  walk(-1.77,1.36)
  walk(-9.6,1.36)
  height(3.8)
  open('Galerie')
  walk(-9.6,-1.86)
  walk(-6.2,-1.86)
  walk(-6.2,-6.27)
  walk(7,-6.27)
  walk(7,-45)
  walk(-47,-45)
  assert.ok(radius(player.position.x,player.position.z)<WORLD.radius)
  dispose()
})

test('Egelsee · aus dem Sportbad durch die zweite Garderobentür und die Empfangstreppe hinauf',()=>{
  const {walk,place,open,height,house,tick,session,dispose}=visit(60,true)
  place(12,-1.68,0)
  open('Glastür')
  walk(12,-4.22)
  // Zur eben durchquerten Tür zurückschauen, dann wieder vorwärts.
  session.follow={yaw:EGELSEE.yaw+Math.PI}
  tick()
  assert.equal(house.action?.label,'Glastür schliessen')
  assert.ok(house.interact())
  tick(60)
  assert.equal(house.action?.label,'Glastür öffnen')
  session.follow=null
  walk(12,-5.38)
  walk(-8.53,-5.38)
  walk(-8.53,-13.2)
  walk(-10.91,-13.2)
  height(0)
  walk(-10.91,-9.825)
  height(1.90)
  walk(-10.91,-6.27)
  height(3.8)
  walk(2.21,-6.27)
  open('Eingang')
  walk(7,-6.27)
  assert.equal(house.location,'Bad Egelsee · Eingang')
  assert.equal(house.inside,false)
  height(3.8)
  dispose()
})

test('Egelsee · Wasserlinie, Sprungbucht, flache Stufen und abgerundete Ränder',()=>{
  assert.equal(poolAt(12,2).level,-.046)
  assert.equal(poolAt(...f(4,-12)).depth,3.5)
  assert.equal(poolAt(...f(15,-12)),undefined)
  assert.equal(poolAt(...f(24.97,-10.99)),undefined)
  assert.equal(poolAt(...f(6,8)).depth,.4)
  assert.ok(poolAt(...f(16,8)).depth<.36)
  assert.ok(poolAt(...f(26,8)).depth>1.06)
  assert.equal(poolAt(...f(26,2)),undefined)
  assert.equal(poolAt(-.01,10),undefined)
  const {walk,place,player,dispose}=visit()
  place(...f(4.3,5.31),0)
  walk(...f(4.3,8))
  assert.equal(player.water.name,'Planschbecken')
  assert.ok(!player.swimming && player.grounded)
  walk(...f(4.3,5.31))
  place(...f(14.3,8.7),0)
  walk(...f(16,8.7))
  assert.ok(!player.swimming && player.grounded)
  walk(...f(25.6,8.7))
  assert.equal(player.water.name,'Erlebnisbecken')
  assert.ok(player.swimming)
  walk(...f(14.3,8.7))
  assert.ok(!player.swimming && player.grounded)
  dispose()
})

test('Egelsee · alle Türblätter beidseitig bedienen, Durchgang schützen, Ortswechsel und Reset',()=>{
  const {house,world,place,session,dispose}=visit()
  place(4.1,-6.26,3.8)
  const doors=()=>new Set([...world.cells.values()].flat().map(b=>b.owner).filter(Boolean))
  const leaves=doors()
  assert.equal(leaves.size,18)
  for(const door of leaves) for(const side of [-1,1]) {
    const p=point(door,door.width/2,side*.57)
    place(p.x,p.z,p.y,p.yaw)
    assert.equal(house.action?.label,door.name+' öffnen',[door.name,side,p.x,p.z].join())
  }
  place(4.1,-6.26,3.8,Math.PI/2)
  assert.ok(house.interact())
  house.update(1,session)
  const wings=[...leaves].filter(d=>d.name==='Eingang')
  assert.ok(wings.length===2 && wings.every(d=>d.amount===1))
  place(3.22,-6.25,3.8,Math.PI/2)
  assert.ok(house.interact())
  house.update(1,session)
  assert.ok(wings.every(d=>d.blocked && d.amount>.2))
  place(4.1,-6.26,3.8,Math.PI/2)
  house.update(1,session)
  assert.ok(wings.every(d=>!d.blocked && !d.amount))
  assert.ok(house.interact())
  house.update(1,session)
  playerAway()
  place(4.1,-6.26,3.8,Math.PI/2)
  assert.equal(doors().size,leaves.size)
  assert.equal(house.action.label,'Eingang schliessen')
  house.reset()
  house.update(0,session)
  assert.equal(house.action.label,'Eingang öffnen')
  dispose()
  function playerAway() {
    session.player.position.set(0,0,0)
    house.update(.1,session)
    assert.equal(world.cells.size,0)
  }
})

test('Egelsee · durch die Nebenräume, das Dampfbad und den Schulzugang gehen',()=>{
  const {place,walk,open,height,dispose}=visit(60,true)
  place(-2.09,-.78,0,Math.PI/2)
  open('Geräteraum')
  walk(-7.2,-.78)
  walk(-2.09,-.78)
  place(-2.09,26.86,0,Math.PI/2)
  open('Rettungsraum')
  walk(-7.2,26.86)
  walk(-2.09,26.86)
  place(-12.07,24.48,3.8,Math.PI)
  open('Theorieraum')
  walk(-12.07,33.49)
  height(3.8)
  walk(-12.07,24.48)
  place(-23.09,63.51,0,Math.PI/2)
  open('Dampfbad')
  walk(-26.5,63.51)
  walk(-23.09,63.51)
  place(...f(2.73,-16.02),0,Math.PI/18)
  open('Nebenraum')
  walk(...f(2.73,-19.1))
  walk(...f(2.73,-16.02))
  place(...f(6.66,13.94),0)
  walk(...f(6.66,16.74))
  height(.72)
  walk(...f(34.59,16.74))
  walk(...f(34.59,19.46))
  walk(...f(34.76,19.46))
  open('Schulzugang')
  walk(...f(38.1,19.46))
  walk(...f(34.63,19.46))
  height(.72)
  walk(...f(34.63,12.35))
  walk(...f(27.94,12.35))
  height(0)
  dispose()
})

for(const hz of [30,60,120]) test('Egelsee · vom Sprungpodest ins Wasser, treiben, beschleunigen und aussteigen bei '+hz+' Hz',()=>{
  const {player,world,axes,input,tick,place,pos,walk,height,dispose}=visit(hz)
  const camera=new PerspectiveCamera(65,2,.06,500)
  const follow=new FollowCamera(camera,world)
  const water=EGELSEE.y+.179
  for(const [x,h] of [[3.96,1.579],[7.02,1.179]]) {
    place(...f(x,-17.22),0,Math.PI+Math.PI/18)
    axes.forward=1
    for(let i=0;i<2*hz && toFamily(...pos())[1]<-14.17;i++) tick()
    height(h)
    input.jump=true
    tick()
    assert.ok(player.jumped)
    follow.reset(player)
    follow.pitch=follow.targetPitch=-.6
    let peak=0
    for(let i=0;i<hz*2;i++) {
      tick()
      peak=Math.max(peak,pos()[2]-h)
      follow.update(1/hz,player,true,false)
      if(player.water) assert.ok(camera.position.y>water+.07)
      assert.ok(player.worldY>=water-SWIM.draft-1e-6)
    }
    assert.ok(peak>1)
    assert.ok(player.swimming && player.swimPace>.93)
    axes.forward=0
    tick(hz*3)
    const steps=player.steps
    const rest=pos()
    input.jump=true
    tick(hz*30)
    assert.ok(!player.jumped && player.swimming && !player.grounded && player.swimPace<.001)
    assert.equal(player.steps,steps)
    assert.ok(rest.every((n,i)=>Math.abs(n-pos()[i])<.0001))
    height(.179-SWIM.draft)
    axes.forward=1
    tick(hz)
    assert.ok(Math.abs(player.speed-SWIM.speed)<.02)
    axes.running=true
    tick(hz)
    assert.ok(Math.abs(player.speed-SWIM.fast)<.02)
    axes.running=false
    walk(...f(x,.85))
    height(0)
    assert.ok(player.grounded && !player.water && !player.swimming)
  }
  dispose()
})

test('Egelsee · Wassereintritt und Armzüge ohne doppelte Schritt- oder Landegeräusche',()=>{
  let sounds=0,steps=0
  const audio={ctx:{currentTime:0},shot:()=>sounds++,footstep:()=>steps++,airborne:true}
  const player={water:{},grounded:false,swimming:true,speed:1.5,swimPhase:5,steps:1}
  const update=()=>GameAudio.prototype.actorSounds.call(audio,player,{})
  update()
  const splash=sounds
  assert.ok(splash>0)
  update()
  assert.equal(sounds,splash)
  player.swimPhase=.1
  update()
  assert.equal(sounds,2*splash)
  player.speed=0
  player.swimPhase=0
  update()
  assert.equal(sounds,2*splash)
  Object.assign(player,{water:null,grounded:true,swimming:false})
  update()
  assert.equal(steps,0)
  player.steps++
  update()
  assert.equal(steps,1)
})
