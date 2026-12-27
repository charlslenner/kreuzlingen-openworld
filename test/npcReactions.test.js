import test from 'node:test'
import assert from 'node:assert/strict'
import { GameAudio } from '../src/audio.js'
import { Car } from '../src/car.js'
import { CollisionWorld } from '../src/collision.js'
import { Combat,NpcHealth } from '../src/combat.js'
import { FLEET_SPECS,NPC_VOICE } from '../src/config.js'
import { NpcReactions,canSpeak } from '../src/npcReactions.js'
import { VoicePool,voiceFiles } from '../src/npcVoices.js'
import { Pedestrians } from '../src/pedestrians.js'
import { personalities } from '../src/personality.js'
import { Player } from '../src/player.js'

function scene(hz=60) {
  const world=new CollisionWorld(),player=new Player(),car=new Car()
  player.reset({x:0,z:9,yaw:0})
  car.position.set(10,0,8)
  const fleet=FLEET_SPECS.slice(0,2).map(spec=>new Car(spec))
  fleet.forEach((car,i)=>car.position.set(20+i*6,0,8))
  const people=new Pedestrians(null,world,fleet)
  for(const person of people.people) {
    Object.assign(person.pose,{x:80+person.id,y:0,z:8,yaw:0})
    person.wait=90
  }
  const npc=people.people[0].health
  Object.assign(npc.pose,{x:0,z:8})
  const session={people,world,player,subject:player,car,fleet,buses:[],driving:false}
  const combat=new Combat(world,people.targets),reactions=new NpcReactions()
  const speakers=[]
  function tick(seconds,move=()=>{}) {
    for(let i=0;i<Math.round(seconds*hz);i++) {
      move(i)
      people.update(1/hz,session)
      const speaker=reactions.update(1/hz,session,combat)
      if(speaker) speakers.push(speaker)
    }
  }
  return {world,people,npc,player,car,fleet,combat,session,speakers,tick}
}

for(const hz of [30,60,120]) {
  test(hz+' Hz · Nur die getroffene Person ruft, kein Zeuge, Luftschlag oder K. o.',()=>{
    for(const kind of ['Treffer','Wand','K. o.']) {
      const {world,people,player,npc,combat,tick,speakers}=scene(hz)
      player.position.z=8.9
      Object.assign(people.people[1].pose,{x:.72,z:9})
      if(kind==='Wand') world.box(0,8.5,1,.04,2)
      if(kind==='K. o.') npc.hp=20
      tick(.6,i=>combat.update(1/hz,player,!i,false))
      assert.equal(npc.hp,kind==='Treffer'?80:kind==='Wand'?100:0)
      assert.deepEqual(speakers,kind==='Treffer'?[npc]:[])
      assert.equal(combat.struckNpc,null)
      combat.reset()
    }
  })

  test(hz+' Hz · Nur knapp vorbeifahrende Autos, beide Richtungen und KI',()=>{
    for(const kind of ['vorwärts','rückwärts','KI','weit','langsam','Wand','Brücke']) {
      const {world,session,car,fleet,npc,tick,speakers}=scene(hz)
      const vehicle=kind==='KI'?fleet[0]:car
      if(vehicle===car) Object.assign(session,{subject:car,vehicle:car,driving:true})
      const speed=kind==='langsam'?2:kind==='rückwärts'?-6:25
      const gap=kind==='weit'?1.8:.65
      vehicle.position.set(vehicle.spec.halfWidth+gap,kind==='Brücke'?4:0,8+speed*.5)
      vehicle.yaw=0
      vehicle.speed=speed
      if(kind==='Wand') world.box(.42,8,.04,10,2)
      tick(1,()=>{vehicle.position.z-=speed/hz})
      assert.deepEqual(speakers,['vorwärts','rückwärts','KI'].includes(kind)?[npc]:[],kind)
      assert.equal(npc.hp,100)
      assert.equal(npc.encounter,null)
    }
  })

  test(hz+' Hz · Eine nahe wahrgenommene Hupe, kein Echo und keine Gegenwehr',()=>{
    const {car,npc,people,world,tick,speakers}=scene(hz)
    const honk=()=>people.alert('horn',car.position,1,car)
    car.position.x=7
    honk()
    tick(6)
    car.position.x=4
    const remove=world.box(2,8,.05,2,3)
    honk()
    tick(.5)
    assert.equal(speakers.length,0)
    remove()
    honk()
    tick(1,i=>{if(i===Math.floor(hz/2)) honk()})
    assert.deepEqual(speakers,[npc])
    assert.equal(npc.encounter,null)
  })

  test(hz+' Hz · Erst bei anhaltendem Bedrängen, auch im Stillstand nur einmal',()=>{
    const {npc,player,tick,speakers}=scene(hz)
    player.position.z=8.57
    tick(1)
    player.moveIntent=true
    tick(.45)
    player.yaw=Math.PI
    tick(1)
    player.yaw=0
    tick(.5)
    assert.equal(speakers.length,0)
    tick(NPC_VOICE.personCooldown+1)
    assert.deepEqual(speakers,[npc])
    assert.equal(npc.hp,100)
    assert.equal(npc.encounter,null)
  })
}

