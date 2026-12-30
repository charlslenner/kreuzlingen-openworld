import { haldenFootprints } from '../src/haldenSite.js'
import { berneggFootprints } from '../src/berneggSite.js'
import { unusFootprints } from '../src/unusSite.js'
import { egelseeFootprints } from '../src/egelseeSite.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildings, centre, country, haupt, kreisel, project, roads } from '../src/area.js'
import { doldenFootprints } from '../src/doldenSite.js'
import { dreispitzFootprints } from '../src/dreispitzSite.js'
import arcades from '../src/arcades.json' with {type:'json'}
import district from '../src/district.json' with {type:'json'}
import { widths } from '../src/markings.js'
import { CAR, WORLD } from '../src/config.js'
import { terrain, foundation, worldY } from '../src/terrain.js'
import { approachRoads, passages, railBed } from '../src/passages.js'
import { replacedRoads } from '../src/underpass.js'
import { floorHeight } from '../src/roadSurface.js'
import { bridgeRoads, spans, deckOffset } from '../src/bridges.js'
import { CollisionWorld, contains } from '../src/collision.js'
import { registerObstacles } from '../src/neighbourhood.js'
import { groundGeometry } from '../src/terrainMesh.js'
import { createIndex } from '../src/spatial.js'
import { Car } from '../src/car.js'
import { Scooter, VEHICLE_STATE } from '../src/scooter.js'

const index=createIndex()
const world=new CollisionWorld()
for(const c of index.cells.values()) registerObstacles(c,world)
const inside=([x,z])=>Math.hypot(x-centre[0],z-centre[1])<=WORLD.radius

test('Netzprüfung von Längsprofil, Verwindung, Strassenrand und Trottoir im ganzen Spielkreis',t=>{
  const stats={},nodes=new Map()
  for(const road of roads) {
    if(approachRoads.has(road)||replacedRoads.has(road)||bridgeRoads.has(road)) continue
    const {kind,p:[[x,z],[u,v]]}=road
    const width=widths[kind]/2,n=Math.hypot(u-x,v-z),dx=(u-x)/n,dz=(v-z)/n
    assert.ok(n>0&&Number.isFinite(width),kind)
    const main=['primary','secondary','motorway'].includes(kind)
    const stat=stats[kind]??={samples:0,grade:0,cross:0,kerb:0,bend:0}
    const point=(a,d)=>[x+a*dx-d*dz,z+a*dz+d*dx]
    const at=(a,d=0)=>terrain(...point(a,d))
    for(const a of [0,n]) {
      const p=point(a,0)
      if(!inside(p)) continue
      const key=p.map(v=>v.toFixed(4)).join()
      if(nodes.has(key)) assert.ok(Math.abs(nodes.get(key)-at(a))<.001,'Unterbruch bei '+key)
      nodes.set(key,at(a))
    }
    const count=Math.ceil(n/.75)
    for(let i=0;i<=count;i++) {
      const s=i*n/count,p=point(s,0)
      if(!inside(p)) continue
      stat.samples++
      assert.ok(Math.abs(floorHeight(...p,0))<.08,'Falsche Ebene bei '+p)
      for(const d of [-width,0,width]) {
        const a=at(s-.5,d),b=at(s+.5,d),m=at(s,d)
        stat.grade=Math.max(stat.grade,Math.abs(b-a))
        stat.bend=Math.max(stat.bend,Math.abs(a+b-2*m))
        stat.cross=Math.max(stat.cross,Math.abs(m-at(s))/width)
        if(d&&width>=2) stat.kerb=Math.max(stat.kerb,Math.abs(at(s,d+Math.sign(d)*1.6)-m)/1.6)
      }
    }
    const ok=stat.grade<(main ? .12 : .155)&&stat.cross<(main ? .04 : width>=2 ? .075 : .09)
      &&stat.bend<.065&&stat.kerb<(main ? .055 : .085)
    assert.ok(ok,kind+' bei '+[x,z]+' '+JSON.stringify(stat))
  }
  assert.ok(nodes.size>3000)
  for(const [kind,s] of Object.entries(stats)) {
    assert.ok(s.samples)
    t.diagnostic(kind+' '+s.samples+' Punkte, maximal längs '+(s.grade*100).toFixed(1)+' %, quer '+(s.cross*100).toFixed(1)+' %')
  }
})

