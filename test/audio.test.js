import test from 'node:test'
import assert from 'node:assert/strict'
import { GameAudio,footSurface,attenuation } from '../src/audio.js'
import { GEARS } from '../src/config.js'
import { transmission,motorWave } from '../src/engineSound.js'

test('Schrittbelag berücksichtigt Shop, Vorplatz, Fahrbahn, Trottoir und Wiese',()=>{
  const cell={roads:[{p:[[298,120],[330,120]],kind:'secondary'}],parking:[]}
  const floor=(x,z)=>footSurface({x,z,y:0},cell)
  assert.equal(floor(0,-5),'shop')
  assert.equal(floor(2,8),'concrete')
  assert.equal(floor(310,120),'asphalt')
  assert.equal(floor(310,125),'concrete')
  assert.equal(floor(310,130),'grass')
})

test('Akustische Schaltpunkte mit Hysterese, unterschiedliche Zündfolgen und Hörgrenze',()=>{
  const ctx={createPeriodicWave:(re,im)=>[...re,...im]}
  const car=motorWave(ctx,'car'),bike=motorWave(ctx,'bike'),bus=motorWave(ctx,'bus')
  assert.notDeepEqual(car,bike)
  assert.notDeepEqual(car,bus)
  for(const values of [car,bike,bus]) assert.ok(values.every(Number.isFinite))
  const first=GEARS.car.limits[0]
  assert.equal(transmission('car',first*.91),0)
  assert.equal(transmission('car',first*.94),1)
  assert.equal(transmission('car',first*.91,1),1)
  assert.equal(transmission('car',first*.70,1),0)
  assert.equal(transmission('bike',GEARS.bike.nominal),5)
  assert.equal(attenuation(0,72),1)
  assert.ok(attenuation(10,72)>attenuation(50,72))
  assert.equal(attenuation(72,72),0)
})

test('Audio beginnt erst nach Freigabe, behält einen Kontext und speichert getrennte Pegel',()=>{
  const state=new Map(),controls=new Map()
  const doc={getElementById(id) {
    if(!controls.has(id)) controls.set(id,{value:65})
    return controls.get(id)
  }}
  let count=0
  class Context {
    state='suspended'
    constructor(){count++}
    async resume(){this.state='running'}
    async suspend(){this.state='suspended'}
  }
  globalThis.window={AudioContext:Context,localStorage:{getItem:k=>state.get(k),setItem:(k,v)=>state.set(k,v)}}
  try {
    const sound=new GameAudio(doc)
    sound.setup=ctx=>{sound.ctx=ctx}
    assert.equal(count,0)
    controls.get('vehicles').value=21
    controls.get('vehicles').oninput()
    controls.get('vehicles').value=90
    new GameAudio(doc)
    assert.equal(controls.get('vehicles').value,21)
    assert.equal(controls.get('ambience').value,65)
    sound.enable()
    for(let i=0;i<12;i++) {
      sound.pause()
      assert.equal(sound.ctx.state,'suspended')
      sound.enable()
      assert.equal(sound.ctx.state,'running')
    }
    assert.equal(count,1)
  } finally {delete globalThis.window}
})
