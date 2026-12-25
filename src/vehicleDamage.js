import { MathUtils, BufferGeometry, Float32BufferAttribute, LineBasicMaterial, LineSegments, Vector3, Raycaster, Mesh } from 'three'

// Nur der erste Stoss pro Zone zählt. Der Zeitbezug ist die Simulationszeit,
// auch wenn ein Wagen ausser Sicht weiterfährt oder der Tab pausiert wird.
export function resetDamage(v) {
  if(v.damageView) restore(v.damageView)
  v.damage=null
  v.powerFactor=1
}

export function damageContact(v,dx,dz,closing,impulse,along,material) {
  if(!v.spec?.mass || closing<.85 || impulse/v.spec.mass<.38 || material==='kerb') return
  const {spec,yaw}=v, bike=!!spec.riderHeight
  const c=Math.cos(yaw),s=Math.sin(yaw)
  const x=MathUtils.clamp((dx*c-dz*s)/spec.halfWidth,-1,1)
  const z=MathUtils.clamp((dx*s+dz*c)/spec.halfLength,-1,1)*(bike?1:-1)
  // Motorrad und Autos haben entgegengesetzte Modellfronten (+Z / −Z).
  const side=(bike?x>0:x<0)?'Left':'Right'
  const end=z>0?'front':'rear'
  const edge=Math.abs(z)>.79
  const centre=Math.abs(x)<.38
  const zone=edge?end+(centre?'Centre':side):'side'+side
  const dv=impulse/spec.mass
  const severity=Math.sqrt(dv*closing)*(material==='post'?1.17:1)+Math.min(1.4,Math.abs(along)*.11)
  if(severity<1.35) return
  const d=v.damage??={zones:{},dents:{},revision:0,detached:{},time:0}
  const old=d.dents[zone]
  if(old && d.time-old.time<.22 && severity<old.severity*1.45) return
  const amount=MathUtils.clamp(.26+severity*.195,.54,4)
  const add=(part,weight=1)=>{
    const value=d.zones[part]??0
    d.zones[part]=Math.min(4,value+weight*amount)
  }
  add(zone)
  if(edge) {
    add(end+'Bumper')
    if(!centre) add(end+'Fender'+side)
    const lamp=end==='front'?'head':'tail'
    // Das Motorrad hat nur eine mittige Bremsleuchte.
    if(bike && end==='rear') add('tailLeft')
    else if(centre) {
      add(lamp+'Left',.54)
      add(lamp+'Right',.54)
    } else add(lamp+side)
    if(z>0) {
      add('hood',centre?1:.78)
      if(severity>6) add('engine',centre?1:.63)
      if(severity>7) add('windshield',centre?.82:.52)
    }
  } else {
    add('door'+side)
    if(Math.abs(z)>.35) add(end+'Fender'+side,.91)
    if(!bike && z>-.2) add('mirror'+side,1.2)
    if(z>.26 && severity>7) add('windshield',.56)
  }
  if(bike && !centre && z>-.2) add('mirror'+side)
  d.level=Math.min(4,Math.ceil(Math.max(...Object.values(d.zones))))
  d.last=d.dents[zone]={x,z,zone,material,severity,time:d.time,depth:d.zones[zone]}
  d.revision++
  for(const key of ['frontBumper','rearBumper','hood']) {
    if(!bike && d.zones[key]>=3.96 && !(key in d.detached)) d.detached[key]=d.time
  }
  v.powerFactor=1-.42*MathUtils.smoothstep(d.zones.engine??0,2.2,4)
}

// In der Normalfahrt bleibt das Original aus dem GLB unverändert. Erst
// der erste Treffer erzeugt die privaten Positionspuffer dieses Autos.
const steel=new LineBasicMaterial({color:0xbeb7ab})
const crack=new LineBasicMaterial({color:0xd7eef0,transparent:true,opacity:.76})
const panels=['body','hood','frontBumper','rearBumper','doorLeft','doorRight']
const lamps=['headLeft','headRight','tailLeft','tailRight','mirrorLeft','mirrorRight']
function restore(parts) {
  const view=parts.wear
  if(!view) return
  for(const [mesh,saved] of view.base) {
    if(mesh.geometry!==saved.geometry) mesh.geometry.dispose()
    mesh.geometry=saved.geometry
    mesh.position.copy(saved.position)
    mesh.rotation.copy(saved.rotation)
    mesh.visible=saved.visible
  }
  for(const [mesh,geometry] of view.filtered) {
    mesh.geometry.dispose()
    mesh.geometry=geometry
  }
  for(const mark of view.marks) {
    mark.removeFromParent()
    mark.geometry.dispose()
  }
  parts.wear=null
}