test('Sperrzeiten gelten gemeinsam und pro Person, auch bei einem Sitzwechsel',()=>{
  const {session,people,npc,fleet}=scene()
  const driver=fleet[1].driver.health
  const reactions=new NpcReactions()
  const hit=target=>reactions.update(1/60,session,{struckNpc:target})
  assert.equal(hit(driver),undefined)
  assert.equal(hit(npc),npc)
  fleet[1].driver.leave({x:1,y:0,z:9,side:1})
  Object.assign(driver.pose,{x:1,z:9})
  people.time=NPC_VOICE.cooldown-.01
  assert.equal(hit(driver),undefined)
  people.time=NPC_VOICE.cooldown
  assert.equal(hit(driver),driver)
  people.time=NPC_VOICE.personCooldown-.01
  assert.equal(hit(npc),undefined)
  people.time=NPC_VOICE.personCooldown
  assert.equal(hit(npc),npc)
})

test('Nur männliche Figuren haben Aufnahmen, auch nach dem Aussteigen und Reset',()=>{
  const {lady,rider,employee,citizens}=personalities
  const female=[1,3,5,7,9,11,13,15,17,19,20,22,25,28,30]
  const pose={x:0,y:0,z:8,yaw:0}
  for(const personality of [lady,rider,employee,...citizens]) {
    const npc=new NpcHealth({...pose},pose,{personality})
    assert.equal(canSpeak(npc),!female.includes(personality.index),'Person '+personality.index)
  }
  const {session,fleet,people,npc}=scene()
  const driver=fleet[0].driver
  driver.leave({x:1,y:0,z:9,side:1})
  driver.health.reset()
  people.reset()
  assert.ok(people.bodies.includes(driver.health))
  const reactions=new NpcReactions()
  const hit=struckNpc=>reactions.update(1/60,session,{struckNpc})
  assert.equal(hit(driver.health),undefined)
  assert.equal(hit(npc),npc,'Die stumme Reaktion belegt keine Sperrzeit')
})

test('Alle männlichen Aufnahmen kommen pro Runde zufällig und ohne direkte Wiederholung vor',()=>{
  const pool=new VoicePool()
  assert.equal(pool.take(),undefined)
  const files=new Set(voiceFiles.male.map(url=>url.href))
  assert.equal(files.size,6)
  assert.ok(files.has(new URL('../src/Stimme-1845-bereinigt.mp3',import.meta.url).href))
  assert.equal(voiceFiles.female.length,0)
  pool.buffers=voiceFiles.male
  const round=random=>voiceFiles.male.map(()=>pool.take(random))
  const first=round(()=>0),second=round(()=>.999)
  assert.deepEqual(first,voiceFiles.male)
  assert.deepEqual(new Set(second),new Set(first))
  assert.notDeepEqual(first,second)
  assert.notEqual(first.at(-1),second[0])
})

test('Ein Ladefehler sperrt nur die betroffene Datei, kein Ausweichen auf eine andere Stimmgruppe',async t=>{
  const {audio}=voiceGraph()
  const warn=t.mock.method(console,'warn',()=>{})
  t.mock.method(globalThis,'fetch',async url=>({
    ok:url===voiceFiles.male[2],status:404,arrayBuffer:async()=>url
  }))
  await audio.loadVoices({decodeAudioData:async data=>data})
  assert.equal(warn.mock.callCount(),voiceFiles.male.length-1)
  assert.equal(audio.voicePools.male.take(),voiceFiles.male[2])
  assert.equal(audio.voicePools.male.take(),voiceFiles.male[2])
  assert.equal(audio.voicePools.female.take(),undefined)
})

