import * as T from 'three'
import { fadeSunShadows } from './shadowFade.js'

const cube = new T.BoxGeometry().toNonIndexed()
const facade = new T.PlaneGeometry().toNonIndexed()
const oval = new T.DodecahedronGeometry(1,0)
const pole = new T.CylinderGeometry(.5,.5,1,8).toNonIndexed()
const limb = new T.CylinderGeometry(.48,1,1,7,1,true).toNonIndexed().rotateZ(-Math.PI/2)
limb.computeVertexNormals()
const matrix = new T.Matrix4(), normal = new T.Matrix3(), v = new T.Vector3()
const rgb = new T.Color()
const rotation = new T.Euler(), ab = new T.Vector3(), ac = new T.Vector3()

// Bake static transforms and colours. Group by district to keep frustum culling.
export class Batch {
  positions = []
  normals = []
  colors = []
  plants = []

  plant(x,y,z,w,h,d,color,yaw=0,kind='shrub') {
    this.plants.push({x,y,z,w,h,d,color,yaw,kind,datum:this.datum,start:this.positions.length})
  }

  hedge(...args) {
    const start=this.positions.length
    this.box(...args)
    this.hedgeFrom?.(start)
  }

  // Aussenanlagen im selben Zeichenaufruf wie das Haus, aber mit
  // eigenem Höhenbezug. Die Bereiche folgen der Zeichenreihenfolge.
  groundFrom(start,tread) {
    for(let i=this.plants.length-1;i>=0&&this.plants[i].start>=start;i--)
      this.plants[i].datum=undefined
    if(this.positions.length>start) {
      this.groundRanges??=[]
      this.groundRanges.push({start,end:this.positions.length,tread})
    }
  }

  shape(g,x,y,z,w,h,d,color,angle=0,tilt=0) {
    matrix.makeRotationFromEuler(rotation.set(0,angle,tilt,'YXZ'))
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
  triangles(points,indices,color,reverse=false) {
    rgb.set(color)
    for(let i=0;i<indices.length;i+=3) {
      const a=points[indices[i]],b=points[indices[i+(reverse?2:1)]],c=points[indices[i+(reverse?1:2)]]
      ab.set(b[0]-a[0],b[1]-a[1],b[2]-a[2])
      ac.set(c[0]-a[0],c[1]-a[1],c[2]-a[2])
      ab.cross(ac)
      if(ab.lengthSq()<1e-9) continue
      ab.normalize()
      this.positions.push(a[0],a[1],a[2],b[0],b[1],b[2],c[0],c[1],c[2])
      for(let j=0;j<3;j++) {
        this.normals.push(ab.x,ab.y,ab.z)
        this.colors.push(rgb.r,rgb.g,rgb.b)
      }
    }
  }
  face(x,y,z,w,h,color,angle) { this.shape(facade,x,y,z,w,h,1,color,angle) }
  oval(...args) { this.shape(oval,...args) }
  limb([x,y,z],[u,v,t],r,color) {
    const run=Math.hypot(u-x,t-z)
    this.shape(limb,(x+u)/2,(y+v)/2,(z+t)/2,Math.hypot(run,v-y),r,r,color,
      -Math.atan2(t-z,u-x),Math.atan2(v-y,run))
  }
  pole(x,y,z,r,h,color) { this.shape(pole,x,y,z,r*2,h,r*2,color) }

  strip({x,z,ux,uz,length,width,color,y=-.004}) {
    rgb.set(color)
    const dx=ux*length/2,dz=uz*length/2,ox=uz*width/2,oz=-ux*width/2
    this.positions.push(
      x-dx-ox,y,z-dz-oz, x+dx-ox,y,z+dz-oz, x-dx+ox,y,z-dz+oz,
      x-dx+ox,y,z-dz+oz, x+dx-ox,y,z+dz-oz, x+dx+ox,y,z+dz+oz
    )
    for(let i=0;i<6;i++) {
      this.normals.push(0,1,0)
      this.colors.push(rgb.r,rgb.g,rgb.b)
    }
  }

  wall(a,b,y,h,d,color) {
    const dx=b[0]-a[0], dz=b[1]-a[1]
    this.box((a[0]+b[0])/2,y,(a[1]+b[1])/2,Math.hypot(dx,dz)+.01,h,d,color,-Math.atan2(dz,dx))
  }

  // Flat-sided footprint, without bevels or hidden bottom faces. This avoids
  // constructing a full ExtrudeGeometry for each streamed building.
  prism(p,base,top,wall,roof) {
    const outline=p.map(([x,z])=>new T.Vector2(x,z))
    const sign=T.ShapeUtils.isClockWise(outline) ? -1 : 1
    rgb.set(wall)
    for(let i=0;i<p.length;i++) {
      const [x,z]=p[i], [u,v]=p[(i+1)%p.length]
      const norm=sign/(Math.hypot(u-x,v-z)||1)
      if(sign>0) this.positions.push(x,base,z,x,top,z,u,base,v,u,base,v,x,top,z,u,top,v)
      else this.positions.push(u,base,v,x,top,z,x,base,z,u,top,v,x,top,z,u,base,v)
      for(let k=0;k<6;k++) {
        this.normals.push((v-z)*norm,0,(x-u)*norm)
        this.colors.push(rgb.r,rgb.g,rgb.b)
      }
    }
    rgb.set(roof)
    for(const triangle of T.ShapeUtils.triangulateShape(outline,[])) {
      for(let j=2;j>=0;j--) {
        const [x,z]=p[triangle[j]]
        this.positions.push(x,top,z)
        this.normals.push(0,1,0)
        this.colors.push(rgb.r,rgb.g,rgb.b)
      }
    }
  }

  slab(p,y,h,color) {
    const shape = new T.Shape(p.map(([x,z])=>new T.Vector2(x,-z)))
    const g = new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false}).rotateX(-Math.PI/2)
    this.shape(g,0,y,0,1,1,1,color)
    g.dispose()
  }
  buffers() {
    const g = new T.BufferGeometry()
    for (const [name,array] of [['position',this.positions],['normal',this.normals],['color',this.colors]])
      g.setAttribute(name,new T.Float32BufferAttribute(array,3))
    return g
  }
  flush(scene, cast=true, material=paint) {
    if (!this.positions.length) return
    const g=this.buffers()
    const mesh = new T.Mesh(g,material)
    mesh.castShadow=cast
    mesh.receiveShadow=true
    scene.add(mesh)
    this.positions=[]; this.normals=[]; this.colors=[]
    return mesh
  }
}
const paint = new T.MeshLambertMaterial({vertexColors:true})
paint.onBeforeCompile=fadeSunShadows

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
