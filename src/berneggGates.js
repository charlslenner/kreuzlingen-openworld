import { Vector3 } from 'three'
import { BODY } from './player.js'
import { houseDoors } from './houseDoors.js'

// Halbe Ausdehnung des tatsächlichen Fahrzeugs parallel und quer zum Tor.
function extent(v) {
  const c=Math.abs(Math.cos(v.yaw)),s=Math.abs(Math.sin(v.yaw))
  return [(c*v.width+s*v.length)/2,(s*v.width+c*v.length)/2]
}

function garage({leaf,box}) {
  const gate=leaf('Garagentor',{x:-14.5,z:7.23,y:0,yaw:0},9,3.22,{
    rise:3.22,depth:.10,approach(v) {
      if(Math.abs(v.y)>1) return false
      const [w,d]=extent(v)
      return Math.abs(v.x+10)<4.5+w && Math.abs(v.z-7.23)<d+(v.active?8:.32)
    }
  })
  for(let i=0;i<23;i++) {
    box(gate,4.5,i*.14+.07,0,9,.14,.064,0x36443f)
    box(gate,4.5,i*.14+.012,0,9,.021,.085,0x202a27)
  }
  for(let i=0;i<8;i++) box(gate,.65+i*1.1,2.17,0,.91,.25,.089,0x799597)
  box(gate,4.5,.08,0,9,.088,.11,0xb9995b)
  return {gate}
}

// Die beiden Flügel drehen um die Scharniere des Blender-Modells.
// Das Kollisionsrechteck folgt dem Blatt auch bei teilweise offenem Tor.
function leafPolygon(side,amount) {
  const angle=amount*Math.PI*.52,c=Math.cos(angle),s=Math.sin(angle)
  return [[0,-.065],[4.75,-.065],[4.75,.065],[0,.065]].map(([u,v])=>
    [side*(4.81-u*c+v*s),31-u*s-v*c])
}

export function berneggGates(parent,add,visible,model) {
  const shutter=houseDoors(parent,add,visible,'Bernegg',new Vector3(-10,1.6,7.23),garage,6)
  let amount=0,wait=0
  const releases=[]
  function clear() {
    for(const release of releases) release()
    releases.length=0
  }
  function place(value) {
    clear()
    amount=value
    model.gate(value)
    for(const side of [-1,1]) releases.push(add(leafPolygon(side,value),3.32,-.2))
  }
  function reset(state) {
    shutter.reset(state?.shutter)
    wait=state?.wait??0
    place(state?.amount??0)
  }
  reset()
  function update(dt,p,vehicles) {
    const changed=shutter.update(dt,p,vehicles)
    const request=p && Math.abs(p.x)<6 && p.z>19 && p.z<38 ||
      vehicles.some(v=>{
        const [w,d]=extent(v)
        return Math.abs(v.x)<5.4+w && v.z+d>(v.active?14:25) && v.z-d<(v.active?44:32)
      })
    wait=request?2.5:Math.max(0,wait-dt)
    const next=wait>0?Math.min(1,amount+dt/1.16):Math.max(0,amount-dt/1.16)
    // Die Abfrage zum Schliessen umfasst den ganzen Schwenkraum. Beim
    // Öffnen auch seitlich eintretende Personen und parkierte Wagen schützen.
    if(next>amount) {
      const angle=next*Math.PI*.52,c=Math.cos(angle),s=Math.sin(angle)
      function blocked(v,w,d) {
        const x=4.81-Math.abs(v.x),z=31-v.z
        const edge=Math.min(4.75,Math.max(0,x*c+z*s))
        return Math.abs(x-c*edge)<w+.09 && Math.abs(z-s*edge)<d+.09
      }
      if(p && blocked(p,BODY,BODY) || vehicles.some(v=>blocked(v,...extent(v)))) return changed
    }
    if(next!==amount) {
      place(next)
      return true
    }
    return changed || !request && wait>0
  }
  return {action:shutter.action,update,reset,save:()=>({shutter:shutter.save(),amount,wait}),
    dispose(){clear();shutter.dispose()}}
}
