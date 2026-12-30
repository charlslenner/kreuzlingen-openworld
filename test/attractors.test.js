import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera } from 'three'
import { Attractors } from '../src/attractors.js'
import { Interactions } from '../src/interactions.js'
import { INTERACTION as cfg } from '../src/interactionConfig.js'
import { outdoorTargets, vehicleTarget } from '../src/interactionTargets.js'
import { terrain, worldY } from '../src/terrain.js'
import { CollisionWorld } from '../src/collision.js'
import { Player } from '../src/player.js'
import { Car } from '../src/car.js'
import { FLEET_SPECS } from '../src/config.js'
import { Session } from '../src/session.js'
import { FollowCamera } from '../src/camera.js'
import { createIndex } from '../src/spatial.js'
import { registerObstacles } from '../src/neighbourhood.js'
import { shopColliders } from '../src/shopLayout.js'

function setup() {
  const player=new Player(),world=new CollisionWorld(),input={axes:()=>({})}
  const follow=new FollowCamera(new PerspectiveCamera(),world)
  const session={player,world,follow,input,people:{obstacles:[]}}
  const sys=new Interactions(session)
  return {player,world,sys,session,follow,input}
}
function approach(q,d=0) {
  const {access:a,yaw}=q
  return {x:a.x-d*Math.sin(yaw),z:a.z-d*Math.cos(yaw),y:a.y-terrain(a.x,a.z),yaw:yaw+Math.PI}
}
const tick=(s,p,hz,n)=>{for(let i=0;i<n;i++){s.tick(1/hz);s.advance(p,1/hz)}}
const sample={id:'sitz',kind:'Probe',slots:[{x:0,y:.46,z:1,yaw:0,access:{x:0,z:.35,y:0}}]}

test('Anmelden, Ankunft, Entfernung und Ablauf hinterlassen weder Plätze noch Inhaber',()=>{
  const sys=new Attractors(),p={},q={}
  const obj=sys.register(sample),seat=obj.slots[0]
  assert.equal(sys.register(sample),obj)
  assert.equal(sys.near({x:0,z:0},1).length,1)
  assert.ok(sys.reserve(p,seat))
  assert.ok(!sys.reserve(p,seat) && !sys.reserve(q,seat) && !sys.arrive(q))
  sys.tick(0)
  assert.equal(sys.near({x:0,z:0},1).length,0)
  sys.tick(cfg.lease+.01)
  assert.equal(sys.claims.size,0)
  assert.ok(sys.reserve(q,seat))
  assert.ok(sys.arrive(q))
  assert.equal(sys.arrive(q),false)
  sys.remove(sample.id)
  assert.ok(!sys.reserve(q,seat))
  assert.equal(sys.users.size+sys.claims.size+sys.cells.size+sys.objects.size,0)
})

test('Alle festen Aussenziele passen zur geladenen Welt, einschliesslich Treppen und 4 × 3 Perronplätzen',()=>{
  const {sys,world,player,follow}=setup(),index=createIndex()
  const loaded=new Set(),out=[]
  outdoorTargets(o=>out.push(o))
  shopColliders(world)
  let count=0,platform=0
  for(const o of out) for(const q of sys.objects.get(o.id).slots) {
    const {x,z}=q.access
    for(let i=Math.floor(x/64)-1;i<=Math.floor(x/64)+1;i++)
      for(let j=Math.floor(z/64)-1;j<=Math.floor(z/64)+1;j++) {
        const cell=index.cell(i,j)
        if(!loaded.has(cell)) registerObstacles(cell,world)
        loaded.add(cell)
      }
    player.reset(approach(q))
    follow.yaw=player.yaw=q.mode==='rail'?q.yaw:Math.atan2(x-q.x,z-q.z)
    sys.selected=null
    assert.equal(sys.choice(null,true)?.id,q.id,q.id)
    assert.ok(sys.start(player,q),q.id)
    tick(sys,player,30,150)
    assert.equal(player.interaction?.progress,1,q.id)
    assert.ok(Math.abs(player.worldY+player.interaction.height-q.y)<.001,q.id)
    sys.stop(player)
    tick(sys,player,30,120)
    assert.equal(sys.claims.size,0,q.id)
    if(q.kind==='Bärenplatz') {
      platform++
      assert.equal(player.position.y,.16)
    }
    count++
  }
  assert.equal(platform,12)
  assert.equal(count,161)
})

test('Drei gleichzeitige Ankünfte, gleiche Platzwahl, volle Bank und erneutes Laden',()=>{
  const {sys,player,session}=setup()
  const o=sys.objects.get('baeren-52'),[a,b,c]=o.slots
  let loaded=true
  sys.chunks={ready:()=>loaded}
  player.reset(approach(b))
  const guests=[approach(a),approach(c)]
  session.people.obstacles=guests
  assert.ok(sys.start(guests[0],a,18))
  assert.ok(!sys.start(player,a))
  assert.ok(sys.start(player,b))
  assert.ok(sys.start(guests[1],c,20))
  const actors=[...guests,player]
  for(let i=0;i<160;i++) {
    sys.tick(1/60)
    for(const p of actors) sys.advance(p,1/60)
  }
  assert.ok(actors.every(p=>p.interaction.phase==='SEATED'))
  assert.equal(sys.busyNear(b,1),3)
  assert.equal(sys.near(b,1).length,0)
  loaded=false
  sys.tick(0)
  assert.equal(sys.register(o),o)
  loaded=true
  assert.ok([...sys.claims.values()].every(claim=>claim.occupied))
  sys.reset()
  assert.equal(sys.near(b,1.4).length,3)
  loaded=false
  assert.equal(sys.start(player,b),false)
  assert.ok(!actors.some(p=>p.interaction))
})

