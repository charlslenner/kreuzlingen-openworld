import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { CollisionWorld } from '../src/collision.js'
import { WORLD } from '../src/config.js'
import { DREISPITZ,dreispitzWorld } from '../src/dreispitzSite.js'
import { createDreispitz } from '../src/dreispitzHall.js'
import { galleryHeight,stageHeight } from '../src/dreispitzLevels.js'
import { surfaceType } from '../src/surfaceType.js'
import { terrain } from '../src/terrain.js'

function setup() {
  const world=new CollisionWorld(),scene=new Scene()
  const player={position:{},yaw:DREISPITZ.yaw,grounded:true}
  const session={subject:player,player,input:{},driving:false}
  const count={loaded:0,refreshed:0,disposed:0}
  const house=createDreispitz(scene,world,()=>{
    count.loaded++
    return {ready:Promise.resolve(),update(){},dispose(){count.disposed++}}
  },()=>{count.refreshed++})
  function step(u,t,h=0) {
    const [x,z]=dreispitzWorld(u,-t)
    player.position={x,z,y:DREISPITZ.y+h-terrain(x,z)}
    assert.equal(house.update(1/60,session),false)
    return player.position
  }
  return {scene,world,house,count,step}
}

test('Dreispitz · Ortsanzeige, Innenkamera und Bodenbelag wechseln mit dem Raum',()=>{
  const {house,step}=setup()
  for(const [x,t,h,name,kind] of [
    [11,10,0,'Esplanade','concrete'],[25,13,0,'Foyer','concrete'],
    [39.7,17,0,'Saal','shop'],[43,42,stageHeight,'Bühne','shop'],
    [29.44,45,1.4,'Galerietreppe','concrete'],[25,13,galleryHeight,'Oberes Foyer','concrete'],
    [39.7,9,galleryHeight,'Galerie','concrete']
  ]) {
    const p=step(x,t,h)
    assert.equal(house.location,'Dreispitz · '+name)
    assert.equal(house.inside,name!=='Esplanade')
    assert.equal(surfaceType(p),kind)
    assert.equal(house.interact(),false)
    assert.equal(house.riding,false)
  }
  step(39.7,17,9)
  assert.equal(house.inside,false)
  assert.equal(house.location,'')
  house.dispose()
})

test('Dreispitz · einmal über Abschnittsgrenzen laden und beim Verlassen vollständig freigeben',async()=>{
  const {scene,world,house,count,step}=setup()
  step(39.7,55+WORLD.buildingView)
  assert.equal(house.root.visible,true)
  assert.equal(world.cells.size,0)
  await Promise.resolve()
  assert.equal(count.refreshed,1)
  step(12,1)
  const cells=world.cells.size
  assert.ok(cells>0)
  const access=house.root.getObjectByName('Dreispitz · Erschliessung')
  const pending=new Set()
  access.traverse(mesh=>{
    if(mesh.isMesh) for(const asset of [mesh.geometry,mesh.material]) {
      pending.add(asset)
      asset.addEventListener('dispose',()=>pending.delete(asset))
    }
  })
  assert.ok(pending.size>=2)
  house.reset()
  step(36,46,stageHeight)
  step(39,9,galleryHeight)
  assert.equal(world.cells.size,cells)
  assert.equal(count.loaded,1)
  step(13,57+WORLD.buildingView)
  assert.equal(count.disposed,0)
  step(13,57+WORLD.buildingView+WORLD.hysteresis)
  assert.equal(count.disposed,1)
  assert.equal(pending.size,0)
  assert.equal(house.root.visible,false)
  assert.equal(world.cells.size,0)
  step(25,17)
  assert.equal(count.loaded,2)
  assert.equal(world.cells.size,cells)
  house.dispose()
  assert.equal(count.disposed,2)
  assert.equal(world.cells.size,0)
  assert.equal(scene.children.length,0)
})
