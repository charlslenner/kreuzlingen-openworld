import { ShaderMaterial,Vector2,Vector3 } from 'three'
import { EGELSEE } from './egelseeSite.js'
import { sunDirection } from './shadowFade.js'

// Eine transparente Ebene pro Halle aus dem Blender-Export. Die schmalen
// Lichtbänder spiegeln sich gebrochen in den Wellen. Die Markierungen und
// der eingetauchte Teil der Figur bleiben durch die Oberfläche sichtbar.
export function egelseeWater(site=EGELSEE) {
  const time={value:0},centre={value:new Vector2()},motion={value:new Vector3()}
  const c=Math.cos(site.yaw),s=Math.sin(site.yaw)
  const material=new ShaderMaterial({
    transparent:true,depthWrite:false,
    defines:site===EGELSEE?{}:{OUTDOOR:1},
    uniforms:{time,centre,motion,origin:{value:new Vector2(site.x,site.z)},
      sun:{value:sunDirection},axis:{value:new Vector2(c,s)}},
    vertexShader:`
      varying vec3 point;
      void main() {
        point=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
      }`,
    fragmentShader:`
      varying vec3 point;
      uniform float time;
      uniform vec2 origin, axis, centre;
      uniform vec3 motion;
      uniform vec3 sun;
      void main() {
        mat2 local=mat2(axis.x,axis.y,-axis.y,axis.x);
        vec2 p=local*(point.xz-origin);
        vec2 d=p-centre;
        float r=length(d);
        float pace=length(motion.xy);
        vec2 along=vec2(dot(d,motion.xy),dot(d,vec2(-motion.y,motion.x)))/max(.01,pace);
        float wake=exp(-abs(along.x+.44)*1.55-abs(along.y)*2.7)*pace;
        float bow=exp(-abs(along.x-.37)*5.4-abs(abs(along.y)-.41)*6.1)*pace;
        float ring=exp(-abs(r-(.72-motion.z)*2.9)*5.5)*motion.z;
        float phase=dot(p,vec2(5.9,2.2))+sin(p.y*3.1+time*.8)-time*1.67;
        float wave=dot(p,vec2(-3.8,8.1))+cos(p.x*4.3-time*.6)+time*1.63;
        float nearEye=1.-smoothstep(3.5,19.,distance(cameraPosition,point));
        vec2 shift=vec2(sin(phase),cos(wave))+.44*nearEye*vec2(sin(2.33*wave),sin(phase*2.5));
        shift+=d/max(.1,r)*sin(19.*r-time*8.)*(4.*ring+1.94*wake+3.*bow);
        vec3 eye=normalize(cameraPosition-point);
        vec2 slope=(.019+.019*nearEye)*shift;
        vec3 normal=normalize(vec3(slope.x,1.,slope.y));
        vec3 reflection=reflect(-eye,normal);
        float grazing=pow(1.-clamp(dot(eye,normal),0.,1.),3.);
        #ifdef OUTDOOR
        float lamp=0.;
        float glint=pow(max(0.,dot(reflection,normalize(sun))),120.);
        #else
        vec2 ceiling=p+local*reflection.xz*5.7/max(.20,reflection.y);
        float stripe=abs(fract(ceiling.x*.37)-.5);
        float width=min(.47,.39*fwidth(ceiling.x));
        float lamp=(1.-smoothstep(.005,.078+width,stripe))*(.078/(.078+width))*
          smoothstep(-.09,.33,sin(ceiling.y*1.14+ceiling.x*.53));
        float glint=pow(max(0.,dot(reflection,normalize(vec3(.24,.85,-.49)))),85.);
        #endif
        float foam=(.70*ring+.39*wake+.46*bow)*smoothstep(-.7,.88,cos(phase*2.)+sin(wave*1.47));
        vec3 tint=mix(vec3(.003,.23,.39),vec3(.036,.60,.77),clamp(.48+.14*(shift.x+shift.y),0.,1.));
        vec3 color=mix(tint,vec3(.48,.71,.80),.64*grazing);
        color+=vec3(.71,.91,.98)*(lamp*.37+glint*.30+foam);
        gl_FragColor=vec4(color,min(.91,.43+.38*grazing+.18*lamp+foam));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  return {material,time,centre,update(x,z,dt,player) {
    time.value=(time.value+dt)%3600
    if(player.water) centre.value.set(x,z)
    else centre.value.set(-100,-100)
    const v=player.velocity
    if(!v || !player.water) motion.value.set(0,0,0)
    else {
      const scale=1/Math.max(2.25,player.speed)
      motion.value.set((c*v.x-s*v.z)*scale,(s*v.x+c*v.z)*scale,player.splash)
    }
  }}
}
