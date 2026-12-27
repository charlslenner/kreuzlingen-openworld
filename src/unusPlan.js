// Achsen der Studie: x entlang der Schützenstrasse, t in die Höfe.
// Im Wohnungsmodul zeigt a vom Eingang zum Balkon, b entlang der Fassade.
export const landings=[-2.98,.32,3.10,5.88]
export const names=['UG','EG','1. OG','2. OG']
export const flats=[]
const wings=[
  [ .350,9.44,4.420,0,10,-1,-Math.PI/2,[1.49,.74,1.49,.66,1.45,.73,1.40,.71,1.36,.79,1.32]],
  [24.49,36.706,0,-4.428,15,-1,-Math.PI,[.85,1.64,.87,1.60,1.01,1.56]],
  [26.84,11.864,0,4.448,16,1,0,[.92,1.62,.83,1.61,.90,1.59]]
]
for(const [floor,y] of landings.slice(1).entries()) {
  for(const [x0,t0,dx,dt,first,step,yaw,fold] of wings) {
    const basic=yaw===0,c=Math.round(Math.cos(yaw)),s=Math.round(Math.sin(yaw))
    for(let i=0;i<fold.length-1;i++) {
      const x=x0+i*dx,t=t0+i*dt
      const id=(floor?floor+'0':'')+(first+step*i)
      const point=(a,b)=>[x+c*a-s*b,t+s*a+c*b]
      const kind=basic?'Basic':'Grande'
      const depth=basic?6:9.03,wall=basic?.30:.46,front=basic?6.33:9.44
      const balcony=fold.slice(i,i+2).map(v=>floor===1?v:2.32-v)
      flats.push({id,kind,x,t,y,yaw,depth,wall,front,balcony,point})
    }
  }
}
