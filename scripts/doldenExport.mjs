// Offline-Konvertierung des eigenen, lokal erstellten Architekturmodells.
// node scripts/doldenExport.mjs "Pfad/Doldenhof.blend" "Pfad/blender.exe"
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { houseMesh } from './houseMesh.mjs'
import { MeshoptSimplifier as simplifier } from 'meshoptimizer/simplifier'

const [file,blender='blender']=process.argv.slice(2)
if(!file) throw Error('Pfad zu Doldenhof.blend fehlt')
execFileSync(blender,['--background','--factory-startup',file,'--python-exit-code','1',
  '--python','scripts/doldenExport.py'],{stdio:'inherit',windowsHide:true})
await simplifier.ready
const raw=readFileSync('.tools/dolden/model.bin')
const streams=JSON.parse(readFileSync('.tools/dolden/streams.json'))


// Getrennt nach Bauteil und Material reduzieren. Tragwerk, Durchgänge,
// Geländer und Türen behalten ihre Planmasse und ihre scharfen Kanten.
function reduce(group,name,points,indices) {
  if(indices.length<=108) return indices
  const furnishing=group.startsWith('Wohnung')
  const detail=group==='Terrasse' || /Schalungsbild|Bodenrost|Faserzement|Photovoltaik|Konsolen/.test(name)
  if(!furnishing && !detail) return indices
  // Nebenflächen mit vielen dünnen Leisten nicht als Ganzes wegschneiden.
  const target=3*Math.max(12,Math.round(indices.length*(detail ? .30 : .135)/3))
  return simplifier.simplify(indices,points,3,target,detail ? .008 : .013,['ErrorAbsolute'])[0]
}

await houseMesh({title:'Doldenhof',path:'src/models/doldenhof.glb',streams,raw,reduce,
  scaleFor:name=>['Keller','Rampe'].includes(name)?1200:2000,
  target:(group,mat)=>mat.endsWith('Duschglas')?'Glas'+group.at(-1):group,
  skipFace:(mat,j)=>mat.startsWith('Ölbaum') && j%24>=6
})
