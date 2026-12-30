import { Matrix4, Mesh, MeshLambertMaterial } from 'three'
import { Batch } from './geometry.js'

// Abstand vom Griff zum Trinkrand und dessen Radius, in Metern.
export const drinks={
  can:{top:.066,rim:.030},
  bottle:{top:.119,rim:.014},
  cup:{top:.075,rim:.041}
}

const material=new MeshLambertMaterial({vertexColors:true,flatShading:true})
const shapes=new Map(),held=new WeakMap(),scale=new Matrix4()
const white=0xfff4da,silver=0xc9d1d5,teal=0x269598

// Vier gemeinsam genutzte Geometrien. Nullpunkt ist jeweils die Griffmitte.
function shape(type) {
  if(shapes.has(type)) return shapes.get(type)
  const b=new Batch()
  if(type==='bag') {
    b.box(0,-.197,0,.132,.248,.232,0xc48d53)
    b.box(0,-.076,0,.136,.025,.234,0xeaba7e)
    b.box(0,-.063,0,.112,.003,.214,0x865735)
    b.box(0,-.237,0,.134,.043,.234,teal)
    for(const side of [-1,1]) {
      const x=side*.022
      for(const z of [-.042,.042]) b.box(x,-.035,z,.008,.076,.012,white)
      b.box(x,0,0,.008,.01,.095,white)
    }
  } else if(type==='cup') {
    b.pole(0,-.043,0,.031,.054,white)
    b.pole(0,.017,0,.036,.073,0xc85826)
    b.pole(0,.059,0,.038,.013,white)
    b.pole(0,.07,0,.041,.01,0x413131)
  } else if(type==='bottle') {
    b.pole(0,-.013,0,.034,.161,0x74bfdb)
    b.pole(0,-.012,0,.035,.073,teal)
    b.pole(0,.025,0,.035,.008,white)
    b.pole(0,.075,0,.026,.02,0x74bfdb)
    b.pole(0,.094,0,.015,.019,0x74bfdb)
    b.pole(0,.111,0,.014,.016,0x214567)
  } else {
    b.pole(0,0,0,.033,.123,0xf29924)
    b.pole(0,.024,0,.0336,.012,white)
    b.pole(0,-.037,0,.0336,.019,0xd65428)
    for(const y of [-.063,.063]) b.pole(0,y,0,.03,.006,silver)
    b.box(0,.066,0,.011,.001,.023,0x646f74)
  }
  const geometry=b.buffers()
  shapes.set(type,geometry)
  return geometry
}

export function releaseProp(root) {
  const mesh=held.get(root)
  if(!mesh) return
  mesh.removeFromParent()
  held.delete(root)
}

// Die Finger können ihr Ziel bei gestrecktem Arm verfehlen. Massgebend
// ist deshalb stets die endgültige Handposition, auch beim Detailwechsel.
export function holdProp(root,type,grip,tilt,width=1,height=1) {
  let mesh=held.get(root)
  if(!mesh) {
    mesh=new Mesh(shape(type),material)
    mesh.matrixAutoUpdate=false
    mesh.name='Einkauf'
    root.add(mesh)
    held.set(root,mesh)
  }
  mesh.geometry=shape(type)
  mesh.matrix.makeRotationX(-tilt).premultiply(scale.makeScale(1/width,1/height,1)).setPosition(grip)
  mesh.matrixWorldNeedsUpdate=true
}
