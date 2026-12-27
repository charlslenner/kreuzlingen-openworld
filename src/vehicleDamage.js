import { MathUtils, BufferGeometry, Float32BufferAttribute, LineBasicMaterial, LineSegments, Vector3, Raycaster, Mesh } from 'three'
import { CAR, HURACAN, DYNAMICS } from './config.js'

// Nur der erste Stoss pro Zone zählt. Der Zeitbezug ist die Simulationszeit,
// auch wenn ein Wagen ausser Sicht weiterfährt oder der Tab pausiert wird.
export function resetDamage(v) {
  if(v.damageView) restore(v.damageView)
  v.damage=null
  v.powerFactor=1
  v.disabled=false
}

// Ein harter Treffer am Radlauf verstellt die Spur. Ein mittiger Pfosten
// zwischen den Rädern oder ein Treffer an der Tür erreicht die Achse nicht.
function damageWheels(d,spec,x,forward,edge,width,loss) {
  const axis=forward>0?0:2
  const distance=Math.abs(Math.abs(forward)-spec.wheelbase/2)
  const reach=edge?1:1-MathUtils.smoothstep(distance,.17,.6)
  const force=reach*MathUtils.smoothstep(loss,edge?13:7,edge?32:19)
  if(!force) return
  const wheels=d.wheelDamage??=[0,0,0,0]
  for(let i=0;i<2;i++) {
    const offset=Math.abs(x-(i?1:-1)*spec.halfTrack/spec.halfWidth)
    const weight=1-MathUtils.smoothstep(offset-width,.15,.6)
    wheels[axis+i]=Math.min(1,wheels[axis+i]+weight*force)
  }
  d.steeringPull=DYNAMICS.wheelPull*(wheels[1]-wheels[0])
  d.rollingDrag=DYNAMICS.wheelDrag*Math.min(1,wheels[0]+wheels[1]+wheels[2]+wheels[3])
}

