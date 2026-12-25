import test from 'node:test'
import assert from 'node:assert/strict'
import { COMBAT } from '../src/config.js'
import { Combat, NpcHealth, NPC_STATE } from '../src/combat.js'
import { opens, closes } from '../src/strike.js'
import { CollisionWorld } from '../src/collision.js'
import { Player } from '../src/player.js'
import { Session } from '../src/session.js'

function encounter(hz,yaw=0) {
  const world=new CollisionWorld(),player=new Player()
  player.reset({x:0,z:0,yaw:0})
  const pose={x:0,z:-.93,y:0,yaw,phase:0,gait:0}
  const npc=new NpcHealth(pose,{...pose})
  const witness=new NpcHealth({...pose,x:3},{...pose,x:3})
  const fight=new Combat(world,[()=>npc.aboard?null:npc,()=>witness])
  const hits=[]
  npc.onSound=kind=>{
    if(kind==='counter') hits.push([npc.counter.age,npc.counter.id,player.hp])
  }
  const dt=1/hz
  function frame(attack=false,driving=false) {
    fight.update(dt,player,attack,driving)
    npc.update(dt,player.position,world,()=>true)
  }
  function windup() {
    frame(true)
    for(let i=0;i<hz && npc.state!==NPC_STATE.COUNTERING;i++) frame()
    assert.equal(npc.state,NPC_STATE.COUNTERING)
    assert.equal(npc.counter.age,0)
    assert.equal(npc.counter.guard,1)
  }
  return {world,npc,witness,fight,player,frame,windup,hits}
}

test('Nur ein direkter Treffer löst eine einzelne Antwort nach dem Eindrehen aus',()=>{
  for(const hz of [30,60,120]) for(const yaw of [0,1,Math.PI]) {
    const {npc,witness,player,fight,frame,windup,hits}=encounter(hz,yaw)
    windup()
    assert.equal(player.hp,100)
    const fixed=npc.pose.yaw
    for(let i=0;i<2*hz;i++) {
      frame()
      if(npc.counter) assert.equal(npc.pose.yaw,fixed)
    }
    assert.equal(hits.length,1)
    const [age,id,hp]=hits[0]
    assert.ok(age>=opens(id) && age<=closes(id))
    assert.deepEqual([hp,player.hp,npc.hp,witness.hp],[80,80,80,100])
    assert.equal(npc.state,NPC_STATE.FLEEING)
    assert.ok(!fight.defender && !witness.active && !player.hurt)
  }
})

test('Ausweichen, Deckung durch Dritte, Höhenunterschiede und Abbrüche verhindern Gegentreffer',()=>{
  for(const hz of [30,60,120]) for(const reason of [
    'zurück','seitlich','Sprung','Wand','Person','Einstieg','Sitzwechsel','Sturz','Reset','K. o.'
  ]) {
    const {world,npc,witness,player,fight,frame,windup,hits}=encounter(hz)
    windup()
    if(reason==='zurück') player.position.z+=.65
    if(reason==='seitlich') player.position.x+=.61
    if(reason==='Sprung') player.position.y=.65
    if(reason==='Wand') world.box(0,-.4,1,.02,2)
    if(reason==='Person') Object.assign(witness.pose,{x:0,z:-.4})
    if(reason==='Sitzwechsel') npc.aboard=true
    if(reason==='Sturz') npc.vehicleHit(3,1,0,0,null,player.position)
    if(reason==='Reset') fight.reset()
    if(reason==='K. o.') { npc.hp=20; npc.hit(player.position) }
    for(let i=0;i<hz;i++) frame(false,reason==='Einstieg')
    assert.equal(player.hp,100,reason)
    assert.ok(!hits.length && !fight.defender && !npc.counter,reason)
  }
})

test('Erst nach Fensterschluss in Reichweite laufen zählt auch in einem langen Bild nicht',()=>{
  for(const hz of [30,60]) for(const timely of [false,true]) {
    const {npc,player,frame,windup}=encounter(hz)
    windup()
    const {id,reach}=npc.counter
    const edge=npc.pose.z+reach+Math.sqrt(.294**2-.096**2)
    player.position.z=edge+.04
    while(npc.counter.age+1/hz<closes(id)) frame()
    assert.equal(player.hp,100)
    player.position.z=edge-(timely?.05:.009)
    frame()
    assert.equal(player.hp,timely?80:100)
  }
})

test('Fehlschläge, Hupen, Fahrzeugkontakt und eine laufende Querung lösen keine Gegenwehr aus',()=>{
  for(const kind of ['Fehlschlag','Hupe','Fahrzeug','Querung']) {
    const {npc,player,fight,frame,hits}=encounter(60)
    if(kind==='Fehlschlag') player.yaw=Math.PI
    if(kind==='Hupe') npc.notice={kind:'horn',cooldown:2}
    if(kind==='Fahrzeug') npc.vehicleHit(1,1,0,0,null,player.position)
    if(kind==='Querung') npc.crossing=true
    for(let i=0;i<120;i++) {
      frame(!i && (kind==='Fehlschlag'||kind==='Querung'))
      assert.ok(!fight.defender)
    }
    assert.equal(npc.hp,kind==='Querung'?80:100)
    assert.ok(!hits.length)
  }
})

test('Bei 0 HP keine Eingabe bis zum Aufstehen, kein Ortswechsel und kein vorgemerkter Schlag',()=>{
  const {player,frame,windup,hits}=encounter(60)
  player.hp=20
  windup()
  for(let i=0;i<20;i++) frame()
  assert.equal(player.hp,0)
  assert.ok(player.down>0 && !player.punch)
  const position=player.position.clone()
  const world=new CollisionWorld()
  const session=new Session(world,{reset(){}},{setMode(){}})
  session.player=player
  while(player.down>0) {
    assert.equal(session.interact(),false)
    player.update(1/60,{jump:true,axes:()=>({forward:1,right:0})},0,world)
    frame(true)
    assert.ok(!player.jumped && !player.punch)
  }
  frame()
  assert.ok(!player.punch && !player.hurt)
  assert.equal(player.hp,COMBAT.health)
  assert.ok(player.position.equals(position))
  assert.equal(hits.length,1)
  player.hp=60
  player.reset({x:1,z:2,yaw:0})
  assert.equal(player.hp,60)
  session.reset()
  assert.equal(player.hp,100)
})
