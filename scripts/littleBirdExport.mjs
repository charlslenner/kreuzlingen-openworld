// node scripts/littleBirdExport.mjs "Pfad/blender.exe"
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { MeshoptSimplifier as simplify } from 'meshoptimizer/simplifier'
import { houseMesh } from './houseMesh.mjs'

const folder='.tools/MH-6'
execFileSync(process.argv[2]??'blender',['--background','--factory-startup','--disable-autoexec',
  '-t','3',folder+'/MH-6M_Little_Bird.blend','--python-exit-code','1','--python',
  'scripts/littleBirdExport.py'],{stdio:'inherit',windowsHide:true})
await simplify.ready
const data=readFileSync(folder+'/Spiel/model.bin')
const streams=JSON.parse(readFileSync(folder+'/Spiel/streams.json'))
// Für die Ferne fallen Instrumente, Schliessen, Halter und andere Kleinteile weg.
await houseMesh({
  title:'MH-6M Little Bird',path:'src/models/littleBird.glb',
  raw:Buffer.concat([data,data]),
  streams:[...streams,...streams.map(([name,...rest])=>['Fern'+name,...rest])],
  target:name=>['FernCockpit','FernLicht'].includes(name)?'FernZelle':name,
  originFor(name) {
    if(name.endsWith('Hauptrotor')) return [0,2.615,0]
    if(name.endsWith('Heckrotor')) return [.235,1.57,-4.8]
  },
  scaleFor:()=>5400,
  reduce(group,name,p,ii) {
    const far=group.startsWith('Fern')
    if(far) {
      if(group==='FernCockpit' || group==='FernLicht' ||
        group.endsWith('rotor') && !name.includes('rotorblatt') ||
        group==='FernZelle' && !/Kinn|Bodenwanne|Dach|Motorraum|Tragspant|A-Säule|Hinterer Türrahmen|leitwerk|Ausleger|flosse|Kufe|bank|Getriebe|Federbein|Mastfuss|Frontsteg|Schott|Innenwand/.test(name)) return []
    }
    const detail=group==='Cockpit' || /Halter|gitter|gurt|Zurrösen|Leichtbaurahmen|Blatthalter|Nabe|nabe/.test(name)
    const error=far?.045:detail?.018:.007
    const target=3*Math.max(2,Math.ceil(ii.length*(far?.017:detail?.037:.08)/3))
    return simplify.simplify(ii,p,3,target,error,['ErrorAbsolute'])[0]
  }
})