export function damageContact(v,dx,dz,closing,impulse,along,material,hit) {
  if(!v.spec?.mass || v.spec.electric || closing<.85 || impulse/v.spec.mass<.38 || material==='kerb') return
  const {spec,yaw}=v, bike=!!spec.riderHeight
  const c=Math.cos(yaw),s=Math.sin(yaw)
  const x=MathUtils.clamp((dx*c-dz*s)/spec.halfWidth,-1,1)
  const z=MathUtils.clamp((dx*s+dz*c)/spec.halfLength,-1,1)*(bike?1:-1)
  // Motorrad und Autos haben entgegengesetzte Modellfronten (+Z / −Z).
  const side=(bike?x>0:x<0)?'Left':'Right'
  const end=z>0?'front':'rear'
  const edge=Math.abs(z)>.79
  const centre=Math.abs(x)<.38
  // Das Cabrio hat eine lange Tür zwischen den beiden Radläufen. Ein Treffer
  // am Kotflügel darf eine ältere Delle im Türblatt nicht verschieben.
  const forward=z*spec.halfLength
  const fender=spec===CAR && (forward>.535 || forward<-.79)
  const roof=!bike && !!hit?.roof
  const zone=roof?'roof':edge?end+(centre?'Centre':side):fender?end+'Fender'+side:'side'+side
  const dv=impulse/spec.mass
  const loss=Math.min(dv,closing)
  const width=(hit?.frontCoverage??0)*MathUtils.smoothstep(hit?.frontAlignment??0,.85,1)
  // Schmale Treffer und breite Überdeckung gehen stufenlos ineinander über.
  const middle=Math.max(width,1-MathUtils.smoothstep(Math.abs(x),.12,.85))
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
  if(roof) {
    // Beim Cabrio hält nur der Scheibenrahmen den Kontakt zum Boden.
    if(severity>4) add('windshield',.83)
  } else if(edge) {
    add(end+'Bumper')
    if(!centre) add(end+'Fender'+side)
    const lamp=end==='front'?'head':'tail'
    // Das Motorrad hat nur eine mittige Bremsleuchte.
    if(bike && end==='rear') add('tailLeft')
    else if(centre) {
      add(lamp+'Left',.54)
      add(lamp+'Right',.54)
      if((spec===CAR || spec===HURACAN) && z<0) add('tailCentre')
    } else add(lamp+side)
    if(z>0) {
      add('hood',bike?(centre?1:.78):.78+.22*middle)
      if(severity>6) {
        const reach=Math.max(middle,.72*MathUtils.smoothstep(loss,16,35))
        add('engine',bike?(centre?1:.63):.63+.37*reach)
        // Auch nach der letzten sichtbaren Schadensstufe kann ein
        // besonders harter Fronttreffer weitere Motorleistung kosten.
        // Massgebend ist der eigene Geschwindigkeitsverlust, kein Streifen.
        const load=bike?loss:loss*(.6+.4*middle)
        d.engineLoss=Math.max(d.engineLoss??0,.26*MathUtils.smoothstep(load,28,68))
        if(!bike && load>=DYNAMICS.engineCutoff) {
          v.disabled=true
          v.throttle=false
          v.rpm=v.load=v.gear=v.driveAccel=0
        }
        d.engineTime=d.time
      }
      if(severity>7) add('windshield',centre?.82:.52)
    }
  } else if(spec===CAR) {
    if(!fender) add('door'+side)
    // Spiegelsockel und A-Säule am vorderen Ende der Tür.
    if(forward>.12 && forward<.69) {
      add('mirror'+side,1.2)
      if(severity>7) add('windshield',.56)
    }
  } else {
    add('door'+side)
    if(Math.abs(z)>.35) add(end+'Fender'+side,.91)
    if(!bike && z>-.2) add('mirror'+side,1.2)
    if(z>.26 && severity>7) add('windshield',.56)
  }
  if(bike && !centre && z>-.2) add('mirror'+side)
  if(!bike && !roof) damageWheels(d,spec,x,forward,edge,edge?width:0,loss)
  d.level=Math.min(4,Math.ceil(Math.max(...Object.values(d.zones))))
  // Die Kontaktfläche schliesst die Spiegel ein und reicht vorne bis zum
  // längeren Überhang des Hecks. Delle und Funken direkt aufs Blech legen.
  const px=spec===CAR?MathUtils.clamp(x*spec.halfWidth,-.86,.86):x*spec.halfWidth
  const pz=spec===CAR?Math.max(-2.235,-forward):bike?forward:-forward
  const arch=spec===CAR && !edge && !roof && Math.abs(Math.abs(pz)-spec.wheelbase/2)<.38
  const crush=!bike && edge && !roof?MathUtils.smoothstep(loss,21,55):0
  d.last=d.dents[zone]={x,z,px,pz,arch,zone,material,severity,time:d.time,depth:d.zones[zone],
    roof,crush:Math.max(old?.crush??0,crush),width:Math.max(old?.width??0,width)}
  if(spec===CAR && !d.crack && d.zones.windshield>=1.4) {
    // Mitte der geneigten, leicht gewölbten Scheibe in lokalen Metern.
    // Sprung und Splitter bleiben am ersten Bruch, auch bei Folgetreffern.
    d.crack={x:.46*x,y:spec.height*.78,z:-.433+.066*x*x,time:d.time}
  }
  d.revision++
  for(const key of ['frontBumper','rearBumper','hood']) {
    if(!bike && d.zones[key]>=3.96 && !(key in d.detached)) d.detached[key]=d.time
  }
  v.powerFactor=1-(.42+(d.engineLoss??0))*MathUtils.smoothstep(d.zones.engine??0,2.2,4)
}

// In der Normalfahrt bleibt das Original aus dem GLB unverändert. Erst
// der erste Treffer erzeugt die privaten Positionspuffer dieses Autos.
const steel=new LineBasicMaterial({color:0xbeb7ab})
const crack=new LineBasicMaterial({color:0xd7eef0,transparent:true,opacity:.76})
const panels=['body','hood','frontBumper','rearBumper','doorLeft','doorRight']
const lamps=['headLeft','headRight','tailLeft','tailRight','tailCentre','mirrorLeft','mirrorRight']
const sharedLights=[
  ['reverse',0,'tailLeft','tailRight'],
  ['signalLeft',2,'headLeft','tailLeft'],
  ['signalRight',2,'headRight','tailRight']
]
function remember(view,mesh,saveVisibility=true) {
  const saved={geometry:mesh.geometry,position:mesh.position.clone(),rotation:mesh.rotation.clone()}
  if(saveVisibility) saved.visible=mesh.visible
  view.base.set(mesh,saved)
  return saved
}

function restore(parts) {
  const view=parts.wear
  if(!view) return
  for(const [mesh,saved] of view.base) {
    if(mesh.geometry!==saved.geometry) mesh.geometry.dispose()
    mesh.geometry=saved.geometry
    mesh.position.copy(saved.position)
    mesh.rotation.copy(saved.rotation)
    if(saved.visible!==undefined) mesh.visible=saved.visible
  }
  for(const mark of view.marks) {
    mark.removeFromParent()
    mark.geometry.dispose()
  }
  parts.wear=null
}

