import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { Car } from '../src/car.js'
import { CollisionWorld, rectangle } from '../src/collision.js'
import { Combat, NpcHealth, NPC_STATE } from '../src/combat.js'
import { COMBAT, FLEET_SPECS, MELEE } from '../src/config.js'
import { createEmployeeNPC } from '../src/employeeNpc.js'
import { createNPC } from '../src/npc.js'
import { Pedestrians } from '../src/pedestrians.js'
import { personalities } from '../src/personality.js'
import { Player } from '../src/player.js'
import { ScooterTrip } from '../src/scooterNpc.js'
import { opens, closes } from '../src/strike.js'

const {employee,rider,citizens}=personalities
const {NORMAL,FLEEING,COUNTERING,UNCONSCIOUS}=NPC_STATE
const visible=()=>true

function arena(hz,profile=employee,d=.93) {
  const dt=1/hz,world=new CollisionWorld(),player=new Player()
  player.reset({x:0,z:0,yaw:0})
  const all=[],log=[],actions=new Set()
  let t=0
  function add(profile,x,z,yaw=0) {
    const p={x,y:0,z,yaw,phase:0,gait:0}
    const n=new NpcHealth(p,{...p},{personality:profile})
    n.onSound=kind=>{
      if(kind!=='counter') return
      const {age,id}=n.counter
      assert.ok(age>=opens(id) && age<=closes(id)+dt)
      log.push({n,kind,t,id,age,hp:player.hp})
    }
    all.push(n)
    return n
  }
  const npc=add(profile,0,-d)
  const other=add(rider,3,0,-Math.PI/2)
  const fight=new Combat(world,all.map(n=>()=>n.aboard?null:n))
  function tick(request=false,protectedPlayer=false) {
    fight.update(dt,player,request,protectedPlayer)
    for(const n of all) {
      const {x,z,yaw}=n.pose
      const a=n.counter
      n.update(dt,player.position,world,visible)
      actions.add(n.encounter?.action??n.state)
      if(n.counter?.age===0) log.push({n,kind:'start',id:n.counter.id,t})
      if(n.state===COUNTERING && n.counter===a && a.age>0) assert.equal(n.pose.yaw,yaw)
      assert.ok(Math.hypot(n.pose.x-x,n.pose.z-z)<5*dt+.002,'kein Positionssprung')
    }
    t+=dt
  }
  function run(seconds,move) {
    for(let i=0;i<Math.round(seconds*hz);i++) {
      move?.(i*dt)
      tick()
    }
  }
  function strike() {
    tick(true)
    run(.25)
    assert.equal(npc.hp,80)
  }
  return {world,npc,other,player,fight,dt,tick,run,strike,actions,log,
    hits:()=>log.filter(event=>event.kind==='counter'),starts:()=>log.filter(event=>event.kind==='start')}
}