test('Alle Wandkanten liegen zwischen Sockelunterkante und horizontalem Erdgeschoss',()=>{
  let count=0,open=0
  for(const b of buildings) {
    if(b.frontage?.base>0) continue
    const p=b.frontage?.footprint??b.p,h=foundation(b)
    assert.ok(Number.isFinite(h)&&b.foot<=h)
    for(let i=0,j=p.length-1;i<p.length;j=i++) {
      const [x,z]=p[j],dx=p[i][0]-x,dz=p[i][1]-z
      const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.65))
      for(let k=0;k<n;k++) {
        const y=terrain(x+dx*k/n,z+dz*k/n)
        assert.ok(y<=h+.056&&y>=b.foot+.11,'Sockel '+p[0])
      }
    }
    const [x,z]=p[0]
    const body=world.nearby({x,z}).find(o=>o.p===p)
    if(b.egid==='191660695') {
      assert.ok(b.site.enterable)
      assert.equal(body,undefined,'Der massive Grundriss würde die Wohnungen versperren')
    } else assert.equal(body?.anchor,h)
    if(b.piers) {
      open++
      assert.ok(!b.site&&!b.frontage&&!b.v&&body.base>2.6)
      for(const part of b.piers) {
        const [x,z]=part[0]
        const support=world.nearby({x,z}).find(o=>o.p===part)
        assert.equal(support?.top,body.base)
        assert.equal(support.anchor,h)
      }
    }
    count++
  }
  // Das Shell-Dach ist nun eine offene Konstruktion mit zwei Pumpeninseln.
  const shell=buildings.filter(b=>b.frontage?.id==='shell')
  assert.equal(shell.length,1)
  assert.ok(shell[0].frontage.base>4)
  // Die Villa an der Schulstrasse fasst Hauptteil und Erker zusammen.
  const villa=buildings.filter(b=>b.frontage?.street==='Dreispitz'&&b.frontage.id==='villa')
  assert.equal(villa.length,1)
  assert.deepEqual(villa[0].p[6],project([954.92,330.25]))
  // Turm und Loggien am Fust, Rampendach und Aufbauten an der
  // Nationalstrasse sowie der Quergiebel beim Palmenweg stehen erhöht.
  const raised=[
    ['bandhochhaus',414.73,588.6,13,32],['westloggien',375.02,543.26,4,18],
    ['ostloggien',394.47,547.25,4,18],['laderampe',265.04,272.76,4,5],
    ['mansardeAufbau',301.51,116.81,4,16],['obstgartenAufbau',287.21,35.14,4,13],
    ['palmenwegGiebel',213.44,163.37,4,14]
  ]
  for(const [id,x,z,n,h] of raised) {
    const matches=buildings.filter(b=>b.frontage?.id===id)
    assert.equal(matches.length,1,id)
    const [b]=matches
    assert.deepEqual(b.p[0],project([x,z]),id)
    assert.equal(b.p.length,n,id)
    assert.equal(b.h,h,id)
    assert.ok(b.frontage.base>0&&b.frontage.base<b.frontage.top,id)
  }
  // Die Aussentreppe und der Kirchsteig unter St. Stefan behalten
  // Durchfahrtshöhe und alle Tragkörper der bisherigen Durchlässe.
  const passage=[['aussentreppe',1],['stStefanChor',3],['stStefanQuerhausSued',1]]
  for(const [id,n] of passage) {
    const houses=buildings.filter(b=>b.frontage?.id===id)
    assert.equal(houses.length,1,id)
    const [house]=houses
    if(id==='aussentreppe') assert.deepEqual(house.p[0],project([353.4,568.25]))
    const key=house.p.flat().map(v=>Math.round(v*100)).join()
    const {parts}=arcades.find(a=>a.key===key)
    assert.equal(parts.length,n)
    const [x,z]=house.p[0]
    assert.equal(world.nearby({x,z}).find(o=>o.p===house.p)?.base,3.1)
    for(const p of parts) {
      const [x,z]=p[0]
      assert.equal(world.nearby({x,z}).find(o=>o.p===p)?.top,3.1)
    }
  }
  // Das begehbare Modell an der Freiestrasse 4 ersetzt Haus und Attika.
  assert.equal(doldenFootprints.length,2)
  assert.equal(haldenFootprints.length,5)
  assert.equal(egelseeFootprints.length,4)
  assert.equal(unusFootprints.length,1)
  assert.equal(berneggFootprints.length,4)
  assert.equal(dreispitzFootprints.length,1)
  assert.equal(count+shell.length+raised.length+passage.length+doldenFootprints.length+haldenFootprints.length+
    egelseeFootprints.length+unusFootprints.length+berneggFootprints.length+dreispitzFootprints.length,
    3903-district.replaced.length+district.models.length)
  assert.equal(open+passage.length,31)
})

