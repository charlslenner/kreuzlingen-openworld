import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { centre, country } from '../src/area.js'
import { CollisionWorld } from '../src/collision.js'
import { WORLD } from '../src/config.js'
import { BODY, Player } from '../src/player.js'
import { inAirspace } from '../src/helicopter.js'
import { DREISPITZ, dreispitzLocal, dreispitzWorld } from '../src/dreispitzSite.js'
import { dreispitzBoundary } from '../src/dreispitzBoundary.js'

const distance=(x,z)=>Math.hypot(x-centre[0],z-centre[1])

test('Dreispitz · Ausnahme nur zu Fuss auf dem Platz und im Saalbau',()=>{
  const world=new CollisionWorld()
  assert.equal(WORLD.radius,1000)
  for(const point of [[9,-24],[25,-32],[39.7,-36],[39.7,-45],[29,-39],[47,-55]]) {
    const [x,z]=dreispitzWorld(...point)
    assert.ok(distance(x,z)>WORLD.radius)
    assert.ok(country.containsDisc(x,z,BODY))
    assert.equal(dreispitzBoundary(x,z,false),'')
    assert.match(dreispitzBoundary(x,z,true),/zu Fuss/)
    assert.equal(world.clearBox(x,z,DREISPITZ.yaw,.8,1.98,1.4),false)
    assert.equal(inAirspace(x,z,1),false)
    const p=new Vector3(x,0,z)
    world.resolve(p,0,new Vector3())
    assert.ok(Math.hypot(p.x-x,p.z-z)<1e-6)
  }
})

test('Dreispitz · direkt an den Plattenkanten gleiten, keine Freigabe zum Schulareal',()=>{
  const world=new CollisionWorld()
  for(const [u,v,edgeX,edgeZ] of [[-.05,-20,0,-20],[10,-46.15,10,-46.1],
    [22.65,-51,22.7,-51],[39.7,-56.25,39.7,-56.2],[47.75,-40,47.7,-40]]) {
    const [x,z]=dreispitzWorld(u,v)
    assert.equal(dreispitzBoundary(x,z,false),undefined)
    const p=new Vector3(x,0,z)
    world.resolve(p,0,new Vector3())
    const [a,b]=dreispitzLocal(p.x,p.z)
    assert.ok(Math.hypot(a-edgeX,b-edgeZ)<1e-6)
    assert.equal(dreispitzBoundary(p.x,p.z,false),'')
  }
  // Auf beiden Seiten des Grundstücks weiterhin am unveränderten Kreis stoppen.
  for(const [u,v] of [[-4,0],[51,-34]]) {
    const [x,z]=dreispitzWorld(u,v)
    const d=distance(x,z),dx=(x-centre[0])/d,dz=(z-centre[1])/d
    const p=new Vector3(centre[0]+999*dx,0,centre[1]+999*dz)
    for(let j=0;j<50;j++) {
      p.x+=dx*.05
      p.z+=dz*.05
      world.resolve(p,p.y,new Vector3())
      assert.ok(distance(p.x,p.z)<=WORLD.radius+1e-6)
    }
    assert.ok(Math.abs(distance(p.x,p.z)-WORLD.radius)<1e-6)
  }
})

for(const hz of [30,60,120]) test('Dreispitz · über den Kreis und zurück im Mittelgang bei '+hz+' Hz',()=>{
  const world=new CollisionWorld(),player=new Player()
  const [x,z]=dreispitzWorld(39.7,-18)
  player.reset({x,z,yaw:DREISPITZ.yaw})
  const input={axes:()=>({right:0,forward:1,running:true})}
  for(const sign of [1,-1]) {
    const yaw=DREISPITZ.yaw+(sign===1?0:Math.PI)
    for(let i=0;i<2*hz;i++) {
      const {x,z}=player.position
      player.update(1/hz,input,yaw,world)
      assert.ok(Math.hypot(player.position.x-x,player.position.z-z)<8.34/hz)
    }
    assert.equal(distance(player.position.x,player.position.z)>WORLD.radius,sign===1)
  }
})
