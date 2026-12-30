import test from 'node:test'
import assert from 'node:assert/strict'
import { Player } from '../src/player.js'
import { Combat, NpcHealth } from '../src/combat.js'
import { CollisionWorld } from '../src/collision.js'
import { terrain } from '../src/terrain.js'
import { opens,closes } from '../src/strike.js'
import { GameAudio } from '../src/audio.js'
import { MELEE_TARGET } from '../src/config.js'

const frames=[[1/30],[1/60],[1/120],[.013,.028,.007,.043,.017],[.05,.23,1/60]]
function setup(distance,side=0,settings=MELEE_TARGET) {
  const world=new CollisionWorld(),player=new Player()
  player.reset({x:0,z:0,yaw:0})
  const pose={x:side,z:-distance,y:terrain(0,0)-terrain(side,-distance),yaw:0,phase:0,gait:0}
  const npc=new NpcHealth(pose,{...pose})
  const combat=new Combat(world,[()=>npc],null,settings)
  return {world,player,npc,combat}
}

// Die Beinfenster isoliert am Standpunkt messen. Die weite Attacke
// beginnt hier bereits bei 1,15 m, das Knie erst im laufenden Kampf.
function legSetup(distance) {
  const f=setup(distance,0,{...MELEE_TARGET,punchRange:1.15,plantDistance:1.17})
  if(distance<MELEE_TARGET.closeRange) f.combat.melee.react(f.npc,f.player,f.combat.targets[0])
  return f
}

test('Eine querende Person verdeckt das hintere Ziel auch bei übersprungenem Kontaktfenster',()=>{
  for(const times of frames) for(const reverse of [false,true]) {
    const {player,npc,combat}=setup(1.2)
    const other=setup(.57,.48).npc
    combat.targets.push(()=>other)
    if(reverse) combat.targets.reverse()
    combat.side=-1
    combat.update(.02,player,true,false)
    for(let t=.02,j=0;t<.38;j++) {
      const dt=times[j%times.length]
      other.pose.x=Math.max(0,other.pose.x-2.8*dt)
      combat.update(dt,player,false,false)
      t+=dt
    }
    assert.equal(npc.hp,100)
    assert.ok(other.hp>=80)
  }
})

function play(fixture,times,change=()=>{},duration=.6) {
  const {player,world,combat}=fixture
  const input={axes:()=>input,forward:0,right:0,running:false}
  let hits=0,swings=0
  for(let t=0,i=0;t<duration-1e-9;i++) {
    const dt=Math.min(duration-t,times[i%times.length])
    change(t,input)
    if(!fixture.driving) player.update(dt,input,0,world,null,fixture.crowd,fixture.chunks)
    combat.update(dt,player,!i || fixture.spam,fixture.driving)
    hits+=Number(combat.struck)
    swings+=Number(combat.swung)
    t+=dt
  }
  return {hits,swings,travel:combat.strike.travel}
}

test('Ein Angriffsschritt übergibt genau seinen Weg an die Füsse und endet vor dem Kontakt',()=>{
  for(const times of frames) for(const d of [.9,1.09,1.22,1.34,2.75]) {
    const f=setup(d)
    if(d===1.34) f.combat.side=-1
    const {travel,hits,swings}=play(f,times)
    const expected=d===1.34?.235:d===1.22?.18:d===1.09?.075:0
    assert.ok(Math.abs(travel-expected)<1e-6,[times,d,travel])
    assert.ok(Math.abs(f.player.position.z+travel)<1e-6)
    assert.equal(f.player.steps,0)
    assert.equal(swings,1)
    assert.equal(hits,d===2.75?0:1)
    assert.equal(f.player.punch,null)
  }
})