test('Glas, fremdes Geschoss, geschlossene Türen, besetzter und nachträglich versperrter Zugang',()=>{
  const {player,sys,world,session}=setup()
  const q=sys.register(sample).slots[0]
  player.reset(approach(q,1.15))
  const remove=world.box(0,-.31,2,.012,2)
  assert.ok(!sys.start(player,q))
  remove()
  player.position.y=3.4
  assert.ok(!sys.start(player,q))
  player.position.y=0
  session.people.obstacles.push(approach(q))
  assert.ok(!sys.start(player,q))
  session.people.obstacles.length=0
  session.house={action:{label:'Tür öffnen'}}
  assert.ok(!sys.choice(null,true))
  session.house=null
  assert.ok(sys.start(player,q))
  world.box(0,-.31,2,.012,2)
  tick(sys,player,60,80)
  assert.equal(sys.claims.size,0)
  assert.ok(player.position.z<-.6)
})

test('Hinsetzen und Aufstehen sind bei 30, 60 und 120 Hz auch in der Bewegung umkehrbar',()=>{
  for(const hz of [30,60,120]) {
    const {player,sys,follow,input}=setup()
    const q=sys.register(sample).slots[0]
    player.reset(approach(q,1))
    follow.reset(player)
    assert.ok(sys.interact(null))
    const dt=1/hz
    let i=0
    while(player.interaction.progress<.56 && i++<hz*5) {
      const last=player.position.clone(),yaw=player.yaw
      sys.tick(dt)
      sys.updatePlayer(dt)
      assert.ok(last.distanceTo(player.position)<1.9*dt)
      assert.ok(Math.abs(Math.sin((player.yaw-yaw)/2))<2.4*dt)
    }
    assert.equal(player.interaction.phase,'SITTING_DOWN')
    const t=player.interaction.progress
    sys.tick(0)
    assert.equal(player.interaction.progress,t)
    input.axes=()=>({right:1})
    sys.updatePlayer(dt)
    assert.equal(player.interaction.phase,'STANDING_UP')
    assert.ok(Math.abs(player.interaction.progress-t)<.04)
    assert.ok(!sys.start(player,q))
    sys.cancel(player)
    assert.ok(sys.start(player,q))
    tick(sys,player,hz,4*hz)
    assert.equal(sys.label(null),'Aufstehen')
    assert.equal(player.interaction.progress,1)
    sys.stop(player)
    tick(sys,player,hz,3*hz)
    assert.equal(sys.claims.size,0)
    assert.ok(player.position.z<q.access.z)
  }
})

test('WASD, freie Kamera, blockierter Ausstieg und Bewusstlosigkeit',()=>{
  const {sys,session,player,follow}=setup(),q=sys.register(sample).slots[0]
  player.reset(approach(q))
  follow.reset(player)
  assert.ok(sys.start(player,q))
  for(let i=0;i<180;i++) {
    sys.tick(1/60)
    sys.updatePlayer(1/60)
    follow.update(1/60,player,false,false)
  }
  assert.ok(follow.focus.y<1.2 && follow.focus.y>.95)
  follow.drag(110,32)
  const yaw=follow.yaw
  follow.update(.01,player,false,false)
  assert.equal(follow.yaw,yaw)
  session.people.obstacles.push(approach(q))
  sys.stop(player)
  tick(sys,player,60,45)
  assert.equal(player.interaction.progress,1)
  tick(sys,player,60,200)
  assert.equal(sys.users.size,0)
  assert.ok(Math.abs(player.position.x)>.55)
  session.people.obstacles.length=0
  assert.ok(sys.start(player,q))
  tick(sys,player,60,130)
  player.down=2.5
  sys.tick(1/60)
  assert.equal(sys.users.size,0)
  assert.equal(player.interaction,null)
})

test('Parkierte Autos erlauben Kontakt, die Tür bleibt benutzbar und Bewegung löst den Platz',()=>{
  const world=new CollisionWorld(),follow=new FollowCamera(new PerspectiveCamera(),world)
  const session=new Session(world,follow,{setMode(){},axes:()=>({})})
  const sys=session.interactions=new Interactions(session)
  const {player,car}=session
  sys.near(car.position,3)
  const obj=sys.objects.get('auto-mustang'),side=obj.slots[0]
  assert.equal(obj.slots[2].mode,'rail')
  player.reset(approach(side))
  assert.ok(session.interact())
  tick(sys,player,60,180)
  assert.equal(player.interaction.phase,'LEANING')
  car.speed=.01
  sys.tick(.01)
  assert.ok(!player.interaction && !sys.reachable(player,side))
  car.stop()
  const [x,z]=car.point(-car.spec.halfWidth-.51,.02)
  player.reset({x,z,yaw:car.yaw-Math.PI/2})
  assert.equal(session.entry(),car)
  assert.ok(session.interact())
  assert.ok(session.transition)
  session.reset()
  assert.equal(session.vehicle,null)
  assert.equal(sys.users.size,0)
  const saloon=new Car(FLEET_SPECS[4])
  saloon.state='PARKED'
  const lid=vehicleTarget(saloon,'limousine').slots[2]
  assert.equal(lid.mode,'sit')
  assert.ok(lid.y-worldY(saloon.position)>.9)
})
