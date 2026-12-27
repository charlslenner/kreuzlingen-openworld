// node scripts/unusExport.mjs "Pfad/UNUS_Kreuzlingen.blend" "Pfad/blender.exe"
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { MeshoptSimplifier as simplifier } from 'meshoptimizer/simplifier'
import { houseMesh } from './houseMesh.mjs'

const [file,blender='blender']=process.argv.slice(2)
if(!file) throw Error('Pfad zu UNUS_Kreuzlingen.blend fehlt')
execFileSync(blender,['--background','--factory-startup','--disable-autoexec','-t','3',file,
  '--python-exit-code','1','--python','scripts/unusExport.py'],{stdio:'inherit',windowsHide:true})
await simplifier.ready
const raw=readFileSync('.tools/unus/model.bin')
const streams=JSON.parse(readFileSync('.tools/unus/streams.json'))
await houseMesh({
  title:'Schützenstrasse 34 · UNUS',path:'src/models/unus.glb',raw,streams,
  scaleFor:()=>1000,
  originFor:name=>name==='Rampe' || /Basic|Grande/.test(name)?[0,0,0]:[13,0,-16],
  reduce(group,name,points,indices) {
    if(indices.length<60 || /Stakete|Treppenlauf|Fluchttritt|Wohnung |Nummer |Markierung|Wohnbelag|Hartbeton|Raffstore|Sichtschutz/.test(name))
      return indices
    const plant=/Blätter|Trieb|Blatt/.test(name)
    const target=Math.max(10,Math.round(indices.length*(plant ? .01 : .027)))
    return simplifier.simplify(indices,points,3,3*target,plant ? .035 : .009,['ErrorAbsolute'])[0]
  }
})
