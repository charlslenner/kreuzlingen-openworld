import { BufferAttribute, DataTexture, LinearFilter, LinearMipmapLinearFilter,
  MeshLambertMaterial, RedFormat, RepeatWrapping, Vector2, Vector4 } from 'three'
import { randomSequence } from './geometry.js'
import { A7Batch } from './a7Batch.js'
import { fadeSunShadows } from './shadowFade.js'
import { a7 } from './a7.js'

// Die Lichtverteilung bleibt an den Leuchten verankert. Kein Lichtobjekt
// je Lampe und kein Umschalten aller Materialien am Zellenrand.
const beam=new Vector4()
const body=new Vector2()
const saturate=t=>Math.min(1,Math.max(0,t))
const ease=t=>saturate(t)**2*(3-2*saturate(t))
export function tunnelDepth(index,s) {
  if(index<0) return 0
  const [start,end]=a7.route.portals[index]
  return ease(Math.min(s-start,end-s)/24)
}

export function updateTunnelLight(hemi,position,road,yaw,spec) {
  const s=road?.s??0
  const depth=road?.span.tunnel?tunnelDepth(road.span.a.tunnel,s):0
  if(road&&yaw!==undefined) {
    beam.set(position.x,position.z,-Math.sin(yaw),-Math.cos(yaw))
    body.set(spec?.halfWidth??1,spec?.halfLength??2.2)
  } else beam.set(0,0,0,0)
  // Die Karosserie und die Figur erhalten dasselbe weich auslaufende
  // Deckenlicht. Farben der Sonne und der städtischen Umgebung bleiben fest.
  const pulse=.085*Math.cos(s*2*Math.PI/12.5)
  hemi.color.setHex(0xe8effa)
  hemi.groundColor.setHex(0xc2bcb0)
  if(depth) {
    hemi.color.r*=1+(.26+pulse)*depth
    hemi.color.g*=1+(.08+pulse)*depth
    hemi.color.b*=1+(-.15+pulse)*depth
    hemi.groundColor.multiplyScalar(1-.46*depth)
  }
}

// Ein einziger gekachelter Graukanal für den Asphalt. Mip-Stufen filtern
// die Körnung bei flachen Blickwinkeln und schneller Bewegung.
function aggregate() {
  const n=256,rand=randomSequence(352077),bytes=new Uint8Array(n*n)
  for(let i=0;i<bytes.length;i++) bytes[i]=rand()*256
  const map=new DataTexture(bytes,n,n,RedFormat)
  map.wrapS=map.wrapT=RepeatWrapping
  map.generateMipmaps=true
  map.magFilter=LinearFilter
  map.minFilter=LinearMipmapLinearFilter
  map.anisotropy=2
  map.needsUpdate=true
  return map
}

const roadMaterial=new MeshLambertMaterial({vertexColors:true})
export const grain=aggregate()
const detail=`
  float s=vRoad.x, lateral=abs(vRoad.y);
  float covered=vRoad.w>0.5 ? vRoad.w-1.0 : -vRoad.w;
  if(vRoad.w>0.5) {
    vec2 uv=vec2(s,vRoad.y);
    float pebble=texture(aggregateMap,uv*0.225).r-0.5;
    float dust=texture(aggregateMap,uv*vec2(0.004,0.026)).r-0.5;
    // Dunklere Radspuren mit weichen Rändern, Längsfuge, Pannenstreifen.
    float track=abs(abs(lateral-1.775)-0.805);
    float wheel=1.0-smoothstep(0.06,0.49,track+0.025*dust);
    float seam=1.0-smoothstep(0.018,0.06+fwidth(lateral),lateral);
    float shoulder=smoothstep(3.55,3.72,lateral);
    diffuseColor.rgb*=1.09+0.35*pebble+0.087*dust-0.105*wheel-0.16*seam-0.16*shoulder;
  }
`

