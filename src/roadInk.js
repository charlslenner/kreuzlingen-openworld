import { canvasTexture } from './geometry.js'
import { Mesh, MeshLambertMaterial, Vector4 } from 'three'
import { WORLD } from './config.js'
import { fadeSunShadows } from './shadowFade.js'

// Eigene, längs gestreckte Schablonen nach Schweizer Bodenschriften.
// Die Schablonen sind 3 m breit. Der freie Rand trennt auch die Mip-Stufen.
const slots={BUS:0,20:1,30:2,Weg:3,Pfeil:4,STOP:5,ZONE:6}
const size=256
let atlas,template

// Ein langlebiges Programm für alle aktuellen Kacheln mit Aufschriften.
// Das erste BUS-Symbol soll während der Fahrt keinen Shader kompilieren.
export function prepareRoadInk(renderer,camera,scene,cell) {
  if(!cell) return
  if(!template) {
    const material=new MeshLambertMaterial()
    roadInk(material,cell)
    material.map=atlas
    template=new Mesh(undefined,material)
  }
  renderer.initTexture(atlas)
  renderer.compile(template,camera,scene)
}
function stencils(ctx) {
  ctx.scale(size/300,size/300)
  ctx.strokeStyle=ctx.fillStyle='#fff'
  ctx.lineWidth=13
  ctx.save()
  ctx.font='900 92px Arial'
  ctx.textAlign='center'
  ctx.fillText('ZONE',150,1084,257)
  ctx.restore()
  const stroke=path=>ctx.stroke(new Path2D(path))
  const fill=path=>ctx.fill(new Path2D(path))
  // BUS. Zwei verschieden grosse Bögen, offene Rundung am U.
  ctx.save()
  ctx.translate(-7,0)
  stroke('M57 256 V44 H83 Q107 44 107 83 V108 Q107 146 83 146 H57 H84 Q110 146 110 186 V216 Q110 256 84 256 H57 Z')
  ctx.restore()
  stroke('M127 38 V216 Q127 257 151 257 Q175 257 175 216 V38')
  ctx.save()
  ctx.translate(6,0)
  stroke('M244 100 V83 Q244 43 219 43 Q194 43 194 83 V100 C194 147 244 151 244 199 V217 Q244 257 219 257 Q194 257 194 217 V199')
  ctx.restore()
  ctx.lineWidth=16
  for(const n of [20,30]) {
    ctx.save()
    ctx.translate(n===20?300:0,n===20?0:300)
    stroke('M166 98 Q166 47 201 47 Q236 47 236 98 V202 Q236 253 201 253 Q166 253 166 202 Z')
    if(n===20) stroke('M64 104 V94 Q64 47 99 47 Q134 47 134 94 C134 158 64 178 64 247 V253 H143')
    else stroke('M64 93 Q64 47 99 47 Q134 47 134 93 V108 Q134 148 99 148 H87 H99 Q136 148 136 192 V206 Q136 253 99 253 Q64 253 64 207')
    ctx.restore()
  }
  // Ein durchgehender Pfeil für Geradeausfahrt und Rechtsabbiegen.
  ctx.save()
  ctx.translate(0,600)
  fill('M140 278 V87 L104 102 L150 21 L196 102 L160 87 V149 L180 129 H205 V116 L263 134 L205 152 V139 H193 L160 174 V278 Z')
  ctx.restore()
  // Velo und Fussgänger getrennt durch die bestehende Leitlinie.
  ctx.save()
  ctx.translate(300,600)
  ctx.scale(1,2.8)
  ctx.font='900 99px Arial'
  ctx.textAlign='center'
  ctx.fillText('STOP',150,89,261)
  ctx.restore()
  ctx.translate(300,300)
  ctx.save()
  ctx.translate(24,0)
  ctx.scale(.76,1)
  ctx.lineWidth=7
  ctx.lineJoin=ctx.lineCap='round'
  for(const x of [59,115]) {
    ctx.beginPath()
    ctx.ellipse(x,195,21,37,0,0,Math.PI*2)
    ctx.stroke()
  }
  stroke('M59 195 L80 195 L101 139 H74 Z M80 195 L71 126 M64 126 H79 M115 195 L97 116 H111 L108 128')
  fill('M81 65 L95 98 H86 V114 H76 V98 H67 Z')
  ctx.restore()
  ctx.beginPath()
  ctx.arc(207,94,11,0,Math.PI*2)
  ctx.fill()
  ctx.lineWidth=13
  stroke('M205 117 L202 155 L182 213 M202 155 L221 177 L228 212')
  ctx.lineWidth=9
  stroke('M177 154 L187 128 L205 117 L218 146 L235 156')
}

// Die UVs entstehen aus der lokalen Bodenposition, unabhängig von der
// Rasterweite und den Ausschnitten für Unterführungen. Keine zweite Fläche.
export function roadInk(material,{left,top,legends}) {
  if(!legends?.length) {
    material.onBeforeCompile=fadeSunShadows
    return
  }
  atlas??=canvasTexture(2*size,4*size,stencils)
  const frames=[],tiles=[]
  for(const {x,z,ux,uz,kind,span} of legends) {
    frames.push(new Vector4(x-left-WORLD.chunk/2,z-top-WORLD.chunk/2,ux,uz))
    const slot=slots[kind]
    tiles.push(new Vector4(slot%2,Math.floor(slot/2),kind==='Weg'||kind==='BUS'?1:0,span))
  }
  const capacity=Math.max(4,frames.length)
  while(frames.length<capacity) {
    frames.push(new Vector4())
    tiles.push(new Vector4())
  }
  material.defines={ROAD_COUNT:capacity}
  material.onBeforeCompile=shader=>{
    fadeSunShadows(shader)
    shader.uniforms.roadCount={value:legends.length}
    shader.uniforms.roadAtlas={value:atlas}
    shader.uniforms.roadFrame={value:frames}
    shader.uniforms.roadTile={value:tiles}
    shader.vertexShader='varying vec2 groundXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n groundXZ=vec2(position.x,-position.y);')
    shader.fragmentShader=`
      varying vec2 groundXZ;
      uniform int roadCount;
      uniform sampler2D roadAtlas;
      uniform vec4 roadFrame[ROAD_COUNT], roadTile[ROAD_COUNT];
    `+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      for(int i=0;i<ROAD_COUNT;i++) {
        if(i>=roadCount) break;
        vec4 f=roadFrame[i], tile=roadTile[i];
        vec2 delta=groundXZ-f.xy;
        vec2 q=vec2(dot(delta,vec2(-f.w,f.z)),-dot(delta,f.zw))/vec2(3.0,tile.w);
        vec2 uv=(tile.xy+0.5+q)/vec2(2.0,4.0);
        uv.y=1.0-uv.y;
        vec2 dx=dFdx(uv), dy=dFdy(uv);
        float footprint=max(length(dx),length(dy));
        if(max(abs(q.x),abs(q.y))<0.49 && footprint<0.08) {
          float coverage=textureGrad(roadAtlas,uv,dx,dy).a;
          vec3 ink=mix(vec3(0.91,0.89,0.79),vec3(1.0,0.64,0.044),tile.z);
          diffuseColor.rgb=mix(diffuseColor.rgb,ink,coverage*0.94*(1.0-smoothstep(0.025,0.08,footprint)));
        }
      }
    `)
  }
}
