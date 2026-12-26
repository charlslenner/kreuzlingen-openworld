// node scripts/player.mjs [blender.exe] [Pfad zur freigegebenen Spielfigur.blend]
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { AnimationClip, AnimationMixer, Triangle, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { MeshoptEncoder } from 'meshoptimizer/encoder'
import { skin } from './playerSkin.mjs'

const dir = '.tools/Figur'
const target = 'src/models/spielfigur.glb'
const [blender='blender',source=dir+'/Spielfigur.blend'] = process.argv.slice(2)
mkdirSync(dir,{recursive:true})
execFileSync(blender,['--background','--factory-startup','--disable-autoexec',source,
  '--python-exit-code','1','--python','scripts/player.py'],{stdio:'inherit',windowsHide:true})

// Die bisherige GLB liefert nur Skelett und Bewegungen. Gleiche Knotennummern
// und unverändert kopierte Animationsdaten erlauben auch den erneuten Export.
const input = readFileSync(target)
const size = input.readUInt32LE(12)
const base = JSON.parse(input.toString('utf8',20,20+size))
const bin = input.subarray(28+size)
const ext = 'EXT_meshopt_compression'
const joints = base.skins[0].joints
if(Math.max(...joints)!==joints.length-1) throw Error('Unerwartete Gelenkfolge')
const rig = base.nodes.slice(0,joints.length)
const root = rig.findIndex(n=>n.name==='Root')
const nodes = [...rig,{name:'Spielfigur',mesh:0,skin:0},
  {name:'CharacterArmature',children:[joints.length,root]}]
const model = {
  asset:{version:'2.0',generator:'Kreuzlingen · Blender / meshoptimizer'},
  scene:0, scenes:[{nodes:[nodes.length-1]}],nodes,
  animations:base.animations,skins:[{joints,skeleton:root}],
  accessors:[],bufferViews:[],buffers:[{byteLength:0},{byteLength:0,extensions:{[ext]:{fallback:true}}}],
  extensionsUsed:[ext,'KHR_mesh_quantization'],extensionsRequired:[ext,'KHR_mesh_quantization'],
  materials:[{name:'Spielfigur',doubleSided:true,
    pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:.84}}]
}

const stream=[]
const align=n=>(n+3)&~3
function appendView(view,bytes) {
  const [packed,raw]=model.buffers
  const data=view.extensions[ext]
  data.byteOffset=packed.byteLength
  view.byteOffset=raw.byteLength
  stream.push(bytes,Buffer.alloc(align(bytes.length)-bytes.length))
  packed.byteLength+=align(bytes.length)
  raw.byteLength+=align(view.byteLength)
  return model.bufferViews.push(view)-1
}
const views=new Map(), accessors=new Map()
function copyTrack(index) {
  if(!accessors.has(index)) {
    const a=base.accessors[index], key=a.bufferView
    if(!views.has(key)) {
      const view=base.bufferViews[key]
      const {byteOffset=0,byteLength}=view.extensions[ext]
      views.set(key,appendView(view,bin.subarray(byteOffset,byteOffset+byteLength)))
    }
    accessors.set(index,model.accessors.push({...a,bufferView:views.get(key)})-1)
  }
  return accessors.get(index)
}
for(const clip of model.animations) for(const channel of clip.samplers) {
  channel.input=copyTrack(channel.input)
  channel.output=copyTrack(channel.output)
}

// Nur die Animationen laden. Die bisherigen Texturen oder Oberflächen
// werden weder zum Binden der neuen Geometrie noch im Ergebnis benötigt.
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const asset=await loader.parseAsync(Uint8Array.from(input).buffer,'')
const mixer=new AnimationMixer(asset.scene)
mixer.clipAction(AnimationClip.findByName(asset.animations,'Idle')).play()
mixer.update(0)
asset.scene.updateMatrixWorld(true)
let skeleton
asset.scene.traverse(n=>{if(n.isSkinnedMesh) skeleton=n.skeleton})
const bones=new Map(skeleton.bones.map(b=>[b.name,b]))
const ids=new Map(skeleton.bones.map((b,i)=>[b.name,i]))
const matrices=new Float32Array(joints.length*16)
for(const [i,b] of skeleton.bones.entries()) b.matrixWorld.clone().invert().toArray(matrices,16*i)

