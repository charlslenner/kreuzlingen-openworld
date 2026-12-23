import { WORLD } from './config.js'
import * as T from 'three'
import { leafAtlas } from './plantTextures.js'
import { randomSequence } from './geometry.js'

const templates=new Map()
let material,unlit

let multisampling=false

export function configureFoliage(renderer) {
  const gl=renderer.getContext()
  multisampling=gl.getParameter(gl.SAMPLES)>1
}

// Vier Tiefenvergleiche mit bilinearer Gewichtung pro Blatt. Hinter dem
// Übergang sind die Texturzugriffe auch bei vielen Blattlagen überflüssig.
const leafShadow=`
  #include <shadowmap_pars_fragment>
  #ifdef USE_SHADOWMAP
    float leafShadow(sampler2D depths, vec2 size, float intensity, float bias, float radius, vec4 coord) {
      float distanceToEye = length(vViewPosition);
      if (distanceToEye >= ${WORLD.foliageShadowEnd.toFixed(1)}) return 1.0;
      vec3 uvz = coord.xyz / coord.w;
      vec2 pixel = uvz.xy * size - 0.5;
      vec2 base = floor(pixel);
      if (uvz.z > 1.0 || any(lessThan(base, vec2(0.0))) || any(greaterThanEqual(base, size-1.0))) return 1.0;
      vec2 uv = (base + 0.5) / size;
      vec2 stepUV = 1.0 / size;
      vec2 f = fract(pixel);
      float depth = uvz.z + bias;
      float light = mix(
        mix(texture2DCompare(depths, uv, depth), texture2DCompare(depths, uv + vec2(stepUV.x,0.), depth), f.x),
        mix(texture2DCompare(depths, uv + vec2(0.,stepUV.y), depth), texture2DCompare(depths, uv + stepUV, depth), f.x),
        f.y);
      float fade = smoothstep(${WORLD.foliageShadowStart.toFixed(1)}, ${WORLD.foliageShadowEnd.toFixed(1)}, distanceToEye);
      return mix(1.0, light, intensity * (1.0-fade));
    }
  #endif
`

