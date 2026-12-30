import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Scene,Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { CollisionWorld } from '../src/collision.js'
import { Pedestrians } from '../src/pedestrians.js'
import { Car } from '../src/car.js'
import { COMBAT, FLEET_SPECS, MELEE } from '../src/config.js'
import { legPoint } from '../src/legStrike.js'
import { counterHand } from '../src/counterPose.js'
import { attacks, opens, closes, fist, punches } from '../src/strike.js'
import { steeringAngle } from '../src/driving.js'
import { worldY } from '../src/terrain.js'

async function setup() {
  const scene=new Scene(),world=new CollisionWorld()
  const fleet=FLEET_SPECS.map(spec=>new Car(spec))
  const people=new Pedestrians(scene,world,fleet)
  const bytes=await readFile(new URL('../src/models/passanten.glb',import.meta.url))
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const asset=await loader.parseAsync(Uint8Array.from(bytes).buffer,'')
  people.model.install(asset)
  const person=id=>scene.getObjectByName('Passant '+id)
  for(const {pose} of people.people) pose.x=400
  for(const vehicle of fleet) vehicle.position.x=400
  const observer=new Vector3(0,0,8)
  function draw() {
    people.draw(observer)
    scene.updateMatrixWorld()
  }
  return {scene,world,asset,people,fleet,observer,draw,person}
}

test('Zwölf Blender-Figuren, individuelle Farbtöne und dasselbe Skelett über alle Detailwechsel',async()=>{
  const {scene,asset,people,person,observer,draw}=await setup()
  const bodies=[]
  asset.scene.traverse(node=>{if(node.isSkinnedMesh) bodies.push(node)})
  assert.equal(bodies.length,24)
  for(const body of bodies) {
    assert.equal(body.skeleton.bones.length,15)
    const g=body.geometry
    assert.ok(g.index.count/3<(body.name.endsWith('_nah')?5500:1800))
    const weights=g.attributes.skinWeight
    for(let i=0;i<weights.count;i++)
      assert.ok(Math.abs(weights.getX(i)+weights.getY(i)+weights.getZ(i)+weights.getW(i)-1)<.001)
  }
  for(const {pose} of people.people) Object.assign(pose,{x:0,z:8})
  draw()
  const figures=people.people.slice(0,20).map(({id})=>person(id))
  assert.equal(new Set(figures.map(mesh=>mesh.skeleton)).size,20)
  assert.equal(new Set(figures.map(mesh=>mesh.geometry.attributes.position)).size,12)
  assert.equal(figures[0].geometry.attributes.position,figures[12].geometry.attributes.position)
  assert.notDeepEqual(figures[0].geometry.attributes.color.array,figures[12].geometry.attributes.color.array)
  const mesh=figures[0],near=mesh.geometry,skeleton=mesh.skeleton
  skeleton.computeBoneTexture()
  let freed=0
  skeleton.boneTexture.addEventListener('dispose',()=>freed++)
  for(let i=0;i<4;i++) {
    observer.x=16
    draw()
    assert.equal(mesh.geometry,near)
    observer.x=21
    draw()
    assert.ok(mesh.geometry.index.count<near.index.count*.5)
    observer.x=42
    draw()
    assert.equal(mesh.parent,null)
    assert.ok(scene.children.some(m=>m.isInstancedMesh && m.count))
    observer.x=82
    draw()
    assert.ok(scene.children.every(m=>m.isInstancedMesh && !m.count))
    observer.x=4
    draw()
    assert.equal(person(0),mesh)
    assert.equal(mesh.skeleton,skeleton)
    assert.equal(mesh.geometry,near)
  }
  people.dispose()
  assert.equal(freed,1)
  assert.equal(scene.children.length,0)
})

