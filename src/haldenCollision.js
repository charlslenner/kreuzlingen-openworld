import { houseCollision } from './houseCollision.js'
import { HALDEN, haldenWorld } from './haldenSite.js'
import { landings } from './haldenLevels.js'
import plan from './haldenPlan.json' with {type:'json'}

export function haldenColliders(world) {
  const bodies=houseCollision(world,HALDEN,haldenWorld)
  // Plan-Y nach Norden, lokales Z nach Süden.
  function rect(x,t,u,v,y,h,step=false) {
    bodies.box(x,-v,u,-t,y,h,step)
  }
  for(const [x,t,y,u,v,h] of plan.walls) rect(x,t,u,v,y,h)
  for(const [x,t,y,u,v,h] of plan.furniture) {
    // Beim freihängenden Lavabo im Dach-WC reicht der Rand einige
    // Zentimeter über den Unterschrank hinaus.
    const inset=y===5.7 && t>8.21 && x>19.6 && x<20 ? .07 : 0
    rect(x,t,u-inset,v,y,h)
  }
  // Zwischen den Lüftungsstäben und den Veloabstellbügeln gibt es keine Tür.
  for(const x of [7.2,28.4]) rect(x-1.26,-7.3,x+1.26,-7.19,-3.5,-1.37)
  for(const x of [2.36,5.16,7.96]) rect(x,5.14,x+.74,9.09,-3.5,-2.72)
  // Die Bodenplatten sparen sowohl den Schacht als auch den Treppenlauf aus.
  for(const y of landings.slice(1)) {
    const a=y===0?13.9:13.65
    for(const [x,t,u,v] of [[0,0,31.53,5],[0,5,15.15,6.6],[16.65,5,31.53,6.6],
      [0,6.6,31.53,8.2],[0,8.2,a,9.5],[18.15,8.2,31.53,9.5],[0,9.5,31.53,10]])
      rect(x,t,u,v,y-(y===0?.75:.35),y-.045,true)
  }
  for(const r of [[-5.85,-7.4,36.65,0],[-5.85,0,0,10],[31.53,0,36.65,10]])
    rect(...r,-.75,-.46,true)
  rect(12.85,8.086,13.65,8.22,-3.5,-.78)
  rect(13.65,8.086,18.15,8.22,-3.5,6.76)
  // Aussenwände inklusive Fensterbrüstungen. Die sechs grossen
  // verschiebbaren Glasfelder bleiben separat bedienbar.
  function wall(y,x,t,u,v,h=2.5) { rect(x,t,u,v,y,y+h) }
  for(const y of [0,2.85]) {
    wall(y,1.78,0,25.16,.48)
    wall(y,y?0:12.31,9.5,31.53,10)
    wall(y,31.05,4.64,31.53,9.52)
    wall(y,25.12,.19,27.822,.25)
    wall(y,28.857,.19,30.05,.25)
    wall(y,30,.22,30.06,4.67)
    wall(y,30.03,4.64,31.16,4.7)
    wall(y,31.33,-3,31.73,-2.6)
    wall(y,31.11,4.42,31.73,4.72)
    wall(y,-1.92,-.05,-1.72,.15)
    if(y) {
      wall(y,0,8.31,.48,9.52)
      wall(y,.37,4.65,.43,8.46)
      wall(y,.4,4.64,1.81,4.7)
      wall(y,1.78,.22,1.84,1.245)
      wall(y,1.78,3.2,1.84,4.67)
    } else {
      wall(y,0,8.01,12.32,8.49)
      wall(y,-2.07,8.095,0,8.5)
      wall(y,.37,.04,.43,2.241)
      wall(y,.37,3.824,.43,8.02)
      wall(y,.4,.01,1.81,.07)
    }
  }
  for(const [x,t,u,v] of [[-2.05,-.18,-1.99,8.45],[-2.05,-.18,1.8,-.12],[-2.05,8.41,0,8.48],
    [25.15,-2.98,31.68,-2.92],[25.15,-2.95,25.21,.22],[31.65,-2.94,31.71,4.43]])
    wall(2.85,x,t,u,v,1.06)
  for(const [x,t,u,v] of [[7.5,.24,7.63,3.047],[7.5,5,7.63,9.76],[28.615,.24,28.745,3.488],
    [28.615,5,28.745,9.76],[10.78,0,21.25,.51],[10.78,9.49,21.25,10],
    [10.78,.49,11.11,1.88],[10.78,8.12,11.11,9.49],[20.91,.49,21.25,1.88],[20.91,8.12,21.25,9.49]])
    wall(5.7,x,t,u,v)
  for(const [x,t,u,v] of [[.1,.18,7.56,.26],[.1,9.72,7.56,9.79],[.07,.2,.14,9.76],
    [28.65,1.75,31.5,1.82],[28.65,8.18,31.5,8.25],[31.43,1.8,31.5,8.2]])
    wall(5.7,x,t,u,v,1.06)
  // Dachschrägen neben der Gaube, mit der gleichen Neigung wie im Plan.
  rect(10.78,.25,21.25,9.75,8.17,8.66,true)
  for(const [a,b] of [[7.54,10.78],[21.25,28.75]]) {
    for(let i=0;i<12;i++) {
      const r=i*.26,base=9.125-.598*r
      for(const t of [5+r,5-r-.26]) rect(a,t,b,t+.26,base,base+.35,true)
    }
  }
  // Rampe, Kurve und Durchfahrt unter dem Garten.
  rect(-3.7,9.90,20.5,10.018,-3.75,1)
  rect(-3.7,13.5,27.75,13.75,-3.75,.50)
  rect(27.50,10,27.75,13.75,-3.72,-.82)
  rect(17.75,10,27.75,13.75,-.82,-.68,true)
  rect(17.56,10,17.80,13.75,-1.06,.95)
  for(const [x,t,u,v] of [[-4.89,2.38,-4.15,8.38],[-4.89,-8.9,-4.15,1.7],
    [-4.8,-9.1,36.7,-8.45],[36.24,-8.9,36.92,13.8],[15,-8.8,15.45,-.48],
    [31.94,7.93,36.65,8.55],[24,10.25,24.45,13.86],[-6,3.93,-5.64,4.29],
    [1.12,-6.17,1.51,-5.77],[9.25,-5.71,9.65,-5.31]]) rect(x,t,u,v,-.47,1.53)
  return bodies
}
