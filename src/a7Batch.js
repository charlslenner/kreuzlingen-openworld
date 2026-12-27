import { BufferAttribute, BufferGeometry, DataUtils, Float16BufferAttribute } from 'three'
import { Batch } from './geometry.js'

// Alle A7-Netze behalten die volle Lagegenauigkeit. Die Richtung der
// Flächennormalen braucht nur acht Bit je Achse. Halbpräzision erhält
// auch die hellen Leuchtfelder oberhalb des üblichen Farbbereichs.
export class A7Batch extends Batch {
  indexGround=true

  buffers() {
    const g=new BufferGeometry()
    const {positions,normals,colors,groundVertices,groundIndices}=this
    const count=positions.length/3
    g.setAttribute('position',new BufferAttribute(new Float32Array(positions),3))
    const normal=new Int8Array(normals.length)
    const color=new Float16BufferAttribute(colors.length,3)
    for(let i=0;i<normals.length;i++) {
      normal[i]=Math.round(normals[i]*127)
      color.array[i]=i>=3&&colors[i]===colors[i-3]?color.array[i-3]:DataUtils.toHalfFloat(colors[i])
    }
    g.setAttribute('normal',new BufferAttribute(normal,3,true))
    g.setAttribute('color',color)
    if(groundVertices) {
      const Index=count<65535?Uint16Array:Uint32Array
      const indices=new Index(groundIndices.length+count-groundVertices)
      indices.set(groundIndices)
      for(let i=groundVertices,j=groundIndices.length;i<count;i++) indices[j++]=i
      g.setIndex(new BufferAttribute(indices,1))
      this.groundVertices=0
      this.groundIndices=null
    }
    return g
  }
}