test('Lenker bleiben unter der Dachlinie und die Hände am Lenkrad aller zwölf Autos',async()=>{
  const {people,fleet,draw,person}=await setup()
  for(const car of fleet) {
    car.position.set(0,0,8)
    car.contact=car.yaw=car.pitch=car.bank=0
    const {seatX,seatY,seatZ,height,plate,halfWidth}=car.spec
    const driver=car.driver
    for(const steer of [0,-.43,.43]) {
      car.steer=steer
      draw()
      const mesh=person(driver.id)
      mesh.computeBoundingBox()
      const box=mesh.boundingBox.clone().applyMatrix4(mesh.matrixWorld)
      assert.ok(box.max.y<height-.05,String([plate,box.max.y,height]))
      assert.ok(box.min.x>-halfWidth+.09)
      for(const s of [-1,1]) {
        const palm=mesh.skeleton.getBoneByName(s===1?'HandL':'HandR').localToWorld(new Vector3(0,-.06,0))
        const a=steeringAngle(car),dy=-s*.157*Math.sin(a)
        const grip=new Vector3(seatX-s*.157*Math.cos(a),
          seatY+.315+dy*Math.cos(.2),8+seatZ-.42-dy*Math.sin(.2))
        assert.ok(palm.distanceTo(grip)<.035,String([plate,s,steer,palm.distanceTo(grip)]))
      }
    }
    const mesh=person(driver.id)
    const point={x:-halfWidth-.92,y:0,z:8.4,side:-1}
    for(let i=0;i<=18;i++) {
      driver.exit={point,progress:i/18}
      draw()
      assert.equal(person(driver.id),mesh)
      for(const joint of mesh.skeleton.bones)
        assert.ok(joint.matrixWorld.elements.every(Number.isFinite))
    }
    assert.ok(driver.leave(point))
    draw()
    assert.equal(person(driver.id),mesh)
    car.position.x=400
  }
  people.dispose()
})

test('Kippbewegung hält Sitz und Hände am gedrehten Wagen aller zwölf Lenker',async()=>{
  const {people,fleet,person,draw}=await setup()
  for(const car of fleet) {
    car.position.set(0,0,8)
    car.contact=car.yaw=car.pitch=car.bank=0
    draw()
    const mesh=person(car.driver.id),h=car.spec.height*.5
    const joints=['Hips','HandL','HandR'].map(name=>mesh.skeleton.getBoneByName(name))
    const local=joints.map(j=>j.getWorldPosition(new Vector3()).sub(car.position))
    for(const bank of [Math.PI/2,Math.PI,-Math.PI/2]) {
      car.bank=bank
      car.yaw=.52
      car.contact=Math.abs(Math.sin(bank))*car.spec.halfWidth+h*(Math.abs(Math.cos(bank))-Math.cos(bank))
      const offset=new Vector3(h*Math.sin(bank),0,0).applyAxisAngle(new Vector3(0,1,0),car.yaw)
      car.rollover={offsetX:offset.x,offsetZ:offset.z}
      draw()
      assert.equal(person(car.driver.id),mesh)
      for(const [i,joint] of joints.entries()) {
        const expected=local[i].clone().applyAxisAngle(new Vector3(0,0,1),bank)
          .applyAxisAngle(new Vector3(0,1,0),car.yaw).add(offset).add(car.position)
        expected.y+=car.contact
        assert.ok(expected.distanceTo(joint.getWorldPosition(new Vector3()))<.003,car.spec.plate)
      }
    }
    car.position.x=400
  }
  people.dispose()
})

test('Schrittklang, Fusskontakt und Wegphase stimmen bei 30, 60 und 120 Hz überein',async()=>{
  const {world,people,observer,draw,person}=await setup()
  const walker=people.people[0],p=walker.pose
  const session={player:{position:new Vector3(0,0,0)},subject:{position:observer},fleet:[],buses:[],world}
  for(const fps of [30,60,120]) {
    Object.assign(walker,{node:0,direction:1,pace:1.28,wait:0,route:[{x:2,z:6},{x:2,z:19}]})
    Object.assign(p,{x:2,y:0,z:6,yaw:0,gait:1,phase:0})
    let steps=0,grounded=0,planted=null
    people.onSound=(kind,pose)=>{if(kind==='step' && pose===p) steps++}
    for(let i=0;i<fps*3;i++) {
      const before=steps
      people.update(1/fps,session)
      draw()
      const cycle=p.phase/(2*Math.PI)
      const left=cycle<.5
      const foot=person(0).skeleton.getBoneByName(left?'FootL':'FootR')
      const sole=foot.localToWorld(new Vector3(0,-.084,0))
      if(before!==steps) {
        assert.ok(cycle%.5<.039)
        assert.ok(Math.abs(sole.y-worldY(p))<.014)
        planted=sole
      }
      if(planted && cycle%.5<.47) {
        assert.ok(Math.abs(sole.z-planted.z)<.011)
        grounded++
      }
    }
    assert.ok(grounded>fps*2)
    assert.equal(steps,Math.floor((p.z-6)*2/p.stride))
  }
  people.dispose()
})