await MeshoptEncoder.ready
function attribute(data,type,componentType,count,extras={}) {
  const stride=data.byteLength/count
  const mode=type==='SCALAR'?'TRIANGLES':'ATTRIBUTES'
  const bytes=new Uint8Array(data.buffer,data.byteOffset,data.byteLength)
  const encoded=MeshoptEncoder.encodeGltfBuffer(bytes,count,stride,mode)
  const view={buffer:1,byteLength:bytes.length,extensions:{[ext]:{
    buffer:0,byteLength:encoded.length,byteStride:stride,count,mode}}}
  if(type==='VEC3'&&stride===4) view.byteStride=4
  const bufferView=appendView(view,encoded)
  return model.accessors.push({bufferView,componentType,type,count,...extras})-1
}
model.skins[0].inverseBindMatrices=attribute(matrices,'MAT4',5126,joints.length)

// Pro Punkt höchstens vier Knochen. Die gerundeten Gewichte summieren
// sich auch in der Byte-Darstellung immer exakt zu eins.
function influence(links) {
  const weights=[0,0,0,0],indices=[0,0,0,0]
  const nonzero=links.filter(([,w])=>w>0).sort((a,b)=>b[1]-a[1])
  const total=nonzero.reduce((sum,[,w])=>sum+w,0)
  if(!nonzero.length || nonzero.length>4 || Math.abs(total-1)>.001) throw Error(JSON.stringify(links))
  let sum=0
  for(const [i,[name,w]] of nonzero.entries()) {
    if(!ids.has(name)) throw Error('Fehlendes Gelenk '+name)
    indices[i]=ids.get(name)
    weights[i]=Math.round(255*w)
    sum+=weights[i]
  }
  weights[0]+=255-sum
  return [indices,weights]
}

const vertices=[],triangles=[]
for(const [kind,xyz,corners] of JSON.parse(readFileSync(dir+'/spiel.json','utf8'))) {
  const points=skin(kind,xyz,bones)
  const lookup=new Map()
  const normal=new Vector3()
  for(let i=0;i<corners.length;i+=7) {
    const [index,nx,ny,nz,r,g,b]=corners.slice(i,i+7)
    const {position,weights}=points[index]
    // Für die neu ausgerichteten Finger die Flächennormale neu bestimmen.
    if(kind==='Arm') {
      if(i%21===0) Triangle.getNormal(points[index].position,
        points[corners[i+7]].position,points[corners[i+14]].position,normal)
    } else normal.set(nx,nz,-ny).normalize()
    const n=normal.toArray().map(v=>Math.round(127*v))
    const key=[index,...n,r,g,b].join('/')
    if(!lookup.has(key)) {
      const [j,w]=influence(weights)
      lookup.set(key,vertices.push([position,n,[r,g,b,255],j,w])-1)
    }
    triangles.push(lookup.get(key))
  }
}
const idx=new Uint32Array(triangles)
const [map,count]=MeshoptEncoder.reorderMesh(idx,true,true)
const pos=new Float32Array(count*3),normal=new Int8Array(count*4)
const color=new Uint8Array(count*4),joint=new Uint8Array(count*4),weight=new Uint8Array(count*4)
const min=[Infinity,Infinity,Infinity],max=min.map(v=>-v)
for(const [i,[p,n,c,j,w]] of vertices.entries()) {
  const dst=map[i]
  for(const [k,x] of p.toArray().entries()) {
    const q=Math.round(x*32768)/32768
    pos[3*dst+k]=q
    min[k]=Math.min(min[k],q)
    max[k]=Math.max(max[k],q)
  }
  normal.set(n,dst*4)
  color.set(c,dst*4)
  joint.set(j,dst*4)
  weight.set(w,dst*4)
}
const attributes={
  POSITION:attribute(pos,'VEC3',5126,count,{min,max}),
  NORMAL:attribute(normal,'VEC3',5120,count,{normalized:true}),
  COLOR_0:attribute(color,'VEC4',5121,count,{normalized:true}),
  JOINTS_0:attribute(joint,'VEC4',5121,count),
  WEIGHTS_0:attribute(weight,'VEC4',5121,count,{normalized:true})
}
const indices=count>65535?attribute(idx,'SCALAR',5125,idx.length)
  :attribute(new Uint16Array(idx),'SCALAR',5123,idx.length)
model.meshes=[{name:'Spielfigur',primitives:[{attributes,indices,material:0}]}]
const json=Buffer.from(JSON.stringify(model))
const total=28+align(json.length)+model.buffers[0].byteLength
const header=Buffer.from(Uint32Array.of(0x46546c67,2,total,align(json.length),0x4e4f534a).buffer)
const body=Buffer.from(Uint32Array.of(model.buffers[0].byteLength,0x004e4942).buffer)
const result=Buffer.concat([header,json,Buffer.alloc(align(json.length)-json.length,32),body,...stream])
const check=await loader.parseAsync(Uint8Array.from(result).buffer,'')
if(check.animations.length!==4) throw Error('Fehlende Animationen')
writeFileSync(target,result)
console.log(count,'Punkte,',idx.length/3,'Dreiecke,',total,'Bytes')

