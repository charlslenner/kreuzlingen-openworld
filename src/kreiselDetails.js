import * as T from 'three'
import { randomSequence } from './geometry.js'

// Eigene Geometrie pro geladenem Abschnitt. Alle Exemplare eines Typs
// teilen Material und Netz. Die Freigabe erfolgt zusammen mit dem Schilderatlas.
export function instances(parent,name,geometry,material,count,place) {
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
      const y=pt.height?pt.height*(j?.52:.65):j?4.8:5.19
      pose.position.set(x+(j?Math.sin(a)*1.48:0),y,z+(j?Math.cos(a)*1.48:0))
      if(pt.height) pose.scale.set(j?2.53:3.67,pt.height*(j?.31:.42),j?2.42:3.62)
      else pose.scale.set(j?2.2:3.49,j?1.35:1.77,j?2.16:3.42)
      pose.rotation.y=i*.71
      return [0x659033,0x708f37,0x4c7b2b,0x61872c,0x53772d][i%5]
    })
  crowns.castShadow=lod===0
  crowns.receiveShadow=true
}

export const platformPosts=[43,45,47,49,50,52,54,56,58,60,61,63,65,67]
export function shelterGlass(parent,lod,e) {
  const posts=platformPosts
  const supports=instances(parent,'Perronstützen',new T.BoxGeometry(),new T.MeshLambertMaterial({color:0x858f90}),
    posts.length,(pose,i)=>{
      const [x,z]=e.point(posts[i],0)
      pose.position.set(x,1.66,z)
      pose.scale.set(.118,3,.14)
    })
  supports.castShadow=!lod
  if(lod===2) return
  const panes=[]
  for(let s=44;s<=66;s+=2) panes.push([s,0,3.24,1.985,3.87,.055])
  for(const s of [46,48,51,53,57,59,62,64]) panes.push([s,0,1.55,1.96,.045,2.48])
  const [x,z]=e.point(0,0),[u,v]=e.point(1,0)
  instances(parent,'Glas der Wartehalle',new T.BoxGeometry(),
    new T.MeshLambertMaterial({color:0x99c4cc,transparent:true,opacity:.28,depthWrite:false}),panes.length,(pose,i)=>{
      const [s,d,h,w,t,k]=panes[i],[a,b]=e.point(s,d)
      pose.position.set(a,h,b)
      pose.scale.set(w,k,t)
      pose.rotation.y=-Math.atan2(v-z,u-x)
    })
}

// Ortszeit des Geräts. Die zwei Seiten teilen ein einziges Netz mit
// sieben Segmenten pro Ziffer. Nur beim Minutenwechsel neu setzen.
export function platformClock(parent,lod,e) {
  if(lod) return
  const masks=[63,6,91,79,102,109,125,7,127,111]
  const parts=[[0,.15],[.078,.075],[.078,-.075],[0,-.15],[-.078,-.075],[-.078,.075],[0,0]]
  const [x,z]=e.point(55,0),[u,v]=e.point(55,1)
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({color:0xff4824}),60)
  const pose=new T.Object3D()
  mesh.name='Perronuhr'
  mesh.position.set(x,2.75,z)
  mesh.rotation.y=-Math.atan2(v-z,u-x)
  mesh.boundingSphere=new T.Sphere(new T.Vector3(),.7)
  parent.add(mesh)
  let last=-1
  mesh.onBeforeRender=()=>{
    const minute=Math.floor(Date.now()/60000)
    if(last===minute) return
    last=minute
    const now=new Date(),digits=String(now.getHours()).padStart(2,'0')+String(now.getMinutes()).padStart(2,'0')
    mesh.count=0
    for(const side of [-1,1]) {
      function segment(x,y,w,h) {
        pose.position.set(side*x,y,side*.074)
        pose.scale.set(w,h,.006)
        pose.updateMatrix()
        mesh.setMatrixAt(mesh.count++,pose.matrix)
      }
      for(const y of [-.064,.064]) segment(0,y,.033,.033)
      for(let i=0;i<4;i++) {
        const offset=[-.414,-.18,.18,.414][i]
        for(const [j,[dx,dy]] of parts.entries()) if(masks[digits[i]]&(1<<j))
          segment(offset+dx,dy,dx?.022:.133,dx?.128:.022)
      }
    }
    mesh.instanceMatrix.needsUpdate=true
  }
  mesh.onBeforeRender()
}