test('Hupen, Unfall, Treffer und Aufstehen bewegen die Gelenke derselben Person',async()=>{
  const {world,people,observer,draw,person}=await setup()
  const walker=people.people[0],p=walker.pose,health=walker.health
  Object.assign(p,{x:2,y:0,z:8,yaw:0,phase:0})
  walker.wait=10
  const session={player:{position:new Vector3(0,0,0)},subject:{position:observer},fleet:[],buses:[],world}
  people.alert('horn',{x:30,z:8},1)
  assert.equal(walker.attention,0)
  people.alert('horn',{x:4,z:8},1)
  for(let i=0;i<12;i++) people.update(1/60,session)
  assert.ok(p.look>.5 && p.alarm>.6)
  for(let i=0;i<135;i++) people.update(1/60,session)
  assert.ok(p.alarm<.02)
  people.alert('impact',{x:6,z:8},5)
  assert.ok(walker.attention>.4)
  draw()
  const mesh=person(0),chest=mesh.skeleton.getBoneByName('Chest')
  const neutral=chest.quaternion.clone()
  const point=new Vector3()
  assert.ok(health.vehicleHit(6,1,0,-.29,{}, {x:1,z:8}))
  let peak=0
  for(let i=0;i<125;i++) {
    people.update(1/60,session,()=>true)
    draw()
    assert.equal(person(0),mesh)
    assert.ok(mesh.matrixWorld.elements.every(Number.isFinite))
    if(i%3===0) {
      let lowest=Infinity
      for(let k=0;k<mesh.geometry.attributes.position.count;k++)
        lowest=Math.min(lowest,mesh.getVertexPosition(k,point).applyMatrix4(mesh.matrixWorld).y)
      assert.ok(lowest>=worldY(p)-.01,'Bodenkontakt im Bild '+i)
    }
    peak=Math.max(peak,chest.quaternion.angleTo(neutral))
  }
  assert.ok(peak>.27)
  assert.equal(health.fall,0)
  assert.equal(health.impulse,null)
  assert.equal(health.hp,60)
  people.dispose()
})

test('Seitenblick und Blick aufs Handgelenk verändern weder Schritt noch Halt und weichen der Gefahr',async()=>{
  const {people,person,draw}=await setup()
  const walker=people.people[0],p=walker.pose
  Object.assign(p,{x:0,y:0,z:8,yaw:0,gait:1,phase:0})
  people.time=.9
  draw()
  const bone=name=>person(0).skeleton.getBoneByName(name)
  const head=bone('Head'),hand=bone('HandL')
  assert.ok(head.rotation.y>.5)
  walker.crossing=true
  draw()
  assert.ok(walker.health.crossing && Math.abs(head.rotation.y)<.13)
  walker.crossing=false
  walker.node=walker.route.findIndex(q=>q.stop)
  walker.wait=1.2
  p.gait=0
  const snapshot={...p}
  draw()
  assert.ok(head.rotation.x>.56)
  assert.ok(hand.getWorldPosition(new Vector3()).y>worldY(p)+1.1)
  assert.deepEqual(p,snapshot)
  assert.equal(walker.wait,1.2)
  people.alert('horn',{x:0,y:0,z:10},1)
  draw()
  assert.ok(head.rotation.x<.1)
  assert.ok(hand.getWorldPosition(new Vector3()).y<worldY(p)+.95)
  people.dispose()
})

