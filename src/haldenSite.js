// EGID 191964642. Hauptbaukörper, beide Balkone und beide Gauben aus
// area.json. Der südwestliche Bezugspunkt ist zugleich der Blender-Ursprung.
export const haldenFootprints=[
  [[-37,910.89],[-7.7,923.11],[-11.52,932.84],[-17.62,930.56],[-40.82,920.62]],
  [[-39.4,911.75],[-37.37,912.51],[-40.82,920.62],[-42.45,919.86]],
  [[-17.62,930.56],[-11.52,932.84],[-12.67,935.68],[-18.77,933]],
  [[-29.13,920.37],[-19.36,924.57],[-20.89,928.63],[-30.66,924.42]],
  [[-26.82,915.49],[-17.05,919.7],[-18.98,923.76],[-28.75,919.55]]
]

// Projektion der südlichen Gebäudekante, Plankote 454,14 m ü. M.
export const HALDEN=Object.freeze({
  x:820.3467970927811,y:47.248,z:-360.31717104464434,yaw:1.6476765935813387
})
const c=Math.cos(HALDEN.yaw),s=Math.sin(HALDEN.yaw)
export function haldenWorld(x,z) {
  return [HALDEN.x+c*x+s*z,HALDEN.z-s*x+c*z]
}
export function haldenLocal(x,z) {
  x-=HALDEN.x
  z-=HALDEN.z
  return [c*x-s*z,s*x+c*z]
}
function cut(x,z,u,v) {
  return [[x,z],[u,z],[u,v],[x,v]].map(([a,b])=>haldenWorld(a,b))
}
export const haldenCuts=[
  cut(-7,-13.52,17.78,-10),cut(12.81,-9.51,18.16,-8.19),cut(15.11,-6.63,16.69,-4.96)
]

// Gelände knapp unter den Platten halten. Vor der Rampe liegen der
// Hauszugang und die Haldenstrasse auf unterschiedlichen Höhen.
export function gradeHalden(cm,size,step) {
  const middle=(size*size-1)/2
  for(let i=Math.floor((HALDEN.x-46)/step);i<=(HALDEN.x+46)/step;i++)
    for(let j=Math.floor((HALDEN.z-46)/step);j<=(HALDEN.z+46)/step;j++) {
      const [x,z]=haldenLocal(i*step,j*step)
      const d=Math.max(0,(-7-x)/12,(x-37)/8,(-15-z)/12,(z-9)/6)
      if(d>=1) continue
      const ground=-.12+Math.max(0,z-4)*.142-Math.min(7,Math.max(0,-z-8))*.078
      const entrance=Math.max(0,Math.min(1,(-z-4)/4))
      const h=ground+entrance*Math.min(0,-.33+.04*Math.min(0,x)-ground)
      const k=middle+j*size+i,level=100*(HALDEN.y+h)
      cm[k]=Math.round(level+(cm[k]-level)*d*d*(3-2*d))
    }
}