// Die GLB fasst beide Rückfahrlichter und pro Seite beide Blinker zusammen.
// Nur bei einseitigem Ausfall die Dreiecke der intakten Lampe beibehalten.
function filterLights(parts,v,dents,[key,axis,left,right]) {
  const mesh=parts[key]
  const negative=parts[left].visible,positive=parts[right].visible
  const {spec}=v,{zones}=v.damage
  const follow=spec===CAR && (negative && zones[left] || positive && zones[right])
  if(negative===positive && !follow) return
  const saved=remember(parts.wear,mesh,false)
  // Auch der intakte Teil einer geteilten Leuchte folgt dem eingedrückten Blech.
  if(follow) crease(mesh,saved,dents,spec)
  if(negative===positive) return
  const {geometry}=mesh
  const {index,attributes}=geometry
  const keep=[]
  for(let i=0;i<index.count;i+=3) {
    const a=index.getX(i)
    if((attributes.position.getComponent(a,axis)<0)===negative)
      keep.push(a,index.getX(i+1),index.getX(i+2))
  }
  if(mesh.geometry===saved.geometry) mesh.geometry=geometry.clone()
  mesh.geometry.setIndex(keep)
}

function crease(mesh,base,dents,spec,parent) {
  const pristine=base.geometry.attributes.position
  const g=mesh.geometry===base.geometry ? mesh.geometry=base.geometry.clone() : mesh.geometry
  const pos=g.attributes.position
  // Auch quantisierte GLB-Geometrien brauchen Platz für negative Falten.
  if(!(pos.array instanceof Float32Array) || pos.isInterleavedBufferAttribute)
    g.setAttribute('position',new Float32BufferAttribute(new Float32Array(pos.count*3),3))
  const p=new Vector3(),a=new Vector3(),dir=spec.riderHeight?1:-1
  const cabrio=spec===CAR
  mesh.updateMatrix()
  const matrix=parent?parent.matrix.clone().multiply(mesh.matrix):mesh.matrix
  const inverse=matrix.clone().invert()
  for(let i=0;i<pristine.count;i++) {
    a.fromBufferAttribute(pristine,i).applyMatrix4(matrix)
    p.copy(a)
    // Das Schild und die dahinterliegende Aufnahme haben unterschiedliche
    // Dreiecksnetze. Im steifen Mittelteil verschieben sie sich gemeinsam,
    // ohne sich gegenseitig oder das Abschlussblech zu durchdringen.
    const front=a.z<0
    const mount=cabrio && Math.abs(a.z)>2 ? 1-MathUtils.smoothstep(
      Math.max(Math.abs(a.x)/.21,Math.abs(a.y-(front?.443:.685))/.122),1,1.85) : 0
    const contactX=a.x*(1-mount)
    const contactY=MathUtils.lerp(a.y,front?.443:.685,mount)
    const contactZ=MathUtils.lerp(a.z,front?-2.23:2.225,mount)
    for(const dent of dents) {
      const {x,z,px,pz,depth,crush}=dent
      if(dent.roof) {
        // Dachhaut und oberer Scheibenrahmen bleiben miteinander verbunden.
        const top=MathUtils.smoothstep(a.y/spec.height,.69,.94)
        const fold=.76+.18*Math.cos(6*a.z-2*a.x)+.06*Math.sin(15*a.x)
        p.y-=depth*.027*top*fold
        continue
      }
      const flank=cabrio && Math.abs(z)<=.79
      const u=contactX-px,v=contactZ-pz
      const y=contactY-(spec.riderHeight?.72:.51)
      if(crush) {
        // Selbst bei bereits abgerissener Schürze staucht ein sehr harter
        // Stoss die tragende Front. Der Innenraum bleibt unverändert.
        const spread=spec.halfWidth*dent.width
        const strip=1-MathUtils.smoothstep(Math.abs(u)-spread,.12,.86)
        const end=MathUtils.smoothstep(-a.z*Math.sign(z),spec.wheelbase/2+.08,spec.halfLength)
        const buckle=crush*strip*end
        p.z+=Math.sign(z)*buckle*.21
        p.y+=buckle*(.042*Math.sin(23*a.z+8*a.x)+.055*Math.sign(y))
      }
      const r=cabrio?.46+.15*depth:(spec.riderHeight?.33:.55)+.21*depth
      let weight=1-MathUtils.smoothstep(Math.sqrt(u*u+v*v+y*y*.92),0,r)
      if(weight===0) continue
      // Türinnenverkleidung, Griffe und oberer Abschluss bleiben am Scharnier.
      if(flank) weight*=MathUtils.smoothstep(Math.abs(a.x),.72,.835)*
        (1-MathUtils.smoothstep(a.y,.63,.85))
      const fold=(cabrio?.15*Math.sin(15*a.x+13*a.z+8*a.y):
        .23*Math.sin(28*a.x+18*a.z+11*a.y))*(1-mount)
      const travel=flank?.021+depth*.024:.048+depth*.062
      const push=weight*MathUtils.lerp(travel,.011+depth*.014,mount)*(1+fold)
      p.x-=x*push*(Math.abs(z)>.79?.37:.91)
      if(!flank) p.z-=dir*z*push
      p.y+=push*(fold+(y>.04?.39:-.14))
    }
    if(mount===1 && !dents.some(d=>d.crush && (d.z>0)===front))
      p.z=front?Math.min(p.z,a.z+.081):Math.max(p.z,a.z-.058)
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
function patch(mesh,side,centre,glass,spec,normal,arch) {
  const {index,attributes:{position}}=mesh.geometry
  const flags=new Uint8Array(position.count),p=new Vector3(),faces=[]
  const minY=glass?spec.height*.78-.14:arch?.67:.39,maxY=glass?spec.height*.78+.14:arch?.82:.60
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
function scratches(parts,spec,dent,glass,crackPoint) {
  const {frame,wear}=parts
  const {x,z,px,pz,depth}=dent,dir=spec.riderHeight?1:-1
  const side=!glass && Math.abs(z)<=.79
  const targets=glass?[parts.windshield]:panels.map(k=>parts[k])
  frame.updateWorldMatrix(true,true)
  const normal=side?new Vector3(Math.sign(x),0,0):new Vector3(0,0,glass?dir:dir*Math.sign(z))
  const centre=glass?(crackPoint?.x??x*.21):side && spec===CAR ? pz : MathUtils.clamp(side?pz:px,-.73,.73)
  const arch=side && dent.arch
  const meshes=targets.filter(m=>m?.visible).map(m=>patch(m,side,centre,glass,spec,normal,arch)).filter(Boolean)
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
        (arch?.701+i*.021:.41+i*.043)+.017*Math.sin(i+j*.27)+.004*j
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
    const view=parts.wear={base:new Map(),marks:[],revision:d.revision}
    const dents=Object.values(d.dents)
    for(const key of [...panels,...lamps]) {
      const m=parts[key]
      if(!m) continue
      const saved=remember(view,m)
      if(key.startsWith('door')) saved.rotation.y=m.rotation.y=0
      if(lamps.includes(key)) {
        m.visible=(d.zones[key]??0)<1.65
        if(v.spec===CAR && m.visible && d.zones[key] && !key.startsWith('mirror')) crease(m,saved,dents,v.spec)
      } else if(key==='body' || d.zones[key] || d.zones.roof && key.startsWith('door')) crease(m,saved,dents,v.spec)
      if(key in d.detached) {
        if(d.time-d.detached[key]<.12 && !d['released'+key]) v.effects?.release(v,m)
        d['released'+key]=true
        m.visible=false
      }
    }
    if(d.zones.roof) {
      const roof=[d.dents.roof]
      for(const key of ['glass','frameGlass','windshield','windowLeft','windowRight']) {
        const mesh=parts[key]
        if(mesh) crease(mesh,remember(view,mesh),roof,v.spec,key.startsWith('window')?mesh.parent:null)
      }
    }
    if(d.zones.roof || dents.some(dent=>dent.crush)) {
      for(const mesh of [parts.trim,parts.engine]) if(mesh) crease(mesh,remember(view,mesh),dents,v.spec)
    }
    if(parts.reverse) for(const pair of sharedLights) filterLights(parts,v,dents,pair)
    // Die Kontrollschilder sitzen vorn am Stossfänger, hinten am Heckblech.
    // Ihre Sichtbarkeit bleibt auch nach dem Zurücksetzen distanzabhängig.
    if(v.spec===CAR) for(const end of ['front','rear']) {
      const plate=parts[end+'Plate']
      if(plate?.parent.visible && d.zones[end+'Bumper'])
        crease(plate,remember(view,plate,false),dents,v.spec,plate.parent)
    }
    for(const dent of dents) if(!dent.roof) scratches(parts,v.spec,dent,false)
    if(d.zones.windshield>=1.4) scratches(parts,v.spec,d.dents.frontCentre??d.last,true,d.crack)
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