test('Das Paar schaut zueinander und wechselt die gestikulierende Hand ab',async()=>{
  const {people,person,draw}=await setup()
  const pair=people.people.slice(4,6)
  for(const [i,{pose}] of pair.entries())
    Object.assign(pose,{x:i?.34:-.34,y:0,z:8,yaw:0,gait:1,phase:0})
  for(const [speaker,time] of [1,6.8].entries()) {
    people.time=time
    // Sprecherwechsel und Zeitpunkt kommen jetzt vom Sozialzustand.
    for(const [i,{health}] of pair.entries()) {
      const q=pair[1-i].pose
      health.socialPose={gesture:i===speaker?'open':'look',hand:i?'right':'left',progress:.5,
        target:{x:q.x,z:q.z,y:worldY(q)+1.55},walking:true}
    }
    draw()
    for(const [i,{id,pose}] of pair.entries()) {
      const bone=name=>person(id).skeleton.getBoneByName(name)
      assert.ok(bone('Head').rotation.y*(i?-1:1)>.55)
      const height=bone(i?'HandR':'HandL').getWorldPosition(new Vector3()).y-worldY(pose)
      assert.ok(i===speaker?height>1:height<.96)
    }
    const listener=pair[1-speaker]
    const head=person(listener.id).skeleton.getBoneByName('Head')
    const before=head.rotation.x
    listener.health.socialPose.gesture='nod'
    people.time+=.54
    draw()
    assert.ok(head.rotation.x>before+.19)
  }
  people.dispose()
})

test('Gegenwehr aller 32 Personen hält die Deckung und trifft entlang der logischen Faustbahn',async()=>{
  const {people,fleet,person,draw}=await setup()
  for(const car of fleet) {
    car.driver.leave({x:0,y:0,z:8,side:1})
  }
  for(const {pose,health} of people.people) {
    health.resume()
    Object.assign(pose,{x:0,y:0,z:8,yaw:.76,gait:0})
  }
  const up=new Vector3(0,1,0)
  for(const id of [0,1,2,3,4,5]) for(const reach of [.45,Math.min(COMBAT.counterReach,punches[id].reach)])
    for(const age of [opens(id),punches[id].peak,closes(id)]) {
      for(const {health} of people.people) health.counter={age,id,guard:1,reach,hit:false}
      draw()
      for(const {id:number,pose} of people.people) for(const side of [0,1]) {
        const bone=person(number).skeleton.getBoneByName(side?'HandL':'HandR')
        const hand=bone.localToWorld(new Vector3(0,-.104,0))
        const target=counterHand(new Vector3(),{age,id,hit:false,reach},side?1:-1)
        if(side===id%2) {
          const strike=fist(new Vector3(),age,id,false,reach)
          strike.z*=-1
          assert.ok(strike.distanceTo(target)<.001)
        } else assert.ok(target.y>1.4)
        target.applyAxisAngle(up,pose.yaw).add(new Vector3(pose.x,worldY(pose),pose.z))
        assert.ok(hand.distanceTo(target)<.008,'Person '+number+' Hand '+side)
      }
    }
  for(const id of [6,7]) for(const side of [-1,1]) {
    const reach=id===6?MELEE.kneeReach:MELEE.kickReach
    for(const age of [opens(id),attacks[id].peak,closes(id)]) {
      for(const {health} of people.people) health.counter={age,id,side,guard:1,reach,hit:false}
      draw()
      for(const {id:number,pose,health} of people.people) {
        if(!health.personality.legs) continue
        const bone=person(number).skeleton.getBoneByName((id===6?'Calf':'Foot')+(side>0?'L':'R'))
        const actual=bone.localToWorld(id===6?new Vector3():new Vector3(0,-.067,.161))
        const target=legPoint(new Vector3(),age,id,side,reach)
        target.z*=-1
        target.applyAxisAngle(up,pose.yaw).add(new Vector3(pose.x,worldY(pose),pose.z))
        assert.ok(actual.distanceTo(target)<.001,'Bein '+number+' bei '+id+' '+actual.distanceTo(target))
      }
    }
  }
  for(const across of [-1,1]) for(let i=0;i<16;i++) {
    for(const {pose,health} of people.people) {
      health.counter={id:0,age:-1,guard:1,forward:0,across,reach:0}
      pose.gait=1
      pose.phase=i*Math.PI/8
    }
    draw()
    for(const {id,pose} of people.people) {
      const foot=side=>person(id).skeleton.getBoneByName('Foot'+side).getWorldPosition(new Vector3())
      const diff=foot('L').sub(foot('R'))
      assert.ok(diff.x*Math.cos(pose.yaw)-diff.z*Math.sin(pose.yaw)>.11,'Füsse kreuzen bei '+id)
    }
  }
  for(const {health} of people.people) health.counter=null
  people.dispose()
})

