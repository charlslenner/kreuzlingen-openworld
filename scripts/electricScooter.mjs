// node scripts/electricScooter.mjs [blender.exe] [Xiaomi_Scooter.blend]
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { compressVehicle } from './compressVehicle.mjs'

const [blender='blender',source='.tools/Xiaomi_Scooter/Xiaomi_Scooter.blend']=process.argv.slice(2)
mkdirSync('.tools/kick',{recursive:true})
execFileSync(blender,['--background','--factory-startup','--disable-autoexec',source,
  '--python-exit-code','1','--python','scripts/electricScooter.py'],{stdio:'inherit',windowsHide:true})
const data=await compressVehicle(readFileSync('.tools/kick/roller.glb'))
writeFileSync('src/models/roller.glb',data)
console.log('E-Scooter',data.length,'Bytes')
