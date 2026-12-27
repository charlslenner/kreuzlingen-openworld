import { houseCollision } from './houseCollision.js'
import { UNUS,unusWorld,rampEdge } from './unusSite.js'
import { flats,landings } from './unusPlan.js'
import { stairAngle } from './unusLevels.js'
import { shaftWalls } from './unusLift.js'

export function unusColliders(world) {
  const bodies=houseCollision(world,UNUS,unusWorld)
  // Im Grundriss ist t die zweite Blender-Achse, y die Höhe.
  function rect(x,t,u,v,y,h,step=false) {
    bodies.box(x,-v,u,-t,y,h,step)
  }
  function ring(points,y,h,step=false) {
    bodies.add(points.map(([x,t])=>[x,-t]),h,y,null,step)
  }
  garage(rect,ring)
  core(rect)
  galleries(rect,ring)
  for(const flat of flats) apartment(flat,ring)
  return bodies
}

// Die Einrichtung der Balkone variiert auch bei gleichem Wohnungstyp.
const noTable=new Set([8,5,2,12,17,1010,107,104,101,1014,1011,209,206,203,2013,2016,2019])
const noPot=new Set([9,8,4,3,13,12,19,109,108,105,104,1013,1012,1018,1020,209,208,204,203,2013,2012,2019,2020])
function apartment({id,kind,point,y,wall,front,depth,balcony},ring) {
  const top=y+2.53
  function box(a,b,u,v,height=2.53) {
    ring([point(a,b),point(u,b),point(u,v),point(a,v)],y,y+height)
  }
  // Zargen, Festglas und die zweiteilige Laibung. Vor der Schiebetür
  // bleibt die ganze lichte Breite bis auf den Balkon frei.
  box(-wall,0,0,2.49)
  box(-wall,3.42,0,4.14)
  box(depth,0,depth+.16,2.575)
  box(depth,3.407,front,4.14)
  box(depth+.16,0,front,.65)
  for(const [b,d] of [[0,balcony[0]],[4.14,balcony[1]]])
    box(-wall,b===0?-.16:b,front+d,b===0?0:b+.16)
  const lip=(offset)=>[point(front+balcony[0]-offset,0),point(front+balcony[1]-offset,4.14)]
  ring([...lip(.015),...lip(.09).reverse()],y-.23,y+1.07)
  ring([point(front,0),...lip(0),point(front,4.14)],y-.25,y-.035,true)
  if(!noTable.has(+id)) box(front+.2,.59,front+.82,2.08,.76)
  if(!noPot.has(+id)) box(front+.19,3.63,front+.55,3.99,.58)
  // Verhindert einen Sprung durch die Stürze, ohne die Durchgänge
  // auf Bodenhöhe mit einem pauschalen Grundriss zu blockieren.
  for(const [a,b,u,v,h] of [[-wall,2.49,0,3.42,2.096],[depth,2.575,front,3.407,2.14],
    [.8,2.28,1.64,2.4,2.12]])
    ring([point(a,b),point(u,b),point(u,v),point(a,v)],y+h,top)

  // Nasszelle mit Dusche, WC, Waschtisch und Einbaumöbeln.
  box(0,2.28,.80,2.4)
  box(1.64,2.28,2.40,2.4)
  box(1.69,0,2.4,2.28)
  box(0,0,.95,1.22,2.02)
  box(0,1.22,.78,2.28,.53)
  box(.95,0,1.69,.11)
  const grande=kind==='Grande'
  box(0,3.54,grande?5.42:2.30,4.14)
  const bed=grande?3.92:4.18
  box(bed-.83,0,bed+.83,2.10,.63)
  box(bed-1.29,0,bed+1.29,.60,.46)
  if(grande) {
    box(3.17,2.28,4.67,2.40)
    box(6.27,0,8.58,1.01,.94)
    box(6.86,1.42,7.99,2.0,.36)
    box(5.97,2.88,7.66,4.10,.88)
  } else box(3.1,3.20,4.50,4.14,.88)
}

