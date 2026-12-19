import * as T from 'three'
import { randomSequence } from './geometry.js'

// Eigene Geometrie pro geladenem Abschnitt. Alle Exemplare eines Typs
// teilen Material und Netz. Die Freigabe erfolgt zusammen mit dem Schilderatlas.
function instances(parent,name,geometry,material,count,place) {
  const mesh=new T.InstancedMesh(geometry,material,count)
  const pose=new T.Object3D(),tint=new T.Color()
  for(let i=0;i<count;i++) {
    const color=place(pose,i)
    pose.updateMatrix()
    mesh.setMatrixAt(i,pose.matrix)
    if(color) mesh.setColorAt(i,tint.set(color))
  }
  mesh.name=name
  mesh.computeBoundingSphere()
  parent.add(mesh)
  return mesh
}

export function fountainJets(parent,lod,ring) {
  const n=lod===2?9:lod?18:36
  const water=new T.MeshBasicMaterial({color:0xe1f7ff,transparent:true,opacity:.68,depthWrite:false})
  // Parabolische Wasserstrahlen mit versetzten Scheitelpunkten.
  const tube=new T.CylinderGeometry(.035,.079,1,5,9,true)
  const p=tube.attributes.position
  for(let i=0;i<p.count;i++) {
    const t=p.getY(i)+.5
    p.setXYZ(i,p.getX(i)+t,4*t*(1-t),p.getZ(i))
  }
  const jets=instances(parent,'Fontäne',tube,water,n,(pose,i)=>{
    const a=i*2.4
    pose.rotation.y=a
    pose.position.set(.11*Math.cos(a),0,-.11*Math.sin(a))
    pose.scale.set(.47+i%5*.22,1.84-i%5*.256,.98)
  })
  jets.position.set(ring.x,.21,ring.z)
  if(lod===2) return
  const drops=instances(parent,'Gischt',new T.IcosahedronGeometry(1),water.clone(),n*3,(pose,i)=>{
    const a=i*2.4,t=(i*.618)%1,r=.12+t*(.57+i%5*.23)
    pose.position.set(r*Math.cos(a),4*t*(1-t)*(1.99-i%5*.261),r*Math.sin(a))
    pose.scale.set(.045,.093,.045)
  })
  drops.position.copy(jets.position)
  jets.onBeforeRender=()=>{
    const t=performance.now()*.001
    jets.scale.y=1+.046*Math.sin(t*5)+.025*Math.sin(t*9)
    drops.scale.y=1+.063*Math.sin(t*8)
    drops.rotation.y=t*1.65
  }
}

export function flowerRing(parent,lod,ring) {
  const rand=randomSequence(143)
  const count=[470,248,90][lod]
  const petals=instances(parent,'Gelber Blumenring',new T.IcosahedronGeometry(1),
    new T.MeshLambertMaterial(),count,(pose,i)=>{
      const a=i*2.39996,r=1.9+rand()*1.45
      pose.position.set(r*Math.cos(a),.73+rand()*.27-.22*(r-2.3)**2,r*Math.sin(a))
      const w=.09+rand()*.065+lod*.05
      pose.scale.set(w,w*.86,w)
      return [0xffd21a,0xffb512,0xffe43b,0xffee76,0xffc000][i%5]
    })
  petals.position.set(ring.x,0,ring.z)
  petals.receiveShadow=true
}

export function pollards(parent,lod,points) {
  const parts=lod===2?1:lod?3:5
  const crowns=instances(parent,'Geschnittene Parkbäume',new T.DodecahedronGeometry(1),
    new T.MeshLambertMaterial({flatShading:true}),parts*points.length,(pose,i)=>{
      const pt=points[Math.floor(i/parts)],[x,z]=pt,j=i%parts,a=j*Math.PI/2+i*.03
      const y=pt.height?pt.height*(j?.52:.65):j?3.78:4.12
      pose.position.set(x+(j?Math.sin(a)*1.48:0),y,z+(j?Math.cos(a)*1.48:0))
      if(pt.height) pose.scale.set(j?2.53:3.67,pt.height*(j?.31:.42),j?2.42:3.62)
      else pose.scale.set(j?1.68:2.83,j?1.12:1.48,j?1.61:2.71)
      pose.rotation.y=i*.71
      return [0x659033,0x708f37,0x4c7b2b,0x61872c,0x53772d][i%5]
    })
  crowns.castShadow=lod===0
  crowns.receiveShadow=true
}

export function shelterGlass(parent,lod,e) {
  if(lod===2) return
  const panes=[[0,0,2.94,18.4,.055,2.96],[0,-1.42,1.47,18,.046,2.55],
    [-9,0,1.47,.047,2.83,2.55],[9,0,1.47,.047,2.83,2.55]]
  const [x,z]=e.point(0,0),[u,v]=e.point(1,0)
  instances(parent,'Glas der Wartehalle',new T.BoxGeometry(),
    new T.MeshLambertMaterial({color:0x99c4cc,transparent:true,opacity:.28,depthWrite:false}),panes.length,(pose,i)=>{
      const [s,d,h,w,t,k]=panes[i],[a,b]=e.point(s,d)
      pose.position.set(a,h,b)
      pose.scale.set(w,k,t)
      pose.rotation.y=-Math.atan2(v-z,u-x)
    })
}