for(const hz of [30,60,120]) test(hz+' Hz · Standfuss bei Kniestoss und Frontkick vom Anheben bis zum Absetzen',async()=>{
  const {people,fleet,person,draw}=await setup()
  for(const car of fleet) car.driver.leave({x:0,y:0,z:8,side:1})
  const actors=people.people.filter(({health})=>health.personality.legs)
  for(const {pose,health} of actors) {
    health.resume()
    Object.assign(pose,{x:0,y:0,z:8,yaw:-1.1,gait:0,running:0})
  }
  for(const id of [6,7]) for(const side of [-1,1]) {
    const plants=new Map()
    const reach=id===6?MELEE.kneeReach:MELEE.kickReach
    for(let i=0;i/hz<=attacks[id].peak+attacks[id].settle;i++) {
      people.time=i/hz
      for(const {health} of actors) health.counter={age:i/hz,id,side,guard:1,reach}
      draw()
      for(const {id:number} of actors) {
        const foot=person(number).skeleton.getBoneByName(side>0?'FootR':'FootL')
        const q=foot.getWorldPosition(new Vector3())
        if(!i) plants.set(number,q)
        assert.ok(q.distanceTo(plants.get(number))<.001,'Standfuss rutscht bei Person '+number)
      }
    }
  }
  people.dispose()
})

test('Alle zwölf Passanten fangen den Schlag auch ohne freien Reaktionsplatz ab',async()=>{
  const {world,people,observer,draw,person}=await setup()
  const group=people.people.slice(0,12)
  for(const {pose} of group) Object.assign(pose,{x:0,y:0,z:7.1,yaw:0,gait:0,running:0,phase:.35})
  draw()
  const samples=group.map(({id,health})=>{
    const mesh=person(id),bone=name=>mesh.skeleton.getBoneByName(name)
    const head=bone('Head'),chest=bone('Chest'),knee=bone('CalfL')
    Object.assign(health.pose,{gait:1,running:1})
    assert.ok(health.hit(observer,id%6))
    return {mesh,head,chest,knee,neutral:knee.quaternion.clone(),health}
  })
  const blocked=()=>true
  for(let i=0;i<30;i++) {
    for(const {health} of samples) health.update(1/30,observer,world,()=>true,blocked)
    draw()
    for(const {mesh,head,chest,knee,neutral,health} of samples) {
      if(i===2) {
        assert.ok(chest.rotation.x<-.045,mesh.name+' Brustkorb')
        assert.ok(head.rotation.x<-.06,mesh.name+' Kopf')
      }
      if(i===5) assert.ok(knee.quaternion.angleTo(neutral)>.12,mesh.name+' Knie')
      for(const joint of mesh.skeleton.bones)
        assert.ok(joint.matrixWorld.elements.every(Number.isFinite),joint.name)
      if(i===29) assert.equal(health.reaction,null)
    }
    if(i===5) assert.equal(samples.filter(({health})=>health.reaction.pool).length,4)
  }
  // In enger Lage dürfen auch der Rucksack oder das Haar nicht dazu
  // führen, dass die ganze Person nach dem Absenken in der Luft hängt.
  const q=new Vector3()
  for(const {health} of samples) {
    health.hp=20
    assert.ok(health.hit(observer,3))
  }
  for(let i=0;i<32;i++) {
    for(const {health} of samples) health.update(1/30,observer,world,()=>true,blocked)
    draw()
    if(i%4!==3) continue
    for(const {mesh,health} of samples) {
      let low=Infinity
      for(let k=0;k<mesh.geometry.attributes.position.count;k++)
        low=Math.min(low,mesh.getVertexPosition(k,q).applyMatrix4(mesh.matrixWorld).y)
      assert.ok(Math.abs(low-worldY(health.pose))<.025,mesh.name+' Bodenabstand '+low)
    }
  }
  people.dispose()
})