test('Brückenachsen, Stösse, Lichtraum und beide Fahrspuren am Autobahnzoll',()=>{
  assert.equal(bridgeRoads.size,55)
  for(const {x,z,dx,dz,n,height,kind} of spans) {
    for(let s=0;s<=n;s+=.25) {
      const u=x+dx*s,v=z+dz*s
      if(!inside([u,v])) continue
      const deck=deckOffset(u,v)
      assert.ok(Math.abs(terrain(u,v)+deck-height(s))<.03,'Deck '+[x,z,s])
      const yaw=Math.atan2(dx,dz)
      if((kind==='secondary'||kind==='minor')&&country.fits(u,v,yaw,1.11,2.36))
        assert.ok(world.clearBox(u,v,yaw,1.11,2.36,1.36,null,deck),'Fahrbrücke '+[x,z,s])
      if(kind==='footway'&&country.fits(u,v,0,.31,.31)) assert.ok(world.clearBox(u,v,0,.31,.31,1.82,null,deck),'Fussbrücke '+[x,z,s])
    }
  }
  for(const road of roads) if(road.kind==='motorway'&&!approachRoads.has(road)) {
    const [[x,z],[u,v]]=road.p
    const n=Math.ceil(Math.hypot(x-u,z-v))
    for(let i=0;i<n;i++) {
      const a=x+(u-x)*i/n,b=z+(v-z)*i/n
      if(country.fits(a,b,0,3,3)) assert.ok(world.clearBox(a,b,Math.atan2(u-x,v-z),1.11,2.36,1.36),'Autobahn '+[a,b])
    }
  }
})

test('Hauptstrasse führt beidseitig über zwei Gleise und einen unabhängigen Strassentunnel',()=>{
  for(let d=-7;d<=7;d+=.5) for(let s=322;s<=376;s+=.25) {
    const p=haupt.at(s,d)
    assert.equal(floorHeight(...p),0)
    assert.ok(Math.abs(terrain(...p)-terrain(...haupt.at(s-.5,d)))<.036,'Deck bei '+[s,d])
  }
  for(const q of [[630.45,-121.56],[630.7,-117.6],[629.56,-107.07]]) {
    const [x,z]=project(q),bottom=floorHeight(x,z,-7)
    assert.ok(bottom< -5.6&&bottom> -7.2)
    assert.ok(world.clearBox(x,z,0,.31,.31,1.82,null,bottom))
    assert.ok(!world.clearBox(x,z,0,.31,.31,5.4,null,bottom))
  }
})

