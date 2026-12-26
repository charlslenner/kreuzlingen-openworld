import { houseLift } from './houseLift.js'
import * as T from 'three'
import { landings, names, ceilings } from './doldenLevels.js'

// Nur die geöffnete Haltestelle gibt den Durchgang zur Kabine frei.
// Während der Fahrt sind die Schachttüren sämtlicher Ebenen verriegelt.
export function createDoldenLift(parent,add) {
  const group=new T.Group()
  group.name='Personenlift'
  parent.add(group)
  const cube=new T.BoxGeometry()
  const material=new T.MeshLambertMaterial()
  const parts=[],panels=[],closed=[],release=[]
  const steel=0xaea99d,bright=0xe2e0d9,black=0x37393a,bronze=0xb4874d
  function box(x,y,z,w,h,d,c,moving=false) {
    parts.push({x,y,z,w,h,d,c,moving})
    return parts.length-1
  }
  const passage=[[1.95,-2.08],[2.03,-2.08],[2.03,-1.17],[1.95,-1.17]]
  for(const [i,h] of landings.entries()) {
    for(const z of [-2.076,-1.17]) box(2.037,h+1.04,z,.25,2.08,.06,steel)
    box(2.037,h+2.102,-1.623,.25,.057,.965,steel)
    const top=ceilings[i]
    box(2.037,(h+2.13+top)/2,-1.623,.25,top-h-2.13,.964,bright)
    box(2.07,h+.005,-1.623,.34,.016,.876,steel)
    box(1.898,h+1.12,-2.264,.043,.28,.104,black)
    box(1.867,h+1.08,-2.264,.025,.045,.045,bronze)
    box(1.902,h+2.211,-1.633,.039,.096,.24,black)
    for(let j=0;j<5;j++) box(1.88,h+2.211,-1.718+.041*j,.01,.048,.019,j===i?0xffcf7e:steel)
    panels.push([-1,1].map(sign=>box(1.983,h+1.05,-1.623+sign*.211,.065,2.064,.42,steel)))
    release.push(add(passage,top,h+2.08))
  }
  box(2.995,-.043,-1.805,1.67,.099,1.448,black,true)
  box(2.995,2.215,-1.805,1.67,.08,1.448,steel,true)
  box(2.96,2.167,-1.805,1.12,.022,.81,0xfff8dc,true)
  for(const z of [-1.126,-2.487]) box(3.0,1.09,z,1.61,2.19,.062,bright,true)
  box(3.802,1.09,-1.805,.055,2.19,1.38,steel,true)
  box(2.188,1.09,-2.275,.059,2.19,.448,steel,true)
  box(3.722,.94,-1.805,.04,.043,1.23,bronze,true)
  box(3.76,1.38,-1.38,.054,.46,.145,black,true)
  for(let i=0;i<5;i++) box(3.723,1.237+i*.073,-1.38,.025,.035,.065,bronze,true)
  // Innenflächen und Türlaibungen bleiben über alle Stockwerke geschlossen.
  for(const [x,z,u,v] of [[3.785,-2.6,3.975,-1.006],[2.15,-2.6,3.82,-2.46],
    [2.15,-1.16,3.82,-1.006],[1.92,-2.59,2.22,-2.051],[1.92,-1.195,2.22,-1.015]]) {
    release.push(add([[x,z],[u,z],[u,v],[x,v]],10.975,-3.32))
  }
  const mesh=new T.InstancedMesh(cube,material,parts.length)
  mesh.name='Schachtabschlüsse, Kabine und Bedienfeld'
  mesh.frustumCulled=false
  group.add(mesh)
  const matrix=new T.Matrix4()
  parts.forEach((p,i)=>mesh.setColorAt(i,new T.Color(p.c)))
  function render(stop,phase,open,height) {
    for(const [i,h] of landings.entries()) {
      const free=i===stop && phase==='idle'
      if(free && closed[i]) { closed[i]();closed[i]=null }
      if(!free && !closed[i]) closed[i]=add(passage,h+2.082,h-.083)
      const slide=i===stop?open*.435:0
      for(const [j,index] of panels[i].entries()) parts[index].z=-1.623+(j?1:-1)*(.211+slide)
    }
    parts.forEach(({x,y,z,w,h,d,moving},i)=>{
      matrix.makeScale(w,h,d).setPosition(x,y+(moving?height:0),z)
      mesh.setMatrixAt(i,matrix)
    })
    mesh.instanceMatrix.needsUpdate=true
  }
  const inside=(p,height)=>p && p.x>2.34 && p.x<3.78 && p.z< -1.15 && p.z> -2.48 &&
    Math.abs(p.y-height)<.13
  return houseLift({landings,names,render,inside,
    atLanding:p=>p.x>=.28 && p.x<=1.95 && p.z>=-2.56 && p.z<=-.94,
    dispose() {
      for(const remove of [...closed,...release]) remove?.()
      group.removeFromParent()
      mesh.dispose()
      cube.dispose()
      material.dispose()
    }
  })
}
