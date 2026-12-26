import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import playerUrl from './models/spielfigur.glb?url'
import employeeUrl from './models/studiofigur.glb?url'
import treesUrl from './models/baeume.glb?url'
import citizensUrl from './models/passanten.glb?url'
import trainUrl from './models/thurbo.glb?url'

export function loadModelAssets() {
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  function load(url,name) {
    return loader.loadAsync(url).catch(error=>{
      console.warn(name+' konnte nicht geladen werden. Das Ersatzmodell bleibt aktiv.',error)
    })
  }
  return {
    train:()=>loader.loadAsync(trainUrl),
    trees:load(treesUrl,'Bäume'),
    player:load(playerUrl,'Spielfigur'),
    employee:load(employeeUrl,'Studiocharakter'),
    citizens:load(citizensUrl,'Passanten')
  }
}