const tracks=['Nordgleis','Südgleis'].map(name=>passages.find(r=>r.name===name+' Hauptstrasse'))
function railSection(part,t) {
  return tracks.map(r=>{
    const s=[0,r.entry,r.exit,r.length]
    return r.frame(s[part]+(s[part+1]-s[part])*t)
  })
}

test('Hauptstrasse hat ein quer begehbares Gleisbett mit zwei Aussenwänden und gemeinsamer Decke',()=>{
  for(const part of [0,1,2]) for(let i=1;i<60;i++) {
    const [a,b]=railSection(part,i/60)
    const dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz)
    for(let j=0;j<=24;j++) {
      const t=j/24,x=a.x+dx*t,z=a.z+dz*t
      const y=floorHeight(x,z,-7),h=terrain(x,z)+y
      assert.ok(Math.abs(h-a.height()*(1-t)-b.height()*t)<.14,'Gleisbett bei '+[x,z])
      assert.ok(world.clearBox(x,z,0,.31,.31,1.82,null,y),'Querung bei '+[x,z])
      if(part===1) {
        assert.equal(floorHeight(x,z,0),0)
        assert.ok(world.clearBox(x,z,0,.05,.05,4.79,null,y))
        assert.ok(!world.clearBox(x,z,0,.05,.05,4.95,null,y))
      } else assert.equal(floorHeight(x,z,0),y)
    }
    for(const [j,f] of [a,b].entries()) {
      const r=tracks[j]
      if(f.s<6||f.s>r.length-6) continue
      const side=Math.sign(f.dx*dz-f.dz*dx)*(j===0?-1:1)
      const [x,z]=f.point(side*r.w)
      assert.ok(!world.clearBox(x,z,0,.1,.1,1.82,null,f.height()-terrain(x,z)),'Aussenwand '+r.name)
    }
    const eye={x:a.x,y:a.height()+1.6,z:a.z}
    assert.equal(world.sight(eye,{x:dx/length,y:0,z:dz/length},length),length)
  }
  // Auch an der breiten östlichen Naht dem Geländeraster folgen.
  for(const end of [0,1]) {
    const [a,b]=railSection(end*2,end)
    const [x,z]=a.point(tracks[0].inner*railBed.shoulder),[u,v]=b.point(tracks[1].inner*railBed.shoulder)
    for(let i=0;i<=80;i++) assert.ok(Math.abs(floorHeight(x+(u-x)*i/80,z+(v-z)*i/80,-7))<.001)
  }
  for(const [a,b] of railBed.portals) {
    const x=(a.x+b.x)/2,z=(a.z+b.z)/2
    assert.equal(floorHeight(x,z,0),0)
    assert.ok(floorHeight(x,z,-7)<-6)
    assert.ok(!world.clearBox(x,z,0,.12,.12,1.82),'Brückengeländer')
  }
})

