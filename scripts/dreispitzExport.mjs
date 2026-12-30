// node scripts/dreispitzExport.mjs ".tools/Dreispitz/Entwurf/Dreispitz.blend" "Pfad/blender.exe"
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { MeshoptSimplifier as simplifier } from 'meshoptimizer/simplifier'
import { houseMesh } from './houseMesh.mjs'

const [file,blender='blender']=process.argv.slice(2)
if(!file) throw Error('Pfad zu Dreispitz.blend fehlt')
execFileSync(blender,['--background','--factory-startup','--disable-autoexec',file,'--python-exit-code','1',
  '--python','scripts/dreispitzExport.py'],{stdio:'inherit',windowsHide:true})
await simplifier.ready
const raw=readFileSync('.tools/Dreispitz/Export/model.bin')
const streams=JSON.parse(readFileSync('.tools/Dreispitz/Export/streams.json'))

function reduce(group,name,points,indices) {
  if(indices.length<180) return indices
  const ratio=group==='Blumen' ? .095 : name==='Lautsprecher und Lichttraverse' ? .37 :
    name==='Beton und Einbauten' ? .45 : name.startsWith('Drei Fahnen') ? .18 : 1
  if(ratio===1) return indices
  const count=3*Math.max(20,Math.round(indices.length*ratio/3))
  return simplifier.simplify(indices,points,3,count,group==='Blumen' ? .048 : .009,['ErrorAbsolute'])[0]
}

await houseMesh({title:'Dreispitz',path:'src/models/dreispitz.glb',streams,raw,reduce,
  originFor:name=>name==='Stuhl'?[0,0,0]:[24,0,-26],
  scaleFor:name=>name==='Stuhl'?10000:1000
})
