import { Mesh,MeshBasicMaterial,PlaneGeometry } from 'three'
import { WORLD } from './config.js'
import { Batch } from './geometry.js'
import { BERNEGG,local,gardenPool,poolOutline } from './berneggSite.js'
import { poolLevel } from './poolLevel.js'
import { egelseeWater } from './egelseeWater.js'

// Im Blender-Plan liegt das Becken bei Y = 20, in Three.js bei Z = -20.
const {halfWidth:w,halfLength:d,centre}=gardenPool
const lip=.006,level=-.0265,depth=2
const reach=Math.hypot(w,d+centre)

export function berneggPool(x,y) {
  const edge=Math.min(w-Math.abs(x),d-Math.abs(y-centre))
  if(edge>0) return poolLevel(BERNEGG,'Gartenpool',level,depth,edge,lip)
  if(edge>=-.377) return {floor:lip}
}

export function berneggWaterAt(x,z) {
  if(Math.abs(x-BERNEGG.x)>reach || Math.abs(z-BERNEGG.z)>reach) return
  const pool=berneggPool(...local(x,z))
  if(pool?.surface!=null) return pool
}

// Das Becken ist kein Parkplatz und kein freier Ausstiegsort. Der
// Körper und die Kamera der schwimmenden Figur dürfen es durchqueren.
export function addPoolBarrier(bodies) {
  bodies.add(poolOutline,1,level-depth,{vehicleOnly:true})
  // Die Holme schützen, den 64 cm breiten Einstieg dazwischen frei lassen.
  for(const x of [-6,6]) for(const s of [-1,1]) for(const dx of [-.34,.34]) {
    const y=centre+s*5.14
    bodies.box(x+dx-.02,y-.33,x+dx+.02,y+.33,-1.23,.82)
  }
}

function basin(parent) {
  const tiles=new Batch()
  const z=-centre,bottom=level-depth
  tiles.box(0,bottom-.05,z,2*w+.2,.1,2*d+.2,0x62c8ce)
  for(const side of [-1,1]) {
    tiles.box(side*(w+.05),bottom/2,z,.1,-bottom,2*d,0x55b4c1)
    tiles.box(0,bottom/2,z+side*(d+.05),2*w+.2,-bottom,.1,0x55b4c1)
    // Die vier Leitern des Hausmodells enden knapp unter der Wasserlinie.
    for(const x of [-6,6]) {
      for(const dx of [-.34,.34]) tiles.pole(x+dx,-.63,z+side*4.818,.032,1.2,0xd9b777)
      for(const y of [-.18,-.49,-.8,-1.11])
        tiles.limb([x-.34,y,z+side*4.818],[x+.34,y,z+side*4.818],.027,0xd9b777)
    }
  }
  for(let i=-19;i<=19;i++) tiles.box(i*.5,bottom,z,.014,.008,2*d,0x409eaf)
  for(let i=-9;i<=9;i++) tiles.box(0,bottom,z+i*.5,2*w,.009,.014,0x409eaf)
  return tiles.flush(parent,false)
}

export function createBerneggPool(parent) {
  const water=egelseeWater(BERNEGG)
  const distant=new MeshBasicMaterial({color:0x37b9ca})
  const pool=basin(parent)
  pool.name='Gartenpool · Becken'
  const surface=new Mesh(new PlaneGeometry(2*w+.01,2*d+.01),water.material)
  surface.name='Gartenpool · Wasser'
  surface.rotation.x=-Math.PI/2
  surface.position.set(0,level,-centre)
  surface.renderOrder=1
  parent.add(surface)
  return {
    update(x,y,z,dt=0,player={}) {
      pool.visible=x*x+(z+centre)**2<WORLD.medium**2
      surface.material=pool.visible?water.material:distant
      if(pool.visible) water.update(x,z,dt,player)
    },
    dispose() {
      parent.remove(pool,surface)
      pool.geometry.dispose()
      surface.geometry.dispose()
      water.material.dispose()
      distant.dispose()
    }
  }
}
