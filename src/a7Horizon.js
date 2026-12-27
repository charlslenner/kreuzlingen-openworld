import { BufferGeometry, DataTexture, DoubleSide, Float32BufferAttribute,
  LinearFilter, Mesh, RGFormat, ShaderMaterial, Vector4 } from 'three'
import { A7 } from './config.js'
import { rotation, centre } from './area.js'
import { datum } from './terrain.js'
import roads from './a7Roads.json' with {type:'json'}
import hills from './a7Hills.json' with {type:'json'}

// Das DHM25 liegt als Höhenmatrix südlich beginnend vor. Zwei Byte
// je Höhe erlauben lineares Filtern auch ohne Gleitkommatextur.
export function reliefMap() {
  const {width,height,heights}=hills
  const buffer=new Uint8Array(2*width*height)
  for(let i=0;i<heights.length;i++) {
    buffer[2*i]=heights[i]>>8
    buffer[2*i+1]=heights[i]&255
  }
  const texture=new DataTexture(buffer,width,height,RGFormat)
  texture.magFilter=texture.minFilter=LinearFilter
  texture.needsUpdate=true
  return texture
}

// Konzentrische Ringe zeichnen die Hügel von hinten nach vorn. Der
// Fernhintergrund schreibt keine Tiefe, die Spielkamera behält ihre
// bisherige Präzision. Die näheren Felder decken den unteren Rand ab.
export function createHills(horizon,grain) {
  const {west,south,width,height,step}=hills
  const [east,north]=roads.origin,c=Math.cos(rotation),s=Math.sin(rotation)
  const dx=centre[0]*c+centre[1]*s,dz=centre[0]*s-centre[1]*c
  const points=[],faces=[],n=384,bands=32
  for(let j=0;j<=bands;j++) {
    const d=300+(A7.horizon-300)*(1-j/bands)**1.65
    for(let i=0;i<n;i++) {
      const a=i*(Math.PI*2/n)
      points.push(Math.sin(a)*d,0,Math.cos(a)*d)
      if(j===bands) continue
      const k=j*n+i,next=j*n+(i+1)%n
      faces.push(k,k+n,next,next,k+n,next+n)
    }
  }
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(points,3))
  geometry.setIndex(faces)
  const material=new ShaderMaterial({
    uniforms:{
      heights:{value:reliefMap()},grain:{value:grain},horizon:{value:horizon},
      lv:{value:new Vector4(c,s,east-west-dx+step*.5,north-south-dz+step*.5)},
      size:{value:new Vector4(width*step,height*step,datum,A7.horizon)}
    },
    side:DoubleSide,depthWrite:false,depthTest:false,
    vertexShader:`
      uniform sampler2D heights, grain;
      uniform vec4 lv,size;
      varying vec3 landscape;
      void main() {
        vec2 xz=cameraPosition.xz+position.xz;
        float r=length(position.xz);
        vec2 uv=(vec2(dot(xz,lv.xy),dot(xz,vec2(lv.y,-lv.x)))+lv.zw)/size.xy;
        float altitude=dot(texture2D(heights,uv).rg,vec2(65280.,255.))-size.z;
        float canopy=texture2D(grain,xz/19400.).r;
        float top=altitude+canopy*12.-(1.-smoothstep(300.,670.,r))*32.;
        landscape=vec3(r,altitude,canopy);
        vec3 ray=vec3(position.x,top-cameraPosition.y,position.z);
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*ray,1.);
        gl_Position.z=gl_Position.w;
      }`,
    fragmentShader:`
      uniform vec3 horizon;
      uniform vec4 size;
      varying vec3 landscape;
      void main() {
        float r=landscape.x;
        float mist=0.36+0.45*smoothstep(380.,5500.,r)+0.19*smoothstep(5900.,size.w,r);
        float wood=smoothstep(.32,.64,landscape.z+landscape.y*.0009);
        vec3 slope=mix(vec3(.245,.316,.129),vec3(.062,.139,.097),wood);
        gl_FragColor=vec4(mix(slope,horizon,mist),1.);
        #include <colorspace_fragment>
      }`
  })
  const mesh=new Mesh(geometry,material)
  mesh.frustumCulled=false
  mesh.renderOrder=-9
  mesh.visible=false
  return mesh
}
