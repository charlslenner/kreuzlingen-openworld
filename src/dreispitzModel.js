import { DoubleSide,InstancedMesh,Matrix4,MeshBasicMaterial,MeshLambertMaterial,Vector2,Vector3 } from 'three'
import { WORLD } from './config.js'
import { dreispitzSeat } from './dreispitzLevels.js'
import { DREISPITZ } from './dreispitzSite.js'
import { houseModel } from './houseModel.js'
import { fadeSunShadows } from './shadowFade.js'

// Das Dach schirmt die Sonne ab. Die warmen Deckenfelder und der kühlere
// Bühnenhintergrund brauchen weder zusätzliche Lichtquellen noch Tiefenkarten.
export function roomLight(shader) {
  fadeSunShadows(shader)
  const {x,y,z,yaw}=DREISPITZ
  shader.uniforms.stageOrigin={value:new Vector3(x,y,z)}
  shader.uniforms.stageAxis={value:new Vector2(Math.cos(yaw),Math.sin(yaw))}
  const varying='varying vec3 hallPoint;\n'
  shader.vertexShader=varying+'uniform vec3 stageOrigin; uniform vec2 stageAxis;\n'+
    shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      hallPoint=cameraPosition-stageOrigin+mvPosition.xyz*mat3(viewMatrix);
      hallPoint.xz=mat2(stageAxis.x,stageAxis.y,-stageAxis.y,stageAxis.x)*hallPoint.xz;
    `)
  shader.fragmentShader=varying+'uniform vec2 stageAxis;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    // Diffuses Licht der Deckenfelder und des seitlichen Fensterbands.
    vec3 n=normal*mat3(viewMatrix);
    n.xz=mat2(stageAxis.x,stageAxis.y,-stageAxis.y,stageAxis.x)*n.xz;
    vec3 wash=vec3(.60,.59,.61);
    float t=-hallPoint.z;
    float h=hallPoint.y;
    float side=abs(hallPoint.x-39.7);
    float windowLight=smoothstep(39.,47.,hallPoint.x)*smoothstep(2.6,6.6,h);
    wash+=vec3(.27,.44,.74)*windowLight;
    wash+=.21*n.y+.12*n.x;
    if(t>40.25 && side<6.2){
      vec2 d=hallPoint.xz-vec2(40.,-42.6);
      wash+=vec3(1.1,.9,.62)/(1.+.3*dot(d,d));
      wash+=vec3(.04,.3,.73)*smoothstep(45.,47.3,t)*(1.-smoothstep(2.,5.8,h));
    }
    outgoingLight+=diffuseColor.rgb*wash;
    if(hallPoint.x>31.9 && t>10.58) {
      // Weiche Kontaktkanten am Sockel und an der Decke.
      float wall=min(7.7-side,min(t-10.6,40.34-t));
      float edge=mix(min(h,6.92-h),wall,abs(n.y));
      if(t<40.25) outgoingLight*=mix(.67,1.,smoothstep(0.,.58,edge));
      // Falten im Vorhang und Licht auf den gewölbten Stuhlschalen.
      if(t>40.36 && h>.86 && (side>4.9 || t>47.6))
        outgoingLight*=.65+.52*n.x+.20*n.z;
      if(h>.05 && h<.87 && side<6.5 && t>13.1 && t<36.)
        outgoingLight+=vec3(.021,.019,.018)*max(0.,n.y+.22*n.x);
    }
    if(h<.02 && t>12.96 && t<35.9){
      float rows=t-13.44-step(23.,t)*.86;
      float chair=abs(mod(rows+.48,.96)-.48);
      float block=smoothstep(.49,.96,side)*(1.-smoothstep(6.02,6.51,side));
      block*=smoothstep(.43,.93,abs(t-22.99));
      outgoingLight*=1.-.36*block*(1.-smoothstep(.1,.48,chair));
    }
    #include <opaque_fragment>
  `)
}

export function createDreispitzModel(parent) {
  const light=new MeshBasicMaterial({vertexColors:true,side:DoubleSide})
  const room=new MeshLambertMaterial({vertexColors:true,side:DoubleSide,flatShading:true})
  room.onBeforeCompile=roomLight
  const far=new MeshLambertMaterial({color:0x3b525c,side:DoubleSide,flatShading:true})
  far.onBeforeCompile=fadeSunShadows
  let seats,glass

  function prepare(scene) {
    const chair=scene.getObjectByName('Stuhl')
    chair.updateMatrix()
    seats=new InstancedMesh(chair.geometry,room,460)
    seats.name='Konzertbestuhlung'
    seats.receiveShadow=true
    const matrix=new Matrix4()
    for(let i=0;i<460;i++) {
      const [x,z]=dreispitzSeat(Math.floor(i/20),i%20)
      seats.setMatrixAt(i,matrix.makeTranslation(x,.002,z).multiply(chair.matrix))
    }
    chair.removeFromParent()
    scene.add(seats)
    glass=scene.getObjectByName('Glas').material
    // Die freien Türfelder sollen sich auch bei hellem Foyer von den
    // geschlossenen Scheiben abheben.
    glass.color.setHex(0x526975)
    glass.opacity=.48
  }

  function visibility(children,x,y,z) {
    const distance=Math.hypot(x-35,z+26)
    const open=distance<WORLD.near+30
    const hall=distance<WORLD.near && x>10 && y<14
    for(const mesh of children) {
      switch(mesh.name) {
        case 'Glas': mesh.material=open?glass:far;break
        case 'Blumen':
        case 'Platz': mesh.visible=Math.hypot(x-25,z-2)<WORLD.near;break
        case 'Saal':
        case 'Licht':
        case 'Foyer': mesh.visible=open;break
        case 'Fluegel':
        case 'Konzertbestuhlung': mesh.visible=hall;break
      }
    }
  }

  return houseModel(parent,new URL('./models/dreispitz.glb',import.meta.url),visibility,{
    prepare,
    material(mesh) {
      if(mesh.name==='Licht') return light
      if(['Saal','Fluegel','Foyer','Stuhl'].includes(mesh.name)) return room
    },
    dispose() {
      seats?.dispose()
      room.dispose()
      light.dispose()
      far.dispose()
    }
  })
}