test('Sitzhöhe, Fahrzeugsturz und dreidimensionale Hörweite vor der Sprecherwahl prüfen',()=>{
  const {session,world,car,people,player}=scene()
  const pose={x:0,y:0,z:8,yaw:0}
  const seated=new NpcHealth(pose,{...pose},{seated:true})
  people.bodies=[seated]
  car.position.set(1.74,0,8)
  people.vehicles=[{car,spec:car.spec,c:1,s:0,vx:0,vz:-10,speed:10}]
  const reactions=new NpcReactions()
  const step=()=>reactions.update(1/60,session)
  const remove=world.box(.35,8,.05,4,1.32)
  assert.equal(step(),undefined)
  remove()
  player.position.y=45
  assert.equal(step(),undefined)
  player.position.y=0
  seated.impulse={down:true}
  assert.equal(step(),undefined)
  seated.impulse=null
  assert.equal(step(),seated)
})

function voiceGraph() {
  const {session,npc}=scene()
  const audio=new GameAudio({getElementById:()=>({value:'75'})})
  const starts=[]
  const param=()=>({setTargetAtTime(value){this.value=value}})
  const node=()=>({
    gain:param(),pan:param(),
    connect(next){this.next=next;return next},
    disconnect(){this.disconnected=true},
    start(){starts.push(this)},
    stop(){this.stopped=true}
  })
  audio.ctx={state:'running',currentTime:0,createBufferSource:node,createGain:node,createStereoPanner:node}
  for(const key of ['master','effects','vehicles','ambience']) audio[key]=node()
  audio.voicePools.male=new VoicePool()
  audio.voicePools.male.buffers.push({duration:2.665})
  audio.paused=false
  const tick=(struckNpc=null,yaw=0)=>audio.updateVoice(1/60,session,yaw,{struckNpc})
  return {session,npc,audio,starts,tick}
}

test('Eine räumliche Stimme folgt der Person und der Kamera über den Effektkanal',()=>{
  const {audio,tick,npc,starts}=voiceGraph()
  npc.pose.x=1
  tick(npc)
  const [source]=starts,gain=source.next,stereo=gain.next
  assert.equal(source.buffer,audio.voicePools.male.buffers[0])
  assert.equal(stereo.next,audio.effects)
  const near=gain.gain.value
  assert.ok(stereo.pan.value>0)
  npc.pose.x=8
  tick(npc,Math.PI)
  assert.ok(stereo.pan.value<0 && gain.gain.value<near)
  assert.equal(starts.length,1)
  source.onended()
  assert.ok(source.disconnected && gain.disconnected && stereo.disconnected)
  assert.equal(audio.voice,null)
})

test('Stumm, Sitzwechsel, Bewusstlosigkeit und Reset verwerfen laufende und verspätete Zurufe',()=>{
  const {session,npc,audio,starts,tick}=voiceGraph()
  const pool=audio.voicePools.male,buffer=pool.buffers.pop()
  tick(npc)
  audio.ctx.currentTime+=1
  pool.buffers.push(buffer)
  tick()
  assert.equal(starts.length,0)
  audio.resetVoice()
  audio.controls.effects.value='0'
  tick(npc)
  assert.equal(starts.length,0)
  audio.controls.effects.value='75'
  tick(npc)
  audio.controls.muted.checked=true
  audio.mix()
  assert.ok(starts[0].stopped)
  audio.controls.muted.checked=false
  audio.resetVoice()
  tick(npc)
  audio.resetVoice()
  assert.ok(starts[1].stopped)
  tick(npc)
  starts[1].onended()
  assert.equal(audio.voice.source,starts[2])
  npc.hp=0
  tick()
  assert.ok(starts[2].stopped)
  audio.resetVoice()
  npc.hp=100
  tick(npc)
  session.people.bodies=[]
  tick()
  assert.ok(starts[3].stopped)
  assert.equal(audio.voice,null)
})
