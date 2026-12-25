import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene, Vector3 } from 'three'
import { buildings, haupt, national, project, roads, schuetzen, trees } from '../src/area.js'
import { treePits } from '../src/schuetzenAxis.js'
import { elevation } from '../src/landmarks.js'
import { kerbProfile } from '../src/kerbProfile.js'
import { floorHeight } from '../src/roadSurface.js'
import { terrain } from '../src/terrain.js'
import { createIndex } from '../src/spatial.js'
import { ChunkManager } from '../src/chunks.js'
import { CollisionWorld } from '../src/collision.js'
import { Car } from '../src/car.js'
import { Player } from '../src/player.js'
import { CAR } from '../src/config.js'

const {at,local,segments,nodes}=schuetzen
const index=createIndex()
const cells=[...index.cells.values()]

test('13 TLM-Kanten verbinden Hauptstrasse, bestehenden Minikreisel und Konstanzerstrasse',()=>{
  assert.equal(segments.size,13)
  assert.equal(national.circle.length,16)
  for(const segment of segments) {
    assert.ok(roads.includes(segment))
    assert.ok(!national.segments.has(segment)&&!haupt.segments.has(segment))
  }
  const close=(p,q)=>assert.ok(Math.hypot(p[0]-q[0],p[1]-q[1])<1e-6)
  for(const [x,z] of nodes) {
    close(at(x),project([x,z]))
    close(local(at(x,4.3)),[x,4.3])
  }
  close(at(681.33),haupt.nodes[27])
  close(at(287.74),national.centre)
  close(at(-54.18),project([-54.18,75.21]))
  const owners=cells.flatMap(c=>c.buildings).filter(b=>b.frontage?.street==='Schützenstrasse')
  assert.equal(owners.length,47)
  assert.equal(new Set(owners).size,47)
  assert.equal(new Set(owners.map(b=>b.frontage.id)).size,47)
  assert.equal(buildings.filter(b=>b.egid==='191660695').length,1)
  for(const [x,d] of treePits) {
    const [u,v]=at(x,d)
    assert.equal(trees.filter(([a,b])=>Math.hypot(u-a,v-b)<2.8).length,1)
  }
  const signs=cells.flatMap(c=>c.signs).filter(s=>s.labels.some(l=>l.name==='Karussell'))
  assert.equal(signs.length,2)
  assert.deepEqual(signs.map(s=>Math.sign(local([s.x,s.z])[1])).sort(),[-1,1])
})

test('Querungen, Einmündungen, vier Kreiselarme und die beiden Zu- und Ausfahrten bleiben frei',()=>{
  const world=new CollisionWorld(),chunks=new ChunkManager(new Scene(),world,{index})
  function clear([x,z],angle,w,d) {
    chunks.plan({x,z})
    assert.ok(world.clearBox(x,z,angle,w,d,1.82),'Blockiert bei '+local([x,z]))
    assert.equal(floorHeight(x,z),0)
  }
  function approach(p,q) {
    const e=elevation(p,q),angle=Math.atan2(p[0]-q[0],p[1]-q[1])
    for(let s=0;s<e.length;s+=.42) {
      clear(e.point(s,0),angle,CAR.halfWidth,CAR.halfLength)
      for(const k of [-.82,.82]) assert.equal(kerbProfile(world,...e.point(s,k),.32),0,'Kante '+local(e.point(s,k)))
    }
  }
  for(const [x,z] of [[596.59,[602.11,80.83]],[596.59,[591.05,112.91]],
    [468.08,[467.18,108.27]],[468.08,[469.91,131.83]],[356.43,[355.23,130.52]],
    [356.43,[357.81,146.92]],[198.37,[201.02,140.2]],[140.34,[143.01,143.92]],
    [140.34,[138.18,169.45]],[58.95,[64.75,111.98]],[-7.79,[-15.8,112.52]]])
    approach(at(x),project(z))
  for(const pt of [at(307),at(269),national.at(169),national.at(132)])
    approach(national.centre,pt)
  for(const x of [568,461,363,301.9,273.6]) {
    const e=elevation(at(x),at(x-1))
    for(let d=-3.7;d<=3.7;d+=.13) {
      clear(e.point(0,d),0,.28,.28)
      assert.equal(kerbProfile(world,...e.point(0,d),.32),0,'Übergang '+[x,d])
    }
  }
  for(const x of [509,514,530]) approach(at(x),at(x,-14))
  for(const x of [397,255]) for(const k of [-1,1]) {
    const [a,b]=at(x)
    chunks.plan({x:a,z:b})
    assert.ok(kerbProfile(world,...at(x,3.05*k),.32)>.04)
  }
  chunks.dispose()
  assert.equal(world.kerbs.size,0)
  assert.equal(world.cells.size,0)
})

// Um die Bauminseln herum auf der Trottoirseite, beim Coop zwischen
// Randstein und Pollerreihe. Die Fahrzeuge fahren rechts um den Minikreisel.
function track(walk,k) {
  const path=[]
  for(let x=681;x>=-54;x-=.25) {
    let d=1.42+1.84*Math.max(0,1-Math.abs(x-287.74)/12)
    if(walk) {
      d=4.1
      const offset=(east,west)=>Math.max(0,Math.min(1,(east-x)/3,(x-west)/3))
      if(k>0) d+=1.34*offset(133,68)-.57*offset(604,550)-.19*offset(59,14)
      else d+=1.31*offset(50,21)
    }
    const [u,v]=at(x,-k*d)
    path.push(new Vector3(u,0,v))
  }
  return k<0?path.reverse():path
}