// Die Abdeckung wird über die MSAA-Samples verteilt. Eine symmetrische
// Kante hält auch gemittelte Blätter im Mipmap um den Grenzwert sichtbar.
// Ohne MSAA bleibt der normale Tiefentest mit harter Maske erhalten.
export function plantMaterial(options,unlit=false) {
  const mat=unlit?new T.MeshBasicMaterial(options):new T.MeshLambertMaterial(options)
  if(mat.alphaTest) {
    mat.map.minFilter=T.LinearMipmapLinearFilter
    mat.map.anisotropy=2
    mat.alphaToCoverage=multisampling
  }
  mat.onBeforeCompile=shader=>{
    if(mat.alphaToCoverage) shader.fragmentShader=shader.fragmentShader.replace(
      '#include <alphatest_fragment>',`
        float width = clamp(fwidth(diffuseColor.a), 0.23, min(0.4, alphaTest));
        diffuseColor.a = smoothstep(alphaTest-width, alphaTest+width, diffuseColor.a);
        if (diffuseColor.a <= 0.0) discard;
      `)
    if(unlit) return
    // Radialer Dunst auch an den Rändern breiter Displays. Das Licht
    // bleibt gefiltert und läuft vor dem Rand der Schattenkarte aus.
    shader.vertexShader=shader.vertexShader.replace('#include <fog_vertex>',`
      #ifdef USE_FOG
        vFogDepth = length(mvPosition.xyz);
      #endif
    `)
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <fog_fragment>',`
        #include <fog_fragment>
        #ifdef USE_FOG
          gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor,
            smoothstep(${WORLD.treeFogStart.toFixed(1)}, ${WORLD.treeFogEnd.toFixed(1)}, vFogDepth));
        #endif
      `)
      .replace('#include <shadowmap_pars_fragment>',leafShadow)
      .replace('#include <lights_fragment_begin>',T.ShaderChunk.lights_fragment_begin.replace(
        'getShadow( directionalShadowMap','leafShadow( directionalShadowMap'))
  }
  return mat
}

// Die Zweige bleiben auch bei einem Detailwechsel des Gebäudes gleich.
function template(kind) {
  if(templates.has(kind)) return templates.get(kind)
  const positions=[],uv=[],colors=[],normals=[],indices=[]
  const rand=randomSequence(739)
  function card(tile,x,y,z,a,tilt,w,h,shade) {
    const c=Math.cos(a),s=Math.sin(a),t=Math.sin(tilt),b=Math.cos(tilt)
    const n=positions.length/3
    for(const [u,v] of [[-1,0],[1,0],[1,1],[-1,1]]) {
      const dx=u*w*c+v*h*t*s,dz=-u*w*s+v*h*t*c
      positions.push(x+dx,y+v*h*b,z+dz)
      uv.push((tile%2+(u<0?.008:.992))*.5, (tile<2?.5:0)+(.008+.984*v)*.5)
      const brightness=shade*(v?1.35:tile===2?.92:.49)
      colors.push(brightness,brightness,brightness)
      normals.push(s*.48+u*c*.32,.82+v*.17,c*.48-u*s*.32)
    }
    indices.push(n,n+1,n+2,n,n+2,n+3)
  }
  if(kind==='cover') {
    // Niedrige Beete haben bereits eine dichte Blattdecke am Boden.
    // Drei gefächerte Triebe reichen hier auch aus flachem Blickwinkel.
    const n=3
    for(let i=0;i<n;i++) card(0,0,-1,0,i*2*Math.PI/n,.48,.78,2.08,.83+i*.16)
  } else if(kind==='grass') {
    for(let i=0;i<2;i++) card(1,0,-1,0,i*Math.PI/2,.13,1,2,1.25)
  } else if(kind==='flower'||kind==='perennial') {
    // Leicht geneigte Blütenstände, auch von oben sichtbar.
    if(kind==='perennial') {
      // Die Mitte der Blüte liefert auch bei kleinen Mipmaps ein deckendes Texel.
      const n=positions.length/3
      for(const [x,y,z] of [[-.06,-1,0],[.06,-1,0],[.04,0,0],[-.04,0,0],
                            [0,-1,-.06],[0,-1,.06],[0,0,.04],[0,0,-.04]]) {
        positions.push(x,y,z)
        uv.push(.25,.25)
        normals.push(0,1,0)
        colors.push(.12,.56,.06)
      }
      for(const i of [n,n+4]) indices.push(i,i+1,i+2,i,i+2,i+3)
      // Vier geneigte Segmente statt einer von der Seite unsichtbaren Ebene.
      const center=positions.length/3
      positions.push(0,0,0)
      normals.push(0,1,0)
      uv.push(.25,.25)
      colors.push(1,.98,.79)
      for(const [i,[x,z]] of [[-1,-1],[1,-1],[1,1],[-1,1]].entries()) {
        positions.push(x,.12+z*.14,z)
        normals.push(-x*.31,1,-z*.31)
        uv.push(.25+x*.246,.25+z*.246)
        colors.push(1.43,1.42,1.33)
        indices.push(center,center+1+i,center+1+(i+1)%4)
      }
    } else {
      for(const [a,t] of [[0,-.48],[1.9,-1.16]])
        card(2,-Math.sin(a)*Math.sin(t),-Math.cos(t),-Math.cos(a)*Math.sin(t),a,t,1,2,1.18)
    }
  } else {
    const crown=kind==='crown'||kind==='pine'
    const count=crown?26:6
    for(let i=0;i<count;i++) {
      const a=i*2.39996,angle=a+rand()*.46
      const dy=[.86,.28,-.51,.59,-.12][i%5]+(rand()-.5)*.23
      const r=Math.sqrt(1-dy*dy)
      const size=(crown?.37:.62)*(.9+rand()*.2)
      const y=dy*(1-size*.84),radius=r*(1-size*.77)
      const tilt=rand()*1.32-.39+dy*.15
      const baseY=y-size*Math.cos(tilt)
      const baseR=radius-size*Math.sin(tilt)
      card(kind==='pine'?3:0,baseR*Math.sin(angle),baseY,baseR*Math.cos(angle),
        angle,tilt,size,size*2,1.04+rand()*.38+dy*.22)
    }
    // Dichte Mitte bis hinab zum Fuss, auch von schräg oben sichtbar.
    for(let i=0;i<2;i++)
      card(kind==='pine'?3:0,0,-1,0,i*Math.PI/2,.12,.83,1.93,1.06)
  }
  const g=new T.BufferGeometry()
  for(const [name,array,size] of [['position',positions,3],['normal',normals,3],['color',colors,3],['uv',uv,2]])
    g.setAttribute(name,new T.Float32BufferAttribute(array,size))
  g.setIndex(indices)
  g.computeBoundingSphere()
  templates.set(kind,g)
  return g
}

export function plantInstances(parent,name,kind,lod,count,place) {
  material??=plantMaterial({
    map:leafAtlas(),vertexColors:true,side:T.DoubleSide,alphaTest:.35
  })
  // Gras und Blüten erhalten ihren Helligkeitsverlauf direkt von der Geometrie.
  unlit??=plantMaterial({
    map:material.map,vertexColors:true,side:T.DoubleSide,alphaTest:.35,color:0xe9e8db
  },true)
  const lit=(kind==='crown'||kind==='pine'||kind==='shrub')
  const mesh=new T.InstancedMesh(template(kind),lit?material:unlit,count)
  mesh.renderOrder=3
  const pose=new T.Object3D(),tint=new T.Color()
  for(let i=0;i<count;i++) {
    const color=place(pose,i)
    pose.updateMatrix()
    mesh.setMatrixAt(i,pose.matrix)
    mesh.setColorAt(i,tint.set(color))
  }
  mesh.userData.sharedPlant=true
  mesh.name=name
  mesh.receiveShadow=lit
  mesh.castShadow=lit
  mesh.computeBoundingSphere()
  parent.add(mesh)
  return mesh
}

