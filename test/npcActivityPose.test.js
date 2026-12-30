import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Group, Matrix4, Scene, Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {citizenRigs} from '../src/citizenRig.js'
import {CollisionWorld} from '../src/collision.js'
import {NpcHealth} from '../src/combat.js'
import {createEmployeeModel} from '../src/employeeModel.js'
import {createScooterModels} from '../src/scooterModel.js'
import {npcStride} from '../src/npcActivityPose.js'
import {drinks} from '../src/npcProps.js'
import {createNPC, seat} from '../src/npc.js'

async function asset(name) {
  const data=await readFile(new URL('../src/models/'+name+'.glb',import.meta.url))
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(Uint8Array.from(data).buffer,'')
}

function person(id=0) {
  const pose={x:0,z:0,y:0,yaw:0,phase:0,gait:0,look:0,turn:0,blend:0,swing:0,idle:0}
  return {id,pose,health:new NpcHealth(pose,{...pose})}
}
const upper={lean:0,pitch:0,turn:0,look:0}
const grip=mesh=>mesh.skeleton.getBoneByName('HandR').localToWorld(new Vector3(0,-.092,0))
const item=root=>root.getObjectByName('Einkauf')
const position=object=>object.getWorldPosition(new Vector3())

test('Getränk von der Kühlwand bis zur Entsorgung bei allen zwölf Grundfiguren und zwei Detailstufen',async()=>{
  const scene=new Scene(),rigs=citizenRigs(scene,await asset('passanten'),12)
  const geometries=new Set()
  for(let id=0;id<12;id++) {
    const p=person(id),{mesh}=rigs.profile(id)
    const draw=(distance=2)=>{
      rigs.draw(p,distance,1,upper)
      scene.updateMatrixWorld(true)
      return item(mesh)
    }
    const reach=new Vector3(.14,1.23,-.54)
    Object.assign(p.pose,{activity:'take',progress:.42,prop:'can',yaw:Math.PI,reach})
    assert.equal(draw(),undefined)
    p.pose.progress=.5
    const can=draw()
    assert.ok(position(can).distanceTo(reach)<.012)
    Object.assign(p.pose,{activity:null,progress:0,reach:null,gait:1})
    for(const prop of ['can','cup','bottle','bag']) {
      p.pose.prop=prop
      for(const distance of [1,22,1]) for(let i=0;i<12;i++) {
        p.pose.phase=i*Math.PI/6
        const meshProp=draw(distance)
        geometries.add(meshProp.geometry)
        const gap=position(meshProp).distanceTo(grip(mesh))
        assert.ok(Math.abs(gap-(prop==='bag'?0:.065))<.001)
      }
    }
    assert.equal(draw(55),undefined)
    assert.equal(p.pose.prop,'bag')
    Object.assign(p.pose,{gait:0,y:.13,yaw:0,activity:'discard',progress:.45,prop:'bottle',
      reach:{x:-.12,y:1.16,z:.56}})
    const opening=draw()
    const top=opening.localToWorld(new Vector3(0,.119,0))
    assert.ok(Math.abs(top.y-1.16)<.02 && top.z>.56,'Flaschenhals am Abfallfach')
    p.pose.progress=.579
    const bottom=draw().localToWorld(new Vector3(0,-.093,0))
    assert.ok(bottom.z>.56,'Flasche hinter dem Schlitz')
    p.pose.progress=.59
    assert.equal(draw(),undefined)
    p.pose.activity='drink'
    assert.ok(draw())
    p.health.fall=1
    assert.equal(draw(),undefined)
  }
  assert.equal(geometries.size,4)
  rigs.dispose()
})

