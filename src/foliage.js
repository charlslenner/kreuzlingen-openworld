import { fadeSunShadows, shadeGroundCover } from './shadowFade.js'
import * as T from 'three'
import { leafAtlas } from './plantTextures.js'
import { randomSequence } from './geometry.js'

const templates=new Map()
let material,unlit

let multisampling=false
export const sightDistance={value:0}

// Nah- und Fernmodelle teilen dieselben zwei Windphasen. Nur die Simulation
// schaltet sie weiter, auch nach einer Pause gibt es keinen Zeitsprung.
const windPhase={value:new T.Vector2()}
export function advanceWind(dt) {
  const p=windPhase.value
  p.x=(p.x+1.73*dt)%(2*Math.PI)
  p.y=(p.y+4.47*dt)%(2*Math.PI)
}

// Nach der Instanztransformation läuft die Böe durch die ganze Strasse.
// Die Y-Zeile berücksichtigt auch die im GLB gedrehte Kiefer. An der
// Unterkante ruht der Zweig, an der Spitze weicht er höchstens 12 cm aus.
const windProjection=T.ShaderChunk.project_vertex.replace(
  'mvPosition = instanceMatrix * mvPosition;',`
    mvPosition = instanceMatrix * mvPosition;
    float halfHeight = length(vec3(instanceMatrix[0].y, instanceMatrix[1].y, instanceMatrix[2].y));
    float bend = clamp((mvPosition.y - instanceMatrix[3].y + halfHeight) * 0.018, 0.0, 0.12);
    vec3 leafWorld = (modelMatrix * mvPosition).xyz;
    float sway = sin(windPhase.x - dot(leafWorld.xz, vec2(0.25, 0.16)));
    float rustle = sin(windPhase.y - dot(leafWorld, vec3(0.72, 0.63, 0.21)));
    mvPosition.xz += bend * (vec2(0.68, 0.42) * sway + vec2(0.20, -0.14) * rustle);
  `)

export function configureFoliage(renderer) {
  const gl=renderer.getContext()
  multisampling=gl.getParameter(gl.SAMPLES)>1
}

// Die Abdeckung wird über die MSAA-Samples verteilt. Eine symmetrische
// Kante hält auch gemittelte Blätter im Mipmap um den Grenzwert sichtbar.
// Ohne MSAA bleibt der normale Tiefentest mit harter Maske erhalten.
export function plantMaterial(options,unlit=false) {
  const mat=unlit?new T.MeshBasicMaterial(options):new T.MeshLambertMaterial(options)
  mat.defines={...mat.defines,LEAVES:1}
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
    if(unlit) return shadeGroundCover(shader)
    // Nur Blattpixel zwischen Objekt und Kamera ausblenden. Der weiche
    // Rand folgt dem Sichtkegel, auch wenn eine Wand die Kamera verkürzt.
    // Die separate Tiefenkarte der Sonne bleibt unverändert.
    if(mat.alphaTest) {
      shader.uniforms.windPhase=windPhase
      shader.vertexShader='uniform vec2 windPhase;\n'+shader.vertexShader.replace(
        '#include <project_vertex>',windProjection)
      shader.uniforms.sightDistance=sightDistance
      shader.fragmentShader='uniform float sightDistance;\n'+shader.fragmentShader.replace(
        '#include <alphahash_fragment>',`
          #include <alphahash_fragment>
          float depthToLeaf = vViewPosition.z;
          if (depthToLeaf < sightDistance) {
            float radius = 0.5 + 0.45 * depthToLeaf;
            float edge = smoothstep(0.72, 1.16, length(vViewPosition.xy) / radius);
            float behind = smoothstep(sightDistance - 1.2, sightDistance, depthToLeaf);
            float visibility = max(edge, behind);
            ${mat.alphaToCoverage
              ? 'diffuseColor.a *= visibility; if (diffuseColor.a <= 0.0) discard;'
              : 'if (visibility <= fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(0.06711,0.00584))))) discard;'}
          }
        `)
    }
    fadeSunShadows(shader)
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

