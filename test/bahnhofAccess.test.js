import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Scene, PerspectiveCamera } from 'three'
import { bahnhof, spawn } from '../src/area.js'
import { passages, approachRoads } from '../src/passages.js'
import { terrain, worldY } from '../src/terrain.js'
import { floorHeight } from '../src/roadSurface.js'
import { CollisionWorld } from '../src/collision.js'
import { Player, HEIGHT } from '../src/player.js'
import { FollowCamera } from '../src/camera.js'
import { createIndex } from '../src/spatial.js'
import { ChunkManager } from '../src/chunks.js'
import { groundGeometry } from '../src/terrainMesh.js'
import { Batch } from '../src/geometry.js'

const {point,local}=bahnhof
const index=createIndex()
const [east,west]=passages.filter(r=>r.station)
const coord=p=>local(p).slice(0,2).map(x=>x.toFixed(2)).join('/')
const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const eye=player=>[player.position.x,player.position.z]
function checkCamera(camera,note) {
  const {x,y,z}=camera.camera.position
  // Im offenen Trog ist ein Blick von oben möglich. Unter dem Deck muss
  // die Kamera auf derselben Seite der Brückenplatte wie die Figur sein.
  if(floorHeight(x,z,0)===0&&floorHeight(x,z,-3)<-2)
    assert.ok(y<terrain(x,z)-.1,'Kamera über dem Deck '+coord([x,z])+' bei '+note)
}

function setup() {
  const world=new CollisionWorld()
  const chunks=new ChunkManager(new Scene(),world,{index})
  const player=new Player(),camera=new FollowCamera(new PerspectiveCamera(64,1.87,.07,400),world)
  function start([x,z],y) {
    chunks.plan({x,z})
    player.reset({x,z,y,yaw:0})
    camera.reset(player)
  }
  return {world,chunks,player,camera,start}
}

// Reale Bewegung mit Trägheit, Teilschritten und Kollisionen. Nur das
// erste Wegstück beginnt per reset, auch nach dem Abzweig wird gelaufen.
function follow(sim,waypoints,running,reverse=false) {
  const {player,world,chunks,start,camera}=sim
  const path=[waypoints[0]]
  for(const q of waypoints.slice(1)) {
    const p=path.at(-1),n=Math.ceil(gap(p,q)/.18)
    for(let j=1;j<=n;j++) path.push(p.map((x,i)=>x+(q[i]-x)*j/n))
  }
  if(reverse) path.reverse()
  start(path[0],0)
  const input={axes:()=>({right:0,forward:1,running})}
  let i=0,last=0,previous=worldY(player.position)
  for(let k=0;k<path.length*4;k++) {
    const p=eye(player)
    // Bei einer Kehre kann der nächstgelegene Punkt bereits im
    // anschliessenden Lauf liegen, hinter dem äussersten Eckpunkt.
    for(let j=i+1,end=Math.min(path.length,i+9);j<end;j++) {
      if(gap(path[j],p)<gap(path[i],p)) { i=j;last=k }
    }
    if(i>=path.length-2) return
    const [x,z]=path[Math.min(i+6,path.length-1)]
    chunks.plan(player.position)
    player.update(1/30,input,Math.atan2(p[0]-x,p[1]-z),world)
    const y=worldY(player.position),pos=eye(player)
    const note=coord(pos)+' → '+coord([x,z])+' Höhe '+y.toFixed(3)
    assert.ok(Math.abs(previous-y)<.315,'Höhensprung '+note+' von '+previous)
    assert.ok(gap(pos,path[i])<.83,'Falscher Abzweig '+note)
    assert.ok(k-last<10,'Hindernis '+note)
    if(k%8===0) camera.drag(70,Math.sin(k*.13)*45)
    camera.update(1/30,player)
    if(k%8===0) {
      const c=camera.camera.position
      assert.ok(Number.isFinite(c.y)&&Math.abs(c.y-y)<5.4,'Kamera '+note)
      if(player.position.y< -2.28) checkCamera(camera,note)
    }
    previous=y
  }
  assert.fail('Ziel verfehlt bei '+coord(eye(player)))
}

