import { houseCollision } from './houseCollision.js'
import walls from './doldenWalls.json' with { type:'json' }
import furniture from './doldenFurniture.json' with { type:'json' }
import { DOLDEN, doldenWorld } from './doldenSite.js'
import { levels, ceilings, rampLeft } from './doldenLevels.js'

export function houseColliders(world) {
  const bodies=houseCollision(world,DOLDEN,doldenWorld)
  const {add,box}=bodies
  for(let i=0;i<levels.length;i++) {
    const y=levels[i],hi=ceilings[i]
    for(const p of walls[i]) add(p,hi,y)
    if(!i) continue
    // Freie Aussparungen für Treppenlauf und Liftschacht. Die Höhe der
    // Gehfläche wird separat am Mittelpunkt der Figur abgetastet.
    const low=ceilings[i-1]
    for(const [x,z,u,v] of [
      [-13.58,-7.43,13.58,-5.4],[-13.58,-5.4,2.028,8.03],
      [4.575,-5.4,13.58,8.03],[2.028,-2.85,4.575,-2.6],
      [2.028,-2.6,2.165,-1.006],[3.975,-2.6,4.575,-1.006],[2.028,-1.006,4.575,8.03]
    ]) box(x,z,u,v,low,y-.04,true)
    if(i>1) {
      for(const x of [-13.25,13.25]) box(x-.023,-7.72,x+.023,7.73,y-.06,y+1.04)
      for(const z of [-7.10,7.70]) box(-13.25,z-.023,13.25,z+.023,y-.06,y+1.04)
    }
    if(i===4) {
      box(-.1,2.96,.1,7.68,y,y+1.75)
      box(-.1,-7.1,.1,-5.89,y,y+1.75)
      continue
    }
    for(const x of [-7.05,0,7.05]) box(x-.285,5.9,x+.285,7.74,y,hi)
    if(i>1) box(-.028,-7.1,.028,-5.90,y,hi)
    for(const x of [-13.12,13.12]) {
      for(const z of [-6.97,-1.965,1.97,7.57]) box(x-.07,z-.07,x+.07,z+.07,y,hi)
      const u=Math.sign(x)*13.35
      for(const [a,b] of [[-7.14,-6.08],x<0?[-3.2,-.82]:[-3.1,-.72],[2,4.39],[6.68,7.74]])
        box(u-.04,a,u+.04,b,y,hi)
    }
    for(const z of [-7.2,7.8]) {
      const spans=z>0?[[-7.61,-5.23],[-.56,1.82],[6.49,8.87]]:[[-7.61,-5.23],[-2.26,.12],[4.57,6.96]]
      for(const [a,b] of [[-13.19,-11.59],...spans,[11.59,13.19]]) box(a,z-.04,b,z+.04,y,hi)
    }
  }
  // Das Netz trennt die gegenläufigen Treppenarme durch alle Geschosse.
  box(2.028,-4.15,3.39,-4.10,-3.32,10.975)
  box(2.03,-5.4,2.06,-4.12,8.55,9.64)
  box(2.03,-4.12,2.06,-2.85,-3.32,-2.27)
  box(-11.42,-3.324,12.54,3.324,10.975,11.475,true)
  box(-.77,-6.295,5.47,-3.324,10.975,11.475,true)
  // UG ausserhalb des Hauses. Den überdeckten Rampenanfang freihalten.
  for(const rect of [[-22.91,-9.915,-13.58,10.51],[-13.58,8.03,16.49,10.51],
    [13.58,-5.75,16.49,8.03],[-13.58,-10.66,12.54,-7.43]])
    box(...rect,-.969,-.57,true)
  for(const x of [-19.28,.799]) box(x-.51,10.25,x+.51,10.50,-3.32,-.969)
  for(const [z,row] of [[6.301,[-16.851,-11.151,-5.451,.249,5.949]],[-1.045,[-16.8,-11.05,-4.45]]]) {
    for(const x of row) box(x-.12,z-.25,x+.12,z+.25,-3.32,-.57)
  }
  for(let n=0;n<=12;n++) {
    const x=-21.151+1.4915*n
    box(x-.019,-9.64,x+.019,-6.95,-3.32,-1.105)
  }
  for(const [x,z,u,v,b,t] of furniture) {
    if(t-b>.25) box(x,z,u,v,b,t)
  }
  for(const a of [0,4.043]) {
    const edge=t=>rampLeft(t)+a
    for(const [t,r,h] of [[5.75,10.66,-.57],[10.66,19,.34],[19,27,.34]]) {
      add([[edge(t),-t],[edge(t)+.261,-t],[edge(r)+.261,-r],[edge(r),-r]],h,-3.54)
    }
  }
  // Sichtbare Absturzkante quer zum Rampenportal, die Durchfahrt bleibt frei.
  box(8.2,-10.8,12.54,-10.65,-.97,-.216)
  return bodies
}
