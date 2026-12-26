import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Scene } from 'three'
import { spawn } from '../src/area.js'
import { createIndex } from '../src/spatial.js'
import { ChunkManager } from '../src/chunks.js'
import { CollisionWorld } from '../src/collision.js'
import { FollowCamera } from '../src/camera.js'
import { Player, HEIGHT } from '../src/player.js'
import { terrain, worldY } from '../src/terrain.js'
import { thurbo } from '../src/thurboSite.js'
import { addThurboPhysics } from '../src/thurboPhysics.js'

const {point,local,doors,railY,steps}=thurbo
const coord=({x,z})=>local(x,z)
const height=p=>worldY(p)-railY(coord(p)[0])
function simulation(world) {
  const player=new Player(),p=player.position
  const camera=new FollowCamera(new PerspectiveCamera(58,2.16,.07,400),world)
  const start=(x,z,y)=>{
    const [u,v]=point(x,z)
    player.reset({x:u,z:v,y:y-terrain(u,v),yaw:thurbo.yaw})
    camera.reset(player)
  }
  function walk(dx,dz,running=false,jump=false) {
    const [u,v]=point(dx,dz),[x,z]=point(0)
    const input={axes:()=>({forward:dx||dz?1:0,right:0,running}),jump}
    player.update(1/30,input,Math.atan2(x-u,z-v),world)
    return coord(p)
  }
  return {player,p,camera,start,walk}
}

test('Gleis 3 – über beide Tritte ein- und aussteigen, geschlossene Seite und Türrahmen bleiben fest',()=>{
  const world=new CollisionWorld(),chunks=new ChunkManager(new Scene(),world,{index:createIndex()})
  const {player,p,start,walk,camera}=simulation(world)
  for(const d of doors) for(const running of [false,true]) for(const offset of [-.39,0,.39]) {
    start(d+offset,2.69,thurbo.platformY(d))
    chunks.plan(p)
    const [high,low]=steps(d)
    for(const dir of [-1,1]) {
      const visited=new Set()
      for(let i=0;i<60;i++) {
        const [x,z]=walk(0,dir,running)
        const target=z<high.from?railY(x)+.585:z<high.to?high.y:z<low.to?low.y:terrain(p.x,p.z)+.28
        assert.ok(player.grounded&&Math.abs(worldY(p)-target)<.025,[d,x,z,worldY(p),target].join())
        if(z<1.35||z>2.21) assert.equal(chunks.train.inside(p),z<1.35)
        camera.update(1/30,player,chunks.train.inside(p))
        const view=camera.camera.position
        if(Math.abs(coord(view)[1])<1.4) assert.ok(height(view)<3)
        if(z>=high.from&&z<low.to) visited.add(z<high.to?high:low)
        if(dir===1&&z>2.55) break
        if(dir===-1&&z< -1.04) break
      }
      assert.equal(visited.size,2)
      const [x,z]=coord(p)
      assert.ok(Math.abs(x-d-offset)<.01)
      assert.ok(dir===1?z>2.55:z> -1.12&&z< -1.04,[d,z].join())
    }
    start(d+(offset<0?-.97:.97),2.61,thurbo.platformY(d))
    for(let i=0;i<22;i++) walk(0,-1,running)
    assert.ok(coord(p)[1]>1.93)
    chunks.plan(spawn)
    assert.equal(world.nearby(p).length,0)
  }
  chunks.dispose()
  assert.equal(world.cells.size,0)
})

test('Die Figur durchquert alle Wagen, beide Übergänge und die vier Treppen, auch im Rennen',()=>{
  const world=new CollisionWorld(),release=addThurboPhysics(world,thurbo)
  const {player,p,start,walk}=simulation(world)
  for(const running of [false,true]) for(const dir of [1,-1]) {
    start(dir>0?4.35:50,0,railY(dir>0?4.35:50)+1)
    for(let i=0;i<455;i++) {
      const old=height(p),[x,z]=walk(dir,0,running)
      assert.ok(Math.abs(z)<.01&&player.grounded,[x,z].join())
      assert.ok(Math.abs(old-height(p))<.22,[x,old,height(p)].join())
      if(doors.some(d=>Math.abs(d-x)<.69)) assert.ok(Math.abs(height(p)-.585)<.01)
      if(dir>0?x>50.31:x<4.14) break
    }
    for(let i=0;i<6;i++) walk(dir,0,running)
    const [x]=coord(p)
    assert.ok(dir>0?x>50.31&&x<50.36:x>4.1&&x<4.14,String(x))
  }
  release()
  assert.equal(world.cells.size,0)
})

test('Sitze und WC sperren, der Kameraschwenk und der Sprung bleiben unter dem Wagendach',()=>{
  const world=new CollisionWorld(),release=addThurboPhysics(world,thurbo)
  const {p,player,walk,start,camera}=simulation(world)
  for(const [x,y,ceiling] of [[5.2,1,3],[10,.585,3],[19,.585,2.75],[26,.585,3],[38.5,1,3],[42,.585,3]]) {
    start(x,0,railY(x)+y)
    for(let i=0;i<70;i++) {
      walk(0,0,false,i===0)
      camera.drag(24,i<34?22:-22)
      camera.update(1/30,player,true)
      const view=camera.camera.position
      assert.ok(height(p)+HEIGHT<=ceiling+.01,[x,height(p)].join())
      assert.ok(height(view)<ceiling&&Math.abs(coord(view)[1])<1.41,[x,coord(view),height(view)].join())
    }
    assert.ok(player.grounded&&Math.abs(height(p)-y)<.01)
    for(let i=0;i<12;i++) walk(0,-1,true)
    assert.ok(coord(p)[1]>-.25,[x,coord(p)].join())
  }
  release()
})

test('Sprünge im Einstieg bleiben unter der Decke und unter den Zugzielanzeigen',()=>{
  const world=new CollisionWorld(),release=addThurboPhysics(world,thurbo)
  const {p,player,walk,start}=simulation(world)
  for(const x of [...doors,7.55,9.175,30.466,44.983]) {
    start(x,0,railY(x)+.585)
    let peak=0
    for(let i=0;i<40;i++) {
      walk(0,0,false,i===0)
      peak=Math.max(peak,height(p)+HEIGHT)
    }
    const ceiling=doors.includes(x)?3:2.71
    assert.ok(player.grounded&&Math.abs(peak-ceiling)<.01,[x,peak].join())
  }
  release()
})

test('Beide Kupplungen und die Puffer sperren, die abgerundeten Ecken bleiben frei',()=>{
  const world=new CollisionWorld(),release=addThurboPhysics(world,thurbo)
  for(const end of [x=>x,x=>thurbo.length-x]) {
    const free=(x,z)=>world.clearBox(...point(end(x),z),thurbo.yaw,.05,.05,HEIGHT)
    assert.ok(!free(.1,0))
    for(const side of [-1,1]) {
      assert.ok(!free(.38,side*.89))
      assert.ok(free(.61,side*1.42))
      assert.ok(!free(1.5,side*1.42))
    }
  }
  release()
})
