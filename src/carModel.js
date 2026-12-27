import * as T from 'three'
import { wheelHeight, vehicleGround } from './roadSurface.js'
import { worldY } from './terrain.js'
import { Batch, canvasTexture } from './geometry.js'
import { CAR,TRAFFIC_DETAIL } from './config.js'
import { cabin } from './cabin.js'
import { detailedCar } from './vehicleModels.js'

const sides=[-1,1]
const plate=0x80858b,dark=0x20232a,leather=0x666971,metal=0xc4c9d2
const quad=[0,1,2,0,2,3]

// Auch bei fehlender GLB und aus der Ferne bleibt die offene Silhouette
// erhalten. Radbögen, Achsen und Türangeln folgen den Daten des Nahmodells.
function simpleCabrio(root) {
  const frame=new T.Group()
  frame.name='Karosserie'
  root.add(frame)
  const paint=new Batch(),glass=new Batch(),red=new Batch(),white=new Batch()
  const {halfTrack,tyreRadius:r,wheelbase,seatX,seatZ}=CAR
  const ax=wheelbase/2,arc=r+.052
  const {hingeX,hingeZ}=cabin(CAR)
  const solid=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:45})
  const end=.77
  const stations=[-2.215,-2.084,-1.73,hingeZ,-.29,0,end,1.802,2.11,2.304]
  for(const s of sides) for(let i=0;i<=12;i++) stations.push(s*ax+arc*Math.cos(Math.PI*i/12))
  stations.sort((a,b)=>a-b)
  const doors=[]
  for(const side of sides) {
    const door=new Batch()
    let prev
    for(const z of stations) {
      const dz=Math.abs(z)-ax
      const bottom=Math.abs(dz)<arc+.00001?r+Math.sqrt(Math.max(0,arc*arc-dz*dz)):.19
      const lip=Math.max(0,.427-Math.abs(dz))
      const w=.842-Math.max(0,Math.abs(z)-2.08)*.35
      const h=.875+.019*z-Math.max(0,-z-1.56)*.137
      const row=[[side*(w-.03),bottom,z],[side*(w+.013),Math.max(bottom,.512),z],
        [side*(w+lip*.054),h-.092,z],[side*.72,h,z],[0,h+.014,z]]
      if(prev) {
        const leaf=z>hingeZ&&z<=end
        const b=leaf?door:paint
        for(let i=0;i<(z<=hingeZ||z>1.12?4:3);i++)
          b.triangles([prev[i],prev[i+1],row[i+1],row[i]],quad,plate)
        if(bottom>.3 && prev[0][1]>.3) {
          paint.triangles([prev[0],row[0],[side*.535,bottom,z],[side*.535,prev[0][1],prev[0][2]]],quad,dark)
        }
      }
      prev=row
    }
    for(const [a,b] of [[-2.175,-1.698],[-.86,hingeZ],[hingeZ,end],[end,.856],[1.7,2.23]])
      (a===hingeZ?door:paint).box(side*.84,.455,(a+b)/2,.032,.087,b-a,a<-2?dark:plate)
    door.box(side*.847,.743,.599,.025,.039,.167,dark)
    door.box(side*.898,.928,-.423,.174,.098,.098,dark)
    door.limb([side*.742,.844,-.43],[side*.88,.931,-.43],.027,dark)
    const hinge=new T.Group()
    hinge.name=side<0?'Fahrertür':'Beifahrertür'
    hinge.position.set(side*hingeX,0,hingeZ)
    frame.add(hinge)
    door.flush(hinge,true,solid).position.copy(hinge.position).negate()
    doors.push(hinge)
    paint.limb([side*.739,.854,-.561],[side*.64,1.262,-.095],.035,dark)
    paint.box(-side*seatX,.671,seatZ+.206,.487,.542,.137,leather)
    paint.box(-side*seatX,1.032,seatZ+.302,.262,.195,.142,leather)
    paint.box(side*.547,.626,-2.187,.507,.157,.075,metal)
    paint.box(side*.753,.626,-2.19,.085,.157,.067,0xef8521)
    red.box(side*.503,.696,2.292,.572,.19,.045,0xff3732)
    white.box(side*.277,.748,2.318,.122,.065,.014,0xffffff)
    paint.box(side*.54,.144,2.211,.081,.079,.19,metal)
  }
  paint.box(0,.46,-2.121,1.56,.552,.181,plate)
  paint.box(0,.448,-2.204,1.565,.11,.074,dark)
  paint.box(0,.584,-2.218,.551,.094,.026,dark)
  paint.box(0,.26,-2.212,1.046,.074,.019,dark)
  paint.box(0,.536,2.205,1.562,.693,.18,plate)
  paint.box(0,.339,0,1.45,.242,1.775,dark)
  paint.box(0,.753,-.512,1.44,.21,.227,dark)
  paint.box(0,.824,1.081,1.44,.19,.408,leather)
  paint.oval(0,.936,1.306,.77,.088,.245,0x444749)
  paint.box(0,1.264,-.095,1.331,.059,.058,dark)
  glass.triangles([[-.733,.88,-.569],[.733,.88,-.569],[.644,1.263,-.096],[-.644,1.263,-.096]],quad,0x658293)
  paint.flush(frame,true,solid).name='Lack'
  glass.flush(frame,false,new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,
    transparent:true,opacity:.32,depthWrite:false})).name='Windschutzscheibe'
  const brakes=red.flush(frame,false,new T.MeshBasicMaterial({vertexColors:true}))
  const reverse=white.flush(frame,false,new T.MeshBasicMaterial({vertexColors:true}))
  brakes.name='Bremsleuchten'
  reverse.name='Rückfahrleuchten'
  const b=new Batch(),cylinder=new T.CylinderGeometry(.5,.5,1,20).rotateZ(Math.PI/2).toNonIndexed()
  b.shape(cylinder,0,0,0,.219,2*r,2*r,dark)
  b.shape(cylinder,.103,0,0,.019,.421,.421,metal)
  b.shape(cylinder,.112,0,0,.005,.372,.372,0x464951)
  for(let j=0;j<5;j++) {
    const a=j*Math.PI*.4
    b.limb([.116,0,0],[.116,.19*Math.sin(a),.19*Math.cos(a)],.034,metal)
  }
  cylinder.dispose()
  const hub=b.flush(new T.Group(),true,solid)
  b.box(.047,.034,.116,.02,.067,.047,0x88432c)
  const brake=b.flush(new T.Group(),true,solid)
  const wheels=[]
  for(const end of sides) for(const side of sides) {
    const pivot=new T.Group(),wheel=hub.clone()
    pivot.name=(end<0?'Front':'Rear')+(side<0?'Left':'Right')
    wheel.name=pivot.name+'_Roll'
    pivot.position.set(side*halfTrack,r,end*ax)
    pivot.scale.x=side
    pivot.add(wheel,brake.clone())
    root.add(pivot)
    wheels.push({pivot,wheel})
  }
  return car=>{
    frame.rotation.set(car.bodyPitch,0,car.bodyRoll)
    for(let i=0;i<2;i++) doors[i].rotation.y=car.doorSide===sides[i]?sides[i]*car.doorAngle:0
    brakes.material.color.setScalar(car.braking?1.4:.48)
    reverse.material.color.setScalar(car.speed<-.04?1:.23)
    for(let i=0;i<4;i++) {
      const {pivot,wheel}=wheels[i]
      pivot.position.y=wheelHeight(car,pivot.position,r)
      pivot.rotation.y=i<2?car.steer:0
      pivot.rotation.z=(i%2?1:-1)*(car.damage?.wheelDamage?.[i]??0)*.12
      wheel.rotation.x=car.wheelRoll?.[i]??car.roll
    }
  }
}

