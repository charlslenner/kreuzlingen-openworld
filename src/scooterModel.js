import { terrain } from './terrain.js'
import * as T from 'three'
import { Batch } from './geometry.js'
import { SCOOTER } from './config.js'

const blue=0x8cc4dd, edge=0x5894b1, chrome=0xbccbd1, rubber=0x24272c
const skin=0x754630, skinLight=0x8a563c, denim=0x345779, shirt=0xf3f1e9
const dark=0x201c1c
const axle=.635
const seatY=.78
export const riderSeatZ=-.23
const grip=[.32,1.095,.48]
export const scooterGrip=Object.freeze({x:grip[0],y:grip[1],z:grip[2]})

function smoothShape(geometry) {
  const shape=geometry.toNonIndexed()
  geometry.dispose()
  return shape
}

function vespa(root,b,oval,cylinder) {
  const front=new T.Group(), wheels=[]
  front.position.set(0,0,axle)
  root.add(front)
  const ellipsoid=(...args)=>b.shape(oval,...args)
  // Steel body, pressed leg shield with a bright rim and a rubber floorboard.
  ellipsoid(0,.529,-.37,.303,.273,.569,blue)
  for(const side of [-1,1]) {
    ellipsoid(side*.183,.495,-.464,.138,.212,.389,blue)
    b.box(side*.24,.323,.04,.03,.027,.58,chrome)
    for(const y of [.51,.545,.58]) b.box(side*.309,y,-.56,.008,.01,.115,edge)
  }
  ellipsoid(0,.291,.017,.275,.079,.485,blue)
  for(const x of [-.171,-.112,.112,.171]) b.box(x,.357,.055,.027,.014,.56,rubber)
  ellipsoid(0,.606,.376,.303,.304,.106,chrome)
  ellipsoid(0,.616,.38,.291,.296,.113,blue)
  ellipsoid(0,.697,.432,.098,.29,.105,edge)
  ellipsoid(0,.754,-.302,.232,.070,.373,rubber)
  ellipsoid(0,.723,-.335,.228,.028,.357,chrome)
  ellipsoid(0,.627,-.877,.128,.076,.053,chrome)
  ellipsoid(0,.633,-.911,.11,.057,.029,0xba2624)
  b.box(0,.456,-.885,.187,.078,.026,0xe4e7e0)
  b.box(0,.452,-.9,.09,.015,.003,0x424247)
  b.flush(root,false)

  // Steering group carries the actual fender, handlebars, mirrors and tyre.
  b.pole(-.076,.533,-.012,.026,.61,chrome)
  b.shape(cylinder,0,.865,-.087,.095,.427,.095,edge)
  ellipsoid(0,.905,-.071,.066,.176,.076,blue)
  ellipsoid(0,.433,-.006,.127,.12,.282,blue)
  ellipsoid(0,1.078,-.04,.163,.087,.104,blue)
  ellipsoid(0,1.091,.051,.091,.083,.035,chrome)
  ellipsoid(0,1.091,.078,.076,.069,.023,0xfff4ce)
  ellipsoid(0,1.153,-.06,.063,.014,.042,0x303d42)
  b.box(0,grip[1],grip[2]-axle,.605,.042,.039,chrome)
  for(const side of [-1,1]) {
    const x=side*grip[0]
    b.box(x,grip[1],grip[2]-axle,.111,.047,.049,rubber)
    b.box(x,1.073,.005,.115,.016,.017,chrome)
    b.shape(cylinder,side*.271,1.216,-.03,.022,.278,.022,chrome,0,-side*.42)
    ellipsoid(side*.335,1.344,-.029,.086,.05,.027,chrome,side*.16)
    ellipsoid(side*.335,1.344,-.049,.075,.041,.016,0x768e9a,side*.16)
  }
  b.flush(front,false)

  const tyre=smoothShape(new T.TorusGeometry(.184,.053,8,20).rotateY(Math.PI/2))
  const rim=smoothShape(new T.CylinderGeometry(1,1,1,16).rotateZ(Math.PI/2))
  for(const [parent,z] of [[root,-axle],[front,0]]) {
    const wheel=new T.Group()
    wheel.position.set(0,SCOOTER.tyreRadius,z)
    parent.add(wheel)
    b.shape(tyre,0,0,0,1.08,1,1,rubber)
    b.shape(rim,0,0,0,.079,.151,.151,0x68747b)
    b.shape(rim,0,0,0,.104,.129,.129,chrome)
    b.shape(rim,0,0,0,.128,.057,.057,0x596267)
    for(let i=0;i<5;i++) {
      const a=i*Math.PI*2/5
      b.shape(rim,0,.09*Math.cos(a),.09*Math.sin(a),.108,.023,.023,0x5a6369)
    }
    b.flush(wheel,false)
    wheels.push(wheel)
  }
  tyre.dispose()
  rim.dispose()
  return (roll,steer)=>{
    front.rotation.y=steer
    for(const wheel of wheels) wheel.rotation.x=roll
  }
}

