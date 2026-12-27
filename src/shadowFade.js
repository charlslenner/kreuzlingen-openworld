import { ShaderChunk, Vector2, Vector3 } from 'three'
import { WORLD, CAR, SCOOTER, FLEET_SPECS } from './config.js'

export const sunDirection=new Vector3(-38,56,36)
export const sunSlope=new Vector2(sunDirection.x,-sunDirection.z).divideScalar(sunDirection.y)
export const shadowCentre=new Vector2()
export const sunHeight=192

// Senkrechte Projektion mit der Scherung des Sonnenstrahls. Alle Punkte
// desselben Strahls treffen für jede Stufe dasselbe Paar von Weltmetern.
export function shadowPoint(x,y,z,point=shadowCentre) {
  return point.set(x-sunSlope.x*y,-z-sunSlope.y*y)
}

let maps
export function bindShadows(layers) {
  if(!layers) { maps=null; return }
  maps={sunCentre:{value:shadowCentre},sunSlope:{value:sunSlope}}
  for(const [key,layer] of Object.entries(layers)) {
    maps['depth'+key]={value:layer.target.depthTexture}
    maps['area'+key]={value:layer.area}
  }
}

const scalar=n=>n.toFixed(2)
// Reserve für die grösste Fahrtstrecke in einem langen Bild (60 ms),
// einschliesslich Filter und Texelrundung.
const fastest=Math.max(CAR.topSpeed,SCOOTER.playerTopSpeed,...FLEET_SPECS.map(v=>v.topSpeed))
const reserve=Math.ceil(.06*fastest+.4)
export function shadowRange({extent,step,blend}) {
  const end=extent-step-reserve
  return [end-blend,end]
}
const [nearStart,nearEnd]=shadowRange(WORLD.shadows.Near).map(scalar)
const [midStart,midEnd]=shadowRange(WORLD.shadows.Mid).map(scalar)
const [actorStart,actorEnd]=shadowRange(WORLD.shadows.Moving).map(scalar)

const visibility=`
  uniform highp sampler2DShadow depthNear, depthMid, depthFar, depthMoving, depthTraffic;
  uniform vec4 areaNear, areaMid, areaFar, areaMoving, areaTraffic;
  uniform vec2 sunSlope, sunCentre;

  vec3 projectSun(vec3 p, vec4 area) {
    return vec3((p.xy-area.xy)*area.z+0.5,p.z);
  }

  float softShadow(highp sampler2DShadow depths, vec4 area, vec3 p) {
    vec3 q=projectSun(p,area);
    #ifdef LEAVES
      return texture(depths,q);
    #else
      // Jede Hardware-PCF-Probe gewichtet vier Nachbarn bilinear.
      vec3 u=vec3(0.56,0.24,0.0)*area.w;
      vec3 v=vec3(-u.y,u.x,0.0);
      return 0.25 * (texture(depths,q+u)+texture(depths,q-u)
                  + texture(depths,q+v)+texture(depths,q-v));
    #endif
  }

  float staticShadow(vec3 p, float edge) {
    float light=1.0;
    if(edge < ${nearEnd}) light=softShadow(depthNear,areaNear,p);
    if(edge > ${nearStart} && edge < ${midEnd}) {
      float mid=texture(depthMid,projectSun(p,areaMid));
      light=mix(light,mid,smoothstep(${nearStart},${nearEnd},edge));
    }
    if(edge > ${midStart}) {
      vec3 q=projectSun(p,areaFar);
      float farLight=max(abs(q.x-0.5),abs(q.y-0.5))<0.5 ? texture(depthFar,q) : 1.0;
      light=mix(light,farLight,smoothstep(${midStart},${midEnd},edge));
    }
    return light;
  }

  float actorShadow(vec3 p,float edge) {
    float light=1.0;
    if(edge < ${actorEnd}) light=softShadow(depthMoving,areaMoving,p);
    if(edge > ${actorStart} && edge < ${scalar(WORLD.shadows.Traffic.extent-1)}) {
      float farLight=texture(depthTraffic,projectSun(p,areaTraffic));
      light=mix(light,farLight,smoothstep(${actorStart},${actorEnd},edge));
    }
    return light;
  }

  float sunlight(vec3 positionView) {
    vec3 world=cameraPosition + positionView * mat3(viewMatrix);
    vec3 p=vec3(world.xz*vec2(1.0,-1.0)-sunSlope*world.y,0.5-(world.y+0.006)/${scalar(2*sunHeight)});
    vec2 delta=abs(p.xy-sunCentre);
    float edge=max(delta.x,delta.y);
    // Ein Sonnenstrahl wird auch bei mehreren Hindernissen nur einmal gesperrt.
    return min(staticShadow(p,edge),actorShadow(p,edge));
  }
`

const directional='getDirectionalLightInfo( directionalLight, directLight );'
const lights=ShaderChunk.lights_fragment_begin.replace(directional,directional+
  '\nif (directLight.visible && receiveShadow) directLight.color *= sunlight(geometryPosition);')

export function fadeSunShadows(shader) {
  if(!maps || shader.uniforms.sunCentre) return
  Object.assign(shader.uniforms,maps)
  shader.fragmentShader=visibility+shader.fragmentShader.replace(
    '#include <lights_fragment_begin>',lights)
}

// Gras und Blüten besitzen einen eigenen vorgegebenen Helligkeitsverlauf.
// Den direkten Anteil nur dort reduzieren, wo Schatten auf die Beete fällt.
export function shadeGroundCover(shader) {
  if(!maps) return
  Object.assign(shader.uniforms,maps)
  const declaration='varying vec3 plantView;\n'
  shader.vertexShader=declaration+shader.vertexShader.replace(
    '#include <project_vertex>','#include <project_vertex>\nplantView=mvPosition.xyz;')
  shader.fragmentShader=declaration+visibility+shader.fragmentShader.replace(
    '#include <alphahash_fragment>',
    '#include <alphahash_fragment>\ndiffuseColor.rgb *= mix(0.56,1.0,sunlight(plantView));')
}
