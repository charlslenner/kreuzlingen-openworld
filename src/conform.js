import { country } from './area.js'
import { terrain } from './terrain.js'
import { split } from './boundary.js'
import { Float32BufferAttribute } from 'three'

// Einmal beim Aufbau, vor Upload und Berechnung der Bounding Sphere.
// Gebäude behalten horizontale Geschosse. Nur die Sockel verbinden
// die unveränderte Fassade mit dem Boden. Bäume bleiben starr.
export function conform(mesh,anchors) {
  if(!mesh) return
  const g=mesh.geometry, p=g.attributes.position.array
  let k=0,l=Infinity,r=-Infinity,t=Infinity,b=-Infinity
  for(let i=0;i<p.length;i+=3) {
    const x=p[i],y=p[i+1],z=p[i+2]
    if(x<l) l=x
    if(x>r) r=x
    if(z<t) t=z
    if(z>b) b=z
    while(k<anchors.length && i>=anchors[k].end) k++
    const a=anchors[k]
    if(!a||i<a.start||a.platform&&y<.35||a.open&&y<=.015) p[i+1]+=terrain(x,z)
    else if(a.building && y<=.015) p[i+1]+=Math.min(a.y,Math.max(a.y-.19,terrain(x,z)-.04))
    else p[i+1]+=a.y
  }
  const edges=country.nearby(l,t,r,b)
  if(edges.length) clipGeometry(g,edges)
  else if(!country.inside(l,t)) g.setDrawRange(0,0)
}

// Senkrechte Dreiecke lassen sich nicht als Grundriss schneiden. Stattdessen
// jede betroffene Fläche entlang der Grenzsegmente teilen, mit Attributen.
function clipGeometry(g,edges) {
  const attrs=Object.entries(g.attributes)
  const output=attrs.map(()=>[])
  const pos=g.attributes.position
  function point(i) {
    const p=[pos.getX(i),pos.getZ(i),pos.getY(i)]
    for(const [name,{array,itemSize:n}] of attrs) if(name!=='position')
      for(let j=0;j<n;j++) p.push(array[i*n+j])
    return p
  }
  function emit(p) {
    let i=3
    for(let j=0;j<attrs.length;j++) {
      const [name,a]=attrs[j]
      if(name==='position') output[j].push(p[0],p[2],p[1])
      else for(let k=0;k<a.itemSize;k++) output[j].push(p[i++])
    }
  }
  for(let i=0;i<pos.count;i+=3) {
    const x=pos.getX(i),z=pos.getZ(i),u=pos.getX(i+1),v=pos.getZ(i+1),a=pos.getX(i+2),b=pos.getZ(i+2)
    const local=edges.filter(e=>e.l<=Math.max(x,u,a)&&e.r>=Math.min(x,u,a)&&
      e.t<=Math.max(z,v,b)&&e.b>=Math.min(z,v,b))
    if(!local.length) {
      if(country.inside(x,z)) for(let j=0;j<attrs.length;j++) {
        const {array,itemSize:n}=attrs[j][1]
        for(let m=i*n;m<(i+3)*n;m++) output[j].push(array[m])
      }
      continue
    }
    let parts=[[point(i),point(i+1),point(i+2)]]
    for(const e of local) parts=parts.flatMap(p=>split(p,e))
    for(const p of parts) {
      let x=0,z=0
      for(const q of p) { x+=q[0];z+=q[1] }
      if(!country.inside(x/p.length,z/p.length)) continue
      for(let j=2;j<p.length;j++) { emit(p[0]);emit(p[j-1]);emit(p[j]) }
    }
  }
  attrs.forEach(([name,a],i)=>g.setAttribute(name,new Float32BufferAttribute(output[i],a.itemSize)))
}

export function placeDetails(mesh) {
  if(!mesh) return
  for(const child of mesh.children) {
    if(child.isInstancedMesh) {
      const p=child.position
      if(p.x||p.z) p.y+=terrain(p.x,p.z)
      else {
        const m=child.instanceMatrix.array
        for(let i=12;i<m.length;i+=16) m[i+1]+=terrain(m[i],m[i+2])
        child.computeBoundingSphere()
      }
    } else conform(child,child.userData.anchors??[])
  }
}
