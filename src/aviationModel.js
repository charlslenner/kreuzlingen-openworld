import * as T from 'three'
import { FLIGHT, WORLD } from './config.js'
import { worldY } from './terrain.js'
import { houseModel } from './houseModel.js'
import { Batch } from './geometry.js'
import { positionJumper } from './avatar.js'

// Kufenebene, Mast und Heckgetriebe entsprechen den Ursprüngen in der GLB.
// Beide Detailstufen drehen sich mit derselben Phase um ihre eigene Achse.
function littleBird(frame,refresh) {
  const metal=new T.MeshPhongMaterial({vertexColors:true,flatShading:true,
    side:T.DoubleSide,specular:0x383b40,shininess:26,emissive:0x090b0d})
  metal.color.setScalar(1.42)
  const moving=metal.clone()
  moving.transparent=true
  moving.forceSinglePass=true
  moving.depthWrite=false
  const glass=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,
    specular:0xabc8d4,shininess:55,transparent:true,opacity:.44,
    depthWrite:false,forceSinglePass:true})
  const lamp=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  let angle=0,far=false,blur=false
  function visibility(meshes) {
    for(const mesh of meshes) {
      mesh.visible=mesh.name.startsWith('Fern')===far
      if(!mesh.visible) continue
      if(mesh.name.endsWith('Hauptrotor')) mesh.rotation.y=angle
      else if(mesh.name.endsWith('Heckrotor')) mesh.rotation.x=-angle*5
      else continue
      mesh.material=blur?moving:metal
    }
  }
  const model=houseModel(frame,new URL('./models/littleBird.glb',import.meta.url),visibility,{
    material(mesh) {
      if(mesh.name==='Licht') return lamp
      if(mesh.name.endsWith('Kanzel')) {
        mesh.geometry.computeVertexNormals()
        return glass
      }
      return metal
    }
  })
  model.ready.then(refresh,error=>console.warn('Der MH-6M konnte nicht geladen werden.',error))
  return (dt,distance,rotor)=>{
    far=distance>WORLD.near+(far?0:WORLD.hysteresis)
    // Die teildurchsichtigen Blattflächen vermeiden hartes Flackern bei Drehzahl.
    blur=rotor>.4
    moving.opacity=1-.68*T.MathUtils.smoothstep(rotor,.4,1)
    angle=(angle+FLIGHT.rotorSpeed*dt*rotor)%(Math.PI*2)
    model.update(0,0,0)
  }
}

// Getrennte Ober- und Untersegel mit je einer ausgebauchten Bahn zwischen
// zwei Rippen. Die Leinen enden am Untersegel genau auf den Rippen.
function wing(batch) {
  const dark=0x202b39,orange=0xf85119,ivory=0xfff1d4
  function point(x,t,top) {
    const radius=x/3.45
    const swell=Math.abs(Math.sin((x+3.45)*Math.PI*12/6.9))
    const profile=.025+.26*(1-t)+.17*Math.sin(t*Math.PI)
    const base=3.15-1.03*radius**2+.14*Math.sin(t*Math.PI)
    const h=base+(top?profile+swell*.113:-swell*.064)
    return [x,h,(t-.5)*(2.52-.53*radius**2)+.29*radius**2]
  }
  const quad=(a,b,c,d,color)=>batch.triangles([a,b,c,d],[0,1,2,0,2,3],color)
  for(let i=0;i<12;i++) {
    const edge=Math.min(i,11-i)
    const color=edge===0?dark:edge===1?ivory:orange
    for(let j=0;j<4;j++) {
      const x=(i+j/4-6)*.575,u=x+.575/4
      for(let k=0;k<7;k++) {
        const t=k/7,v=(k+1)/7
        const paint=k===6?dark:k===5 && edge>=2?ivory:color
        for(const top of [true,false])
          quad(point(x,t,top),point(x,v,top),point(u,v,top),point(u,t,top),paint)
        if(j===0 || i===11 && j===3) {
          const a=j===0?x:u
          quad(point(a,t,false),point(a,v,false),point(a,v,true),point(a,t,true),dark)
        }
      }
      for(const t of [0,1])
        quad(point(x,t,false),point(x,t,true),point(u,t,true),point(u,t,false),dark)
    }
  }
  for(const side of [-1,1]) {
    const riser=[side*.31,.35,-.16]
    batch.limb([side*.165,0,0],riser,.029,dark)
    batch.limb([side*.39,.237,-.174],riser,.016,orange)
    for(let i=0;i<=6;i+=2) {
      const x=i*.575*side
      const join=[side*.28+.36*x,1.26-.32*(i/6)**2,-.14]
      batch.limb(riser,join,.009,0x313948)
      for(const t of [.095,.79]) batch.limb(join,point(x,t,false),.006,0x363c41)
    }
  }
}

function parachute(actors) {
  const frame=new T.Group(),batch=new Batch()
  actors.add(frame)
  frame.name='Fallschirm'
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  batch.box(0,1.241,.202,.33,.46,.183,0x242933)
  batch.box(0,1.275,.286,.29,.32,.049,0x444c51)
  for(const side of [-1,1]) {
    batch.box(side*.117,1.255,.316,.029,.375,.017,0x191e26)
    batch.limb([side*.124,1.38,.193],[side*.167,1.466,-.108],.044,0x292e38)
    batch.limb([side*.167,1.466,-.108],[side*.1,1.028,-.138],.046,0x292e38)
    batch.box(side*.117,1.112,-.147,.071,.073,.025,0x9aa8ab)
  }
  batch.box(0,1.251,.315,.135,.035,.016,0xfc5722)
  batch.flush(frame,true,material)
  wing(batch)
  const sail=batch.flush(frame,true,material)
  sail.name='Schirmkappe und Fangleinen'
  sail.position.y=1.42
  return (player)=>{
    const p=player.parachute
    frame.visible=!!p
    if(!p) return
    positionJumper(frame,player)
    sail.visible=p.open>0
    sail.scale.set(T.MathUtils.smoothstep(p.open,.08,1)*.96+.04,
      T.MathUtils.smoothstep(p.open,0,.66),p.open)
  }
}

export function aviationModel(actors,session,refresh) {
  const frame=new T.Group()
  frame.name='MH-6M Little Bird'
  actors.add(frame)
  let drawAircraft,drawChute
  return dt=>{
    const {helicopter:h,player}=session
    const p=session.subject.position
    const distance=Math.hypot(p.x-h.position.x,p.z-h.position.z,worldY(p)-worldY(h.position))
    frame.visible=distance<WORLD.buildingView
    if(frame.visible) {
      drawAircraft??=littleBird(frame,refresh)
      frame.position.copy(h.position)
      frame.position.y=worldY(h.position)
      frame.rotation.set(h.pitch,h.yaw,h.roll,'YXZ')
      drawAircraft(dt,distance,h.rotor)
    }
    if(player.parachute) drawChute??=parachute(actors)
    drawChute?.(player)
  }
}