test('Regal, Rand, Querung, Sprung und manuelle Eingabe stoppen den Vorschub ohne Restimpuls',()=>{
  for(const times of frames.slice(0,4)) for(const kind of
    ['Wand','Regal','Fahrzeug','Person','Höhe','ungeladen','Sprung','zurück','seitlich','Flucht','Wechsel','leer','hinten']) {
    const f=setup(kind==='hinten'?-1.22:1.22)
    if(kind==='leer') f.combat.targets=[]
    if(kind==='Wand') f.world.box(0,-.65,1,.02,2)
    if(kind==='Regal') f.world.box(0,-.375,1,.01,.8)
    if(kind==='Fahrzeug') f.world.box(0,-.33,1,.03,1.16)
    if(kind==='Person') f.crowd={separatePlayer(){},occupies:()=>true}
    if(kind==='Höhe') f.npc.pose.y=.32
    if(kind==='ungeladen') f.chunks={ready:()=>false}
    const {travel,hits}=play(f,times,(t,input)=>{
      if(kind==='Sprung') input.jump=!t
      if(kind==='zurück') input.forward=-1
      if(kind==='seitlich') input.right=1
      if(kind==='Flucht') f.npc.pose.z=-1.22-t*3
      if(kind==='Wechsel') f.driving=t>.05
    })
    assert.ok(travel<=(kind==='Flucht' || kind==='Wechsel'?.115:kind==='Regal'?.061:kind==='Fahrzeug'?.006:0),kind+' '+travel)
    assert.equal(hits,0,kind)
    if(kind==='zurück') assert.ok(f.player.position.z>1.7)
    if(kind==='seitlich') assert.ok(f.player.position.x>1.7)
  }
})

test('Laufen und Sprinten behalten den seitlichen Anteil, wiederholte Eingaben liefern kein Lauftempo',()=>{
  for(const hz of [30,60,120]) for(const running of [true,false]) {
    const f=setup(1.09)
    const {travel}=play(f,[1/hz],(t,input)=>Object.assign(input,{running,forward:1,right:.15}),.19)
    assert.equal(travel,0)
    assert.ok(f.player.position.x>.035)
    assert.ok(f.player.position.z>-.4)
    const air=setup(2.71)
    air.spam=true
    const free=play(air,[1/hz],()=>{},3)
    assert.equal(free.swings,5)
    assert.equal(air.player.position.length(),0)
  }
})

test('Knie und Frontkick treffen mit beiden Beinen nur einmal im eigenen Fenster',()=>{
  const sound=new GameAudio({getElementById:()=>({})})
  sound.ctx={currentTime:0}
  for(const times of frames) for(const yaw of [-2.9,.7,1.35]) for(const side of [-1,1]) {
    for(const [id,d] of [[6,.64],[7,1.17]]) {
      const {world,player:p,combat:c,npc:n}=legSetup(d)
      p.yaw=yaw
      c.side=-side
      n.pose.x=-d*Math.sin(yaw+.23)
      n.pose.z=-d*Math.cos(yaw+.23)
      n.pose.y=terrain(0,0)-terrain(n.pose.x,n.pose.z)
      let hits=0,bass=0
      sound.shot=(...args)=>{if(args[7]) bass++}
      for(let t=0,j=0;t<.85;j++) {
        const dt=times[j%times.length]
        c.update(dt,p,!j,false)
        sound.actorSounds(p,c)
        assert.equal(c.variant,id)
        assert.equal(c.side,side)
        if(c.struck) {
          hits++
          assert.ok(c.strike.hitAge>=opens(id) && c.strike.hitAge<=closes(id))
          assert.equal(n.reaction.variant,id)
          assert.ok(n.reaction.distance<.36)
        }
        if(c.strike.hit && c.age>c.strike.hitAge && c.age<.56) assert.ok(c.strike.age<c.age)
        n.update(dt,p.position,world,()=>true)
        t+=dt
      }
      assert.deepEqual([hits,bass,n.hp],[1,1,80])
      assert.equal(p.punch,null)
    }
  }
})

test('Keine Beinangriffe im Sitzen, im Sprung, am Regal, auf steilem Absatz oder durch Fahrzeuge',()=>{
  for(const d of [.64,1.17]) {
    for(const kind of ['Sitz','Höhe','Regal','Sprung','Auto','Ausweichen','Wand','später Tisch','Wechsel']) {
      const {world,player:p,combat:c,npc:n}=legSetup(d)
      if(kind==='Sitz') { n.seated=true; n.stand=0 }
      if(kind==='Höhe') n.pose.y=.2
      if(kind==='Regal') world.box(.32,-d*.5,.06,.25,1.6)
      if(kind==='Sprung') p.grounded=false
      if(kind==='Auto') world.box(0,-d*.5,.7,.04,1.6)
      c.update(.08,p,true,false)
      if(['Auto','Sitz','Höhe','Regal','Sprung'].includes(kind)) {
        assert.ok(c.variant<6,kind)
        continue
      }
      assert.equal(c.variant,d<1?6:7)
      if(kind==='Wand') world.box(0,-d*.5,1,.02,1.8)
      if(kind==='später Tisch') world.box(0,-d*.5,1,.02,.8)
      if(kind==='Ausweichen') n.pose.x=.55
      c.update(.3,p,false,kind==='Wechsel')
      assert.equal(n.hp,100,kind)
      assert.equal(c.struck,false)
      assert.equal(c.strike.hitAge,null)
    }
  }
})

