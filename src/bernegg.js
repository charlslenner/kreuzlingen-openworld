import { enterableHouse } from './enterableHouse.js'
import { BERNEGG,berneggDrive,local,world } from './berneggSite.js'
import { contains } from './collision.js'
import { createBerneggModel } from './berneggModel.js'
import { berneggInteriorColliders } from './berneggInterior.js'
import { berneggGates } from './berneggGates.js'
import { addPoolBarrier } from './berneggPool.js'

// Die Gartengeometrie verwendet Blender-Y, die Haussteuerung Three-Z.
const project=(x,z)=>world(x,-z)
function houseLocal(x,z) {
  const [u,v]=local(x,z)
  return [u,-v]
}

export function berneggColliders(collision) {
  const bodies=berneggInteriorColliders(collision)
  const {box,add}=bodies
  addPoolBarrier(bodies)
  function post(x,y,r,h) {
    box(x-r,y-r,x+r,y+r,-.25,h)
  }
  // Sandsteinpfeiler, Zaun, Kübel und Beete auf dem Vorplatz.
  for(const s of [-1,1]) {
    box(s*5.21,-31.26,s*32.76,-30.74,-.35,2.36)
    for(let i=0;i<6;i++) post(s*(5.21+i*5.51),-31,.4,3.68)
    for(let i=0;i<4;i++) {
      post(s*15,-11-i*5,1.96,.52)
      post(s*15,-11-i*5,.65,3.03)
      post(s*9.27,-29+i*3.31,.42,1.66)
    }
    // Poolterrasse mit Liegen, Schirmen und Leuchten.
    for(const t of [-1,1]) {
      const y=20+t*7.5
      post(s*8.34,y,.13,2.82)
      post(s*3,y,.34,.54)
      for(const u of [4.1,5.63,7.05]) box(s*u-.50,y-1.145,s*u+.50,y+1.145,-.05,.96)
      for(const j of [-1,1]) post(s*13.56,y+j*.97,.09,.86)
    }
    for(const y of [10.31,30.42,35.2,39.44]) post(s*2.06,y,.093,.86)
    for(let j=0;j<4;j++) post(s*14.56,12+j*5.61,.093,.86)
    for(const y of [31.4,36.87]) box(s*8.45-5.17,y-.61,s*8.45+5.17,y+.61,-.22,.59)
    box(s*9.23-3.06,33.44,s*9.23+3.06,34.22,-.18,.24)
    // Die westliche Baumreihe rückt vor der Strasse an den Garten.
    const row=x=>s<0 && x>17?-17-(x-17)*.72:s*x
    box(row(37.98),7.1,row(37.22),42.65,s<0?-6:-.25,1.34)
    box(row(37.88),41.53,row(1.97),42.47,s<0?-6:-.25,1.37)
    for(let j=0;j<7;j++) post(row(36.94),9.2+j*5,.34,4.6)
    for(let j=0;j<6;j++) post(row(4.22+j*5.55),40.68,.4,5.1)
  }
  for(const x of [18.6,26,33.4]) post(x,8.44,.37,4.4)
  for(const y of [22.82,30.64,38.46]) post(-18.3248,y,.33,4.1)
  for(const x of [-21.9032,-25.4744,-29.0456]) for(const y of [25,32]) {
    add(Array.from({length:14},(_,i)=>[x+1.188*Math.cos(i*Math.PI/7),y+1.65*Math.sin(i*Math.PI/7)]),.74,-.25)
    post(x,y,.39,5.5)
  }
  return {dispose:bodies.dispose,add:(p,...args)=>add(p.map(([x,z])=>[x,-z]),...args)}
}

function inside({x,z,y}) {
  return Math.abs(x)<16.2 && Math.abs(z)<7.2 && (y<8.32 || Math.abs(x)<4.55)
}
function location(p,player) {
  const {x,y,z}=p
  let room
  if(inside(p)) {
    if(Math.abs(x)<4.2) room=y>8.25?'Dachgeschoss':y>4.05?'Galerie':'Eingangshalle'
    else if(x<0) room=y<4.05?(z>0?'Garage':'Fitnessraum'):
      z>0?'Billardsalon':x< -10.3?'Privatsauna':'Spa'
    else room=y<4.05?(z>0?'Salon':'Küche'):
      x>11.6?'Ankleide':z>0?'Schlafzimmer':'Bad'
  } else if(y>8 && x>4 && x<16.3 && Math.abs(z)<7.4) room='Dachterrasse'
  else if(y>4 && Math.abs(x)<4.3 && Math.abs(z)<9.8) room='Balkon'
  else if(Math.hypot(x-25,z+27)<10.41) room='Helikopterlandeplatz'
  else if(Math.abs(x)<14.4 && Math.abs(z+20)<9.7) room=player.water?'Gartenpool':'Poolterrasse'
  else if(z< -7 && z> -42.6 && x> -32 && x<38) room='Garten'
  else if(z>=7 && z<=33 && Math.abs(x)<18) room='Berneggstrasse 6'
  else if(z>32 && contains(berneggDrive.p,...project(x,z))) room='Zufahrt'
  return room?'Schloss Bernegg · '+room:''
}

export function createBernegg(scene,collision,load=createBerneggModel,refresh=()=>{}) {
  return enterableHouse(scene,collision,load,refresh,{
    title:'Schloss Bernegg · Berneggstrasse 6',site:BERNEGG,project,local:houseLocal,
    houseColliders:berneggColliders,inside,location,
    createDoors:berneggGates,
    distance(x,z) {
      const [u,v]=local(x,z)
      return Math.hypot(Math.max(0,-33-u,u-38),Math.max(0,-33-v,v-43))
    }
  })
}