test('Sichtnetz an Rampen und Portalen stimmt mit der gewählten Ebene überein',()=>{
  const meshes=new Map()
  function hasGround(x,z) {
    const n=WORLD.chunk,c=index.cell(Math.floor(x/n),Math.floor(z/n))
    if(!meshes.has(c)) meshes.set(c,groundGeometry(c))
    const g=meshes.get(c),v=g.attributes.position
    for(let i=0;i<g.index.count;i+=3) {
      const p=[0,1,2].map(k=>g.index.getX(i+k))
      if(contains(p.map(k=>[c.left+n/2+v.getX(k),c.top+n/2-v.getY(k)]),x,z)) return true
    }
    return false
  }
  for(const part of [0,1,2]) for(const t of [.05,.25,.5,.75,.95]) {
    const [a,b]=railSection(part,t)
    assert.equal(hasGround((a.x+b.x)/2,(a.z+b.z)/2),part===1,'Gelände zwischen den Gleisen bei '+a.s)
  }
  assert.equal(passages.length,8)
  for(const {name,frame,entry,exit,length,w,sections,spans} of passages) {
    for(const {a,b} of spans) {
      assert.ok(Math.abs(a.height()-b.height())<.14*(b.s-a.s),name+' Steigung bei '+a.s)
    }
    for(const s of [entry-5,entry+5,exit-5,exit+5]) {
      if(s>length||!inside(frame(s).point())) continue
      const f=frame(s)
      for(const d of [-.65*w,0,.65*w]) {
        const p=f.point(d),ground=terrain(...p)
        assert.equal(hasGround(...p),s>=entry&&s<=exit,name+' bei '+s)
        assert.ok(Math.abs(ground+floorHeight(...p,f.height(d)-ground)-f.height(d))<.045)
      }
    }
    for(const f of sections) {
      if(!country.fits(f.x,f.z,0,.31,.31)) continue
      const y=f.height()-terrain(f.x,f.z)
      if(f.s>=entry&&f.s<=exit) {
        assert.ok(y< -2.16,name+' Durchfahrt '+f.s)
        assert.equal(floorHeight(f.x,f.z,0),deckOffset(f.x,f.z))
        assert.ok(world.clearBox(f.x,f.z,0,.31,.31,1.82,null,y),name+' bei '+f.s)
      }
    }
  }
  for(const g of meshes.values()) g.dispose()
})

test('Die sieben Gleise unter der Passerelle haben freien Lichtraum',()=>{
  for(const x of [832.16,836.95,844.16,846.8,854.52,857.75,859.51]) {
    const p=project([x,-371.96+(867.19-x)*5.54/50.67])
    const deck=deckOffset(...p)
    assert.ok(deck>2.94)
    assert.equal(floorHeight(...p,0),0)
    assert.ok(world.clearBox(...p,0,.31,.31,2.4))
    assert.equal(floorHeight(...p,deck),deck)
  }
})

test('Kollisionsprüfung auf Hauptachsen, Abzweigungen und Engstellen im Nebennetz',t=>{
  const {halfWidth,halfLength,height}=CAR
  let total=0,main=0,restricted=0
  for(const r of roads) {
    if(approachRoads.has(r)||replacedRoads.has(r)||widths[r.kind]<4) continue
    const [[x,z],[u,v]]=r.p,n=Math.hypot(u-x,v-z),yaw=Math.atan2(u-x,v-z)
    const dx=(u-x)/n,dz=(v-z)/n,count=Math.ceil(n)
    const upper=bridgeRoads.has(r)
    let tested=0,free=0
    for(let i=0;i<=count;i++) {
      const s=i*n/count,a=x+s*dx,b=z+s*dz
      if(!country.fits(a,b,0,3,3)) continue
      const clear=d=>{
        const x=a-dz*d,z=b+dx*d
        return world.clearBox(x,z,yaw,halfWidth+.05,halfLength+.05,height,null,upper?deckOffset(x,z):0)
      }
      let ok=clear(0)
      for(let d=.15;!ok&&d<widths[r.kind]/2-.3;d+=.15) ok=clear(d)||clear(-d)
      tested++
      if(ok) free++
      if(r.kind!=='minor') {
        main++
        assert.ok(ok,'Hauptachse bei '+[a,b])
      }
    }
    if(!tested) continue
    total+=tested
    restricted+=tested-free
    // An diesen beiden Stellen ersetzt ein individueller Perron bzw.
    // die Mittelinsel der Bushaltestelle die generalisierte Kartenlinie.
    const onPlatform=String(r.p[0])===String(project([281.29,-196.64]))
    const onIsland=kreisel.segments.has(r)&&String(r.p[0])===String(project([773.1,421.91]))
    if(!onPlatform&&!onIsland) assert.ok(free>0,'Gesperrter Abschnitt '+r.p)
  }
  assert.ok(main>9500&&total>55000)
  assert.ok(restricted<=142,restricted+' eingeschränkte Messpunkte')
  const [x,z]=project([559.24,-333.8]),[u,v]=project([591,-337.71])
  for(let i=0;i<=80;i++) assert.ok(world.clearBox(x+(u-x)*i/80,z+(v-z)*i/80,
    Math.atan2(u-x,v-z),halfWidth+.05,halfLength+.05,height),'Zufahrt Hauptstrasse '+i)
  t.diagnostic(main+' Hauptachsenpunkte, '+total+' insgesamt, '+restricted+' eingeschränkte Messpunkte auf Nebenachsen')
})