function man(root,b,oval,cylinder) {
  const torso=new T.Group(), head=new T.Group(), helmet=new T.Group()
  root.add(torso)
  torso.add(head)
  head.add(helmet)
  const ellipsoid=(...args)=>b.shape(oval,...args)
  ellipsoid(0,.013,0,.176,.123,.124,denim)
  ellipsoid(0,.265,.003,.202,.277,.122,shirt)
  ellipsoid(0,.386,.008,.225,.155,.133,shirt)
  b.shape(cylinder,0,.512,.016,.126,.136,.122,skinLight)
  b.flush(torso,false)
  head.position.set(0,.631,.023)
  ellipsoid(0,0,0,.086,.119,.091,skinLight)
  ellipsoid(0,-.059,.015,.074,.065,.079,skin)
  ellipsoid(0,.061,-.011,.091,.074,.088,dark)
  ellipsoid(0,.084,.006,.085,.056,.083,dark)
  ellipsoid(0,-.012,.087,.02,.033,.027,skinLight)
  ellipsoid(0,-.062,.088,.031,.006,.01,0x4e2b26)
  for(const side of [-1,1]) {
    ellipsoid(side*.087,-.01,0,.018,.028,.021,skin)
    ellipsoid(side*.035,.013,.086,.017,.008,.009,0xbaa299)
    ellipsoid(side*.035,.013,.093,.007,.007,.004,dark)
    b.box(side*.035,.031,.085,.03,.008,.009,dark)
  }
  b.flush(head,false)
  ellipsoid(0,.032,-.012,.108,.137,.124,0x303742)
  ellipsoid(0,.014,.044,.109,.071,.104,0x172430)
  ellipsoid(0,.034,.091,.084,.037,.064,0x557889)
  ellipsoid(0,-.075,.031,.094,.045,.114,0x303742)
  b.flush(helmet,false)

  const axis=new T.Vector3(0,1,0),delta=new T.Vector3()
  // Rounded sleeves and tapered limb volumes pivot between anatomical joints.
  function segment(radius,colour,sleeve=false) {
    b.shape(oval,0,0,0,radius,.54,radius,colour)
    if(sleeve) b.shape(oval,0,.24,0,radius*1.24,.29,radius*1.24,shirt)
    const mesh=b.flush(root,false)
    return (a,c)=>{
      delta.subVectors(a,c)
      mesh.position.lerpVectors(a,c,.5)
      mesh.scale.y=delta.length()+.055
      mesh.quaternion.setFromUnitVectors(axis,delta.normalize())
    }
  }
  const joint=()=>new T.Vector3()
  const hip=joint(), shoulder=joint(), knee=joint(), ankle=joint(), elbow=joint(), hand=joint()
  const local=new T.Vector3(), yAxis=new T.Vector3(0,1,0)
  const limbs=[-1,1].map(side=>{
    const thigh=segment(.091,denim), shin=segment(.065,denim)
    const upperArm=segment(.051,skin,true), forearm=segment(.04,skinLight)
    ellipsoid(0,0,.032,.058,.048,.124,0x23262b)
    ellipsoid(0,-.038,.038,.056,.021,.119,0x17191b)
    const shoe=b.flush(root,false)
    ellipsoid(0,0,0,.043,.047,.043,skinLight)
    const palm=b.flush(root,false)
    return {side,thigh,shin,upperArm,forearm,shoe,palm}
  })
  const mix=T.MathUtils.lerp

  return ({phase,gait,blend,swing,steer,idle,surprised=0})=>{
    torso.position.set(0,mix(.95+.026*gait*Math.cos(phase*2),seatY+.126,blend),0)
    torso.rotation.x=mix(.02*gait,.43,blend)
    head.rotation.x=-torso.rotation.x*.65
    head.rotation.y=idle*.21*(1-blend)+steer*.65*blend
    helmet.visible=blend>.82
    for(const {side,thigh,shin,upperArm,forearm,shoe,palm} of limbs) {
      const stride=Math.sin(phase)*side*gait
      const lift=Math.max(0,Math.cos(phase)*side)*gait
      hip.set(side*.106,torso.position.y-.029,0)
      knee.set(side*mix(.108,.22,blend),mix(.49+.074*lift,.49,blend),mix(.09+stride*.18,.28,blend))
      ankle.set(side*mix(.113,.16,blend),mix(.058+.105*lift,.401,blend),mix(stride*.295,.35,blend))
      // The far leg swings up and across the seat during mounting/dismounting.
      if(side===1) {
        knee.y+=swing*.48
        ankle.y+=swing*.70
        ankle.x+=swing*.09
      }
      local.set(side*.211,.389,0).applyEuler(torso.rotation)
      shoulder.copy(local).add(torso.position)
      elbow.set(side*mix(.244,.26,blend),mix(1.06+.02*gait,1.03,blend),mix(-stride*.18,.37,blend))
      elbow.x+=side*.13*surprised
      local.set(side*grip[0],grip[1],grip[2]-axle).applyAxisAngle(yAxis,steer)
      hand.set(mix(side*.247,local.x,blend),mix(.818+.05*Math.abs(stride),local.y,blend),
        mix(-stride*.24,local.z+axle-riderSeatZ,blend))
      hand.x+=side*.18*surprised
      hand.y+=.37*surprised
      hand.z+=.16*surprised
      // Seated torso is centred over the saddle; limbs are in that same frame.
      knee.z+=.17*blend
      ankle.z+=.14*blend
      thigh(hip,knee)
      shin(knee,ankle)
      shoe.position.copy(ankle)
      upperArm(shoulder,elbow)
      forearm(elbow,hand)
      palm.position.copy(hand)
    }
  }
}