for(const hz of [30,60,120]) test(hz+' Hz · Trinkrand bleibt an der Unterlippe, Dose, Becher und Flasche ausserhalb des Gesichts',async()=>{
  const scene=new Scene(),rigs=citizenRigs(scene,await asset('passanten'),12)
  const motor=createScooterModels(scene)
  motor.scooter.visible=false
  const bike={position:new Vector3(),yaw:0,contact:0,bank:0,speed:0,pitch:0,lean:0}
  for(const id of [0,5,11,'rider']) {
    const p=person(id),rider=id==='rider'
    const model=rider?motor.rider:rigs.profile(id).mesh
    const head=rider?model.children.find(g=>g.isGroup).children.find(g=>g.isGroup):
      model.skeleton.getBoneByName('Head')
    const local=new Matrix4(),point=new Vector3()
    p.pose.activity='drink'
    p.pose.yaw=.72
    for(const [prop,{top,rim}] of Object.entries(drinks)) {
      p.pose.prop=prop
      let previous
      for(let i=0;i<=hz;i++) {
        p.pose.progress=i/hz
        if(rider) motor.draw(bike,p.pose,p.health)
        else rigs.draw(p,1,i/hz,upper)
        scene.updateMatrixWorld(true)
        const mesh=item(model),centre=position(mesh)
        if(previous) assert.ok(centre.distanceTo(previous)<3.8/hz)
        previous=centre
        if(i/hz<.35 || i/hz>.66) continue
        const contact=mesh.localToWorld(new Vector3(0,top,rim))
        const mouth=head.localToWorld(rider?new Vector3(0,-.062,.098):new Vector3(0,.044,.127))
        assert.ok(contact.distanceTo(mouth)<.005,id+' '+prop+' '+contact.distanceTo(mouth))
        if(rider) continue
        local.copy(head.matrixWorld).invert().multiply(mesh.matrixWorld)
        const vertices=mesh.geometry.attributes.position
        for(let j=0;j<vertices.count;j++) {
          point.fromBufferAttribute(vertices,j).applyMatrix4(local)
          if(point.y>=0 && point.y<.1) assert.ok(point.z>.12,'Trinkrand im Gesicht')
        }
      }
    }
    p.pose.blend=1
    if(rider) {
      motor.draw(bike,p.pose,p.health)
      assert.equal(item(model),undefined)
    }
  }
  rigs.dispose()
})

test('Hand des Mitarbeiters erreicht Regal und Theke, kehrt zurück und lässt den Standfuss am Boden',async()=>{
  const root=new Group(),employee=createEmployeeModel(root),p=person()
  employee.install(await asset('studiofigur'))
  const rig=root.getObjectByName('Studiocharakter').skeleton
  const wrist=()=>rig.getBoneByName('ElbowR').localToWorld(new Vector3(0,-.291,.006))
  const foot=()=>rig.getBoneByName('ShinR').localToWorld(new Vector3(0,-.462,-.059))
  employee.animate(p.health,0)
  const start=wrist(),stand=foot()
  for(const activity of ['arrange','serve']) {
    const reach=activity==='arrange'?new Vector3(-.14,1.23,.54):new Vector3(-.17,1.13,.495)
    Object.assign(p.pose,{activity,reach,progress:.5})
    employee.animate(p.health,0)
    assert.ok(wrist().distanceTo(reach)<.014)
    assert.ok(foot().distanceTo(stand)<.07)
    p.pose.progress=1
    employee.animate(p.health,0)
    assert.ok(wrist().distanceTo(start)<.001)
  }
})

test('Ein Schrittzyklus variiert mit Gangart, Getränk und Tasche',()=>{
  const lengths=['relaxed','normal','purposeful','hurried','careful','rested'].map(gaitStyle=>npcStride({gaitStyle},1.3))
  assert.equal(new Set(lengths).size,6)
  assert.ok(lengths[0]<lengths[1] && lengths[1]<lengths[3])
  assert.ok(npcStride({prop:'can'},1.3)<1.3)
  assert.ok(npcStride({prop:'bag'},1.3)<npcStride({prop:'can'},1.3))
})

test('Die Dame bleibt am Pylon, wechselt zwischen Blickzielen und Rauchpausen und setzt reproduzierbar zurück',()=>{
  const scene=new Scene(),world=new CollisionWorld()
  let lady
  globalThis.document={createElement:()=>({getContext:()=>({fillRect(){},fillText(){}})})}
  try {lady=createNPC(scene,world)} finally {delete globalThis.document}
  const point=(x,z)=>({x:seat.x+x,z:seat.z+z})
  const session={people:{walkers:[point(-2,0)]},employee:{health:{pose:point(-8,-5)}},
    vehicles:[{speed:4,position:point(-6,5)}],bike:{owner:{target:{pose:point(-8,4)}}}}
  const sequence=()=>{
    const seen=new Set(),log=[]
    lady.resetDay(923)
    for(let step=0;step<1800;step++) {
      lady.update(.1,seat,()=>true,null,null,step<1500?session:{})
      const {x,z,activity}=lady.health.pose
      assert.ok(x===seat.x && z===seat.z)
      seen.add(activity)
      if(activity!==log.at(-1)) log.push(activity)
      if(step===100) {
        lady.update(25,point(300,30),()=>false,null,null,session)
        assert.equal(lady.health.pose.activity,activity)
      }
    }
    for(const kind of ['relax','smoke','rider','employee','passer','vehicle','shop']) assert.ok(seen.has(kind),kind)
    return log
  }
  assert.deepEqual(sequence(),sequence())
})