test('Bei einem langen Bild zählt die relative Position im Beinfenster',()=>{
  const {player:p,combat:c,npc:n}=legSetup(1.17)
  c.update(.15,p,true,false)
  assert.equal(c.variant,7)
  n.pose.x=.52
  c.update(.1,p,false,false)
  n.pose.x=0 // Erst am Ende dieses Bildes wieder in Reichweite.
  c.update(.20,p,false,false)
  assert.equal(n.hp,100)
})

test('Die Folge richtet sich nach den tatsächlichen Treffern, dem Abstand und der freien Fläche',()=>{
  for(const times of frames) for(const end of ['nah','normal','abgesetzt','zurück','blockiert']) {
    const f=setup(.94),{combat:c,player:p,npc:n}=f
    const moves=[]
    for(const d of [.94,.94,end==='nah'?.63:end==='normal'?.94:end==='zurück'?2.71:end==='abgesetzt'?1.67:1.075]) {
      if(moves.length===2 && end==='blockiert') f.world.box(.32,-.4,.06,.2,.86)
      n.pose.z=-d
      const {swings}=play(f,times)
      assert.equal(swings,1)
      moves.push(c.variant)
      assert.equal(p.guard,1)
    }
    assert.deepEqual(moves.slice(0,2),[4,1])
    if(end==='nah') assert.equal(moves[2],6)
    if(end==='normal') assert.equal(moves[2],0)
    if(end==='abgesetzt') assert.equal(moves[2],7)
    if(end==='blockiert' || end==='zurück') assert.ok(moves[2]<6)
    assert.equal(n.hp,end==='zurück'?60:40)
    for(let i=0;i<90;i++) c.update(1/60,p,false,false)
    assert.equal(p.guard,0)
    assert.equal(c.hits,0)
    assert.equal(c.opponent,null)
    assert.equal(c.variant,-1)
  }
})

test('Auf ansteigendem Gelände bleibt der Angriffsschritt am Boden und endet nach einem Angriff',()=>{
  for(const times of frames) {
    const f=setup(1.22),{player:p,npc:n}=f
    p.reset({x:45,z:145,yaw:0})
    Object.assign(n.pose,{x:45,z:145-1.22,y:0})
    const start=p.worldY
    const {travel,hits}=play(f,times,()=>{},1.55)
    assert.ok(p.grounded && p.worldY>start)
    assert.equal(hits,1)
    assert.ok(Math.abs(145-p.position.z-.18)<1e-6)
    assert.equal(travel,0) // Die abgelaufene Folge gibt den Schritt frei.
  }
})

test('Genau eine vorgemerkte Eingabe, kein Folgeangriff nach Abbruch oder Zielverlust',()=>{
  for(const d of [.64,.95,1.17]) for(const reason of
    ['weiter','zu früh','abgebrochen','Sturz','Fahrt','Verlust','Reset','bewusstlos','geschützt']) {
    const {combat:c,player:p,npc:n}=legSetup(d)
    c.update(.3,p,true,false)
    assert.equal(c.cooldown,d===1.17?.74:.6)
    const duration=c.cooldown
    c.update(.05,p,reason==='zu früh',false)
    c.update(duration-.41,p,false,false)
    for(let i=0;i<3;i++) {
      c.update(.005,p,reason!=='zu früh',false)
      assert.equal(c.swung,false)
    }
    if(reason==='abgebrochen') c.cancelBuffer()
    if(reason==='Sturz') p.crash={}
    if(reason==='Verlust') n.pose.x=3
    if(reason==='geschützt') n.impulse={}
    if(reason==='bewusstlos') n.hp=0
    if(reason==='Reset') { c.reset(); p.reset({x:0,z:0,yaw:0}) }
    c.update(.16,p,false,reason==='Fahrt')
    p.crash=null
    let swings=0
    for(let i=0;i<120;i++) {
      c.update(1/60,p,false,false)
      if(c.swung) swings++
    }
    assert.equal(swings,reason==='weiter'?1:0,reason)
    assert.equal(c.buffer,false)
    assert.equal(c.variant,-1)
  }
})
