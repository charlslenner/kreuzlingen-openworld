import { country } from './area.js'
import { terrain } from './terrain.js'
import { split } from './boundary.js'
import { Float32BufferAttribute } from 'three'

// Lange Aussenflächen an x, z und x+z wie im Geländenetz schneiden.
// Die erste Teilfläche ersetzt das Original, weitere kommen ans Ende.
// Damit bleiben auch bei gemischten Meshes alle Ankerindizes gültig.
function refineGround(g,anchors) {
  const p=g.attributes.position.array,attrs=Object.entries(g.attributes)
  const extra=attrs.map(()=>[])
  let k=0
  for(let i=0;i<p.length;i+=9) {
    while(k<anchors.length && i>=anchors[k].end) k++
    if(anchors[k] && i>=anchors[k].start) {
      i=anchors[k].end-9
      continue
    }
    const x=p[i],z=p[i+2],u=p[i+3],v=p[i+5],a=p[i+6],b=p[i+8]
    const span=Math.max(Math.max(x,u,a)-Math.min(x,u,a),Math.max(z,v,b)-Math.min(z,v,b))
    if(span<1.5 && (span<.35 || p[i+1]>.32 || p[i+1]!==p[i+4] || p[i+1]!==p[i+7])) continue
    if(Math.floor(Math.min(x,u,a)/2)===Math.floor(Math.max(x,u,a)/2) &&
      Math.floor(Math.min(z,v,b)/2)===Math.floor(Math.max(z,v,b)/2) &&
      Math.floor(Math.min(x+z,u+v,a+b)/2)===Math.floor(Math.max(x+z,u+v,a+b)/2)) continue
    function vertex(j) {
      const q=[p[j],p[j+2],p[j+1]]
      for(const [name,{array,itemSize:n}] of attrs) if(name!=='position')
        for(let m=0;m<n;m++) q.push(array[j/3*n+m])
      return q
    }
    let count=0
    function emit(q) {
      let m=3
      for(let j=0;j<attrs.length;j++) {
        const [name,{array,itemSize:n}]=attrs[j]
        if(name==='position') {
          if(count<3) array.set([q[0],q[2],q[1]],i+3*count)
          else extra[j].push(q[0],q[2]+terrain(q[0],q[1]),q[1])
        } else for(let t=0;t<n;t++) {
          if(count<3) array[(i/3+count)*n+t]=q[m++]
          else extra[j].push(q[m++])
        }
      }
      count++
    }
    function divide(poly,axis) {
      for(;axis<3;axis++) {
        let l=Infinity,h=-Infinity
        for(const q of poly) {
          const d=axis===2?q[0]+q[1]:q[axis]
          l=Math.min(l,d)
          h=Math.max(h,d)
        }
        const line=2*Math.round((l+h)/4)
        if(line<=l+1e-6 || line>=h-1e-6) continue
        const parts=split(poly,axis===1?{x:0,z:line,dx:1,dz:0}:
          {x:line,z:0,dx:axis===2?-1:0,dz:1})
        if(parts.length===2) {
          for(const part of parts) divide(part,axis)
          return
        }
      }
      for(let j=2;j<poly.length;j++) {emit(poly[0]);emit(poly[j-1]);emit(poly[j])}
    }
    divide([vertex(i),vertex(i+3),vertex(i+6)],0)
  }
  return ()=>{
    if(!extra[0].length) return
    attrs.forEach(([name,{array,itemSize}],i)=>{
      const attr=new Float32BufferAttribute(array.length+extra[i].length,itemSize)
      attr.array.set(array)
      attr.array.set(extra[i],array.length)
      g.setAttribute(name,attr)
    })
  }
}

// Einmal beim Aufbau, vor Upload und Berechnung der Bounding Sphere.
// Gebäude behalten horizontale Geschosse. Nur die Sockel verbinden
// die unveränderte Fassade mit dem Boden. Bäume bleiben starr.
export function conform(mesh,anchors) {
  if(!mesh) return
  const g=mesh.geometry, p=g.attributes.position.array
  const finish=!g.index && p.length%9===0 ? refineGround(g,anchors) : null
  let k=0,l=Infinity,r=-Infinity,t=Infinity,b=-Infinity
  for(let i=0;i<p.length;i+=3) {
    const x=p[i],y=p[i+1],z=p[i+2]
    if(x<l) l=x
    if(x>r) r=x
    if(z<t) t=z
    if(z>b) b=z
    while(k<anchors.length && i>=anchors[k].end) k++
    const a=anchors[k]
    if(!a||i<a.start||a.open&&y<=.015) p[i+1]+=terrain(x,z)
    else if(a.building && y<=.015) p[i+1]+=Math.min(a.y,terrain(x,z)-.04)
    else p[i+1]+=a.y
  }
  finish?.()
  const positions=g.attributes.position.array
  for(let i=p.length;i<positions.length;i+=3) {
    l=Math.min(l,positions[i])
    r=Math.max(r,positions[i])
    t=Math.min(t,positions[i+2])
    b=Math.max(b,positions[i+2])
  }
  const edges=country.nearby(l,t,r,b)
  if(edges.length) clipGeometry(g,edges)
  else if(!country.inside(l,t)) g.setDrawRange(0,0)
}

// Senkrechte Dreiecke lassen sich nicht als Grundriss schneiden. Stattdessen
// jede betroffene Fläche entlang der Grenzsegmente teilen, mit Attributen.
export function clipGeometry(g,edges) {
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
