// Aus dem Projektverzeichnis mit node scripts/berneggVehicles/build.mjs [blender.exe] [--preview]
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { compressVehicle } from '../compressVehicle.mjs'

const args=process.argv.slice(2)
const blender=args.find(arg=>!arg.startsWith('--'))??'blender'
const dir='.tools/BerneggVehicles'
mkdirSync(dir,{recursive:true})
for(const name of ['huracan','vrod']) {
  const render=args.includes('--preview')?[name==='huracan'?'--preview':'--render']:[]
  if(!args.includes('--compress-only')) execFileSync(blender,[
    '--background','--factory-startup','--python-exit-code','1',
    '--python','scripts/berneggVehicles/'+name+'.py','--',...render
  ],{stdio:'inherit',windowsHide:true})
  const raw=readFileSync(dir+'/'+name+'.glb')
  const packed=await compressVehicle(raw)
  writeFileSync('src/models/'+name+'.glb',packed)
  console.log(name,raw.length,'→',packed.length,'Bytes')
}