// Die GLB fasst beide Rückfahrlichter und pro Seite beide Blinker zusammen.
// Nur bei einseitigem Ausfall die Dreiecke der intakten Lampe beibehalten.
function filterLights(view,mesh,axis,negative,positive) {
  if(negative===positive) return
  const {geometry}=mesh
  const {index,attributes}=geometry
  const keep=[]
  for(let i=0;i<index.count;i+=3) {
    const a=index.getX(i)
    if((attributes.position.getComponent(a,axis)<0)===negative)
      keep.push(a,index.getX(i+1),index.getX(i+2))
  }
  view.filtered.set(mesh,geometry)
  mesh.geometry=geometry.clone().setIndex(keep)
}

function crease(mesh,base,dents,spec) {
  const pristine=base.geometry.attributes.position
  const g=mesh.geometry===base.geometry ? mesh.geometry=base.geometry.clone() : mesh.geometry
  const pos=g.attributes.position
  // Auch quantisierte GLB-Geometrien brauchen Platz für negative Falten.
  if(!(pos.array instanceof Float32Array) || pos.isInterleavedBufferAttribute)
    g.setAttribute('position',new Float32BufferAttribute(new Float32Array(pos.count*3),3))
  const p=new Vector3(),a=new Vector3(),dir=spec.riderHeight?1:-1
  mesh.updateMatrix()
  const inverse=mesh.matrix.clone().invert()
  for(let i=0;i<pristine.count;i++) {
    a.fromBufferAttribute(pristine,i).applyMatrix4(mesh.matrix)
    p.copy(a)
    for(const dent of dents) {
      const {x,z,depth}=dent
      const u=a.x-x*spec.halfWidth,v=a.z-dir*z*spec.halfLength
      const y=a.y-(spec.riderHeight?.72:.51)
      const r=(spec.riderHeight?.33:.55)+.21*depth
      const weight=1-MathUtils.smoothstep(Math.sqrt(u*u+v*v+y*y*.92),0,r)
      if(weight===0) continue
      const fold=Math.sin(28*a.x+18*a.z+11*a.y)*.23
      const push=weight*(.048+depth*.062)*(1+fold)
      p.x-=x*push*(Math.abs(z)>.79?.37:.91)
      p.z-=dir*z*push
      p.y+=push*(fold+(y>.04?.39:-.14))
    }
    p.applyMatrix4(inverse)
    g.attributes.position.setXYZ(i,p.x,p.y,p.z)
  }
  g.attributes.position.needsUpdate=true
  g.computeVertexNormals()
  g.computeBoundingSphere()
  g.computeBoundingBox()
}

// Die 40 bis 110 Strahlen einer Spur teilen sich ein schmales Suchfenster.
// Pro Ecke markieren, auf welchen Seiten sie ausserhalb liegt. Dreiecke
// überspringen, wenn alle drei Ecken dieselbe Grenze überschreiten.
function patch(mesh,side,centre,glass,spec,normal) {
  const {index,attributes:{position}}=mesh.geometry
  const flags=new Uint8Array(position.count),p=new Vector3(),faces=[]
  const minY=glass?spec.height*.78-.14:.39,maxY=glass?spec.height*.78+.14:.60
  const minDepth=glass?-.45:(side?spec.halfWidth:spec.halfLength)-.57
  for(let i=0;i<position.count;i++) {
    p.fromBufferAttribute(position,i).applyMatrix4(mesh.matrix)
    const u=(side?p.z:p.x)-centre
    flags[i]=(u<-.3?1:u>.3?2:0) | (p.y<minY?4:p.y>maxY?8:0) |
      (normal.dot(p)<minDepth?16:0)
  }
  const indices=index?.array
  for(let i=0,n=index?.count??position.count;i<n;i+=3) {
    const a=indices?indices[i]:i,b=indices?indices[i+1]:i+1,c=indices?indices[i+2]:i+2
    if(!(flags[a]&flags[b]&flags[c])) faces.push(a,b,c)
  }
  if(!faces.length) return null
  const geometry=new BufferGeometry().setAttribute('position',position).setIndex(faces)
  geometry.boundingSphere=mesh.geometry.boundingSphere
  const proxy=new Mesh(geometry,mesh.material)
  proxy.matrixWorld.copy(mesh.matrixWorld)
  proxy.userData.panel=mesh
  return proxy
}