function core(rect) {
  const ug=landings[0]
  shaftWalls(rect)
  rect(13.54,14.34,22.77,14.50,ug,8.41)
  rect(13.54,11.50,19.51,11.68,ug,8.41)
  rect(20.61,11.50,24.94,11.68,ug,8.41)
  rect(13.54,11.68,13.72,12.077,ug,8.41)
  rect(13.54,13.163,13.72,14.34,ug,8.41)
  rect(13.54,12.077,13.72,13.163,ug,.29)
  rect(13.54,12.077,13.72,13.163,2.475,8.41)
  for(const y of landings) {
    rect(19.51,11.5,20.61,11.68,y+2.10,y+2.53)
    if(y===ug) continue
    // Deckenaussparung für die geraden, übereinanderliegenden Läufe.
    rect(15.43,12.96,20.12,13.04,y,y+1.02)
    for(const slab of [[0,0,44.62,11.50],[13.54,11.50,22.77,13.04],
      [13.54,13.04,15.43,14.50],[20.12,13.04,22.77,14.50],[22.77,11.5,24.94,12.43],
      [24.94,11.50,33.17,34.16],[15.05,14.50,24.94,37.06],[24.94,34.16,26.54,37.06]])
      rect(...slab,y-.25,y-.035,true)
  }
  for(const r of [[0,0,44.62,11.50],[13.54,11.50,33.17,14.50],[15.05,14.50,33.17,34.16],
    [15.05,34.16,26.54,37.06]]) rect(...r,8.41,8.93,true)
}

function galleries(rect,ring) {
  for(const x of [.12,4.52,9.015,13.42,26.66,31.14,35.61,40.075,44.50])
    rect(x-.12,11.25,x+.12,11.5,0,8.41)
  for(const x of [5.25,8.84]) rect(x-.96,11.55,x+.96,11.94,0,2.01)
  for(const x of [25.02,26.46]) {
    rect(x-.08,36.88,x+.08,37.06,-.5,8.41)
    rect(x-.03,37.06,x+.03,39.20,-.5,1.26)
  }
  rect(26.43,34.16,26.51,35.286,-.5,6.91)
  rect(26.43,36.694,26.51,36.88,-.5,6.91)
  for(const y of landings.slice(1)) {
    if(y>.32) {
      for(const x of [.12,44.50]) rect(x-.03,9.9,x+.03,11.25,y,y+1.02)
      rect(25.1,36.94,26.38,37.01,y,y+1.02)
    }
    if(y>.32) rect(.24,11.34,13.30,11.41,y,y+1.02)
    rect(35.73,11.34,39.955,11.41,y,y+1.02)
    rect(y>.32?40.195:41.775,11.34,44.38,11.41,y,y+1.02)
  }
  // Äussere Wendeltreppe mit durchgehender Spindel und offenen Podesten.
  const polar=(a,r)=>[28.22+r*Math.cos(a),35.99+r*Math.sin(a)]
  ring(Array.from({length:12},(_,i)=>polar(i*Math.PI/6,.211)),-.5,7)
  const a=Math.PI+stairAngle,da=2*(Math.PI-stairAngle)/34
  for(let i=0;i<34;i++) {
    const l=a+i*da,r=l+da
    ring([polar(l,1.61),polar(r,1.61),polar(r,1.68),polar(l,1.68)],-.5,6.91)
  }
  for(const [t,h] of [[-1,5.88],[1,.32]]) {
    const angle=Math.PI-t*stairAngle
    ring([polar(angle,.21),polar(angle,1.67),polar(angle+.03,1.67),polar(angle+.03,.21)],h,h+1)
  }
}

function garage(rect,ring) {
  const y=landings[0]
  for(const side of [-1,1]) {
    const a=rampEdge(side*2.15),b=rampEdge(side*2.35)
    for(let i=1;i<a.length;i++) ring([a[i-1],a[i],b[i],b[i-1]],y,.94)
  }
  for(const r of [[-8.30,-1,44.50,11.50],[-8.30,14.50,44.50,32],
    [-8.30,11.50,13.54,14.50],[24.94,11.50,44.50,14.50]]) rect(...r,-.82,-.62,true)
  for(const r of [[-8.30,-1,44.5,-.8],[-8.30,31.8,44.5,32],[-8.30,-.8,-8.1,13.23],
    [-8.30,17.37,-8.1,31.8],[44.3,-.8,44.5,31.8],[13.54,20.48,17.98,20.64],
    [19.04,20.48,22.53,20.64],[13.54,14.5,13.7,20.48],[22.37,14.5,22.53,20.48],
    [13.70,14.5,22.37,14.66]]) rect(...r,y,-.82)
  rect(14.11,14.76,16.20,15.46,y,y+1.75)
  rect(13.8,16.02,14.54,19.65,y,y+.95)
  for(const x of [18.82,20.26,21.70]) rect(x-.04,15.34,x+.04,18.91,y,y+1.88)
  // Die Stützen sitzen jeweils nach vier Parkfeldern.
  for(const [a,b,t,n] of [[-2.44,38.64,-.53,16],[-2.44,13.25,15.06,6],[25.48,38.64,15.06,5],
    [-2.44,13.25,15.94,6],[22.78,38.64,15.94,6],[-2.44,38.64,31.53,16]]) {
    for(let i=4;i<n;i+=4) {
      const x=a+(b-a)*i/n
      rect(x-.13,t-.13,x+.13,t+.13,y,-.82)
    }
  }
}
