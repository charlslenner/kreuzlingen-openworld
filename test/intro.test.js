import test from 'node:test'
import assert from 'node:assert/strict'
import { playIntro } from '../src/intro.js'

function setup(t,{blocked=false,error=null}={}) {
  t.mock.timers.enable({apis:['setTimeout']})
  const doc=new EventTarget()
  const elements={}
  doc.getElementById=id=>elements[id]??=new EventTarget()
  const video=doc.getElementById('introVideo')
  let starts=0,releases=0
  Object.assign(video,{
    error,paused:true,src:'intro.mp4',
    async play() {
      starts++
      if(blocked && starts===1) throw new DOMException('Gesperrt','NotAllowedError')
      this.paused=false
    },
    pause() { this.paused=true; this.dispatchEvent(new Event('pause')) },
    removeAttribute(key) { delete this[key] },
    load() { releases++ }
  })
  const intro=playIntro(doc)
  t.after(intro.finish)
  return {doc,video,done:intro.done,skip:elements.introSkip,play:elements.introPlay,
    starts:()=>starts,releases:()=>releases}
}

test('Nur das erste Ende gibt das Video frei und entfernt die Eingaben',async t=>{
  const {doc,video,skip,done,releases,starts}=setup(t)
  assert.equal(video.muted,true)
  assert.equal(video.paused,false)
  video.dispatchEvent(new Event('ended'))
  await done
  skip.dispatchEvent(new Event('click'))
  doc.dispatchEvent(new Event('visibilitychange'))
  assert.equal(releases(),1)
  assert.equal(starts(),1)
  assert.ok(video.paused && !video.src)
})

test('Blockierte automatische Wiedergabe wartet auf eine Eingabe',async t=>{
  const {video,play,skip,done,releases}=setup(t,{blocked:true})
  await Promise.resolve()
  assert.equal(play.hidden,false)
  t.mock.timers.tick(30000)
  assert.equal(releases(),0)
  play.dispatchEvent(new Event('click'))
  assert.ok(play.hidden && !video.paused)
  skip.dispatchEvent(new Event('click'))
  await done
  assert.ok(video.paused)
})

test('Hintergrund pausiert den Film und die Zeit bis zum Abbruch',async t=>{
  const {doc,video,done,releases,starts}=setup(t)
  doc.hidden=true
  doc.dispatchEvent(new Event('visibilitychange'))
  assert.ok(video.paused)
  t.mock.timers.tick(30000)
  assert.equal(releases(),0)
  doc.hidden=false
  doc.dispatchEvent(new Event('visibilitychange'))
  assert.equal(starts(),2)
  t.mock.timers.tick(9000)
  video.dispatchEvent(new Event('timeupdate'))
  t.mock.timers.tick(6000)
  assert.equal(releases(),0)
  t.mock.timers.tick(6000)
  await done
  assert.equal(releases(),1)
})

test('Auch ein bereits vor dem Skript fehlgeschlagener Film gibt den Spielstart frei',async t=>{
  const {done,starts,releases}=setup(t,{error:{code:4}})
  await done
  assert.equal(starts(),0)
  assert.equal(releases(),1)
})

test('Leertaste überspringt einmal und bleibt anschliessend für das Spiel frei',async t=>{
  const {doc,done}=setup(t)
  const press=()=>doc.dispatchEvent(Object.assign(new Event('keydown',{cancelable:true}),{code:'Space'}))
  assert.equal(press(),false)
  await done
  assert.equal(press(),true)
})
