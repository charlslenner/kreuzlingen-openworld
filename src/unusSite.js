// EGID 191660695. Bezugspunkt und Drehung aus der 44,62 m langen Kante
// in area.js. Die Nullhöhe schliesst ans lokale Spielgelände an.
export const UNUS=Object.freeze({
  x:58.029363216054534,y:.83,z:-36.46713938245249,yaw:1.6383271392386283
})
const c=Math.cos(UNUS.yaw),s=Math.sin(UNUS.yaw)
export function unusWorld(x,z) {
  return [UNUS.x+c*x+s*z,UNUS.z-s*x+c*z]
}
export function unusLocal(x,z) {
  x-=UNUS.x
  z-=UNUS.z
  return [c*x-s*z,s*x+c*z]
}

// Der gebogene Grundriss westlich des Hauses beschreibt dieselbe
// Garageneinfahrt wie die Studie. Die Karte behandelt sie als 5-m-Block.
export const unusFootprints=[
  [[12.29,72.95],[16.75,74.46],[14.85,79.32],[12,78.18],[11.18,77.79],[9.18,78.24],
    [7.19,79.49],[4.08,84.78],[.4,82.45],[4.69,75.93],[7.07,73.87],[9.47,73.01]]
]

// Gleiche 24 Sehnen wie die Rampe im Blender-Modell. Der Ausschnitt endet
// innerhalb der beiden Betonwangen und schliesst genau am Garagentor an.
export function rampEdge(offset) {
  const points=[[-17.75+offset,-6.2]]
  for(let i=0;i<=24;i++) {
    const a=i*Math.PI/48,r=7.30-offset
    points.push([-10.45-r*Math.cos(a),8+r*Math.sin(a)])
  }
  points.push([-8.30,15.30-offset])
  return points
}
const cut=points=>points.map(([x,t])=>unusWorld(x,-t))
export const unusCuts=[
  cut([...rampEdge(-2.21),...rampEdge(2.21).reverse()]),
  cut([[15.4,13.03],[20.15,13.03],[20.15,14.36],[15.4,14.36]]),
  cut([[22.91,12.56],[24.8,12.56],[24.8,14.35],[22.91,14.35]])
]

// Stirntritte und Rampenanfang liegen auf Null. Das Grundstück fällt
// zum Finkernweg um einen halben Meter ab. Am Rand weich anschliessen.
export function gradeUnus(cm,size,step) {
  const middle=(size*size-1)/2
  for(let i=Math.floor((UNUS.x-50)/step);i<=(UNUS.x+20)/step;i++)
    for(let j=Math.floor((UNUS.z-56)/step);j<=(UNUS.z+31)/step;j++) {
      const [x,z]=unusLocal(i*step,j*step),t=-z
      // Hinter der östlichen Eingangstreppe schon im Hof abfallen,
      // damit das Trottoir des Finkernwegs sein Quergefälle behält.
      const east=46-Math.min(4,Math.max(0,t-12))
      const house=Math.max((-3-x)/5,(x-east)/4,(-t-2)/5,(t-40)/5)
      const ramp=Math.max((-21-x)/5,(x+8)/4,(-t-6.8)/6.5,(t-19)/5)
      const d=Math.max(0,Math.min(house,ramp))
      if(d>=1) continue
      const level=100*(UNUS.y-.02*Math.min(25,Math.max(0,t-14)))
      const k=middle+j*size+i
      cm[k]=Math.round(level+(cm[k]-level)*d*d*(3-2*d))
    }
}
