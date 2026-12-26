import { BoxGeometry, Color, InstancedMesh, Matrix4, MeshLambertMaterial } from 'three'
import { names, landings } from './haldenLevels.js'
import { houseLift } from './houseLift.js'

// Bei der Dachwohnung liegt der Austritt im Osten. Die drei anderen
// Schachttüren öffnen nach Norden zum gemeinsamen Treppenhaus.
export function createHaldenLift(parent,add) {
  const parts=[],closed=[]
  function box(x,t,y,w,d,h,color,move=false) {
    const part={x,z:-t,y,w,d,h,color,move}
    parts.push(part)
    return part
  }
  const steel=0xadaeb0,light=0xe7e6df,dark=0x494b4c
  box(15.90,5.815,-.06,1.38,1.49,.128,dark,true)
  box(15.90,5.815,2.325,1.38,1.49,.11,steel,true)
  box(15.90,5.775,2.258,1.02,.45,.02,0xfff8df,true)
  box(15.22,5.815,1.135,.03,1.45,2.27,light,true)
  box(15.90,5.09,1.135,1.38,.03,2.27,light,true)
  box(15.90,5.18,.96,1.12,.035,.035,steel,true)
  box(15.48,5.114,1.24,.16,.024,.48,dark,true)
  for(let i=0;i<4;i++) box(15.48,5.14,1.12+.081*i,.059,.028,.052,0xf3cd84,true)
  // Unbewegliche Zargen, Bedienfelder und Anzeigen sind Teil des GLB.
  const panels=landings.map((y,i)=>[-1,1].map(sign=>i===3?
    box(16.811,5.8+sign*.2275,y+1.037,.044,.45,2.06,steel):
    box(15.74+sign*.2275,6.761,y+1.037,.45,.044,2.06,steel)))
  const mesh=new InstancedMesh(new BoxGeometry(),new MeshLambertMaterial(),parts.length)
  mesh.name='Haldenstrasse 7 · Liftkabine und Türen'
  mesh.frustumCulled=false
  parts.forEach(({color},i)=>mesh.setColorAt(i,new Color(color)))
  parent.add(mesh)
  const matrix=new Matrix4()
  function render(stop,phase,open,height) {
    landings.forEach((h,i)=>{
      const pass=i===stop && phase==='idle'
      if(pass && closed[i]) { closed[i]();closed[i]=null }
      if(!pass && !closed[i]) {
        const ring=i===3?[[16.75,-6.26],[16.85,-6.26],[16.85,-5.34],[16.75,-5.34]]:
          [[15.28,-6.8],[16.20,-6.8],[16.20,-6.7],[15.28,-6.7]]
        closed[i]=add(ring,h+2.08,h-.02)
      }
      const slide=.2275+(i===stop ? .45*open : 0)
      for(const [j,p] of panels[i].entries()) {
        if(i===3) p.z=-5.8+(j?1:-1)*slide
        else p.x=15.74+(j?1:-1)*slide
      }
    })
    parts.forEach(({x,y,z,w,h,d,move},i)=>{
      mesh.setMatrixAt(i,matrix.makeScale(w,h,d).setPosition(x,move?y+height:y,z))
    })
    mesh.instanceMatrix.needsUpdate=true
  }
  return houseLift({render,names,landings,
    inside:(p,h)=>p && Math.abs(p.y-h)<.12 && p.x>15.15 && p.x<16.43 && p.z< -5 && p.z> -6.38,
    atLanding:p=>p.y>5?p.x>=16.8 && p.x<=18.25 && p.z>=-6.59 && p.z<=-5.03:
      p.z>=-8.07 && p.z<=-6.75 && p.x>=14.96 && p.x<=16.56,
    dispose() {
      for(const remove of closed) remove?.()
      mesh.removeFromParent()
      mesh.dispose()
      mesh.geometry.dispose()
      mesh.material.dispose()
    }
  })
}
