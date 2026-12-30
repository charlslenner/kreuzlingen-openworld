import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Group,Raycaster,Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { interiorTargets } from '../src/interactionInteriors.js'
import { Interactions } from '../src/interactions.js'
import { CollisionWorld } from '../src/collision.js'
import { Player } from '../src/player.js'
import { terrain } from '../src/terrain.js'
import { berneggColliders } from '../src/bernegg.js'
import { BERNEGG } from '../src/berneggSite.js'
import { createBerneggModel } from '../src/berneggModel.js'
import { dreispitzColliders } from '../src/dreispitzCollision.js'
import { DREISPITZ } from '../src/dreispitzSite.js'
import { createDreispitzModel } from '../src/dreispitzModel.js'
import { egelseeColliders } from '../src/egelseeCollision.js'
import { EGELSEE } from '../src/egelseeSite.js'
import { createEgelseeModel } from '../src/egelsee.js'
import { haldenColliders } from '../src/haldenCollision.js'
import { HALDEN } from '../src/haldenSite.js'
import { createHaldenModel } from '../src/halden.js'
import { houseColliders } from '../src/doldenCollision.js'
import { DOLDEN } from '../src/doldenSite.js'
import { createDoldenModel } from '../src/doldenModel.js'
import { unusColliders } from '../src/unusCollision.js'
import { UNUS } from '../src/unusSite.js'
import { createUnusModel } from '../src/unus.js'

const objects=[]
interiorTargets(o=>objects.push(o))
const all=objects.flatMap(o=>o.slots.map((seat,i)=>({...seat,id:o.id+'/'+i,mode:o.mode})))

test('Interaktive Orte · eindeutige Oberflächen und zugängliche Standorte im jeweiligen Geschoss',()=>{
  const world=new CollisionWorld()
  const sites=[dreispitzColliders,berneggColliders,egelseeColliders,haldenColliders,houseColliders,unusColliders]
  const parts=sites.map(site=>site(world))
  const player=new Player(),follow={yaw:0},system=new Interactions({player,world,follow})
  assert.equal(new Set(objects.map(o=>o.id)).size,objects.length)
  for(const seat of all) {
    const {x,z,y}=seat.access
    assert.ok([x,z,y,seat.yaw,seat.x,seat.z,seat.y].every(Number.isFinite),seat.id)
    follow.yaw=seat.mode==='rail'?seat.yaw:Math.atan2(x-seat.x,z-seat.z)
    player.reset({x,z,y:y-terrain(x,z),yaw:follow.yaw})
    const choice=system.choice(null,true)
    assert.equal(choice?.id,seat.id)
    assert.ok(system.start(player,choice),seat.id)
    for(let i=0;i<130;i++) system.advance(player,1/15)
    assert.equal(player.interaction?.phase,seat.rest?'LYING':seat.mode==='rail'?'LEANING':'SEATED',seat.id)
    const p=seat.rest??seat
    assert.ok(Math.hypot(p.x-player.position.x,p.z-player.position.z)<.001,seat.id)
    assert.ok(Math.abs(player.worldY+player.interaction.height-p.y)<.001,seat.id)
    system.stop(player)
    for(let i=0;i<125 && player.interaction;i++) system.advance(player,1/15)
    assert.ok(!player.interaction && !system.claims.size,seat.id)
  }
  parts.forEach(p=>p.dispose())
})

test('Interaktive Orte · Freifläche vor jedem Stuhl und Blick zur Dreispitz-Bühne',()=>{
  const rows=objects.filter(o=>o.kind==='Konzertstuhl')
  assert.equal(rows.length,23)
  assert.equal(rows.flatMap(o=>o.slots).length,124)
  for(const row of rows) for(const p of row.slots) {
    assert.equal(p.yaw,DREISPITZ.yaw)
    const d=Math.hypot(p.access.x-p.x,p.access.z-p.z)
    assert.ok(d>.55 && d<.8,row.id)
  }
})

async function decode(url) {
  return this.parseAsync(Uint8Array.from(await readFile(new URL(url))).buffer,'')
}

test('Interaktive Orte · Oberkante direkt am exportierten Modell messen',async t=>{
  t.mock.method(GLTFLoader.prototype,'loadAsync',decode)
  const mismatch=[]
  for(const [key,site,build] of [['bernegg',BERNEGG,createBerneggModel],
    ['dreispitz',DREISPITZ,createDreispitzModel],['egelsee',EGELSEE,createEgelseeModel],
    ['halden',HALDEN,createHaldenModel],['dolden',DOLDEN,createDoldenModel],['unus',UNUS,createUnusModel]]) {
    const root=new Group(),model=build(root)
    await model.ready
    root.updateMatrixWorld(true)
    root.traverse(mesh=>mesh.geometry?.computeBoundingBox())
    // Senkrecht durch den ganzen Oberkörper, bei den Geländern auf Höhe
    // der aufliegenden Unterarme. Ein Hindernis über dem Polster zählt mit.
    const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,1.25)
    const c=Math.cos(site.yaw),s=Math.sin(site.yaw)
    for(const seat of all.filter(p=>p.id.startsWith(key))) {
      for(const p of [seat,seat.rest].filter(Boolean)) {
        const reach=seat.mode==='rail'?.395:0
        const dx=p.x-site.x-reach*Math.sin(p.yaw),dz=p.z-site.z-reach*Math.cos(p.yaw),h=p.y-site.y
        ray.ray.origin.set(c*dx-s*dz,h+1.2,s*dx+c*dz)
        if(site===UNUS) model.update(ray.ray.origin.x,h,ray.ray.origin.z)
        const top=ray.intersectObject(root,true)[0]?.point.y
        if(!(Math.abs(top-h)<.021)) mismatch.push([seat.id,h.toFixed(3),top?.toFixed(3)].join(' '))
      }
    }
    model.dispose()
  }
  assert.deepEqual(mismatch,[])
})
