import * as T from 'three'
import { canvasTexture, randomSequence } from './geometry.js'

export {groundTile,releaseGround} from './groundTiles.js'

export function forecourt(scene) {
  const random=randomSequence(450)
  // Separate higher detail concrete in the forecourt.
  const concrete=canvasTexture(1024,1024,ctx=>{
    const img=ctx.createImageData(1024,1024)
    for (let i=0;i<img.data.length;i+=4) {
      const grain=random()*20+156
      img.data.set([grain,grain+2,grain+3,255],i)
    }
    ctx.putImageData(img,0,0)
    for (let i=0;i<1024;i+=128) {
      ctx.fillStyle='#51535c55'
      ctx.fillRect(i,0,2,1024)
      ctx.fillRect(0,i,1024,2)
      ctx.fillStyle='#ffffff44'
      ctx.fillRect(i+2,0,1,1024)
      ctx.fillRect(0,i+2,1024,1)
    }
    for (let i=0;i<200;i++) {
      ctx.fillStyle='#54453609'
      ctx.beginPath()
      ctx.ellipse(random()*1024,random()*1024,5+random()*28,random()*8,random()*6,0,7)
      ctx.fill()
    }
  })
  const court=new T.Mesh(new T.PlaneGeometry(24,29),new T.MeshLambertMaterial({map:concrete}))
  court.rotation.x=-Math.PI/2
  court.position.set(0,0,14.5)
  court.material.polygonOffset=true
  // Nur die Tiefenwerte der deckungsgleichen Flächen trennen. Ein vom
  // Blickwinkel abhängiger Versatz verdeckt Kontaktschatten und Linien.
  court.material.polygonOffsetUnits=-2
  court.receiveShadow=true
  scene.add(court)
}
