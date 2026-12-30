import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera } from 'three'
import { Combat, NpcHealth, NPC_STATE } from '../src/combat.js'
import { MELEE_TARGET } from '../src/config.js'
import { meleeSector } from '../src/meleeTarget.js'
import { CollisionWorld } from '../src/collision.js'
import { Player } from '../src/player.js'
import { Pedestrians } from '../src/pedestrians.js'
import { FollowCamera } from '../src/camera.js'
import { opens, closes } from '../src/strike.js'

const rad=deg=>deg*Math.PI/180
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} statt ${b}`)
const place=(npc,d,deg)=>Object.assign(npc.pose,{x:-Math.sin(rad(deg))*d,z:-Math.cos(rad(deg))*d})

function arena(hz,settings=MELEE_TARGET) {
  const player=new Player(),world=new CollisionWorld(),dt=1/hz
  player.reset({x:0,z:0,yaw:0})
  const combat=new Combat(world,[],null,settings)
  const input={forward:0,right:0,axes:()=>input}
  const hits=[],swings=[]
  function add(d,deg=0) {
    const npc=new NpcHealth({x:0,z:0,yaw:0,gait:0,phase:0},{x:0,z:0})
    place(npc,d,deg)
    combat.targets.push(()=>npc.aboard?null:npc)
    return npc
  }
  function tick(request=false,protectedPlayer=false) {
    player.update(dt,input,0,world,null,input.crowd,input.chunks)
    combat.update(dt,player,request,protectedPlayer)
    if(combat.swung) swings.push(combat.variant)
    if(combat.struck) {
      assert.ok(combat.strike.hitAge>=opens(combat.variant) && combat.strike.hitAge<=closes(combat.variant))
      hits.push(combat.struckNpc)
    }
  }
  function run(seconds) { for(let i=0;i<Math.round(hz*seconds);i++) tick() }
  return {player,combat,world,input,hits,swings,add,tick,run}
}

test('Sechs Sektoren relativ zur Figur, auch am Übergang hinter dem Rücken',()=>{
  for(const deg of [-30,30]) assert.equal(meleeSector(rad(deg)),'front')
  for(const [deg,name] of [[0,'front'],[60,'frontLeft'],[120,'backLeft'],[180,'back'],
    [-180,'back'],[-120,'backRight'],[-60,'frontRight']]) {
    for(const offset of [-29,0,29]) assert.equal(meleeSector(rad(deg+offset)),name)
  }
})

test('Eine erst nach Fensterschluss zurückkehrende Person bleibt auch bei einer langen Faustbewegung unverletzt',()=>{
  const a=arena(60),n=a.add(1)
  const {combat:c,player:p}=a
  c.update(.07,p,true,false)
  n.pose.x=.65
  c.update(.085,p,false,false)
  n.pose.x=0
  c.update(.25,p,false,false)
  assert.equal(n.hp,100)
  assert.equal(c.struck,false)
})

test('Das Personenraster liefert auch Ziele der Nachbarzelle, aber keine Insassen',()=>{
  const world=new CollisionWorld(),people=new Pedestrians(null,world,[])
  const p=new Player()
  p.reset({x:7.9,z:8.1,yaw:0})
  const [nearby,driver,far]=people.people
  Object.assign(nearby.pose,{x:8.1,z:7.2,y:0})
  Object.assign(driver.pose,{x:7.9,z:7.4,y:0})
  Object.assign(far.pose,{x:70,z:70})
  people.refresh()
  people.contacts.index(people.bodies)
  driver.car={}
  const c=new Combat(world,people.targets,people)
  const gets=c.nearby(p.position,MELEE_TARGET.searchRadius)
  assert.ok(gets.includes(people.targets[0]) && !gets.includes(people.targets[2]))
  c.update(.04,p,true,false)
  assert.equal(c.opponent(),nearby.health)
  c.update(.22,p,false,false)
  assert.equal(nearby.health.hp,80)
  assert.equal(driver.health.hp,100)
})

test('Ohne Eingabeflanke keine Suche, ohne Ziel oder ohne Hilfe ein freier Schlag',()=>{
  for(const mode of ['leer','aus','hinten','Wand','Winkel','Distanz','deaktiviert','gesperrt']) {
    const a=arena(60,{...MELEE_TARGET,enabled:mode!=='aus'})
    const {player:p,combat:c}=a
    const n=mode==='leer'?null:a.add(mode==='Distanz'?2.701:.97,mode==='hinten'?180:mode==='Winkel'?30.01:28)
    if(mode==='Wand') a.world.box(0,-.4,2,.01,2)
    if(mode==='deaktiviert') n.disabled=true
    if(mode==='gesperrt') n.attackable=false
    let queries=0
    c.targets.push(()=>{queries++;return null})
    a.run(1)
    assert.equal(queries,0)
    a.tick(true)
    assert.equal(c.opponent,null,mode)
    assert.equal(p.yaw,0)
    assert.ok(c.swung && !p.approach)
    a.run(.6)
    assert.equal(a.hits.length,0,mode)
    assert.equal(p.position.length(),0)
  }
})

test('Deaktivierte Zielhilfe lässt die Trefferprüfung eines freien Schlags aktiv',()=>{
  const a=arena(60,{...MELEE_TARGET,enabled:false})
  const target=a.add(.89)
  a.tick(true)
  assert.equal(a.combat.opponent,null)
  a.run(.4)
  assert.equal(target.hp,80)
  assert.equal(a.hits.length,1)
})

test('Ein Pfosten neben der freien Sichtlinie sperrt den Ausfallschritt',()=>{
  const a=arena(60),target=a.add(2.5)
  a.world.box(.26,-.99,.09,.08,2)
  a.tick(true)
  assert.equal(a.combat.opponent(),target)
  a.run(1.5)
  assert.equal(target.hp,100)
  assert.ok(-a.player.position.z>.5 && -a.player.position.z<.68)
  assert.equal(a.player.approach,null)
  assert.equal(a.swings.length,0)
})

test('Nur der Angriff dreht den Körper, der Stick bleibt für Seitenschritte frei',()=>{
  const a=arena(60),p=a.player,n=a.add(1,20)
  a.run(.4)
  near(p.yaw,0)
  a.tick(true)
  a.input.right=1
  a.run(.19)
  near(p.yaw,rad(20))
  assert.ok(p.position.x>.45)
  a.run(.25)
  assert.ok(p.yaw<-1.2)
  assert.equal(n.hp,100)
})

for(const hz of [30,60,120]) {
  test(hz+' Hz · Reichweiten, beide Kegelränder und genau ein Kontakt nach dem Herantreten',()=>{
    for(const d of [.58,.94,.95,1.17,1.34,1.4,1.41,1.55,2,2.01,2.5,2.7]) {
      for(const deg of [-30,0,24,30]) {
        const a=arena(hz),n=a.add(d,deg),{player:p,combat:c}=a
        const follow=new FollowCamera(new PerspectiveCamera(),a.world)
        follow.reset(p)
        follow.yaw=follow.targetYaw=-1.1
        a.tick(true)
        assert.equal(c.opponent?.(),n)
        near(p.yaw,rad(deg))
        assert.equal(p.position.length(),0)
        assert.equal(n.hp,100)
        if(d>2) assert.ok(p.approach && !p.punch && !c.swung)
        for(let i=1;i<hz;i++) {
          const old=p.position.clone()
          a.tick()
          follow.update(1/hz,p,false,false,null,c.opponent?.())
          near(follow.yaw,-1.1)
          assert.ok(p.position.distanceTo(old)<=MELEE_TARGET.lungeSpeed/hz+1e-6)
          if(p.approach) assert.equal(n.hp,100)
        }
        assert.equal(a.swings.length,1,`${d} m, ${deg}°`)
        const id=a.swings[0]
        if(d<.95) assert.equal(id,4)
        else if(d<=1.4) assert.ok(id<6)
        else assert.equal(id,7)
        assert.equal(a.hits.length,1,`${d} m, ${deg}°, Variante ${id}`)
        assert.equal(n.hp,80)
        near(c.strike.entry,Math.max(0,d-2))
        assert.ok(c.strike.lunge<=MELEE_TARGET.maxLunge+1e-6)
        near(p.position.length(),c.strike.entry+c.strike.lunge+c.strike.travel)
        assert.equal(p.approach,null)
      }
    }
  })

  test(hz+' Hz · Zielgedächtnis, Blickrichtung und tatsächlicher Seitenangriff',()=>{
    for(const wait of [.62,.85]) {
      const a=arena(hz),first=a.add(.9),other=a.add(1.05,26)
      a.tick(true)
      assert.equal(a.combat.opponent(),first)
      a.run(wait)
      place(first,1.1,-12)
      place(other,.93,13)
      a.combat.targets.reverse()
      a.tick(true)
      assert.equal(a.combat.opponent(),wait<.8?first:other)
    }
    for(const deg of [-90,90,120,180]) {
      const a=arena(hz),n=a.add(1,deg)
      a.combat.melee.react(n,a.player,a.combat.targets[0])
      n.state=NPC_STATE.COUNTERING
      a.tick(true)
      assert.equal(a.combat.opponent?.()??null,Math.abs(deg)<=100?n:null)
      near(a.player.yaw,Math.abs(deg)<=100?rad(deg):0)
    }
    const a=arena(hz)
    a.add(.89)
    const threat=a.add(.98,-23)
    a.combat.melee.react(threat,a.player,a.combat.targets[1])
    threat.state=NPC_STATE.COUNTERING
    a.tick(true)
    assert.equal(a.combat.opponent(),threat)
  })

  test(hz+' Hz · Ausweichen und Abbruch verhindern Schaden und weiteres Nachlaufen',()=>{
    for(const kind of ['Auto','Wand','Person','Insasse','K. o.','Seitenschritt','Flucht','Rückzug',
      'Sprung','Fahrzeugwechsel','Eingabeabbruch','Reset','Abschnitt','nach dem Ausholen']) {
      const a=arena(hz),target=a.add(2.5),{player:p,combat:c}=a
      a.tick(true)
      a.run(.07)
      assert.ok(p.approach && p.position.z<0)
      if(kind==='Auto') a.world.box(0,-.91,1,.2,.96)
      if(kind==='Wand') a.world.box(0,-.94,1,.02,2)
      if(kind==='Person') a.input.crowd={occupies:()=>true,separatePlayer(){}}
      if(kind==='Insasse') target.aboard=true
      if(kind==='K. o.') target.hp=0
      if(kind==='Seitenschritt') target.pose.x=.64
      if(kind==='Flucht') target.pose.z-=1
      if(kind==='Rückzug') a.input.forward=-1
      if(kind==='Sprung') a.input.jump=true
      if(kind==='Fahrzeugwechsel') c.update(1/hz,p,false,true)
      if(kind==='Eingabeabbruch') c.cancelBuffer()
      if(kind==='Reset') c.reset()
      if(kind==='Abschnitt') a.input.chunks={ready:()=>false}
      if(kind==='nach dem Ausholen') {
        a.run(.42)
        assert.equal(c.variant,7)
        target.pose.x=.8
      }
      a.run(1)
      assert.equal(a.hits.length,0,kind)
      assert.equal(a.swings.length,Number(kind==='nach dem Ausholen'),kind)
      assert.equal(p.approach,null)
      if(kind!=='nach dem Ausholen') assert.ok(p.position.z>-.55,kind)
    }
  })
}
