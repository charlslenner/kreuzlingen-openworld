// Offline-Werkzeug. Die Massen und Gelenkpunkte bleiben in den Spielmodulen.
// Nach npm ci aus dem Projektverzeichnis aufrufen.
// node scripts/vehicles.mjs [Pfad-zur-blender.exe] [--preview]
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { Group } from 'three'
import { CAR,FLEET_SPECS,SCOOTER } from '../src/config.js'
import { motorcycle } from '../src/motorcycle.js'
import { MeshoptEncoder } from 'meshoptimizer/encoder'

const dir='.tools/v080/vehicles'
mkdirSync(dir,{recursive:true})
const group=new Group(),bike=[]
motorcycle(group)
group.updateMatrixWorld()
group.traverse(node=>{
  if(!node.isMesh) return
  const geo=node.geometry.clone().applyMatrix4(node.matrixWorld)
  bike.push({name:node.name,position:Array.from(geo.attributes.position.array),
    color:Array.from(geo.attributes.color.array)})
})
writeFileSync(dir+'/vehicleBase.json',JSON.stringify({cars:[CAR,...FLEET_SPECS],scooter:SCOOTER,bike}))
const command=process.argv.slice(2).find(s=>!s.startsWith('--'))||'blender'
execFileSync(command,['--background','--factory-startup','--python-exit-code','1',
  '--python','scripts/vehicles.py','--',...process.argv.slice(2).filter(v=>v.startsWith('--'))],
  {stdio:'inherit',windowsHide:true})

// Blender exportiert pro Teil Positionen, Normalen, Farben und einen Index.
// Der Exponentialfilter begrenzt die Mantisse. 17 Bit halten bei der längsten
// Karosserie den Positionsfehler deutlich unter einem Zehntelmillimeter.
const data=readFileSync(dir+'/vehicles.glb'),jsonSize=data.readUInt32LE(12)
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
writeFileSync('src/models/fahrzeuge.glb',Buffer.concat([head,json,Buffer.alloc(size-json.length,32),body,...stream]))
console.log('Fahrzeuge',gltf.meshes.length,'Teile,',data.length,'→',total,'Bytes')
