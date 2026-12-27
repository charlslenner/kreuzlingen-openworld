// node scripts/egelseeExport.mjs "Pfad/Bad-Egelsee.blend" "Pfad/blender.exe"
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { houseMesh } from './houseMesh.mjs'
import { MeshoptSimplifier as simplifier } from 'meshoptimizer/simplifier'

const [file,blender='blender']=process.argv.slice(2)
if(!file) throw Error('Pfad zu Bad-Egelsee.blend fehlt')
execFileSync(blender,['--background','--factory-startup','--disable-autoexec','-t','3',file,
  '--python-exit-code','1','--python','scripts/egelseeExport.py'],{stdio:'inherit',windowsHide:true})
await simplifier.ready
const raw=readFileSync('.tools/egelsee/model.bin')
const streams=JSON.parse(readFileSync('.tools/egelsee/streams.json'))
await houseMesh({
  title:'Bad Egelsee',path:'src/models/egelsee.glb',streams,raw,scaleFor:()=>1000,
  originFor(name) {
    if(name.endsWith('Familie')) return [0,0,100]
    if(name.endsWith('Hof')) return [-22,0,56]
    return name==='WegSport'?[-16,0,-34]:[7,0,11]
  },
  reduce(group,name,points,indices) {
    if(indices.length<240 || /Wasser|Glas/.test(group)) return indices
    // Durchgehende Flächen, Signaletik, Lichtleisten und die Beckenkanten
    // behalten. An Rohren und Beschlägen genügen wenige Umfangssegmente.
    const tube=/Rutschbahn|Stahlstufen|Lüfter|Pfosten|Bahntrenner|Geländer|holm|Tischbein|rosette|leuchte|Chromstahl|Rückengriff|Handläufe|Liege|fuss|Füsse|Muffen|Versorgung|Armatur/i.test(name)
    if(!tube) return indices
    return simplifier.simplify(indices,points,3,3*Math.ceil(indices.length*.12),
      name==='40 m Rutschbahn'?.026:.012,['ErrorAbsolute'])[0]
  }
})
