import * as T from 'three'
import { leafAtlas } from './plantTextures.js'
import { randomSequence } from './geometry.js'

const templates=new Map()
let material,unlit

// Feine Blattmasken erhalten einen einzelnen Tiefenvergleich. Auf Boden
// und Gebäuden bleibt der gefilterte Schatten der gesamten Krone erhalten.
export function plantMaterial(options) {
  const mat=new T.MeshLambertMaterial(options)
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader='#undef SHADOWMAP_TYPE_PCF\n'+shader.fragmentShader
  }
  return mat
}

// Radial verteilte, geneigte Zweige. Alle Stufen beginnen mit denselben
// tragenden Zweigen. Die äusseren Spitzen bleiben beim Vereinfachen stehen.
function template(kind,lod) {
  const key=kind+lod
  if(templates.has(key)) return templates.get(key)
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
    const n=lod===2?2:3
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
    const count=(crown?[26,18,11]:[6,4,2])[lod]
    for(let i=0;i<count;i++) {
      const a=i*2.39996,angle=a+rand()*.46
      const dy=[.86,.28,-.51,.59,-.12][i%5]+(rand()-.5)*.23
      const r=Math.sqrt(1-dy*dy)
      const size=(crown?.37:.62)*(1+lod*.13)*(.9+rand()*.2)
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
  templates.set(key,g)
  return g
}

export function plantInstances(parent,name,kind,lod,count,place) {
  material??=plantMaterial({
    map:leafAtlas(),vertexColors:true,side:T.DoubleSide,alphaTest:.35
  })
  // Gras und Blüten erhalten ihren Helligkeitsverlauf direkt von der Geometrie.
  unlit??=new T.MeshBasicMaterial({
    map:material.map,vertexColors:true,side:T.DoubleSide,alphaTest:.35,color:0xe9e8db
  })
  const lit=lod<2 && (kind==='crown'||kind==='pine'||kind==='shrub')
  const mesh=new T.InstancedMesh(template(kind,lod),lit?material:unlit,count)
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
  mesh.castShadow=!lod&&lit
  mesh.computeBoundingSphere()
  parent.add(mesh)
  return mesh
}