function through(route,d) {
  return Array.from({length:Math.ceil(route.length*2)+1},(_,i)=>route.frame(Math.min(route.length,i/2)).point(d))
}

for(const route of [east,west]) test(route.name+' durchgehend in beiden Richtungen, Mitte und Rand',()=>{
  const sim=setup()
  for(const d of [0,-1.24,1.24]) for(const running of [false,true])
    for(const reverse of [false,true]) follow(sim,through(route,d),running,reverse)
  sim.chunks.dispose()
  assert.equal(sim.world.cells.size,0)
})

function loop(offset,house) {
  const start=house?[[173,22+offset],[158,22+offset]]:
    [[140,15.16+offset],[145,15.16+offset],[160.8,15.16+offset]]
  const platform=offset>0?41.4:36.25
  return [...start,[155.4,25],[148,38.82+offset],[110,38.82+offset],[108.4,platform],
    [-10,platform],[-11.1,38.82+offset],[-28,38.82+offset]].map(p=>point(...p))
    .concat(through(west,0).filter((p,i)=>i<70).reverse(),[point(-7.6,19.6)])
}

for(const house of [false,true]) test((house?'Hausperron':'avec')+' – PU Ost – Rampe – Insel – Westtreppe – CONSTANCIA und zurück',()=>{
  const sim=setup()
  for(const offset of [0,-.52,.52]) for(const running of [false,true]) {
    for(const reverse of [false,true]) {
      sim.chunks.plan(spawn)
      assert.equal(sim.world.nearby({x:point(154,16)[0],z:point(154,16)[1]}).length,0)
      follow(sim,loop(offset,house),running,reverse)
    }
  }
  sim.chunks.dispose()
  assert.equal(sim.world.cells.size,0)
})

test('Dieselbe Position auf dem Perron und im Tunnel, Sprung und freier Kameraschwenk unter der Decke',()=>{
  const {start,player,chunks,world,camera}=setup()
  for(const route of [east,west]) for(const q of route.branches) {
    const middle=route.frame((q.start+q.stop)/2)
    const [u,z]=middle.point()
    const bottom=middle.height()-terrain(u,z)
    assert.equal(floorHeight(u,z,0),0)
    assert.ok(Math.abs(floorHeight(u,z,bottom)-bottom)<.002)
    if(q.height) {
      start([u,z],.28)
      world.resolve(player.position,.28,player.velocity,true)
      assert.ok(Math.abs(player.position.y-.28)<.001)
    }
    for(const p of [[u,z],point((q.end+q.rim[1].s)/2,q.v)]) {
      const base=middle.height()-terrain(...p)
      start(p,base)
      const input={jump:true,axes:()=>({forward:0,right:0})}
      let peak=0
      for(let i=0;i<90;i++) {
        player.update(1/60,input,0,world)
        camera.drag(31,i<45?21:-21)
        camera.update(1/60,player)
        checkCamera(camera,coord(p))
        assert.ok(player.position.y+HEIGHT<-.1,'Kopf '+coord(p))
        peak=Math.max(peak,player.position.y-base)
      }
      assert.ok(peak>.15&&player.grounded&&Math.abs(player.position.y-base)<.01,'Landung '+coord(p))
    }
  }
  chunks.dispose()
})

