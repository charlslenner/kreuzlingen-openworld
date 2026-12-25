// Die gleichen Kanten dienen der sichtbaren Mauer und dem Reifenprofil.
// Kleine Zellen werden mit dem Abschnitt registriert, unabhängig vom LOD.
// Für Fusswege, Kamera und Navigation bleiben die alten Hindernisse gültig.
const key=(x,z)=>Math.floor(x/8)*1024+Math.floor(z/8)

export function tyreEdge(owner,a,b,y,h,w) {
  const [x,z]=a,[u,v]=b
  const l=Math.hypot(u-x,v-z)
  if(l>0) {
    const edge={x,z,dx:(u-x)/l,dz:(v-z)/l,l,top:y+h/2,half:w/2}
    for(let i=Math.floor((Math.min(x,u)-1)/8);i<=Math.floor((Math.max(x,u)+1)/8);i++)
      for(let j=Math.floor((Math.min(z,v)-1)/8);j<=Math.floor((Math.max(z,v)+1)/8);j++) {
        const cell=owner(i*8+4,j*8+4)
        const tiles=cell.kerbs??=new Map(),id=i*1024+j
        if(!tiles.has(id)) tiles.set(id,[])
        tiles.get(id).push(edge)
      }
  }
  return [a,b,y,h,w]
}

export function registerKerbs(world,tiles) {
  const active=world.kerbs??=new Map()
  for(const [id,edges] of tiles) active.set(id,edges)
  return ()=>{
    for(const id of tiles.keys()) active.delete(id)
  }
}

export function kerbProfile(world,x,z,radius) {
  const edges=world.kerbs?.get(key(x,z))
  if(!edges) return 0
  let height=0
  for(const e of edges) {
    if(e.top<=height) continue
    const dx=x-e.x,dz=z-e.z
    const along=dx*e.dx+dz*e.dz
    const gap=Math.max(-along,along-e.l,0)
    if(gap>=radius) continue
    const lateral=Math.max(0,Math.abs(dx*e.dz-dz*e.dx)-e.half)
    const distance=gap*gap+lateral*lateral
    if(distance<radius**2) height=Math.max(height,e.top+Math.sqrt(radius**2-distance)-radius)
  }
  return height
}