function contactShadow(root,width,length) {
  const steps=16, vertices=[], colors=[]
  for(let i=0;i<steps;i++) {
    vertices.push(0,0,0)
    colors.push(1,1,1,.26)
    for(const j of [i+1,i]) {
      const a=j*2*Math.PI/steps
      vertices.push(width*Math.cos(a),0,length*Math.sin(a))
      colors.push(1,1,1,0)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,4))
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({
    color:0x16191d,vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1
  }))
  mesh.position.y=.041
  root.add(mesh)
  return mesh
}

export function createScooterModels(scene) {
  const scooter=new T.Group(), bike=new T.Group(), rider=new T.Group()
  scooter.name='Thai Express · Vespa'
  rider.name='Thai Express · Fahrer'
  scene.add(scooter,rider)
  scooter.add(bike)
  contactShadow(scooter,.57,1.16)
  const feetShadow=contactShadow(rider,.34,.31)
  const batch=new Batch()
  const oval=smoothShape(new T.SphereGeometry(1,12,9))
  const cylinder=smoothShape(new T.CylinderGeometry(.5,.5,1,10))
  const drawBike=vespa(bike,batch,oval,cylinder)
  const drawMan=man(rider,batch,oval,cylinder)
  oval.dispose()
  cylinder.dispose()
  return {
    scooter, rider,
    draw(bikePose,riderPose,health) {
      scooter.position.copy(bikePose.position)
      scooter.position.y=bikePose.contact
      scooter.rotation.set(bikePose.pitch,bikePose.yaw,bikePose.bank,'YXZ')
      bike.rotation.z=bikePose.lean
      if(scooter.visible) drawBike(bikePose.roll,bikePose.steer)
      if(!rider.visible) return
      const fall=health?.fall ?? 0,recoil=health?.recoil ?? 0
      rider.position.set(riderPose.x,riderPose.y+.35*fall+T.MathUtils.lerp(terrain(riderPose.x,riderPose.z),
        bikePose.contact-riderSeatZ*Math.sin(bikePose.pitch),riderPose.blend),riderPose.z)
      rider.rotation.set(bikePose.pitch*riderPose.blend-.18*recoil,riderPose.yaw,(bikePose.lean+bikePose.bank)*riderPose.blend+1.55*fall+.16*recoil,'YXZ')
      feetShadow.visible=riderPose.blend<.2 && !fall
      drawMan(riderPose)
    }
  }
}
