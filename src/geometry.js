import * as T from 'three'

const cube = new T.BoxGeometry().toNonIndexed()
const facade = new T.PlaneGeometry().toNonIndexed()
const leaf = new T.DodecahedronGeometry(1,0)
const pole = new T.CylinderGeometry(.5,.5,1,8).toNonIndexed()
const matrix = new T.Matrix4(), normal = new T.Matrix3(), v = new T.Vector3()
const rgb = new T.Color()

// Bake static transforms and colours. Group by district to keep frustum culling.
export class Batch {
  positions = []
  normals = []
  colors = []

  shape(g,x,y,z,w,h,d,color,angle=0,tilt=0) {
    matrix.makeRotationFromEuler(new T.Euler(0,angle,tilt,'YXZ'))
    matrix.scale(v.set(w,h,d)).setPosition(x,y,z)
    normal.getNormalMatrix(matrix)
    const a = g.attributes
    rgb.set(color)
    for (let i=0;i<a.position.count;i++) {
      v.fromBufferAttribute(a.position,i).applyMatrix4(matrix)
      this.positions.push(v.x,v.y,v.z)
      v.fromBufferAttribute(a.normal,i).applyNormalMatrix(normal)
      this.normals.push(v.x,v.y,v.z)
      this.colors.push(rgb.r,rgb.g,rgb.b)
    }
  }
  box(...args) { this.shape(cube,...args) }
  face(x,y,z,w,h,color,angle) { this.shape(facade,x,y,z,w,h,1,color,angle) }
  bush(...args) { this.shape(leaf,...args) }
  pole(x,y,z,r,h,color) { this.shape(pole,x,y,z,r*2,h,r*2,color) }

  wall(a,b,y,h,d,color) {
    const dx=b[0]-a[0], dz=b[1]-a[1]
    this.box((a[0]+b[0])/2,y,(a[1]+b[1])/2,Math.hypot(dx,dz)+.01,h,d,color,-Math.atan2(dz,dx))
  }

  slab(p,y,h,color) {
    const shape = new T.Shape(p.map(([x,z])=>new T.Vector2(x,-z)))
    const g = new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false}).rotateX(-Math.PI/2)
    this.shape(g,0,y,0,1,1,1,color)
    g.dispose()
  }
  flush(scene, cast=true) {
    if (!this.positions.length) return
    const g = new T.BufferGeometry()
    for (const [name,array] of [['position',this.positions],['normal',this.normals],['color',this.colors]])
      g.setAttribute(name,new T.Float32BufferAttribute(array,3))
    const mesh = new T.Mesh(g,paint)
    mesh.castShadow=cast
    mesh.receiveShadow=true
    scene.add(mesh)
    this.positions=[]; this.normals=[]; this.colors=[]
  }
}
const paint = new T.MeshLambertMaterial({vertexColors:true})

export function canvasTexture(width,height,draw) {
  const canvas = document.createElement('canvas')
  canvas.width=width
  canvas.height=height
  draw(canvas.getContext('2d'))
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy=4
  return map
}

export function panel(scene,x,y,z,width,height,map,angle=0,opacity=1) {
  const mat = new T.MeshBasicMaterial({ map, transparent:opacity<1, opacity, depthWrite:opacity===1 })
  const mesh = new T.Mesh(new T.PlaneGeometry(width,height),mat)
  mesh.position.set(x,y,z)
  mesh.rotation.y=angle
  scene.add(mesh)
  return mesh
}

export function randomSequence(seed) {
  return () => {
    seed = Math.imul(seed,1664525)+1013904223 | 0
    return (seed>>>0)/4294967296
  }
}