test('Sportwagen und Motorrad durchfahren alle neuen Strassentunnel in beiden Richtungen',t=>{
  let completed=0
  for(const route of passages) {
    if(route.rail) continue
    const path=[]
    for(let s=0;s<=route.length;s+=.2) {
      const f=route.frame(s)
      if(!country.fits(f.x,f.z,0,5,5)) break
      path.push(f)
    }
    assert.ok(path.length*.2>route.entry+15)
    for(const bike of [false,true]) for(const dir of [1,-1]) {
      const points=dir>0?path:path.slice().reverse(),f=points[0]
      const yaw=Math.atan2(f.x-points[3].x,f.z-points[3].z)
      const vehicle=bike?new Scooter(world,{x:f.x,z:f.z,yaw:yaw+Math.PI},{}):new Car()
      if(bike) vehicle.setState(VEHICLE_STATE.PARKED,VEHICLE_STATE.PLAYER_DRIVING)
      else vehicle.yaw=yaw
      const p=vehicle.position
      p.set(f.x,f.height()-terrain(f.x,f.z),f.z)
      const distance=q=>Math.hypot(q.x-p.x,q.z-p.z)
      const narrow=route.kind==='minor'
      let i=0
      for(let j=0;j<6700&&i<points.length-3;j++) {
        while(i+1<points.length&&distance(points[i+1])<distance(points[i])) i++
        const q=points[Math.min(points.length-1,i+(narrow?14:21))]
        const delta=(vehicle.cameraYaw??vehicle.yaw)-Math.atan2(p.x-q.x,p.z-q.z)
        const input={gas:vehicle.speed<(narrow?3.8:10),steer:Math.max(-1,Math.min(1,Math.sin(delta)*(bike?3.1:3.9)))}
        if(bike) vehicle.update(1/30,input)
        else vehicle.update(1/30,input,world)
        assert.ok(Math.abs(worldY(p)-points[i].height())<.12,route.name+' Ebenenwechsel bei '+points[i].s)
        if(!vehicle.speed) break
      }
      assert.ok(i>=points.length-3,route.name+' blockiert bei '+points[i].s)
      completed++
    }
  }
  assert.equal(completed,24)
  t.diagnostic(completed+' abgeschlossene Fahrten')
})

test('Gleisschnitte mit dem Strassennetz bleiben auf ihrer vorgesehenen Ebene',()=>{
  const streets=roads.filter(r=>widths[r.kind]>=4)
  let separated=0,level=0
  for(const track of roads) {
    if(track.kind!=='rail') continue
    const [[x,z],[u,v]]=track.p
    for(const road of streets) {
      const [[a,b],[c,d]]=road.p
      const det=(u-x)*(d-b)-(v-z)*(c-a)
      if(!det) continue
      const t=((a-x)*(d-b)-(b-z)*(c-a))/det,s=((a-x)*(v-z)-(b-z)*(u-x))/det
      if(t<0||t>1||s<0||s>1) continue
      const p=[x+t*(u-x),z+t*(v-z)]
      if(!inside(p)) continue
      const h=deckOffset(...p)
      if(bridgeRoads.has(track)) {
        assert.ok(h>3,'Gleisbrücke fehlt bei '+p)
        separated++
      } else {
        assert.equal(h,0)
        level++
      }
      assert.ok(world.clearBox(...p,Math.atan2(c-a,d-b),1.11,2.36,CAR.height),'Querung '+p)
    }
  }
  assert.equal(separated,6)
  assert.equal(level,8)
})