test('Vier echte Geländeausschnitte mit geschlossenen Seiten bis zum fernen Detailgrad',()=>{
  const surfaces=new Map()
  function covered(p,lod) {
    const c=index.cell(...p.map(x=>Math.floor(x/64)))
    const key=c.key+':'+lod
    if(!surfaces.has(key)) surfaces.set(key,groundGeometry(c,lod))
    const g=surfaces.get(key),a=g.attributes.position
    const x=p[0]-c.left-32,y=c.top+32-p[1]
    const side=(i,j)=>(a.getX(i)-x)*(a.getY(j)-y)-(a.getY(i)-y)*(a.getX(j)-x)
    for(let i=0;i<g.index.count;i+=3) {
      const u=g.index.getX(i),v=g.index.getX(i+1),w=g.index.getX(i+2)
      if(side(u,v)>=-1e-6&&side(v,w)>=-1e-6&&side(w,u)>=-1e-6) return true
    }
    return false
  }
  const branches=[...east.branches,...west.branches]
  assert.equal(branches.length,4)
  for(const q of branches) for(const lod of [0,1,2]) {
    for(let s=q.west+.12;s<q.east;s+=.64) {
      for(const d of [q.lo+.04,q.v,q.hi-.04]) assert.ok(!covered(point(s,d),lod),q.id+' verdeckt '+[s,d,lod])
      for(const d of [q.lo-.04,q.hi+.04]) assert.ok(covered(point(s,d),lod),q.id+' Spalt '+[s,d,lod])
    }
    assert.ok(covered(point(q.end+q.dir*.1,q.v),lod))
  }
  for(const g of surfaces.values()) g.dispose()
  for(const [s,v] of [[136.54,38.76],[161.16,14.54]]) {
    assert.ok([...approachRoads].some(r=>gap(r.p[0],point(s,v))<.02),'Generalisierte Linie '+s)
  }
})

test('Asphalt bis zur Innenkurve und Höhenabfrage verwenden dieselben Dreiecke',()=>{
  for(const route of [east,west]) for(const {a,b,w} of route.spans) {
    const p=a.point(-w),q=b.point(w)
    for(const i of [.03,.42,.95]) for(const j of [.002,.16,.52,.82,.998]) {
      const r=i<j?a.point(w):b.point(-w)
      const [x,z]=p.map((v,k)=>v+(q[k]-v)*Math.min(i,j)+(r[k]-v)*Math.abs(j-i))
      const ground=terrain(x,z)
      // Am Rampenkopf übernimmt der Querschnitt die Geländeneigung.
      const expected=(1-Math.max(i,j))*a.height(-w)+Math.min(i,j)*b.height(w)
        +Math.abs(i-j)*(i<j?a.height(w):b.height(-w))
      const actual=ground+floorHeight(x,z,expected-ground)
      assert.ok(Math.abs(actual-expected)<.0001,route.name+' '+[a.s,i,j,actual,expected])
    }
  }
})

test('Von unten sieht man alle Setzstufen beider Treppenläufe',()=>{
  const [x,z]=point(0,0),[u,v]=point(1,0)
  for(const route of [east,west]) for(const q of route.branches.filter(q=>q.stairs)) {
    const centre=point((q.west+q.east)/2,q.v)
    const c=index.cell(...centre.map(x=>Math.floor(x/64)))
    const item=c.streetObjects.find(o=>o.solids?.some(s=>s.absolute&&s.p.some(p=>gap(p,point(q.top,q.lo))<.001)))
    assert.ok(item,q.id)
    for(const lod of [0,1,2]) {
      const b=new Batch()
      item.draw(b,lod)
      let faces=0
      for(let i=0;i<b.positions.length;i+=9) {
        const n=b.normals,p=b.positions
        if(q.dir*((u-x)*n[i]+(v-z)*n[i+2])<.999) continue
        const d=[0,3,6].map(j=>local([p[i+j],p[i+j+2]])[1])
        const h=[p[i+1],p[i+4],p[i+7]]
        if(Math.max(...h)-Math.min(...h)>.11&&Math.min(...d)<q.lo+.001&&Math.max(...d)>q.split-.001) faces++
      }
      assert.ok(faces>=q.stairs*2,q.id+' LOD '+lod+' '+faces)
    }
  }
})