// Kratzer und Sprünge liegen direkt auf den bereits eingedrückten
// Dreiecken. Die Strahlen laufen nur bei einer neuen Schadensstufe.
function scratches(parts,spec,dent,glass) {
  const {frame,wear}=parts
  const {x,z,depth}=dent,dir=spec.riderHeight?1:-1
  const side=!glass && Math.abs(z)<=.79
  const targets=glass?[parts.windshield]:panels.map(k=>parts[k])
  frame.updateWorldMatrix(true,true)
  const normal=side?new Vector3(Math.sign(x),0,0):new Vector3(0,0,glass?dir:dir*Math.sign(z))
  const centre=glass?x*.21:MathUtils.clamp(side?dir*z*spec.halfLength:x*spec.halfWidth,-.73,.73)
  const meshes=targets.filter(m=>m?.visible).map(m=>patch(m,side,centre,glass,spec,normal)).filter(Boolean)
  if(!meshes.length) return
  const ray=new Raycaster(),point=new Vector3(),coords=new Map()
  ray.ray.direction.copy(normal).negate().transformDirection(frame.matrixWorld)
  const lines=glass?11:4
  for(let i=0;i<lines;i++) {
    const phi=i*2.4
    let prev
    for(let j=0;j<10;j++) {
      const delta=.026*j
      const u=centre+(glass?delta*Math.sin(phi)+.009*Math.sin(j*5+i):
        (j-4.5)*(.024+.007*depth)+Math.sin(i*5)*.057)
      const h=glass?spec.height*.78+delta*Math.cos(phi)*.53+.008*Math.sin(j*4+i):
        .41+i*.043+.017*Math.sin(i+j*.27)+.004*j
      point.set(side?normal.x*(spec.halfWidth+.55):u,h,side?u:normal.z*(spec.halfLength+.55))
      ray.ray.origin.copy(point).applyMatrix4(frame.matrixWorld)
      const hit=ray.intersectObjects(meshes,false)[0]
      if(!hit || hit.distance>(glass?spec.halfLength+1:1.12)) {prev=null;continue}
      const m=hit.object.userData.panel
      if(!coords.has(m)) coords.set(m,[])
      hit.point.addScaledVector(ray.ray.direction,-.005)
      m.worldToLocal(hit.point)
      if(prev?.object===hit.object && prev.point.distanceToSquared(hit.point)<.0225)
        coords.get(m).push(...prev.point.toArray(),...hit.point.toArray())
      prev=hit
    }
  }
  for(const [m,points] of coords) if(points.length) {
    const g=new BufferGeometry().setAttribute('position',new Float32BufferAttribute(points,3))
    const line=new LineSegments(g,glass?crack:steel)
    line.name=glass?'Glasbruch':'Lackspuren'
    line.renderOrder=4
    wear.marks.push(line)
    m.add(line)
  }
}

export function updateDamageVisuals(v,parts) {
  const d=v.damage
  if(!d) return
  v.damageView=parts
  if(parts.wear?.revision!==d.revision) {
    restore(parts)
    const view=parts.wear={base:new Map(),filtered:new Map(),marks:[],revision:d.revision}
    const dents=Object.values(d.dents)
    for(const key of [...panels,...lamps]) {
      const m=parts[key]
      if(!m) continue
      const saved={geometry:m.geometry,position:m.position.clone(),rotation:m.rotation.clone(),visible:m.visible}
      view.base.set(m,saved)
      if(key.startsWith('door')) saved.rotation.y=m.rotation.y=0
      if(lamps.includes(key)) m.visible=(d.zones[key]??0)<1.65
      else if(key==='body' || d.zones[key]) crease(m,saved,dents,v.spec)
      if(key in d.detached) {
        if(d.time-d.detached[key]<.12 && !d['released'+key]) v.effects?.release(v,m)
        d['released'+key]=true
        m.visible=false
      }
    }
    if(parts.reverse) {
      filterLights(view,parts.reverse,0,parts.tailLeft.visible,parts.tailRight.visible)
      filterLights(view,parts.signalLeft,2,parts.headLeft.visible,parts.tailLeft.visible)
      filterLights(view,parts.signalRight,2,parts.headRight.visible,parts.tailRight.visible)
    }
    for(const dent of dents) scratches(parts,v.spec,dent,false)
    if(d.zones.windshield>=1.4) scratches(parts,v.spec,d.dents.frontCentre??d.last,true)
  }
  for(const key of ['doorLeft','doorRight','frontBumper','rearBumper','hood']) {
    const mesh=parts[key],level=d.zones[key]
    if(!mesh?.visible || !level) continue
    const saved=parts.wear.base.get(mesh)
    const loose=MathUtils.smoothstep(level,1.6,3.7)
    const shake=.014*Math.sin(d.time*24)*Math.min(1,Math.abs(v.speed)*.19)
    if(key==='hood') mesh.rotation.x=saved.rotation.x+loose*(.22+shake*2)
    else if(key.startsWith('door')) {
      mesh.rotation.z=saved.rotation.z+loose*(key==='doorLeft'?1:-1)*.042
      const sign=key==='doorLeft'?-1:1
      mesh.rotation.y=sign===v.doorSide?sign*v.doorAngle:0
    } else {
      mesh.rotation.z=saved.rotation.z+loose*(.12+shake)
      mesh.position.y=saved.position.y-loose*.132
    }
  }
}
