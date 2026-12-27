import { writeFileSync } from 'node:fs'
import { MeshoptEncoder as encoder } from 'meshoptimizer/encoder'

export async function houseMesh({title,path,streams,raw,scaleFor,reduce,target=group=>group,skipFace,originFor}) {
  await encoder.ready
  const groups=new Map()
  // Die Normale jeder Fläche entsteht im Fragmentshader. So können auch Kanten
  // mit 90 Grad den gemeinsamen Eckpunkt nutzen. Nur Position und Farbe speichern.
  function batch(name) {
    if(!groups.has(name)) {
      const scale=scaleFor(name)
      groups.set(name,{name,scale,verts:[],indices:[]})
    }
    return groups.get(name)
  }

  let offset=0
  for(const [group,name,mat,rgb,n,m] of streams) {
    const p=new Float32Array(raw.buffer,raw.byteOffset+offset,n*3)
    offset+=n*12
    const src=new Uint32Array(raw.buffer,raw.byteOffset+offset,m)
    offset+=m*4
    // Die Duschabtrennung wird leicht getönt. Transparenz und Tiefentest
    // bleiben von den opaken Möbeln getrennt.
    const dst=batch(target(group,mat))
    const ii=reduce(group,name,p,src),lookup=new Map()
    // Optional bereits in Blender berechnete Umgebungshelligkeit je Punkt.
    const perPoint=Array.isArray(rgb[0])
    const color=perPoint?null:rgb.map(v=>Math.min(255,Math.round(v*255)))
    for(let j=0;j<ii.length;j+=3) {
      if(skipFace?.(mat,j)) continue
      const a=ii[j]*3,b=ii[j+1]*3,c=ii[j+2]*3
      const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2]
      const u=p[c]-p[a],v=p[c+1]-p[a+1],w=p[c+2]-p[a+2]
      const X=y*w-z*v,Y=z*u-x*w,Z=x*v-y*u
      const len=Math.hypot(X,Y,Z)
      if(len<1e-10) continue
      for(let k=j;k<j+3;k++) {
        const key=ii[k]
        let index=lookup.get(key)
        if(index===undefined) {
          index=dst.verts.length/6
          lookup.set(key,index)
          dst.verts.push(...p.subarray(3*key,3*key+3),...(color??rgb[key]))
        }
        dst.indices.push(index)
      }
    }
  }
  if(offset!==raw.length) throw Error('Unvollständige Geometriedaten')

  const ext='EXT_meshopt_compression',extensions=[ext,'KHR_mesh_quantization']
  const gltf={asset:{version:'2.0',generator:title+' · Blender'},scene:0,scenes:[{nodes:[]}],
    nodes:[],meshes:[],accessors:[],bufferViews:[],extensionsUsed:extensions,extensionsRequired:extensions,
    buffers:[{byteLength:0},{byteLength:0,extensions:{[ext]:{fallback:true}}}],
    materials:[{doubleSided:true,pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:.8}}]}
  const binary=[]
  const pad=n=>(4-n%4)%4
  function view(data,count,stride,mode) {
    const block=encoder.encodeGltfBuffer(data,count,stride,mode)
    const [packed,decoded]=gltf.buffers
    const result={buffer:1,byteOffset:decoded.byteLength,byteLength:data.length,
      extensions:{[ext]:{buffer:0,byteOffset:packed.byteLength,byteLength:block.length,
        byteStride:stride,count,mode}}}
    if(mode==='ATTRIBUTES') result.byteStride=stride
    binary.push(block,Buffer.alloc(pad(block.length)))
    packed.byteLength+=block.length+pad(block.length)
    decoded.byteLength+=data.length+pad(data.length)
    return gltf.bufferViews.push(result)-1
  }

  for(const {name,verts,indices,scale} of groups.values()) {
    // Ein eigener Nullpunkt pro Gebäudeflügel erhält Millimeter auch
    // bei Anlagen, die länger als der Wertebereich eines Int16 sind.
    const translation=originFor?.(name)
    const idx=Uint32Array.from(indices)
    const [remap,count]=encoder.reorderMesh(idx,true,true)
    const data=Buffer.alloc(12*count)
    const min=[32767,32767,32767],max=[-32768,-32768,-32768]
    for(let i=0;i<count;i++) {
      const j=remap[i]*12
      for(let k=0;k<3;k++) {
        const coord=Math.round((verts[i*6+k]-(translation?.[k]??0))*scale)
        min[k]=Math.min(min[k],coord)
        max[k]=Math.max(max[k],coord)
        data.writeInt16LE(coord,j+2*k)
        data[j+8+k]=verts[i*6+3+k]
      }
    }
    const bufferView=view(data,count,12,'ATTRIBUTES')
    const ix=count<65535?Uint16Array.from(idx):idx
    const indexView=view(Buffer.from(ix.buffer),ix.length,ix.BYTES_PER_ELEMENT,'TRIANGLES')
    const n=gltf.accessors.length
    gltf.accessors.push({bufferView,count,byteOffset:0,componentType:5122,type:'VEC3',min,max},
      {bufferView,count,byteOffset:8,componentType:5121,normalized:true,type:'VEC3'},
      {bufferView:indexView,count:ix.length,componentType:ix.BYTES_PER_ELEMENT===2?5123:5125,type:'SCALAR'})
    const mesh=gltf.meshes.push({name,primitives:[{indices:n+2,material:0,
      attributes:{POSITION:n,COLOR_0:n+1}}]})-1
    gltf.scenes[0].nodes.push(gltf.nodes.push({name,mesh,translation,scale:[1/scale,1/scale,1/scale]})-1)
    console.log(name,count,'Punkte',ix.length/3,'Dreiecke')
  }
  const json=Buffer.from(JSON.stringify(gltf))
  const size=json.length+pad(json.length),total=28+size+gltf.buffers[0].byteLength
  const head=Buffer.from(Uint32Array.of(0x46546c67,2,total,size,0x4e4f534a).buffer)
  const body=Buffer.from(Uint32Array.of(gltf.buffers[0].byteLength,0x004e4942).buffer)
  writeFileSync(path,Buffer.concat([head,json,Buffer.alloc(size-json.length,32),body,...binary]))
  console.log(title,total,'Bytes, entpackt',gltf.buffers[1].byteLength)
}