test('Beide Trottoirs und beide Fahrspuren mit Halt, Wiederanfahren und Abschnittswechseln',()=>{
  const world=new CollisionWorld(),chunks=new ChunkManager(new Scene(),world,{index})
  for(const [limit,k] of [[0,1],[0,-1],[30,1],[50,-1],[12,1]]) {
    const path=track(!limit,k),body=limit?new Car():new Player()
    const p=body.position,{x,z}=path[0],yaw=Math.atan2(x-path[4].x,z-path[4].z)
    if(limit) {p.copy(path[0]);body.yaw=yaw}
    else body.reset({x,z,yaw})
    let i=0,stopped=false,halt=0,max=0
    const input={axes:()=>({forward:halt?0:1,right:0})}
    for(let t=0;t<8500&&i<path.length-4;t++) {
      while(i+1<path.length&&p.distanceTo(path[i+1])<p.distanceTo(path[i])) i++
      const target=path[Math.min(path.length-1,i+(limit?body.speed>10?29:17:3))]
      const angle=Math.atan2(p.x-target.x,p.z-target.z)
      chunks.plan(p,body.velocity)
      if(!stopped&&i>path.length*.38) {halt=84;stopped=true}
      const [east]=local([p.x,p.z])
      if(limit) {
        const slow=Math.abs(east-287.74)<34||Math.abs(east-140)<23||east< -35||east>594
        const speed=(slow?Math.min(limit,18):limit)/3.6
        input.gas=!halt&&body.speed<speed
        input.brake=halt?body.speed>.2:body.speed>speed+1
        input.steer=Math.max(-1,Math.min(1,Math.sin(body.yaw-angle)*(body.speed>10?2.45:3.45)))
        body.update(1/30,input,world,chunks)
        assert.equal(body.impact,0)
        max=Math.max(body.speed*3.6,max)
      } else body.update(1/30,input,angle,world)
      if(halt===1) assert.ok(body.speed<.35)
      if(halt) halt--
      assert.equal(p.y,0)
      assert.ok(Number.isFinite(terrain(p.x,p.z)))
      assert.ok(p.distanceTo(path[i])<(limit?1.1:.81),'Spur '+[limit,k,east])
    }
    assert.ok(i>=path.length-4,'Halt '+[limit,k,...local([p.x,p.z])])
    assert.ok(max>=limit-.3)
  }
  chunks.dispose()
  assert.equal(world.kerbs.size,0)
  assert.equal(world.cells.size,0)
})

test('Konstanzerstrasse – mit dem Sportwagen aus beiden Richtungen einbiegen und in beide Richtungen ausfahren',()=>{
  const world=new CollisionWorld(),chunks=new ChunkManager(new Scene(),world,{index})
  const centre=at(-54.18),street=elevation(centre,at(-35))
  // Alle drei Bezugsachsen zeigen aus der Einmündung hinaus. Auf der
  // rechten Fahrspur ist der Versatz bei der Anfahrt daher positiv.
  for(const end of [[-38.76,46.34],[-68.87,104.07]]) {
    const main=elevation(centre,project(end))
    for(const [from,to] of [[street,main],[main,street]]) {
      const arrival=from===street?1.4:1.95,exit=to===street?-1.4:-1.95
      const path=[]
      for(let s=19;s>8;s-=.25) path.push(from.point(s,arrival))
      // Tangentiale Verbindung der beiden Spuren als Lenkziel.
      const a=from.point(8,arrival),b=from.point(3.7,arrival)
      const c=to.point(3.7,exit),d=to.point(8,exit)
      for(let i=0;i<=64;i++) {
        const t=i/64,u=1-t
        path.push(a.map((x,j)=>u**3*x+3*u*u*t*b[j]+3*u*t*t*c[j]+t**3*d[j]))
      }
      for(let s=8.25;s<=19;s+=.25) path.push(to.point(s,exit))
      const car=new Car(),p=car.position
      p.set(path[0][0],0,path[0][1])
      const angle=([x,z])=>Math.atan2(p.x-x,p.z-z)
      const gap=([x,z])=>Math.hypot(p.x-x,p.z-z)
      car.yaw=angle(path[1])
      let i=0
      const route=(from===street?'Ausfahrt nach ':'Einfahrt von ')+end
      for(let tick=0;tick<450&&gap(path.at(-1))>.25;tick++) {
        while(i+1<path.length&&gap(path[i+1])<gap(path[i])) i++
        let j=i
        while(j+1<path.length&&gap(path[j])<3.5) j++
        const steer=Math.max(-1,Math.min(1,4*Math.sin(car.yaw-angle(path[j]))))
        chunks.plan(p,car.velocity)
        car.update(1/30,{steer,gas:car.speed<12/3.6},world,chunks)
        assert.equal(car.impact,0,route)
        assert.ok(gap(path[i])<1.15,route+' bei '+i)
        assert.ok(world.clearBox(p.x,p.z,car.yaw,CAR.halfWidth,CAR.halfLength,CAR.height),route)
        for(const k of [-1,1]) for(const r of [-1,1]) {
          const wheel=car.point(k*CAR.halfTrack,r*CAR.wheelbase/2)
          assert.equal(kerbProfile(world,...wheel,CAR.tyreRadius),0,route+' Randstein bei '+i)
        }
      }
      assert.ok(gap(path.at(-1))<=.25,route)
    }
  }
  chunks.dispose()
  assert.equal(world.cells.size,0)
})
