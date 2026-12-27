import { Vector2,Vector3 } from 'three'
import { fadeSunShadows } from './shadowFade.js'
import { EGELSEE,familyAngle,fromFamily } from './egelseeSite.js'

// Die Flächen benutzen Meterkoordinaten beider Hallen. So laufen die
// Fugen über die Teilflächen des Exports und über das Gefälle hinweg.
const axis=yaw=>({value:new Vector2(Math.cos(yaw),Math.sin(yaw))})
const origin={value:new Vector3(EGELSEE.x,EGELSEE.y,EGELSEE.z)}
const family={value:new Vector2(...fromFamily(0,0))}
const vertex=`
  uniform vec3 bathOrigin;
  uniform vec2 bathAxis;
  varying vec3 bath;
  #ifdef FLOATS
    uniform vec2 swimmer;
    uniform float poolTime;
  #endif
`
const fragment=`
  varying vec3 bath;
  uniform vec2 oldAxis, oldOrigin;
  uniform float poolTime;

  // Schmale Fugen über die Pixelbreite filtern und am Horizont ausblenden.
  float joints(vec2 uv, float line) {
    vec2 w=max(fwidth(uv),vec2(.0005));
    vec2 d=abs(fract(uv+.5)-.5);
    vec2 ink=1.-smoothstep(vec2(line)-.52*w,vec2(line)+.52*w,d);
    ink*=min(vec2(1.),2.*line/w)*(1.-smoothstep(.25,.78,w));
    return max(ink.x,ink.y);
  }
  vec3 interiorLight(vec3 light, vec3 paint, vec3 n) {
    vec2 old=mat2(oldAxis.x,oldAxis.y,-oldAxis.y,oldAxis.x)*(bath.xz-oldOrigin);
    bool family=old.y>=-18.01;
    bool entry=bath.z< -3.3;
    bool foyer=entry && bath.y>3.48;
    bool passage=bath.z>36.5 && !family;
    vec2 p=family?old:bath.xz;
    float h=bath.y;
    float floorY=foyer?3.80:family && (p.y>=16. || p.x>=29.44 && p.y>7.)?.72:0.;
    float y=h-floorY;
    float roof=family?(p.y>16. || p.x>28.?3.84:6.55-.072*p.x):
      passage?2.95:entry && !foyer?3.37:6.6;
    if(h>roof+.12 || bath.z< -14.3 || foyer && bath.x>3.38) return light;

    float wall=1.-abs(n.y);
    float wet=1.-smoothstep(-.18,.02,h);
    float pool=family?1.-smoothstep(13.,16.,p.y):smoothstep(-3.,-.5,p.y)*(1.-smoothstep(35.,38.,p.y));
    float deck=1.-smoothstep(.015,.07,abs(y));
    float tiles=joints(p*3.,.009);
    float trim=joints(vec2((p.x+p.y)*.4,h*.8),.003);
    float cuts=mix(tiles*.31,trim*.23,wall);
    float tileMask=max(deck,wet);
    // Indirektes Licht der Oberlichter und der Leuchtbänder an der Decke.
    float sky=family?1.-smoothstep(0.,11.,p.x+1.):
      1.-smoothstep(0.,12.,min(28.-p.x,36.-p.y));
    float wash=pool*max(sky*.12,wet*.20);
    float cove=1.-smoothstep(0.,1.1,abs(roof-h));
    float edge=1.-smoothstep(0.,.46,abs(y));
    vec3 fill=mix(vec3(.18,.164,.14),vec3(.145,.19,.215),pool);
    fill+=vec3(.055,.047,.032)*cove+wash*vec3(.37,.92,1.);
    light+=paint*fill;
    light*=1.-wall*(edge*.23+cove*.13);
    light*=1.-cuts*mix(wall*.57,1.,tileMask);
    if(h<-.02) {
      float a=sin(dot(p,vec2(5.4,3.8))+sin(p.y*4.+poolTime)+poolTime*.79);
      float b=cos(dot(p,vec2(-3.1,6.2))+cos(p.x*4.3-poolTime*.68));
      float caustic=1.-smoothstep(.025,.23,abs(a+b));
      light+=paint*vec3(.24,.36,.39)*caustic*wet;
    }
    return light;
  }
`

export function egelseeLight(time,centre) {
  return shader=>{
    fadeSunShadows(shader)
    Object.assign(shader.uniforms,{poolTime:time,swimmer:centre,bathAxis:axis(EGELSEE.yaw),
      bathOrigin:origin,oldAxis:axis(familyAngle),oldOrigin:family})
    shader.vertexShader=vertex+shader.vertexShader.replace('#include <project_vertex>',`
      bath=(modelMatrix*vec4(transformed,1.)).xyz-bathOrigin;
      bath.xz=mat2(bathAxis.x,bathAxis.y,-bathAxis.y,bathAxis.x)*bath.xz;
      #ifdef FLOATS
        float pressure=1.-smoothstep(.51,1.48,distance(bath.xz,swimmer));
        float offset=.009*sin(2.8*bath.x+poolTime*1.78)-.80*pressure;
        transformed.y+=offset/length(modelMatrix[1].xyz);
      #endif
      #include <project_vertex>
    `)
    shader.fragmentShader=fragment+shader.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight=interiorLight(outgoingLight,diffuseColor.rgb,normal*mat3(viewMatrix));
      #include <opaque_fragment>
    `)
  }
}
