// node scripts/thurbo.mjs [blender.exe] [Pfad zur freigegebenen Thurbo.blend]
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { MeshoptEncoder } from 'meshoptimizer/encoder'

const dir='.tools/thurbo-export'
mkdirSync(dir,{recursive:true})
const [command='blender',source='.tools/Thurbo/Thurbo.blend']=process.argv.slice(2)
execFileSync(command,['--background','--factory-startup','--disable-autoexec',source,
  '--python-exit-code','1','--python','scripts/thurbo.py'],{stdio:'inherit',windowsHide:true})

const ext='EXT_meshopt_compression'
const gltf={
  asset:{version:'2.0',generator:'Kreuzlingen • Blender / meshoptimizer'},
  scenes:[{nodes:[]}],scene:0,meshes:[],nodes:[],bufferViews:[],accessors:[],
  extensionsUsed:[ext],extensionsRequired:[ext],
  buffers:[{byteLength:0},{byteLength:0,extensions:{[ext]:{fallback:true}}}],
  materials:[false,true].map(glass=>({
    doubleSided:true,alphaMode:glass?'BLEND':'OPAQUE',
    pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:1,baseColorFactor:[1,1,1,glass?.44:1]}
  }))
}
const stream=[]
const align=n=>(n+3)&~3
await MeshoptEncoder.ready
function attribute(data,type,componentType,count,filter,params={}) {
  const [packed,raw]=gltf.buffers,stride=data.byteLength/count
  const mode=type==='SCALAR'?'TRIANGLES':'ATTRIBUTES'
  const bytes=filter==='EXPONENTIAL'
    ?MeshoptEncoder.encodeFilterExp(data,count,stride,params.min?20:10,'SharedComponent')
    :new Uint8Array(data.buffer,data.byteOffset,data.byteLength)
  const compressed=MeshoptEncoder.encodeGltfBuffer(bytes,count,stride,mode)
  const bufferView=gltf.bufferViews.push({
    buffer:1,byteOffset:raw.byteLength,byteLength:data.byteLength,
    extensions:{[ext]:{buffer:0,byteOffset:packed.byteLength,byteLength:compressed.length,
      byteStride:stride,count,mode,filter}}
  })-1
  raw.byteLength+=align(data.byteLength)
  packed.byteLength+=align(compressed.length)
  stream.push(compressed,Buffer.alloc(align(compressed.length)-compressed.length))
  return gltf.accessors.push({bufferView,type,componentType,count,...params})-1
}
const data=JSON.parse(readFileSync(dir+'/teile.json','utf8'))
for(const [name,{vertices,faces}] of Object.entries(data)) {
  const idx=new Uint32Array(faces)
  const [map,count]=MeshoptEncoder.reorderMesh(idx,true,true)
  const pos=new Float32Array(count*3),normal=new Float32Array(count*3),color=new Uint8Array(count*4)
  const uv=name.startsWith('innen')?new Uint16Array(count*2):null
  const min=[Infinity,Infinity,Infinity], max=min.map(v=>-v)
  for(let i=0;i<vertices.length;i++) {
    const j=map[i],v=vertices[i]
    if(j>=count) continue
    for(let k=0;k<3;k++) {
      pos[3*j+k]=v[k]/4096
      normal[3*j+k]=v[k+3]/1000
      color[4*j+k]=v[k+6]
      min[k]=Math.min(min[k],pos[3*j+k])
      max[k]=Math.max(max[k],pos[3*j+k])
    }
    color[4*j+3]=255
    if(uv) { uv[2*j]=v[9]; uv[2*j+1]=v[10] }
  }
  const attributes={
    POSITION:attribute(pos,'VEC3',5126,count,'EXPONENTIAL',{min,max}),
    NORMAL:attribute(normal,'VEC3',5126,count,'EXPONENTIAL'),
    COLOR_0:attribute(color,'VEC4',5121,count,'NONE',{normalized:true})
  }
  if(uv) attributes.TEXCOORD_0=attribute(uv,'VEC2',5123,count,'NONE',{normalized:true})
  const indices=count>65535?attribute(idx,'SCALAR',5125,idx.length,'NONE')
    :attribute(new Uint16Array(idx),'SCALAR',5123,idx.length,'NONE')
  const mesh=gltf.meshes.push({name,primitives:[{attributes,indices,material:name==='glas'?1:0}]})-1
  gltf.scenes[0].nodes.push(gltf.nodes.push({name,mesh})-1)
  console.log(name,count,'Punkte,',idx.length/3,'Dreiecke')
}
const json=Buffer.from(JSON.stringify(gltf)),size=align(json.length)
const total=28+size+gltf.buffers[0].byteLength
const head=Buffer.from(Uint32Array.of(0x46546c67,2,total,size,0x4e4f534a).buffer)
const body=Buffer.from(Uint32Array.of(gltf.buffers[0].byteLength,0x004e4942).buffer)
writeFileSync('src/models/thurbo.glb',Buffer.concat([head,json,Buffer.alloc(size-json.length,32),body,...stream]))
console.log('Thurbo',total,'Bytes')
