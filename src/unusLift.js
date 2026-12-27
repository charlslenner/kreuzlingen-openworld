import { BoxGeometry, Color, InstancedMesh, Matrix4, MeshLambertMaterial } from 'three'
import { houseLift } from './houseLift.js'
import { landings, names } from './unusPlan.js'

// Die Laibung am südlichen Podest, die Schachtwände und die Stürze
// folgen dem Blender-Grundriss. Innen zählt die lichte Breite der Kabine.
export function shaftWalls(rect) {
  for(const wall of [[24.76,11.68,24.94,12.43],[22.77,12.43,24.94,12.69],
    [22.77,14.22,24.94,14.5],[24.65,12.69,24.94,14.22],
    [22.77,12.69,23.03,12.91],[22.77,14,23.03,14.22]])
    rect(...wall,landings[0],8.41)
  for(const [i,y] of landings.entries())
    rect(22.77,12.91,22.93,14,y+2.12,landings[i+1]??8.41)
}

export function createUnusLift(parent,add) {
  const parts=[],closed=[]
  const steel=0xb5b9ba,light=0xece8de,dark=0x434a50,warm=0xfff0d8
  function box(x,t,y,w,d,h,color,moving=true) {
    const part={x,t,y,w,d,h,color,moving}
    parts.push(part)
    return part
  }
  const centre=13.455
  box(23.82,centre,-.044,1.78,1.62,.096,dark)
  box(23.82,centre,2.28,1.78,1.62,.08,steel)
  box(23.82,centre,2.23,1.22,.64,.02,warm)
  for(const side of [-1,1]) {
    box(23.82,centre+side*.79,1.12,1.78,.05,2.24,light)
    box(23.01,centre+side*.655,1.12,.04,.22,2.24,steel)
  }
  box(23.01,centre,2.18,.04,1.09,.12,steel)
  box(24.68,centre,1.12,.06,1.53,2.24,light)
  box(24.58,centre,.98,.04,1.42,.04,steel)
  box(24.63,12.96,1.29,.04,.16,.48,dark)
  for(const i of landings.keys()) box(24.60,12.96,1.165+.083*i,.025,.057,.048,warm)

  // Das innere Türpaar fährt mit. Die Schachttüren bleiben am Geschoss.
  const cabin=[-1,1].map(()=>box(22.968,centre,1.06,.04,.54,2.11,steel))
  const doors=landings.map(y=>[-1,1].map(()=>box(22.83,centre,y+1.064,.04,.54,2.106,steel,false)))
  const mesh=new InstancedMesh(new BoxGeometry(),new MeshLambertMaterial(),parts.length)
  mesh.name='Schützenstrasse 34 · Liftkabine und Schachttüren'
  mesh.frustumCulled=false
  parts.forEach(({color},i)=>mesh.setColorAt(i,new Color(color)))
  parent.add(mesh)
  const matrix=new Matrix4()
  const passage=[[22.81,-14],[22.85,-14],[22.85,-12.91],[22.81,-12.91]]
  const footprint=[[22.93,-14.22],[24.65,-14.22],[24.65,-12.69],[22.93,-12.69]]
  let lastHeight,roof,floor
  function render(stop,phase,open,height) {
    for(const [i,y] of landings.entries()) {
      if(i===stop && phase==='idle') {
        closed[i]?.()
        closed[i]=null
      } else closed[i]??=add(passage,y+2.12,y-.02)
      // Die hinter der Laibung liegende Hälfte verschwindet in der
      // Mauertasche, ohne aussen durch die schmale Schachtwand zu ragen.
      const width=.54*(i===stop?1-open:1)
      for(const [j,panel] of doors[i].entries()) {
        panel.d=width
        panel.t=centre+(j?1:-1)*(.5425-width/2)
        if(i===stop) {
          cabin[j].d=width
          cabin[j].t=panel.t
        }
      }
    }
    // Auch zwischen den Halten bleibt die Kamera innerhalb der Kabine.
    if(height!==lastHeight) {
      roof?.()
      floor?.()
      roof=add(footprint,height+2.32,height+2.24)
      floor=add(footprint,height-.01,height-.09)
      lastHeight=height
    }
    parts.forEach(({x,t,y,w,d,h,moving},i)=>{
      mesh.setMatrixAt(i,matrix.makeScale(w,h,d).setPosition(x,moving?height+y:y,-t))
    })
    mesh.instanceMatrix.needsUpdate=true
  }
  return houseLift({landings,names,render,
    inside:(p,h)=>p && Math.abs(p.y-h)<.13 && p.x>23.31 && p.x<24.65 && p.z< -12.69 && p.z> -14.22,
    atLanding:p=>p.x>=21.25 && p.x<=22.77 && p.z>=-14.34 && p.z<=-12.48,
    dispose() {
      roof?.()
      floor?.()
      for(const remove of closed) remove?.()
      mesh.removeFromParent()
      mesh.dispose()
      mesh.geometry.dispose()
      mesh.material.dispose()
    }
  })
}