for(const hz of [30,60,120]) {
  test(hz+' Hz · Vier feste Profile, 35 Instanzen, Sitzwechsel, K. o., Respawn und Reset',()=>{
    const world=new CollisionWorld(),scene=new Scene()
    const fleet=FLEET_SPECS.map(s=>new Car(s))
    const pool=new Pedestrians(null,world,fleet)
    const trip=new ScooterTrip(world),worker=createEmployeeNPC(scene,world)
    let lady
    globalThis.document={createElement:()=>({getContext:()=>({fillRect(){},fillText(){}})})}
    try { lady=createNPC(scene,world) } finally { delete globalThis.document }
    const all=[lady.health,worker.health,trip.health,...pool.people.map(p=>p.health)]
    const before=all.map(n=>n.personality)
    assert.deepEqual(before.slice(0,3).map(p=>p.type),['cautious','confident','aggressive'])
    assert.equal(new Set(before).size,35)
    assert.equal(new Set(before.map(p=>p.index)).size,35)
    assert.deepEqual(before.slice(-2).map(p=>p.type),['cautious','confident'])
    for(const [type,count] of Object.entries({fearful:8,cautious:8,confident:12,aggressive:5}))
      assert.equal(before.slice(0,33).filter(p=>p.type===type).length,count)
    for(const key of ['fear','temper','courage','aggression','reaction','stamina']) {
      assert.ok(before.every(p=>Object.isFrozen(p) && p[key]>0))
      assert.ok(new Set(before.map(p=>p[key])).size>=25)
    }
    const fight=new Combat(world,[()=>lady.health,()=>worker.health,()=>trip.target,...pool.targets])
    const player=new Player()
    player.reset({x:0,z:0,yaw:0})
    for(const [i,car] of fleet.entries()) {
      const driver=car.driver
      Object.assign(driver.pose,{x:0,z:-.87})
      assert.equal(pool.targets[i+20](),null)
      fight.update(.24,player,true,false)
      assert.equal(driver.health.hp,100)
      fight.reset()
      driver.leave({x:24+i*2,z:6,y:0,side:1})
      assert.equal(pool.targets[i+20](),driver.health)
      assert.equal(driver.health.personality,before[i+23])
    }
    for(const [i,n] of all.entries()) {
      n.reset()
      n.hp=20
      n.hit(player.position)
      n.update(1/hz,player.position,world,visible)
      assert.equal(n.state,UNCONSCIOUS)
      n.update(COMBAT.respawn,{x:700,z:300},world,()=>false)
      n.update(1/hz,{x:700,z:300},world,()=>false)
      assert.equal(n.state,NORMAL,'Person '+i)
      assert.equal(n.personality,before[i])
    }
    pool.reset()
    fight.reset()
    all.forEach((n,i)=>assert.equal(n.personality,before[i]))
    pool.dispose()
  })

  test(hz+' Hz · Angst löst Flucht aus, Vorsicht kurze Gegenwehr und Rückzug',()=>{
    const f=arena(hz,citizens[1])
    f.world.box(0,-1.64,.5,.09,2)
    f.strike()
    f.run(2)
    assert.equal(f.npc.state,FLEEING)
    assert.ok(Math.abs(f.npc.pose.x)>.6)
    assert.equal(f.log.length,0)
    f.run(22)
    assert.equal(f.npc.state,NORMAL)
    const c=arena(hz,citizens[2])
    c.strike()
    c.run(.47)
    assert.ok(c.npc.counter.guard>.95)
    assert.equal(c.hits().length,0)
    c.run(6)
    assert.ok(c.hits().length>=1 && c.starts().length<=2)
    assert.ok(c.actions.has('retreat') && c.actions.has('watch'))
    assert.equal(c.npc.state,NORMAL)
    assert.equal(c.npc.hp,80)
  })

  test(hz+' Hz · Mehrere Gegenangriffe, feste Ausrichtung, echte Pause und erneutes Stabilisieren',()=>{
    const a=arena(hz)
    a.strike()
    a.run(1)
    assert.equal(a.hits().length,1)
    const original=a.npc.encounter
    assert.ok(original && a.npc.state!==FLEEING)
    const p=a.npc.pose
    a.player.yaw=Math.atan2(-p.x,-p.z)
    a.tick(true)
    a.run(.3)
    assert.equal(a.npc.hp,60)
    assert.equal(a.npc.encounter,original)
    a.run(4)
    assert.ok(a.hits().length>=3)
    const starts=a.starts()
    for(let i=1;i<starts.length;i++) assert.ok(starts[i].t-starts[i-1].t>=.6-1e-6)
    assert.ok(a.actions.has('recover') && a.actions.has('guard'))
    assert.equal(a.other.hp,100)
    assert.equal(a.other.encounter,null)
    assert.ok(a.hits().every(e=>e.n===a.npc))
  })

  test(hz+' Hz · Mehrere direkt Getroffene teilen weder Zielzustand noch Trefferfenster',()=>{
    const a=arena(hz)
    a.other.pose.x=.95
    a.strike()
    a.run(.37)
    a.player.yaw=-Math.PI/2
    a.tick(true)
    a.run(.32)
    assert.equal(a.other.hp,80)
    assert.equal(a.fight.melee.active.size,2)
    assert.notEqual(a.npc.counter,a.other.counter)
    assert.notEqual(a.npc.encounter,a.other.encounter)
    let closest=Infinity
    a.run(6,()=>{
      const p=a.npc.pose,q=a.other.pose
      closest=Math.min(closest,Math.hypot(p.x-q.x,p.z-q.z))
    })
    assert.ok(closest>=.5)
    const hits=a.hits()
    assert.equal(new Set(hits.map(e=>e.n)).size,2)
    for(let i=1;i<hits.length;i++) assert.ok(hits[i].t-hits[i-1].t>=MELEE.respite-1e-6)
    for(let i=2;i<hits.length;i++)
      assert.ok(Math.max(hits[i].t-hits[i-1].t,hits[i-1].t-hits[i-2].t)>=MELEE.pairGap-1e-6,
        'Drei schnelle Treffer bei '+hits.map(h=>h.t.toFixed(3)).join(', '))
    assert.ok(hits.length<=5)
    assert.equal(a.fight.melee.active.size,0)
  })

  test(hz+' Hz · Distanz, Sichtverlust, Fahrzeuge und echte Ausweichbewegung',()=>{
    for(const kind of ['Wand','Auto','Flanke','Einstieg','Sitzwechsel','K. o.']) {
      const a=arena(hz,rider)
      a.strike()
      while(!a.starts().length && a.npc.encounter) a.tick()
      assert.equal(a.starts().length,1)
      const {world,npc,player}=a
      if(kind==='Wand') world.box(0,-.5,12,.02,2)
      if(kind==='Auto') world.add(rectangle(0,-.5,4,.28),1.58,0,{spec:{}})
      if(kind==='Sitzwechsel') npc.aboard=true
      if(kind==='K. o.') { npc.hp=20; npc.hit(player.position) }
      for(let i=0;i<hz*3.8;i++) {
        if(kind==='Flanke') player.position.x+=5*a.dt
        a.tick(false,kind==='Einstieg')
        if(kind==='Wand' || kind==='Auto') assert.ok(npc.pose.z<-.73)
      }
      assert.equal(player.hp,100,kind)
      assert.equal(a.hits().length,0,kind)
      assert.equal(npc.encounter,null,kind)
      if(kind==='K. o.') assert.equal(npc.state,UNCONSCIOUS)
    }
  })

  test(hz+' Hz · Distanz und Können führen zu sechs Faustbahnen, Knie und Frontkick',()=>{
    const examples=[
      [citizens[0],.84],[citizens[3],.84],[citizens[0],.7],[employee,.7],
      [citizens[2],.79],[employee,.93],[rider,.6],[rider,1.06]
    ]
    for(const [id,[profile,d]] of examples.entries()) {
      const a=arena(hz,profile)
      a.strike()
      a.run(.28,()=>{
        const delta=a.npc.pose.z+d-a.player.position.z
        a.player.position.z+=Math.sign(delta)*Math.min(Math.abs(delta),3.3*a.dt)
      })
      a.run(.98)
      assert.equal(a.starts()[0]?.id,id,'Auswahl bei '+d+' m für '+profile.index)
      assert.equal(a.hits()[0]?.id,id)
      assert.equal(a.hits()[0].hp,80)
      assert.ok(a.hits().length<=a.starts().length)
      assert.equal(a.npc.hp,80)
    }
  })

  test(hz+' Hz · Vor der zweiten Faust seitlich ausweichen, dann wieder in Reichweite gehen',()=>{
    const a=arena(hz)
    a.strike()
    for(let i=0;i<3*hz && a.npc.encounter?.action!=='evade';i++) a.tick()
    assert.equal(a.npc.encounter?.action,'evade')
    const p=a.npc.pose
    a.player.yaw=Math.atan2(-p.x,-p.z)
    a.tick(true)
    assert.equal(a.fight.opponent?.(),a.npc)
    a.run(.32)
    assert.ok(Math.abs(p.x)>.43)
    assert.equal(a.npc.hp,80)
    assert.equal(a.fight.strike.hit,false)
    a.run(1.6)
    assert.ok(a.hits().length>=2)
  })

  test(hz+' Hz · Niedrige Karosserie stoppt auch eine bereits ausgeholte Gerade',()=>{
    const addBonnet=(a,width)=>a.world.add(rectangle(0,-.46,width,.09),.92,0,{spec:{}})
    const b=arena(hz)
    addBonnet(b,3)
    b.tick(true)
    b.run(.4)
    assert.equal(b.npc.hp,100)
    assert.equal(b.fight.melee.active.size,0)
    for(const width of [3,10]) {
      const a=arena(hz)
      a.strike()
      while(!a.starts().length && a.npc.encounter) a.tick()
      assert.equal(a.starts().length,1)
      addBonnet(a,width)
      let passed=false
      a.run(7,()=>{
        const {x,z}=a.npc.pose
        assert.ok(a.world.clearBox(x,z,0,.25,.25,1.74))
        if(Math.abs(x)>=width/2+.25 && z>-.165) passed=true
        if(!passed) assert.equal(a.player.hp,100)
      })
      if(width===3) assert.ok(passed && a.hits().length)
      else {
        assert.equal(a.player.hp,100)
        assert.equal(a.npc.encounter,null)
      }
    }
  })

  test(hz+' Hz · Mut bei wenig HP und Ende ohne neuen Kontakt trotz freier Sicht',()=>{
    for(const profile of [employee,rider]) {
      const a=arena(hz,profile)
      a.npc.hp=40
      a.tick(true)
      a.run(1.8)
      assert.equal(a.npc.hp,20)
      if(profile===employee) {
        assert.equal(a.npc.state,FLEEING)
        assert.equal(a.player.hp,100)
      } else {
        assert.ok(a.npc.encounter)
        assert.ok(a.hits().length>=1)
      }
      const b=arena(hz,profile)
      b.strike()
      // Sichtbar, aber auf einem zu hohen Sockel. Damit ist nur die
      // Kontaktuhr für den Abbruch verantwortlich.
      b.player.position.y=.48
      b.run(MELEE[profile.type].contact-.3)
      assert.ok(b.npc.encounter?.visible)
      assert.equal(b.player.hp,100)
      b.run(.31)
      assert.equal(b.npc.state,NPC_STATE.CALMING)
      b.run(2)
      assert.equal(b.npc.state,NORMAL)
    }
  })

  test(hz+' Hz · Verfolgung endet an der persönlichen Grenze, Rückweg ohne Ortswechsel',()=>{
    for(const profile of [citizens[2],employee,rider]) {
      const a=arena(hz,profile)
      a.strike()
      let furthest=0
      a.run(9,()=>{
        a.player.position.z+=3.6*a.dt
        furthest=Math.max(furthest,a.npc.pose.z+.93)
      })
      assert.ok(furthest<=MELEE[profile.type].pursue+.14)
      if(profile===rider) assert.ok(furthest>10,'Fahrer folgt '+furthest)
      if(profile===employee) assert.ok(furthest>3,'Mitarbeiter folgt '+furthest)
      assert.equal(a.npc.encounter,null)
      a.run(15)
      assert.equal(a.npc.state,NORMAL,profile.type)
      assert.ok(Math.abs(a.npc.pose.z+.93)<.01)
    }
  })

  test(hz+' Hz · Um ein festes Hindernis herum nachsetzen, danach Rückkehr',()=>{
    const a=arena(hz,rider)
    a.world.box(0,1.36,.88,.62,1.03)
    a.strike()
    let width=0
    a.run(6,t=>{
      const q=a.player.position,p=a.npc.pose
      if(t<.32) q.x+=3*a.dt
      else if(t<1.43) q.z+=3.2*a.dt
      else if(t<1.75) q.x-=3*a.dt
      width=Math.max(width,Math.abs(p.x))
      assert.ok(a.world.clearBox(p.x,p.z,0,.249,.249,1.74))
    })
    assert.ok(width>.68 && a.npc.pose.z>2,'Umweg über '+width+' bis '+a.npc.pose.z)
    assert.ok(a.hits().length>=1)
    a.player.position.z=25
    a.run(14)
    assert.equal(a.npc.state,NORMAL)
  })

  test(hz+' Hz · Neue Belegung auf dem Rückweg führt weder zum Durchqueren noch zum Endloslauf',()=>{
    for(const obstacle of ['auto','van','person']) {
      const a=arena(hz,rider)
      a.strike()
      a.run(1.5,()=>{ a.player.position.z+=3.45*a.dt })
      assert.ok(a.npc.pose.z>1.6)
      // Erst nach der Verfolgung wird die alte Standfläche besetzt.
      a.player.position.z=26
      a.tick()
      assert.equal(a.npc.state,NPC_STATE.CALMING)
      if(obstacle==='person') a.player.position.z=-.93
      else {
        const spec=FLEET_SPECS.find(s=>s.kind===(obstacle==='van'?'van':'city'))
        const w=2*spec.halfWidth,l=2*spec.halfLength,across=obstacle==='auto'
        a.world.add(rectangle(0,-.93,across?l:w,across?w:l),spec.height,0,{spec})
      }
      a.run(11,()=>{
        const {x,z}=a.npc.pose
        assert.ok(a.world.clearBox(x,z,0,.249,.249,1.74))
        assert.ok(Math.hypot(x,z+.93)>=MELEE.spacing-1e-6)
      })
      assert.equal(a.npc.state,NORMAL,obstacle)
      assert.equal(a.npc.trail.length,0)
      assert.equal(a.npc.returnRoute,null)
      assert.equal(a.npc.neighbours,null)
    }
  })

  test(hz+' Hz · Derselbe Passant nimmt nach Abschnittswechsel seinen Fussweg wieder auf',()=>{
    const world=new CollisionWorld(),player=new Player()
    const people=new Pedestrians(null,world,[])
    const person=people.people[0],{pose:p,route,health:n}=person
    const start={...p},profile=n.personality
    player.reset({x:p.x,z:p.z+.92,y:p.y,yaw:0})
    const combat=new Combat(world,people.targets)
    const session={player,subject:player,driving:false,buses:[],fleet:[]}
    let loaded=true
    const chunks={ready:()=>loaded}
    person.wait=.5
    for(let i=0;i<9*hz;i++) {
      if(i===hz) {
        assert.equal(n.hp,80)
        assert.ok(n.encounter)
        loaded=false
        player.position.set(-700,0,300)
      }
      if(i===2*hz) {
        assert.equal(combat.melee.active.size,0)
        loaded=true
        player.position.set(start.x,0,start.z+6)
      }
      combat.update(1/hz,player,!i,false)
      people.update(1/hz,session,visible,chunks)
    }
    assert.equal(n.state,NORMAL)
    assert.equal(people.targets[0](),n)
    assert.equal(n.personality,profile)
    assert.equal(person.route,route)
    assert.ok(Math.hypot(p.x-start.x,p.z-start.z)>1)
    people.dispose()
  })
}
