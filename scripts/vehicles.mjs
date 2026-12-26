// Offline-Werkzeug. Die Massen und Gelenkpunkte bleiben in den Spielmodulen.
// Nach npm ci aus dem Projektverzeichnis aufrufen.
// node scripts/vehicles.mjs [Pfad-zur-blender.exe] [--preview]
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { Group } from 'three'
import { CAR,FLEET_SPECS,SCOOTER } from '../src/config.js'
import { cabin } from '../src/cabin.js'
import { motorcycle } from '../src/motorcycle.js'
import { compressVehicle } from './compressVehicle.mjs'

const dir='.tools/v080/vehicles'
mkdirSync(dir,{recursive:true})
const group=new Group(),bike=[]
motorcycle(group)
group.updateMatrixWorld()
group.traverse(node=>{
  if(!node.isMesh) return
  const geo=node.geometry.clone().applyMatrix4(node.matrixWorld)
  bike.push({name:node.name,position:Array.from(geo.attributes.position.array),
    color:Array.from(geo.attributes.color.array)})
})
const cars=[CAR,...FLEET_SPECS].map(spec=>({...spec,cabin:cabin(spec)}))
writeFileSync(dir+'/vehicleBase.json',JSON.stringify({cars,scooter:SCOOTER,bike}))
const command=process.argv.slice(2).find(s=>!s.startsWith('--'))||'blender'
execFileSync(command,['--background','--factory-startup','--python-exit-code','1',
  '--python','scripts/vehicles.py','--',...process.argv.slice(2).filter(v=>v.startsWith('--'))],
  {stdio:'inherit',windowsHide:true})

const raw=readFileSync(dir+'/vehicles.glb')
const compressed=await compressVehicle(raw)
writeFileSync('src/models/fahrzeuge.glb',compressed)
console.log('Fahrzeuge',raw.length,'→',compressed.length,'Bytes')
