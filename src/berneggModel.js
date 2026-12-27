import { DoubleSide,MeshBasicMaterial,Vector2,Vector3 } from 'three'
import { WORLD } from './config.js'
import { houseModel } from './houseModel.js'
import { fadeSunShadows } from './shadowFade.js'
import { BERNEGG } from './berneggSite.js'
import { createBerneggPool } from './berneggPool.js'

// Die Pendelleuchten, Kamin- und Saunabänder sind als eigene Flächen im
// Modell enthalten. Ihr warmer Anteil auf den Raumflächen braucht keine
// zusätzlichen Punktlichter oder Schattenkarten.
function rooms(shader) {
  fadeSunShadows(shader)
  shader.uniforms.castleCentre={value:new Vector3(BERNEGG.x,BERNEGG.y,BERNEGG.z)}
  shader.uniforms.castleAxis={value:new Vector2(Math.cos(BERNEGG.yaw),Math.sin(BERNEGG.yaw))}
  shader.vertexShader=`
    uniform vec3 castleCentre;
    uniform vec2 castleAxis;
    varying vec3 room;
  `+shader.vertexShader.replace('#include <project_vertex>',`
    room=(modelMatrix*vec4(transformed,1.)).xyz-castleCentre;
    room.xz=mat2(castleAxis.x,castleAxis.y,-castleAxis.y,castleAxis.x)*room.xz;
    #include <project_vertex>
  `)
  shader.fragmentShader='varying vec3 room;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    if (abs(room.x)<15.88 && abs(room.z)<6.86 && room.y>=0. &&
        room.y<(abs(room.x)<4.2 ? 12.62 : 8.5)) {
      float h=mod(room.y,4.3);
      float wash=smoothstep(2.2,4.,h);
      vec3 fill=vec3(.255,.201,.155)+wash*vec3(.145,.112,.064);
      if (room.x< -10.2 && room.z<0. && room.y>4.3) fill+=vec3(.18,.058,.008);
      if (room.x>10. && room.z>1. && room.y<2.) {
        vec3 dp=room-vec3(13.8,.73,3.5);
        fill+=vec3(.53,.175,.038)/(1.+dot(dp,dp));
      }
      outgoingLight+=diffuseColor.rgb*fill;
    }
    #include <opaque_fragment>
  `)
}

export function createBerneggModel(parent) {
  const pool=createBerneggPool(parent)
  const lamps=new MeshBasicMaterial({vertexColors:true,side:DoubleSide})
  let west,east,opened=0
  function gate(open) {
    opened=open
    const angle=open*Math.PI*.52
    if(west) west.rotation.y=angle
    if(east) east.rotation.y=-angle
  }
  function visibility(children,x,y,z) {
    const near=WORLD.near
    const inside=Math.abs(x)<15.8 && Math.abs(z)<7.18
    const ground=!inside || y<4.2
    const upper=!inside || y>2.4 && y<8.5
    const close=x*x+z*z<near*near
    const garden=x*x+(z+21)**2
    const front=x*x+(z-23)**2
    for(const mesh of children) {
      switch(mesh.userData.zone) {
        case 'Halle': mesh.visible=close;break
        case 'TorOst':
        case 'TorWest': mesh.visible=front<WORLD.medium**2;break
        case 'Wohnen': mesh.visible=ground && (x-10)**2+z*z<(near*.58)**2;break
        case 'Fitness': mesh.visible=ground && (x+10)**2+(z+3.5)**2<(near*.49)**2;break
        case 'Spa': mesh.visible=upper && (x+10)**2+(z+3.5)**2<(near*.47)**2;break
        case 'Billard': mesh.visible=upper && (x+10)**2+(z-3.5)**2<(near*.47)**2;break
        case 'Suite': mesh.visible=upper && (x-10)**2+z*z<(near*.58)**2;break
        case 'Terrasse': mesh.visible=!(inside && y<6) && close;break
        case 'Aussen': mesh.visible=x*x+z*z<WORLD.medium**2;break
        case 'Pool':
        case 'Garten': mesh.visible=garden<near*near;break
        case 'Hof': mesh.visible=front<near*near;break
        case 'Landeplatz': mesh.visible=(x-25)**2+(z+27)**2<near*near;break
      }
    }
  }
  const model=houseModel(parent,new URL('./models/bernegg.glb',import.meta.url),visibility,{
    shade:rooms,
    material(mesh) {
      if(mesh.name.startsWith('Licht')) return lamps
    },
    castShadow:mesh=>['Aussen','Garage','Terrasse','Garten','Hof'].includes(mesh.name),
    prepare(scene) {
      // Die beiden Torflügel besitzen je einen eigenen Ursprung im Scharnier.
      west=scene.getObjectByName('TorWest')
      east=scene.getObjectByName('TorOst')
      gate(opened)
      for(const mesh of scene.children) {
        const {name}=mesh
        if(['Aussen','GlasAussen','Garten','Hof','Terrasse','Landeplatz'].includes(name)) continue
        mesh.userData.zone=name.replace(/^(Licht|Glas|Fein)/,'')
      }
    },
    dispose() {
      west=east=null
      pool.dispose()
      lamps.dispose()
    }
  })
  return {...model,gate,update(x,y,z,dt=0,player={}) {
    model.update(x,y,z)
    pool.update(x,y,z,dt,player)
  }}
}