const lighting=`
  if(covered>0.001) {
    float h=vRoad.z;
    float lamp=0.5+0.5*cos(s*0.50265482);
    float rail=abs(lateral-2.12);
    float bounce=lamp*(1.0-smoothstep(0.0,2.7,rail));
    vec3 light=vec3(0.68,0.65,0.61)+vec3(0.30,0.29,0.26)*bounce;
    if(vRoad.w<0.0) {
      float edge=smoothstep(2.7,4.05,lateral);
      light+=vec3(0.21,0.22,0.22)*edge*smoothstep(0.0,1.25,h);
      light*=1.0-0.33*smoothstep(3.05,5.1,h);
      light+=vec3(1.45,1.37,1.14)*smoothstep(3.65,5.2,h)*bounce*bounce;
    }
    vec2 rel=(cameraPosition-vViewPosition*mat3(viewMatrix)).xz-headlamps.xy;
    float reach=dot(rel,headlamps.zw);
    float offset=abs(dot(rel,vec2(headlamps.w,-headlamps.z)));
    if(abs(reach)<4.0 && h<0.09 && dot(headlamps.zw,headlamps.zw)>0.5) {
      vec2 edge=vec2(offset,abs(reach))/vehicleSize;
      float shadow=1.0-smoothstep(0.53,1.32,max(edge.x,edge.y));
      light*=1.0-0.68*shadow;
    }
    if(reach>0.0 && reach<49.0) {
      float spread=1.15+0.164*reach;
      float power=smoothstep(1.3,5.0,reach)*(1.0-smoothstep(9.0,49.0,reach));
      float cone=(1.0-smoothstep(0.25*spread,spread,offset))*(1.0-smoothstep(0.72,2.15,h));
      light+=vec3(0.64,0.74,0.85)*power*cone;
    }
    if(max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b))>1.05)
      light=max(light,vec3(1.42));
    outgoingLight*=mix(vec3(1.0),light,covered);
  }
`

roadMaterial.onBeforeCompile=shader=>{
  fadeSunShadows(shader)
  shader.uniforms.aggregateMap={value:grain}
  shader.uniforms.headlamps={value:beam}
  shader.uniforms.vehicleSize={value:body}
  shader.vertexShader='attribute vec4 road; varying highp vec4 vRoad;\n'+shader.vertexShader.replace(
    '#include <begin_vertex>','#include <begin_vertex>\nvRoad=road;')
  shader.fragmentShader='varying highp vec4 vRoad; uniform sampler2D aggregateMap; uniform vec4 headlamps; uniform vec2 vehicleSize;\n'+
    shader.fragmentShader
      .replace('#include <color_fragment>','#include <color_fragment>\n'+detail)
      .replace('#include <opaque_fragment>',lighting+'\n#include <opaque_fragment>')
      .replace('#include <fog_fragment>',`
        #ifdef USE_FOG
          vec3 mist=mix(fogColor,vec3(0.23,0.255,0.28),covered);
          gl_FragColor.rgb=mix(gl_FragColor.rgb,mist,smoothstep(fogNear,fogFar,vFogDepth));
        #endif`)
}
roadMaterial.customProgramCacheKey=()=>'a7-pavement'

// Die Meshes teilen sich eine Textur und einen Shader. Das zusätzliche
// Attribut enthält Bogenlänge, Querabstand, Höhe und die Deckung im Tunnel.
export class MotorwayBatch extends A7Batch {
  regions=[]
  roadSection(span,start,surface) {
    this.regions.push({span,start,surface,end:this.positions.length})
  }

  flush(scene) {
    const mesh=super.flush(scene,true,roadMaterial)
    if(!mesh) return
    const pos=mesh.geometry.attributes.position.array
    const uv=new Float32Array(pos.length/3*4)
    for(const {span:{a,b,tunnel},start,surface,end} of this.regions) {
      const dx=b.x-a.x,dz=b.z-a.z,inv=1/(dx*dx+dz*dz)
      const enter=tunnel?tunnelDepth(a.tunnel,a.s):0
      const leave=tunnel?tunnelDepth(b.tunnel,b.s):0
      for(let i=start,j=start/3*4;i<end;i+=3,j+=4) {
        const x=pos[i]-a.x,z=pos[i+2]-a.z
        const q=saturate((x*dx+z*dz)*inv)
        uv[j]=a.s+(b.s-a.s)*q
        uv[j+1]=(z-q*dz)*(a.dx+q*(b.dx-a.dx))-(x-q*dx)*(a.dz+q*(b.dz-a.dz))
        uv[j+2]=pos[i+1]-a.h-q*(b.h-a.h)
        const cover=enter+(leave-enter)*q
        uv[j+3]=i<surface?1+cover:-cover
      }
    }
    mesh.geometry.setAttribute('road',new BufferAttribute(uv,4))
    this.regions.length=0
    return mesh
  }
}
