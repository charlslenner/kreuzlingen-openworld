import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import carUrl from './models/sportwagen.glb?url'
import playerUrl from './models/spielfigur.glb?url'
import treesUrl from './models/baeume.glb?url'

export function loadModelAssets({car,player,trees}) {
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  function load(url,install,name) {
    return loader.loadAsync(url).then(install).catch(error=>{
      console.warn(name+' konnte nicht geladen werden. Das Ersatzmodell bleibt aktiv.',error)
    })
  }
  const ready=load(treesUrl,trees,'Bäume')
  load(carUrl,car,'Sportwagen')
  load(playerUrl,player,'Spielfigur')
  return ready
}
