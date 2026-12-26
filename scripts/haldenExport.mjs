// Offline-Konvertierung des eigenen, lokal erstellten Architekturmodells.
// node scripts/haldenExport.mjs "Pfad/Haldenstrasse-7.blend" "Pfad/blender.exe"
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { houseMesh } from './houseMesh.mjs'
import { MeshoptSimplifier as simplifier } from 'meshoptimizer/simplifier'

const [file,blender='blender']=process.argv.slice(2)
if(!file) throw Error('Pfad zu Haldenstrasse-7.blend fehlt')
execFileSync(blender,['--background','--factory-startup','--disable-autoexec','-t','3',file,'--python-exit-code','1',
  '--python','scripts/haldenExport.py'],{stdio:'inherit',windowsHide:true})
await simplifier.ready
const raw=readFileSync('.tools/halden/model.bin')
const streams=JSON.parse(readFileSync('.tools/halden/streams.json'))

await houseMesh({title:'Haldenstrasse 7',path:'src/models/halden7.glb',streams,raw,
  scaleFor:name=>['Garten','Keller'].includes(name)?800:1000,
  reduce(group,name,points,indices) {
    const garden=group==='Garten'
    if(indices.length<180 || !garden && !group.startsWith('Wohnung')) return indices
    return simplifier.simplify(indices,points,3,3*Math.max(18,Math.round(indices.length*(garden ? .04 : .14))),
      garden ? .085 : .009,['ErrorAbsolute'])[0]
  }
})