export function createCarModel(scene) {
  const root=new T.Group(),close=new T.Group(),far=new T.Group()
  root.name='Sportwagen'
  close.name='Mustang 5.0 · Nahmodell'
  far.name='Mustang 5.0 · Fernmodell'
  const model=detailedCar(close)
  root.add(close,far)
  scene.add(root)
  let drawFar=model?null:simpleCabrio(far)
  return (car,visible,distanceSq=0,time=0)=>{
    root.visible=visible
    if(!visible) return
    root.position.set(car.position.x+(car.rollover?.offsetX??0),car.contact,car.position.z+(car.rollover?.offsetZ??0))
    root.rotation.set(car.pitch,car.yaw,car.bank,'YXZ')
    // Beschädigte Bleche und laufende Einstiege behalten ihre Geometrie.
    const radius=TRAFFIC_DETAIL.near+(close.visible?TRAFFIC_DETAIL.margin:0)
    close.visible=!!model && (!!car.damage || !!car.doorAngle || distanceSq<radius*radius)
    far.visible=!close.visible
    if(close.visible) model.draw(car,time,distanceSq)
    else (drawFar??=simpleCabrio(far))(car)
  }
}

export function attachDoor(parent,side,panel,pane,x,z,paint,glass) {
  const hinge=new T.Group()
  hinge.name=side===-1?'Fahrertür':'Beifahrertür'
  hinge.position.set(side*x,0,z)
  parent.add(hinge)
  for(const part of [panel.flush(hinge,true,paint),pane.flush(hinge,false,glass)])
    part.position.copy(hinge.position).negate()
  return hinge
}

// Der Kontaktschatten folgt einem bodennahen Netz. Es dreht nur um
// die Hochachse, damit die Federung den Schatten nicht vom Boden hebt.
export function createCarShadow(scene,spec=CAR) {
  const map=canvasTexture(128,256,ctx=>{
    ctx.filter='blur(9px)'
    ctx.fillStyle='#05081765'
    ctx.fillRect(18,24,92,208)
    ctx.filter='blur(3px)'
    ctx.fillStyle='#0508178a'
    for(const side of [-1,1]) for(const axle of [-1,1]) {
      ctx.beginPath()
        ctx.ellipse(64+side*spec.halfTrack*128/2.89,128+axle*spec.wheelbase*128/5.58,8,15,0,0,Math.PI*2)
      ctx.fill()
    }
  })
  const geometry=new T.PlaneGeometry(2.89,5.58,8,16).rotateX(-Math.PI/2)
  const points=geometry.attributes.position.setUsage(T.DynamicDrawUsage)
  const shade=new T.Mesh(geometry,
    new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}))
  shade.name='Fahrzeug-Kontaktschatten'
  scene.add(shade)
  let lastYaw
  return ({position,yaw,rollover,airborne},visible)=>{
    shade.visible=visible && !airborne && !rollover
    if(!shade.visible) return
    const {x,z}=position,base=worldY(position)
    if(lastYaw===yaw && shade.position.x===x && shade.position.z===z && shade.position.y===base) return
    shade.position.set(x,base,z)
    shade.rotation.y=lastYaw=yaw
    const c=Math.cos(yaw),s=Math.sin(yaw)
    for(let i=0;i<points.count;i++) {
      const u=points.getX(i),v=points.getZ(i)
      const y=vehicleGround(x+c*u+s*v,z-s*u+c*v,base)
      points.setY(i,y-base+.018)
    }
    points.needsUpdate=true
  }
}
