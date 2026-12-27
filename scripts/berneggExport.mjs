// node scripts/berneggExport.mjs ".tools/Bernegg/Lieferung/Schloss Bernegg.blend" "Pfad/blender.exe"
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { MeshoptSimplifier as simplifier } from 'meshoptimizer/simplifier'
import { houseMesh } from './houseMesh.mjs'

const [file,blender='blender']=process.argv.slice(2)
if(!file) throw Error('Pfad zu Schloss Bernegg.blend fehlt')
execFileSync(blender,['--background','--factory-startup','--disable-autoexec','-t','3',file,
  '--python-exit-code','1','--python','scripts/berneggExport.py'],{stdio:'inherit',windowsHide:true})
await simplifier.ready
await houseMesh({
  title:'Schloss Bernegg',path:'src/models/bernegg.glb',
  raw:readFileSync('.tools/Bernegg/export/model.bin'),
  streams:JSON.parse(readFileSync('.tools/Bernegg/export/streams.json')),
  originFor(name) {
    if(name==='TorWest' || name==='TorOst') return [name==='TorWest'?-4.81:4.81,0,31]
    if(name.endsWith('Hof')) return [0,0,20]
    if(name.endsWith('Landeplatz')) return [25,0,-27]
    if(name.endsWith('Garten')) return [3,0,-22]
    if(name.endsWith('Pool')) return [0,0,-22]
    if(name.endsWith('Aussen')) return [0,12,0]
  },
  scaleFor:name=>/Hof|Garten/.test(name)?900:1800,
  reduce(group,name,p,idx) {
    if(idx.length<240 || /Glas|Landeplatz/.test(group)) return idx
    // Dünne farbige Dekore pro Material und Baugruppe separat erhalten.
    const fine=group.startsWith('Fein')
    return simplifier.simplify(idx,p,3,3*Math.ceil(idx.length*.08),
      fine ? .038 : .013,['ErrorAbsolute'])[0]
  }
})
