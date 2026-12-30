export const dreispitzFootprints=[[
  [935.11,345.97],[962.54,383.14],[944.69,396.4],[950.93,404.7],[930.69,419.62],
  [907.84,388.78],[905.45,390.44],[890.24,377.11],[903.73,367.16],[904.97,368.74]
]]

// Linke Ecke der Esplanade zur Pestalozzistrasse, p[0] des Grundrisses
// [935.11,345.97] in area.json. Die Achse p[0] → p[9] weist in Blender
// nach rechts. Lokales Z ist −Y aus Blender, Höhe 0 ist der Vorplatz.
export const DREISPITZ=Object.freeze({
  x:-135.20249089376853,y:9.04,z:-968.2542941325489,yaw:-.4517901491940455
})
const c=Math.cos(DREISPITZ.yaw),s=Math.sin(DREISPITZ.yaw)

export function dreispitzWorld(x,z) {
  return [DREISPITZ.x+c*x+s*z,DREISPITZ.z-s*x+c*z]
}

export function dreispitzLocal(x,z) {
  x-=DREISPITZ.x
  z-=DREISPITZ.z
  return [c*x-s*z,s*x+c*z]
}

// Nur den Streifen unter der Stele, den Pflanzkübeln und der Nebentreppe
// ebnen. Unter der Freitreppe bleibt das Gefälle der Pestalozzistrasse.
export function gradeDreispitz(cm,size,step) {
  const middle=(size*size-1)/2
  const [x,z]=dreispitzWorld(35,1)
  for(let i=Math.floor((x-19)/step);i<=(x+19)/step;i++) {
    for(let j=Math.floor((z-13)/step);j<=(z+13)/step;j++) {
      const [u,v]=dreispitzLocal(i*step,j*step)
      const weight=Math.min(1,(u-21.5)/2,(51-u)/2,(v+4)/2,(5.2-v)/1.4)
      if(weight<=0) continue
      const k=middle+i+j*size
      cm[k]=Math.round(cm[k]+weight*((DREISPITZ.y-1.54)*100-cm[k]))
    }
  }
}
