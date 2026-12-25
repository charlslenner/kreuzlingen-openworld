import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene, Vector3 } from 'three'
import { bahnhof, loewen, mamma, national, project, roads, trees } from '../src/area.js'
import { ChunkManager } from '../src/chunks.js'
import { CollisionWorld } from '../src/collision.js'
import { Car } from '../src/car.js'
import { Player } from '../src/player.js'
import { createIndex } from '../src/spatial.js'
import { terrain } from '../src/terrain.js'
import { floorHeight } from '../src/roadSurface.js'
import { kerbProfile } from '../src/kerbProfile.js'

const {at,segments,local}=national
const index=createIndex()

test('Nationalstrasse nutzt die Kartenachsen vom bestehenden Nordarm bis zur Bahnhofstrasse',()=>{
  assert.equal(segments.size,39)
  assert.equal(national.circle.length,16)
  for(const road of segments) {
    assert.ok(roads.includes(road))
    for(const other of [loewen,bahnhof,mamma]) assert.ok(!other.segments.has(road))
  }
  for(const [x,z] of [[312.85,393.09],[301.55,283.21],[293.37,205.01],[274.88,24.56],
    [264.26,-72.88],[266.36,-160.54]]) {
    assert.ok(new Vector3(...at(z),0).distanceTo(new Vector3(...project([x,z]),0))<.001)
  }
  assert.ok(terrain(...at(393))-terrain(...at(-144))>10)
  const corridor=trees.map(local).filter(([u,d])=>u<394&&u> -141&&Math.abs(d)<7.5)
  assert.ok(corridor.every(([,d])=>Math.abs(d)>3.3))
  assert.ok(corridor.some(([u,d])=>u>318&&u<366&&d<0))
  assert.ok(!corridor.some(([u,d])=>u>31&&u<85&&d<0))
})

test('Freie Knoten, Parkzufahrten, ebene Querungen und beidseitige Randsteine',()=>{
  const world=new CollisionWorld(),chunks=new ChunkManager(new Scene(),world,{index})
  function check(u,d,w,h) {
    const [x,z]=at(u,d),[a,b]=at(u,d+1)
    chunks.plan({x,z})
    assert.equal(floorHeight(x,z),0)
    assert.ok(world.clearBox(x,z,Math.atan2(a-x,b-z),w,h,1.85),'Blockiert bei '+[u,d])
  }
  for(const u of [140,289]) for(let d=-4;d<4;d+=.2) {
    check(u,d,.34,.34)
    assert.equal(kerbProfile(world,...at(u,d),.32),0)
  }
  for(const [u,k,n,dz] of [[393,-1,13,.135],[313.68,-1,12,.296],[283.21,-1,13,-.01],
    [277.6,1,12,-.063],[205,-1,14,.037],[151,-1,15,.063],[151,1,15,-.16],
    [111,-1,18,0],[81,-1,16,0],[24.56,-1,11,.093],[-72.88,-1,14,.088]]) {
    for(let i=0;i<n;i+=.4) check(u+dz*i,k*i,1.02,2.27)
  }
  for(const k of [-1,1]) {
    check(174,0,.5,.5)
    assert.ok(kerbProfile(world,...at(174,k*3.03),.32)>.05)
  }
  assert.equal(kerbProfile(world,...at(180,-3.03),.32),0)
  chunks.dispose()
  assert.equal(world.kerbs.size,0)
  assert.equal(world.cells.size,0)
})

test('Beide Trottoirs und wiederholte Fahrten bis zur Bahnhofsquerung',()=>{
  const world=new CollisionWorld(),chunks=new ChunkManager(new Scene(),world,{index})
  const east=[[398,5],[387,5.5],[382,6.61],[352,6.61],[346,4.65],[335,4.65],
    [328,6.47],[295,6.47],[289,4.77],[273,4.77],[267,6.34],[244,6.34],[240,4.38],
    [163,4.38],[159,5.14],[143,5.24],[140,5.26],[135,5.71],[28,5.71],
    [21,6.47],[-25,6.47],[-36,4.38],[-54,4.26],[-60,5.22],[-72,5.12],
    [-81,4.05],[-99,4.05],[-108,5],[-143,4.7]]
  const west=[[398,-4.38],[375,-4.38],[367,-5.41],[356,-5.62],[352,-5.66],[323,-5.66],
    [319,-4.49],[314,-4.49],[310,-6.06],[297,-6.06],[290,-3.71],[287,-3.65],
    [281,-4.24],[166,-4.24],[159,-4.96],[143,-5.58],[139,-4.12],[30,-4.12],
    [-78,-4.29],[-84,-6.84],[-99,-6.79],[-114,-4.64],[-145,-4.63]]
  for(const [speed,k,knots] of [[0,1,east],[0,-1,west],[30,1],[50,-1],[12,1]]) {
    const path=[]
    for(let u=398;u>=-143;u-=.25) {
      let d=k*1.43
      if(knots) {
        const j=knots.findIndex(([z])=>z<=u)
        const [z,b]=knots[j],[y,a]=knots[j-1]??knots[j]
        d=a+(b-a)*(y-u)/(y-z||1)
      } else d+=k*2.24*Math.max(0,1-Math.abs(151-u)/12)
      const [x,z]=at(u,d)
      path.push(new Vector3(x,0,z))
    }
    if(k<0) path.reverse()
    const body=speed?new Car():new Player(),p=body.position
    const {x,z}=path[0],yaw=Math.atan2(x-path[4].x,z-path[4].z)
    if(speed) {p.set(x,0,z);body.yaw=yaw}
    else body.reset({x,z,yaw})
    let i=0,max=0
    const input={axes:()=>({forward:1,right:0})}
    for(let t=0;t<5600&&i<path.length-3;t++) {
      while(i+1<path.length&&p.distanceTo(path[i+1])<p.distanceTo(path[i])) i++
      const target=path[Math.min(path.length-1,i+(speed?17:3))]
      const angle=Math.atan2(p.x-target.x,p.z-target.z)
      chunks.plan(p,body.velocity)
      if(speed) {
        const [u]=local([p.x,p.z])
        const slow=Math.abs(u-151)<28||u< -62
        const v=Math.min(speed,slow?19:50)/3.6
        input.gas=body.speed<v
        input.brake=body.speed>v+1
        input.steer=Math.max(-1,Math.min(1,Math.sin(body.yaw-angle)*3.6))
        body.update(1/30,input,world,chunks)
        assert.ok(Number.isFinite(body.contact)&&!body.impact)
        max=Math.max(max,body.speed)
      } else body.update(1/30,input,angle,world)
      assert.equal(p.y,0)
      assert.ok(p.distanceTo(path[i])<(speed?1.25:.45),'Spur '+[k,speed,...local([p.x,p.z])])
    }
    assert.ok(i>=path.length-3,'Halt '+[k,speed,...local([p.x,p.z])])
    assert.ok(max*3.6>=speed-.3)
  }
  chunks.dispose()
  assert.equal(world.kerbs.size,0)
  assert.equal(world.cells.size,0)
})
