import { MeshoptEncoder } from 'meshoptimizer/encoder'

export async function compressVehicle(data) {
  // Blender exportiert pro Teil Positionen, Normalen, Farben und einen Index.
  // Der Exponentialfilter begrenzt die Mantisse. 17 Bit halten bei der längsten
  // Karosserie den Positionsfehler deutlich unter einem Zehntelmillimeter.
  const jsonSize=data.readUInt32LE(12)
  const gltf=JSON.parse(data.toString('utf8',20,20+jsonSize))
  const binary=data.subarray(28+jsonSize),stream=[]
  const ext='EXT_meshopt_compression'
  gltf.extensionsUsed=[...(gltf.extensionsUsed??[]),ext]
  gltf.extensionsRequired=[...(gltf.extensionsRequired??[]),ext]
  gltf.buffers=[{byteLength:0},{byteLength:binary.length,extensions:{[ext]:{fallback:true}}}]
  await MeshoptEncoder.ready
  for(const [id,view] of gltf.bufferViews.entries()) {
    const acc=gltf.accessors.find(a=>a.bufferView===id)
    const {count}=acc,stride=view.byteLength/count
    const mode=acc.type==='SCALAR'?'TRIANGLES':'ATTRIBUTES'
    let src=binary.subarray(view.byteOffset,view.byteOffset+view.byteLength)
    if(!Number.isInteger(stride) || acc.byteOffset>0) throw new Error('Unerwartetes Attributformat')
    let filter='NONE'
    if(stride===12 && acc.componentType===5126) {
      filter='EXPONENTIAL'
      const values=new Float32Array(src.buffer,src.byteOffset,src.length/4)
      src=MeshoptEncoder.encodeFilterExp(values,count,stride,acc.max?17:11,'SharedComponent')
    }
    const compressed=MeshoptEncoder.encodeGltfBuffer(src,count,stride,mode)
    view.buffer=1
    view.extensions={[ext]:{buffer:0,filter,byteOffset:gltf.buffers[0].byteLength,
      byteLength:compressed.length,byteStride:stride,count,mode}}
    const pad=(4-compressed.length%4)%4
    stream.push(compressed,Buffer.alloc(pad))
    gltf.buffers[0].byteLength+=compressed.length+pad
  }
  const json=Buffer.from(JSON.stringify(gltf))
  const size=(json.length+3)&~3
  const total=28+size+gltf.buffers[0].byteLength
  const head=Buffer.from(Uint32Array.of(0x46546c67,2,total,size,0x4e4f534a).buffer)
  const body=Buffer.from(Uint32Array.of(gltf.buffers[0].byteLength,0x004e4942).buffer)
  return Buffer.concat([head,json,Buffer.alloc(size-json.length,32),body,...stream])
}
