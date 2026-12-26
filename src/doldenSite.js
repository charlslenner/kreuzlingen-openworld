// Freiestrasse 4, EGID 191973968. Die beiden übereinanderliegenden
// Grundrisse aus area.json werden zusammen durch das Wohnhaus ersetzt.
export const doldenFootprints=[
  [[703.33,-180.24],[707.7,-164.67],[681.25,-157.65],[677.29,-172.83]],
  [[695.74,-176.86],[696.62,-173.66],[703.43,-175.82],[705.19,-169.03],
    [682.35,-162.5],[680.59,-169.29],[690.61,-171.92],[689.73,-175.12]]
]

// Mittelpunkt der Balkonplatte um 30 cm zum Planursprung verschoben.
// Die langen Kanten bestimmen die Drehung. Die Herleitung über project
// und die Plankote 406,00 m ü. M. wird beim Kartenabgleich nachgerechnet.
export const DOLDEN=Object.freeze({
  x:-483.5909190663008, y:-.892, z:-517.7979920776629, yaw:2.311089020673185
})
const c=Math.cos(DOLDEN.yaw),s=Math.sin(DOLDEN.yaw)

// Spiellokal rechts und zur Gartenseite, entsprechend Blender X und −Y.
export function doldenWorld(x,z) {
  return [DOLDEN.x+c*x+s*z,DOLDEN.z-s*x+c*z]
}

export function doldenLocal(x,z) {
  x-=DOLDEN.x
  z-=DOLDEN.z
  return [c*x-s*z,s*x+c*z]
}

const polygon=p=>p.map(([x,z])=>doldenWorld(x,z))
export const doldenCut=polygon([[8.2,-27],[13.85,-27],[13.85,-10.66],[8.2,-10.66]])
// Die Geländeebene läuft in der EG-Platte. Im offenen Treppenhaus
// und im Liftschacht muss die Durchsicht ins UG erhalten bleiben.
export const doldenCoreCut=polygon([[1.9,-5.5],[4.7,-5.5],[4.7,-.9],[1.9,-.9]])

// Die Generalisierung der Flächenkarte fasst Hauszugang und Einfahrt
// zu einer Stichstrasse zusammen. Am Ende wieder in zwei Äste führen.
export const doldenPaving=[
  {p:polygon([[5.2,-44],[8.55,-44],[12.72,-36],[13.85,-31.5],
    [13.85,-26.98],[9.49,-26.98],[8.95,-31.1],[7.13,-35.5]]),roadway:true},
  {p:polygon([[-.3,-10.64],[-.3,-13.74],[5.98,-13.74],[5.98,-11.55],
    [2.66,-11.55],[2.66,-10.64]]),color:'#b7b3a8',roadway:true,surface:'concrete'}
]

// Den modellierten Garten und den Rampenkopf eben anschliessen. Die
// Übergänge liegen ausserhalb der Garage. Einmalig auf das 2-m-Raster
// anwenden, sodass Grafik und Physik dieselben Dreiecke verwenden.
export function gradeDolden(cm,size,step) {
  const middle=(size*size-1)/2,level=Math.round((DOLDEN.y-.24)*100)
  for(let i=Math.floor((DOLDEN.x-50)/step);i<=(DOLDEN.x+50)/step;i++)
    for(let j=Math.floor((DOLDEN.z-50)/step);j<=(DOLDEN.z+50)/step;j++) {
      const [x,z]=doldenLocal(i*step,j*step)
      const garden=Math.max((-25-x)/5,(x-19)/7,(-13-z)/10,(z-13)/6)
      // Ab dem Rampenkopf folgt die östliche Böschung der schrägen
      // Nachbarstrasse, damit deren Fahrbahn und Trottoir frei bleiben.
      const east=16.5+Math.min(0,z+29.5)/3
      const ramp=Math.max((5-x)/10,(x-east)/7.5,(-29.5-z)/21,(z+10)/5)
      const d=Math.max(0,Math.min(garden,ramp))
      if(d>=1) continue
      const k=middle+j*size+i
      cm[k]=Math.round(level+(cm[k]-level)*d*d*(3-2*d))
    }
}
